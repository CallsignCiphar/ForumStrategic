"use client";
import {useEffect,useRef,type KeyboardEvent,type PointerEvent} from 'react';

/** A crop rectangle in pixels of the rotated source image, never of the scaled preview. */
export type CropBox={x:number;y:number;width:number;height:number};
export type CropShape='rect'|'circle'|'rounded';
type Handle='n'|'s'|'e'|'w'|'ne'|'nw'|'se'|'sw';
const HANDLES:Handle[]=['nw','n','ne','e','se','s','sw','w'];
const MIN_SIDE=16;
const clamp=(value:number,low:number,high:number)=>Math.min(high,Math.max(low,value));

/** Whole pixels, inside the image, and (when a ratio is locked) as close to that ratio as whole pixels allow. */
export function finishBox(left:number,top:number,w:number,h:number,W:number,H:number,ratio:number|null):CropBox{
  let x=clamp(Math.round(left),0,Math.max(0,W-1)),y=clamp(Math.round(top),0,Math.max(0,H-1)),width=clamp(Math.round(w),1,W-x),height=clamp(Math.round(h),1,H-y);
  if(ratio){height=Math.max(1,Math.round(width/ratio));if(y+height>H){height=H-y;width=Math.max(1,Math.min(W-x,Math.round(height*ratio)));}}
  return {x,y,width,height};
}

/** Fits the largest box of this ratio inside the current one, keeping its centre. Free (null) leaves it alone. */
export function ratioBox(box:CropBox,ratio:number|null,W:number,H:number):CropBox{
  if(!ratio||!Number.isFinite(ratio)||ratio<=0)return box;
  let w=box.width,h=box.height;if(w/h>ratio)w=h*ratio;else h=w/ratio;
  const cx=box.x+box.width/2,cy=box.y+box.height/2;
  return finishBox(clamp(cx-w/2,0,W-w),clamp(cy-h/2,0,H-h),w,h,W,H,ratio);
}

/** Moves one edge or corner by a pixel delta from where the drag began. Exported for tests. */
export function resizeBox(start:CropBox,handle:Handle,dx:number,dy:number,W:number,H:number,ratio:number|null):CropBox{
  const min=Math.min(MIN_SIDE,W,H),west=handle.includes('w'),east=handle.includes('e'),north=handle.includes('n'),south=handle.includes('s');
  let left=start.x,right=start.x+start.width,top=start.y,bottom=start.y+start.height;
  if(west)left=clamp(start.x+dx,0,right-min);
  if(east)right=clamp(start.x+start.width+dx,left+min,W);
  if(north)top=clamp(start.y+dy,0,bottom-min);
  if(south)bottom=clamp(start.y+start.height+dy,top+min,H);
  if(!ratio)return finishBox(left,top,right-left,bottom-top,W,H,null);
  let w=right-left,h=bottom-top;
  if((west||east)&&(north||south)){
    const ax=west?start.x+start.width:start.x,ay=north?start.y+start.height:start.y;
    w=Math.max(w,h*ratio);w=Math.min(w,west?ax:W-ax,(north?ay:H-ay)*ratio);w=Math.max(w,Math.min(min,W));h=w/ratio;
    return finishBox(west?ax-w:ax,north?ay-h:ay,w,h,W,H,ratio);
  }
  if(west||east){
    const cy=start.y+start.height/2;w=Math.min(w,2*Math.min(cy,H-cy)*ratio);w=Math.max(w,Math.min(min,W));h=w/ratio;
    return finishBox(west?start.x+start.width-w:start.x,cy-h/2,w,h,W,H,ratio);
  }
  const cx=start.x+start.width/2;w=Math.min(h*ratio,2*Math.min(cx,W-cx));w=Math.max(w,Math.min(min,W));h=w/ratio;
  return finishBox(cx-w/2,north?start.y+start.height-h:start.y,w,h,W,H,ratio);
}
export function moveBox(start:CropBox,dx:number,dy:number,W:number,H:number):CropBox{
  return {...start,x:Math.round(clamp(start.x+dx,0,W-start.width)),y:Math.round(clamp(start.y+dy,0,H-start.height))};
}

type Props={source:CanvasImageSource;sourceWidth:number;sourceHeight:number;rotation:number;width:number;height:number;box:CropBox;onChange:(box:CropBox)=>void;ratio:number|null;shape:CropShape;disabled?:boolean;label?:string};

/** Draggable crop frame over the whole picture: move it, pull any edge or corner, or use the arrow keys. */
export function CropEditor({source,sourceWidth,sourceHeight,rotation,width,height,box,onChange,ratio,shape,disabled=false,label='Crop area'}:Props){
  const stage=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
  const drag=useRef<{handle:Handle|'move';x:number;y:number;box:CropBox}|null>(null);
  useEffect(()=>{
    const element=canvas.current,ctx=element?.getContext('2d');if(!element||!ctx||!width||!height)return;
    const scale=Math.min(1,1400/Math.max(width,height));element.width=Math.max(1,Math.round(width*scale));element.height=Math.max(1,Math.round(height*scale));
    ctx.clearRect(0,0,element.width,element.height);ctx.save();ctx.scale(scale,scale);ctx.translate(width/2,height/2);ctx.rotate(rotation*Math.PI/180);ctx.drawImage(source,-sourceWidth/2,-sourceHeight/2,sourceWidth,sourceHeight);ctx.restore();
  },[source,sourceWidth,sourceHeight,rotation,width,height]);
  function begin(event:PointerEvent<HTMLElement>,handle:Handle|'move'){
    if(disabled)return;event.preventDefault();event.stopPropagation();event.currentTarget.setPointerCapture(event.pointerId);
    drag.current={handle,x:event.clientX,y:event.clientY,box};
  }
  function move(event:PointerEvent<HTMLElement>){
    const state=drag.current,bounds=stage.current?.getBoundingClientRect();if(!state||!bounds||!bounds.width||!bounds.height)return;
    const dx=(event.clientX-state.x)/bounds.width*width,dy=(event.clientY-state.y)/bounds.height*height;
    onChange(state.handle==='move'?moveBox(state.box,dx,dy,width,height):resizeBox(state.box,state.handle,dx,dy,width,height,ratio));
  }
  const end=()=>{drag.current=null;};
  function keys(event:KeyboardEvent<HTMLElement>){
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key as 'ArrowLeft'];if(disabled||!delta)return;
    event.preventDefault();const step=Math.max(1,Math.round(Math.min(width,height)*(event.altKey?.002:.01)));
    onChange(event.shiftKey?resizeBox(box,delta[0]?delta[0]>0?'e':'w':delta[1]>0?'s':'n',delta[0]*step,delta[1]*step,width,height,ratio):moveBox(box,delta[0]*step,delta[1]*step,width,height));
  }
  const percent=(value:number,total:number)=>value/total*100+'%';
  return <div ref={stage} className="crop-stage" style={{aspectRatio:`${width}/${height}`,width:`min(100%, ${Math.round(460*width/height)}px)`}}>
    <canvas ref={canvas} aria-hidden/>
    <div className="crop-dim" aria-hidden><span className={'crop-hole is-'+shape} style={{left:percent(box.x,width),top:percent(box.y,height),width:percent(box.width,width),height:percent(box.height,height)}}/></div>
    <div className={'crop-box is-'+shape} role="group" tabIndex={disabled?-1:0} aria-label={`${label}. ${box.width} by ${box.height} pixels. Arrow keys move it, Shift with arrow keys resizes it.`}
      style={{left:percent(box.x,width),top:percent(box.y,height),width:percent(box.width,width),height:percent(box.height,height)}}
      onPointerDown={event=>begin(event,'move')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={keys}>
      <span className="crop-grid" aria-hidden/>
      {HANDLES.map(handle=><span key={handle} className={'crop-handle crop-handle-'+handle} aria-hidden onPointerDown={event=>begin(event,handle)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}/>)}
    </div>
  </div>;
}
