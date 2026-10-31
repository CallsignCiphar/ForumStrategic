import type {LaunchConfiguration} from '../../../shared/launch';
import {StaticImage} from './StaticImage';
import {ComingSoonMotion} from './ComingSoonMotion';
import './coming-soon-announcement.css';

export function ComingSoon({launch}:{launch:LaunchConfiguration}){
 return <section id="launch-announcement" className="prelaunch-announcement" data-motion="paused" aria-labelledby="launch-title">
  <div className="bg" aria-hidden="true">
   <div className="bg-contour"><img src="/brand/prelaunch/contours.svg" alt="" width={160} height={100}/></div>
   <div className="bg-map">
    <img src="/brand/prelaunch/map-static.svg" alt="" width={1600} height={694}/>
    {['d0','d1','d2'].map(group=><img key={group} className={group} src={'/brand/prelaunch/map-'+group+'.svg'} alt="" width={1600} height={694}/>)}
    <svg viewBox="0 48 1600 694"><g transform="translate(1207.9 276.2)"><circle className="pk-r pk-r1" r="9"/><circle className="pk-r pk-r2" r="9"/><circle className="pk-c" r="3.6"/></g></svg>
   </div>
  </div>
  <div className="prelaunch-layout">
   <div className="stage">
    <div className="wordmark reveal" style={{animationDelay:'.05s'}}><span className="bar"/><span className="wm-text">Pakistan Strategic Forum</span><span className="bar"/></div>
    <div className="emblem-stage reveal" style={{animationDelay:'.18s'}}>
     <div className="sweep" aria-hidden="true"/><div className="dial" aria-hidden="true"/><div className="ring" aria-hidden="true"/><div className="ring r2" aria-hidden="true"/><div className="ring r3" aria-hidden="true"/>
     <div className="plaque"><StaticImage src="/brand/prelaunch/crest.png" width={388} height={385} sizes="(max-width:560px) 180px, 240px" alt="Pakistan Strategic Forum crest" preload/></div>
    </div>
    <h1 id="launch-title" className="headline reveal" style={{animationDelay:'.32s'}}>{launch.title}</h1>
    <p className="lede reveal" style={{animationDelay:'.46s'}}>{launch.message}</p>
    <p className="motto reveal" style={{animationDelay:'.58s'}}>Built for deeper thinking. Designed for greater impact.</p>
    <p className="soon reveal" style={{animationDelay:'.7s'}}><span className="soon-name">Pakistan Strategic Forum</span><span className="soon-line"><span className="soon-text">Coming Soon<span className="ell" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></span></span></p>
   </div>
   <div className="banner">
    <img className="urdu reveal" style={{animationDelay:'.7s'}} lang="ur" src="/brand/prelaunch/urdu-wordmark.png" alt="تنظیم برائے حکمت عملی پاکستان" width={771} height={68}/>
    <ul className="domains" role="list" aria-label="Domains covered">
     <li className="reveal" style={{animationDelay:'.84s'}}><img src="/brand/prelaunch/land.png" alt="Land" width={98} height={99} style={{height:'calc(var(--u) * 1)'}}/></li>
     <li className="reveal" style={{animationDelay:'.92s'}}><img src="/brand/prelaunch/sea.png" alt="Sea" width={62} height={95} style={{height:'calc(var(--u) * .96)'}}/></li>
     <li className="reveal" style={{animationDelay:'1s'}}><img src="/brand/prelaunch/air.png" alt="Air" width={195} height={71} style={{height:'calc(var(--u) * .72)'}}/></li>
     <li className="reveal" style={{animationDelay:'1.08s'}}><img src="/brand/prelaunch/cyber.svg" alt="Cyber" width={120} height={100} style={{height:'calc(var(--u) * .98)'}}/></li>
     <li className="reveal" style={{animationDelay:'1.16s'}}><img src="/brand/prelaunch/global-affairs.png" alt="Global affairs" width={97} height={95} style={{height:'calc(var(--u) * .96)'}}/></li>
     <li className="reveal" style={{animationDelay:'1.24s'}}><img src="/brand/prelaunch/research.png" alt="Research" width={83} height={63} style={{height:'calc(var(--u) * .64)'}}/></li>
    </ul>
   </div>
  </div>
  <ComingSoonMotion/>
 </section>;
}
