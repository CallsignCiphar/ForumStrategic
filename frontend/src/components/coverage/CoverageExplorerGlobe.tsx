"use client";

import {useEffect, useState, type ComponentProps} from 'react';
import type {CoverageGlobe} from './CoverageGlobe';
import type {GlobeShapes} from '@/lib/world-map';
import {coveragePosterUrls} from '@/lib/coverage';

type ReadyGlobe = {Globe: typeof CoverageGlobe; shapes: GlobeShapes};
type Props = Omit<ComponentProps<typeof CoverageGlobe>, 'shapes'> & {initialPoster?: string};

export function CoverageExplorerGlobe({initialPoster, ...props}: Props) {
  const [ready, setReady] = useState<ReadyGlobe>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const shapes = fetch('/global-watch/shapes.json?v=official-2020', {signal: controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error('Globe shapes unavailable');
        return await response.json() as GlobeShapes;
      });
    Promise.all([import('./CoverageGlobe'), shapes]).then(([module, shapes]) => {
      if (!controller.signal.aborted) setReady({Globe: module.CoverageGlobe, shapes});
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [attempt]);

  if (ready) return <ready.Globe {...props} shapes={ready.shapes}/>;
  const poster = coveragePosterUrls(props.data.filters, props.layers);
  const settings = props.data.config.settings;
  const defaultLayers = !props.layers || (props.layers.coverage === settings.coverageOn &&
    props.layers.status === settings.statusOn && props.layers.borders === settings.bordersOn);
  return (
    <div className="coverage-globe-fallback">
      <picture>
        <source type="image/avif" sizes={poster.sizes} srcSet={(defaultLayers && initialPoster) || poster.srcSet}/>
        <img src={poster.svg} fetchPriority="high" decoding="async" width={480} height={480}
          alt="Static globe. Coverage is also available in the location list."/>
      </picture>
      {failed ? <p role="status">The interactive globe could not load.{' '}
        <button type="button" className="underline" onClick={() => {setFailed(false); setAttempt(n => n + 1);}}>Try again</button>
      </p> : <p role="status">Loading the interactive globe…</p>}
    </div>
  );
}
