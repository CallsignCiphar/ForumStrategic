"use client";
import {useEffect,useRef,useState} from 'react';
import {CropEditor,ratioBox,type CropBox} from '@psf/editor/crop-editor';
import '@psf/editor/image-upload.css';

type Props={file:File;size:[number,number]|readonly number[];maxBytes:number;onCancel:()=>void;onConfirm:(file:File)=>void;busy?:boolean};
const types:[string,string][]=[['image/png','png'],['image/jpeg','jpg']];

/** Any picture can be chosen for an ad slot: frame the part you want and it is scaled to the slot's exact size. */
export function AdCreativeAdjust({file,size,maxBytes,onCancel,onConfirm,busy=false}:Props){
  const [bitmap,setBitmap]=useState<ImageBitmap|null>(null),[box,setBox]=useState<CropBox|null>(null),[error,setError]=useState(''),[working,setWorking]=useState(false),preview=useRef<HTMLCanvasElement>(null);
  const ratio=size[0]/size[1];
  useEffect(()=>{
    let live=true,loaded:ImageBitmap|null=null;
    createImageBitmap(file,{imageOrientation:'from-image'}).then(value=>{if(!live){value.close();return;}loaded=value;setBitmap(value);setBox(ratioBox({x:0,y:0,width:value.width,height:value.height},ratio,value.width,value.height));}).catch(()=>{if(live)setError('This image could not be opened. Choose another file.');});
    return()=>{live=false;loaded?.close();};
  },[file,ratio]);
  // Whole-pixel output: double the slot size when the framed part is large enough, else exactly the slot size.
  const crop=box,scale=crop&&crop.width>=size[0]*2&&crop.height>=size[1]*2?2:1;
  useEffect(()=>{const canvas=preview.current;if(!canvas||!bitmap||!crop)return;canvas.width=size[0]*scale;canvas.height=size[1]*scale;const ctx=canvas.getContext('2d');if(!ctx)return;ctx.imageSmoothingQuality='high';ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,crop.x,crop.y,crop.width,crop.height,0,0,canvas.width,canvas.height);},[bitmap,crop,scale,size]);
  async function confirm(){
    const canvas=preview.current;if(!canvas||working)return;setWorking(true);setError('');
    try{
      const toBlob=(type:string,quality?:number)=>new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,type,quality));
      const order=file.type==='image/png'?types:[types[1]];
      for(const [type,extension] of order){for(const quality of type==='image/png'?[undefined]:[.92,.85,.78,.7,.6,.5]){const blob=await toBlob(type,quality);if(blob&&blob.size<=maxBytes){onConfirm(new File([blob],file.name.replace(/\.[^.]+$/,'')+'-adjusted.'+extension,{type}));return;}}}
      setError(`The adjusted image is larger than ${Math.round(maxBytes/1024)} KB even when compressed. Choose a simpler image.`);
    }finally{setWorking(false);}
  }
  const small=!!crop&&(crop.width<size[0]||crop.height<size[1]);
  return <section className="ad-adjust" aria-label="Adjust advertising image">
    <h4>Adjust image</h4>
    <p className="ad-help">Recommended {size[0]} × {size[1]} px (or {size[0]*2} × {size[1]*2} px for sharp screens). Your picture can be any size: drag the frame to choose the part to show, and it is scaled to fit this slot.</p>
    {bitmap&&box?<CropEditor source={bitmap} sourceWidth={bitmap.width} sourceHeight={bitmap.height} rotation={0} width={bitmap.width} height={bitmap.height} box={box} onChange={setBox} ratio={ratio} shape="rect" disabled={working||busy} label="Advertising image crop area"/>:!error&&<p role="status">Reading image…</p>}
    <div className="ad-adjust-result"><canvas ref={preview} aria-label="Result preview" style={{maxWidth:'100%',height:'auto',border:'1px solid var(--border,#bbc7bf)'}}/><p className={small?'auth-error':'ad-help'} role="status">Result: {size[0]*scale} × {size[1]*scale} px{small?'. The framed part is smaller than the slot, so it will look soft. A larger picture or a smaller frame is better.':'.'}</p></div>
    {error&&<p role="alert" className="auth-error">{error}</p>}
    <div className="btn-row"><button type="button" className="btn btn-primary" disabled={!box||working||busy} onClick={()=>void confirm()}>Use this image</button><button type="button" className="btn btn-ghost" disabled={working||busy} onClick={onCancel}>Cancel</button></div>
  </section>;
}
