import {Inter,Source_Serif_4} from "next/font/google";
export const serif=Source_Serif_4({subsets:["latin"],variable:"--font-psf-serif",display:"swap"});
export const serifItalic=Source_Serif_4({subsets:["latin"],variable:"--font-psf-serif-italic",display:"swap",style:"italic",weight:"400",preload:false});
export const sans=Inter({subsets:["latin"],variable:"--font-psf-sans",display:"swap",preload:true});
export const fontVariables=`${serif.variable} ${serifItalic.variable} ${sans.variable}`;
