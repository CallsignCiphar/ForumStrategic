import 'server-only';
import sharp from 'sharp';
import type {CoverageData} from '@psf/contracts';
import {coveragePreviewSvg} from './coverage-preview';
import {api, ApiRequestError} from './api';

export type PosterWidth = 480 | 640 | 800;
const previews = new Map<PosterWidth, {svg: string; bytes: Promise<Buffer>}>();

/** One entry per width. A change to the published markers or artwork invalidates it. */
export async function coveragePosterBytes(data: CoverageData, width: PosterWidth) {
  const svg = coveragePreviewSvg(data);
  let entry = previews.get(width);
  if (entry?.svg !== svg) {
    const bytes = sharp(Buffer.from(svg)).flatten({background: '#060b16'}).resize(width, width)
      .avif({quality: 48, effort: 3}).toBuffer();
    entry = {svg, bytes};
    previews.set(width, entry);
  }
  try {
    return await entry.bytes;
  } catch (error) {
    if (previews.get(width) === entry) previews.delete(width);
    throw error;
  }
}

export async function coveragePosterResponse(request: Request, format: 'avif' | 'svg') {
  const params = new URL(request.url).searchParams;
  const query: Record<string, string> = {};
  for (const key of ['range','types','topic','subtopic','region','country','from','to']) {
    const value = params.get(key);
    if (value !== null) query[key] = value;
  }
  const headers = {'X-Content-Type-Options':'nosniff', 'Cache-Control':'no-store'};
  try {
    let data = await api.coverage(query);
    if (params.has('layers')) {
      const layers = new Set(params.get('layers')!.split(','));
      const settings = {...data.config.settings, coverageOn: layers.has('coverage'), statusOn: layers.has('status'), bordersOn: layers.has('borders')};
      data = {...data, config: {...data.config, settings}};
    }
    if (format === 'svg') {
      const cache = params.size === 0 ? 'public, max-age=300' : 'no-store';
      return new Response(coveragePreviewSvg(data), {headers:{...headers, 'Cache-Control':cache, 'Content-Type':'image/svg+xml; charset=utf-8'}});
    }
    const size = params.get('size');
    const bytes = await coveragePosterBytes(data, size === '800' ? 800 : size === '640' ? 640 : 480);
    return new Response(new Uint8Array(bytes), {headers:{...headers, 'Content-Type':'image/avif'}});
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 400) return new Response('Invalid coverage filters', {status:400, headers});
    throw error;
  }
}
