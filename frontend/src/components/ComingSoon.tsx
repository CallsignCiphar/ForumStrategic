import type {LaunchConfiguration} from '../../../shared/launch';
import './prelaunch.css';
export function ComingSoon({launch}:{launch:LaunchConfiguration}){
  return <><section className="prelaunch-hero" aria-labelledby="launch-title"><p className="prelaunch-eyebrow"><span aria-hidden="true"/>Coming soon</p><h1 id="launch-title">{launch.title}</h1><p className="prelaunch-message">{launch.message}</p><a className="btn btn-primary prelaunch-follow" href="https://www.youtube.com/@pakistanstrategicforum" target="_blank" rel="noopener noreferrer">Follow PSF on YouTube <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a></section><section className="prelaunch-focus" aria-label="Our focus"><p>Defence &amp; security</p><p>Geopolitics</p><p>Research &amp; analysis</p></section></>;
}
