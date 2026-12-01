import sharp from 'sharp';
import {z} from 'zod';
import {IMAGE_RULES,type ImageKind,type ImageRule,type ImageEdits} from '../../../shared/image-rules';
import {bad,HttpError} from './http';
import {scanDocument,ScanUnavailable} from './file-scanner';
import {inertSvg} from './inert-svg';

const maxPixels=40_000_000;
const Crop=z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative(),width:z.number().int().positive(),height:z.number().int().positive()}).strict();
export const ImageEditInput=z.object({crop:Crop.nullable().optional(),rotation:z.union([z.literal(0),z.literal(90),z.literal(180),z.literal(270)]).optional(),focalPoint:z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1)}).strict().optional()}).strict();
export type PreparedImage={bytes:Buffer;mime:string;extension:string;width:number;height:number;sourceWidth:number;sourceHeight:number;edits:ImageEdits;kind:ImageKind;animated:boolean};
export function parseImageEdits(value:FormDataEntryValue|null):ImageEdits{
  if(value===null||value==='')return {};
  if(typeof value!=='string'||value.length>1000)throw bad('The image crop is invalid.','crop');
  try{return ImageEditInput.parse(JSON.parse(value));}catch{throw bad('The image crop is invalid.','crop');}
}
/** Used only after a bounded multipart read. Never accepts a URL to fetch. */
export async function prepareImage(file:File,kind:ImageKind,rawEdits:ImageEdits={}):Promise<PreparedImage>{
  if(!Object.hasOwn(IMAGE_RULES,kind))throw bad('Choose a supported image field.','kind');
  const pixelLimit=kind==='gallery-photo'?64_000_000:maxPixels;
  const rule:ImageRule=IMAGE_RULES[kind],edits=ImageEditInput.parse(rawEdits),rotation=edits.rotation||0;
  if(!file.size||file.size>rule.maxBytes)throw bad(`${rule.label} must be ${rule.maxBytes>=1024*1024?rule.maxBytes/(1024*1024)+' MB':rule.maxBytes/1024+' KB'} or smaller.`,'file');
  let source=Buffer.from(await file.arrayBuffer());
  try{if(await scanDocument(source)!=='clean')throw bad('This image did not pass its security check.','file');}
  catch(e){if(e instanceof ScanUnavailable)throw new HttpError(503,'scanner_unavailable','Image scanning is temporarily unavailable. Please try again.');throw e;}
  const svg=/^\s*(?:<\?xml[^?]*\?>\s*)?<svg\b/i.test(source.toString('utf8'));
  if(svg){if(!rule.vector)throw bad('SVG is not accepted for this image field.','file');source=Buffer.from(inertSvg(source.toString('utf8'),rule.maxBytes));}
  const rasterMagic=source.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||source.subarray(0,3).equals(Buffer.from([255,216,255]))||/^GIF8[79]a$/.test(source.subarray(0,6).toString('ascii'))||source.subarray(0,4).toString('ascii')==='RIFF'&&source.subarray(8,12).toString('ascii')==='WEBP';
  if(!svg&&!rasterMagic)throw bad('Choose a JPEG, PNG, WebP or GIF image, or a plain SVG in a supported field.','file');
  let meta;
  try{meta=await sharp(source,{animated:true,limitInputPixels:pixelLimit}).metadata();}catch{throw bad('Choose a valid image within the supported pixel limits.','file');}
  if(!rule.formats.includes(meta.format as never))throw bad(`Use ${rule.formats.map(f=>f.toUpperCase()).join(', ')} for this field.`,'file');
  const frames=meta.pages||1,animated=frames>1;
  if(animated&&(!rule.animated||frames>120||(meta.width||0)*(meta.pageHeight||meta.height||0)*frames>maxPixels))throw bad('This field requires a still image, or the animation exceeds the supported size.','file');
  if(animated&&(edits.crop||rotation))throw bad('Animated images cannot be cropped or rotated. Upload the original animation or a still image.','crop');
  let width=meta.width||0,height=meta.pageHeight||meta.height||0;
  if(!width||!height)throw bad('The image dimensions could not be read.','file');
  if((meta.orientation||1)>=5)[width,height]=[height,width];
  if(rotation===90||rotation===270)[width,height]=[height,width];
  const sourceWidth=width,sourceHeight=height,crop=edits.crop;
  if(kind==='gallery-photo'&&(Math.max(width,height)<1200||Math.max(width,height)>8000||Math.min(width,height)<800||Math.max(width,height)/Math.min(width,height)>3))throw bad('Use a photograph with a 1200–8000 px long side, at least 800 px on the short side, and a ratio no wider than 3:1.','file');
  if(crop){if(crop.x+crop.width>width||crop.y+crop.height>height)throw bad('The crop extends outside the image.','crop');width=crop.width;height=crop.height;}
  if(!svg&&(width<rule.minimum.width||height<rule.minimum.height))throw bad(`Image is ${width} × ${height}. Minimum is ${rule.minimum.width}${rule.minimum.height>1?' × '+rule.minimum.height:' pixels wide'}.`,'file');
  if(rule.ratio&&Math.abs(width*rule.ratio[1]-height*rule.ratio[0])>Math.max(...rule.ratio))throw bad(`Crop this image to ${rule.ratio[0]}:${rule.ratio[1]}.`,'crop');
  if(svg&&(kind==='logo'||kind==='collaborator-logo')){
    if(crop||rotation)throw bad('SVG logos retain their original geometry. Use a PNG to crop or rotate.','crop');
    return {bytes:source,mime:'image/svg+xml',extension:'svg',width,height,sourceWidth,sourceHeight,edits,kind,animated:false};
  }
  // Auto-orientation precedes user rotation and extraction: https://sharp.pixelplumbing.com/api-operation/
  let pipeline=sharp(source,{animated,limitInputPixels:pixelLimit}).autoOrient();
  if(rotation)pipeline=pipeline.rotate(rotation);
  if(crop)pipeline=pipeline.extract({left:crop.x,top:crop.y,width:crop.width,height:crop.height});
  if(kind==='topic-icon')pipeline=pipeline.resize(96,96,{fit:'contain',background:'#ffffff00'});
  else {
    const boundHeight = rule.ratio || kind==='collaborator-logo';
    pipeline=pipeline.resize({width:rule.outputMax,height:boundHeight?rule.outputMax:undefined,fit:'inside',withoutEnlargement:true});
  }
  const format=svg?'png':meta.format!;
  pipeline=format==='jpeg'?pipeline.jpeg({quality:90,mozjpeg:true}):format==='png'?pipeline.png({compressionLevel:9}):format==='gif'?pipeline.gif():pipeline.webp({quality:90});
  try{
    const {data,info}=await pipeline.toBuffer({resolveWithObject:true});
    if(data.length>rule.maxBytes)throw bad('The processed image exceeds the size limit. Choose a simpler or more compressed image.','file');
    return {bytes:data,mime:'image/'+format,extension:format==='jpeg'?'jpg':format,width:info.width,height:info.pageHeight||info.height,sourceWidth,sourceHeight,edits,kind,animated};
  }catch(e){if(e instanceof HttpError)throw e;throw bad('This image could not be processed. Choose another image.','file');}
}
