import sharp from 'sharp';
import {z} from 'zod';
import {IMAGE_RULES,effectiveMinimum,ratioIsEnforced,type ImageKind,type ImageRule,type ImageEdits} from '../../../shared/image-rules';
import {bad,HttpError} from './http';
import {scanDocument,ScanUnavailable} from './file-scanner';
import {inertSvg} from './inert-svg';

const maxPixels=40_000_000;
const Crop=z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative(),width:z.number().int().positive(),height:z.number().int().positive()}).strict();
export const ImageEditInput=z.object({crop:Crop.nullable().optional(),rotation:z.union([z.literal(0),z.literal(90),z.literal(180),z.literal(270)]).optional(),focalPoint:z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1)}).strict().optional(),shape:z.enum(['rect','circle','rounded']).optional()}).strict();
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
  // The browser measures an SVG itself, so a one-pixel rounding difference at the edge is trimmed rather than refused.
  if(crop&&svg&&crop.x<width&&crop.y<height){crop.width=Math.min(crop.width,width-crop.x);crop.height=Math.min(crop.height,height-crop.y);}
  if(crop){if(crop.x+crop.width>width||crop.y+crop.height>height)throw bad('The crop extends outside the image.','crop');width=crop.width;height=crop.height;}
  const minimum=effectiveMinimum(rule);
  if(!svg&&(width<minimum.width||height<minimum.height))throw bad(`Image is ${width} × ${height}. Minimum is ${minimum.width}${minimum.height>1?' × '+minimum.height:' pixels wide'}.`,'file');
  if(ratioIsEnforced(rule)&&Math.abs(width*rule.ratio![1]-height*rule.ratio![0])>Math.max(...rule.ratio!))throw bad(`Crop this image to ${rule.ratio![0]}:${rule.ratio![1]}.`,'crop');
  const shape=edits.shape&&edits.shape!=='rect'?edits.shape:null;
  if(shape&&kind!=='collaborator-logo')throw bad('This field does not support shaped crops.','crop');
  // A collaborator SVG that is cropped, rotated or shaped is drawn to a sharp PNG first; an untouched SVG keeps its vector geometry.
  let scale=1;
  if(svg&&(kind==='logo'||kind==='collaborator-logo')){
    if(kind==='logo'&&(crop||rotation))throw bad('SVG logos retain their original geometry. Use a PNG to crop or rotate.','crop');
    if(!crop&&!rotation&&!shape)return {bytes:source,mime:'image/svg+xml',extension:'svg',width,height,sourceWidth,sourceHeight,edits,kind,animated:false};
    scale=Math.max(1,Math.min(8,Math.ceil(960/Math.max(width,height))));
  }
  // Auto-orientation precedes user rotation and extraction: https://sharp.pixelplumbing.com/api-operation/
  let pipeline=scale>1?sharp(await sharp(source,{density:72*scale,limitInputPixels:pixelLimit}).png().toBuffer(),{limitInputPixels:pixelLimit}):sharp(source,{animated,limitInputPixels:pixelLimit}).autoOrient();
  if(rotation)pipeline=pipeline.rotate(rotation);
  if(crop)pipeline=pipeline.extract({left:crop.x*scale,top:crop.y*scale,width:Math.min(crop.width*scale,Math.max(1,Math.round(sourceWidth*scale)-crop.x*scale)),height:Math.min(crop.height*scale,Math.max(1,Math.round(sourceHeight*scale)-crop.y*scale))});
  if(kind==='topic-icon')pipeline=pipeline.resize(96,96,{fit:'contain',background:'#ffffff00'});
  else {
    const boundHeight = rule.ratio || kind==='collaborator-logo';
    pipeline=pipeline.resize({width:rule.outputMax,height:boundHeight?rule.outputMax:undefined,fit:'inside',withoutEnlargement:true});
  }
  const format=svg||shape?'png':meta.format!;
  pipeline=format==='jpeg'?pipeline.jpeg({quality:90,mozjpeg:true}):format==='png'?pipeline.png({compressionLevel:9}):format==='gif'?pipeline.gif():pipeline.webp({quality:90});
  try{
    let {data,info}=await pipeline.toBuffer({resolveWithObject:true});
    if(shape){const w=info.width,h=info.height,form=shape==='circle'?`<ellipse cx="${w/2}" cy="${h/2}" rx="${w/2}" ry="${h/2}"/>`:`<rect width="${w}" height="${h}" rx="${Math.round(Math.min(w,h)*.18)}"/>`;
      const masked=await sharp(data).ensureAlpha().composite([{input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g fill="#fff">${form}</g></svg>`),blend:'dest-in'}]).png({compressionLevel:9}).toBuffer({resolveWithObject:true});data=masked.data;info=masked.info;}
    if(data.length>rule.maxBytes)throw bad('The processed image exceeds the size limit. Choose a simpler or more compressed image.','file');
    return {bytes:data,mime:'image/'+format,extension:format==='jpeg'?'jpg':format,width:info.width,height:info.pageHeight||info.height,sourceWidth,sourceHeight,edits,kind,animated};
  }catch(e){if(e instanceof HttpError)throw e;throw bad('This image could not be processed. Choose another image.','file');}
}
