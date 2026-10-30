import type {LaunchConfiguration} from '../../../shared/launch';
import {ComingSoonFilm} from './ComingSoonFilm';
import './prelaunch.css';

export function ComingSoon({launch}:{launch:LaunchConfiguration}){
  return <section className="prelaunch-film" aria-labelledby="launch-title">
    <div className="sr-only"><h1 id="launch-title">{launch.title}</h1><p>{launch.message}</p><p id="launch-film-description">Silent launch film. A new era of strategic thinking in Pakistan. Pakistan Strategic Forum is evolving into a smarter, more connected platform for serious strategic work. Bringing insights, analysis, and collaboration together in one place. Built for deeper thinking. Designed for greater impact. Pakistan Strategic Forum. Coming soon.</p></div>
    <ComingSoonFilm/>
  </section>;
}
