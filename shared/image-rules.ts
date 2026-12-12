/** Upload rules from PSF FRD18. Existing archived files are not revalidated as new uploads. */
export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif' | 'svg';
export type ImageRule = {
  label: string;
  formats: readonly ImageFormat[];
  maxBytes: number;
  minimum: { width: number; height: number };
  recommended: { width: number; height?: number };
  ratio?: readonly [number, number];
  outputMax: number;
  animated?: boolean;
  vector?: boolean;
  /** Fixed-shape files (social card, icons, favicon) keep their minimum size and ratio. Every other kind accepts any crop and size; the numbers are only the recommendation. */
  strict?: boolean;
};
const mb = 1024 * 1024, raster = ['jpeg','png','webp'] as const;
export const IMAGE_RULES = {
  profile: {label:'Profile picture',formats:raster,maxBytes:2*mb,minimum:{width:200,height:200},recommended:{width:400,height:400},ratio:[1,1],outputMax:400},
  'profile-cover': {label:'Profile cover',formats:raster,maxBytes:5*mb,minimum:{width:1600,height:400},recommended:{width:1600,height:400},ratio:[4,1],outputMax:1600},
  'gallery-photo': {label:'Photograph',formats:raster,maxBytes:20*mb,minimum:{width:1,height:1},recommended:{width:2048},outputMax:8000},
  card: {label:'Card image',formats:raster,maxBytes:5*mb,minimum:{width:1200,height:800},recommended:{width:1200,height:800},ratio:[3,2],outputMax:2560},
  cover: {label:'Cover image',formats:raster,maxBytes:5*mb,minimum:{width:1920,height:1080},recommended:{width:1920,height:1080},ratio:[16,9],outputMax:2560},
  body: {label:'Inline image',formats:[...raster,'gif'],maxBytes:8*mb,minimum:{width:800,height:1},recommended:{width:1600},outputMax:2560,animated:true},
  infographic: {label:'Infographic',formats:raster,maxBytes:12*mb,minimum:{width:1600,height:1},recommended:{width:2400},outputMax:3200},
  gallery: {label:'Gallery image',formats:raster,maxBytes:8*mb,minimum:{width:800,height:1},recommended:{width:1600},outputMax:2560},
  share: {strict:true,label:'Share image',formats:['jpeg','png'],maxBytes:mb,minimum:{width:1200,height:630},recommended:{width:1200,height:630},ratio:[1200,630],outputMax:1200},
  'report-cover': {label:'Report portrait cover',formats:['jpeg','png'],maxBytes:5*mb,minimum:{width:620,height:877},recommended:{width:1240,height:1754},ratio:[620,877],outputMax:2560},
  'fact-check': {label:'Fact check image',formats:raster,maxBytes:20*mb,minimum:{width:1,height:1},recommended:{width:1600,height:1200},outputMax:2560},
  newsroom: {label:'Newsroom thumbnail',formats:raster,maxBytes:5*mb,minimum:{width:640,height:360},recommended:{width:800,height:450},ratio:[16,9],outputMax:2560},
  'topic-hero': {label:'Topic or category hero',formats:raster,maxBytes:8*mb,minimum:{width:2400,height:1000},recommended:{width:2400,height:1000},ratio:[12,5],outputMax:2560},
  'topic-icon': {strict:true,label:'Topic or subtopic icon',formats:['svg','png'],maxBytes:200*1024,minimum:{width:48,height:48},recommended:{width:96,height:96},ratio:[1,1],outputMax:96,vector:true},
  'cms-hero': {label:'Page hero image',formats:raster,maxBytes:8*mb,minimum:{width:1600,height:800},recommended:{width:2400,height:1200},ratio:[2,1],outputMax:2560},
  'cms-section': {label:'Page section image',formats:raster,maxBytes:5*mb,minimum:{width:800,height:600},recommended:{width:1600,height:1200},ratio:[4,3],outputMax:2560},
  'cms-flex': {label:'CMS section image',formats:raster,maxBytes:16*mb,minimum:{width:400,height:400},recommended:{width:2400,height:1200},outputMax:2560},
  'collaborator-logo': {label:'Collaborator logo',formats:['svg','png'],maxBytes:2*mb,minimum:{width:1,height:1},recommended:{width:480,height:160},outputMax:1440,vector:true},
  timeline: {label:'Timeline image',formats:raster,maxBytes:3*mb,minimum:{width:400,height:300},recommended:{width:800,height:600},ratio:[4,3],outputMax:2560},
  logo: {label:'Logo',formats:['svg','png'],maxBytes:500*1024,minimum:{width:512,height:1},recommended:{width:512},outputMax:2560,vector:true},
  favicon: {strict:true,label:'Favicon',formats:['png'],maxBytes:500*1024,minimum:{width:512,height:512},recommended:{width:512,height:512},ratio:[1,1],outputMax:512},
} as const satisfies Record<string, ImageRule>;
export type ImageKind = keyof typeof IMAGE_RULES;
export type ImageCrop = {x:number;y:number;width:number;height:number};
export type ImageShape = 'rect'|'circle'|'rounded';
export type ImageEdits = {crop?:ImageCrop|null;rotation?:0|90|180|270;focalPoint?:{x:number;y:number};shape?:ImageShape};
/** Below this the picture is too small to be useful for any field. */
export const IMAGE_FLOOR = {width:48,height:48} as const;
export const effectiveMinimum=(rule:ImageRule)=>rule.strict?rule.minimum:{width:Math.min(rule.minimum.width,IMAGE_FLOOR.width),height:Math.min(rule.minimum.height,IMAGE_FLOOR.height)};
export const ratioIsEnforced=(rule:ImageRule)=>!!rule.ratio&&!!rule.strict;
export const isImageKind=(value:string):value is ImageKind=>Object.hasOwn(IMAGE_RULES,value);
export function imageAccept(rule:ImageRule){return rule.formats.map(f=>'image/'+(f==='svg'?'svg+xml':f)).join(',');}
export function imageRuleHint(rule:ImageRule,showRecommendation=true){
  const size=rule.maxBytes>=mb?`${rule.maxBytes/mb} MB`:`${rule.maxBytes/1024} KB`;
  const recommended=rule.recommended.height?`${rule.recommended.width} × ${rule.recommended.height}`:`${rule.recommended.width}px wide`;
  const frame=rule.ratio?` (${rule.ratio[0]===1200?'1.91:1':rule.ratio[0]+':'+rule.ratio[1]} frame)`:'';
  const minimum=rule.minimum.height>1?`${rule.minimum.width} × ${rule.minimum.height}`:`${rule.minimum.width}px wide`;
  const limits=rule.strict?`Minimum ${minimum}${rule.vector?' for raster images':''}. ${rule.ratio?`Crop ratio ${rule.ratio[0]}:${rule.ratio[1]}. `:''}`:'Any size is accepted. ';
  return `${showRecommendation?`Recommended ${recommended}${frame}. `:''}${limits}${rule.formats.map(f=>f==='jpeg'?'JPG':f.toUpperCase()).join(', ')} · up to ${size}.`;
}
/** Coordinates are in the oriented/rotated source, never in the scaled preview. */
export function cropFromControls(width:number,height:number,ratio:number,zoom=1,x=50,y=50):ImageCrop{
  if(![width,height,ratio,zoom,x,y].every(Number.isFinite)||width<1||height<1||ratio<=0||zoom<1)throw new Error('Invalid crop dimensions.');
  const baseWidth=Math.min(width,height*ratio),cropWidth=Math.max(1,Math.round(baseWidth/zoom)),cropHeight=Math.max(1,Math.min(height,Math.round(cropWidth/ratio)));
  return {x:Math.round((width-cropWidth)*Math.min(100,Math.max(0,x))/100),y:Math.round((height-cropHeight)*Math.min(100,Math.max(0,y))/100),width:cropWidth,height:cropHeight};
}

/** A reused library image must meet the same output contract as a new upload. */
export function imageMatchesRule(image:{mime:string;bytes:number;width:number;height:number},rule:ImageRule){
 const format=image.mime.replace('image/','').replace('svg+xml','svg');
 const vector=format==='svg'&&rule.vector;
 return rule.formats.includes(format as ImageFormat)&&image.bytes<=rule.maxBytes&&(vector||image.width>=effectiveMinimum(rule).width&&image.height>=effectiveMinimum(rule).height)&&(!rule.ratio||!ratioIsEnforced(rule)||vector||Math.abs(image.width*rule.ratio[1]-image.height*rule.ratio[0])<=Math.max(...rule.ratio));
}

export function pageImageKind(field:{key:string;imageKind?:'cms-flex';mimes?:readonly string[];exactWidth?:number;minWidth?:number;ratio?:number}):ImageKind{
 if(field.imageKind)return field.imageKind;
 if(field.key==='logo')return 'collaborator-logo';
 if(field.key==='shareImage'||field.minWidth===1200||field.ratio&&Math.abs(field.ratio-1200/630)<.001)return 'share';
 if(field.mimes?.includes('image/svg+xml'))return 'logo';
 if(field.exactWidth===512)return 'favicon';
 if(field.ratio===2)return 'cms-hero';
 return field.minWidth!==undefined&&field.minWidth<=400?'timeline':'cms-section';
}
