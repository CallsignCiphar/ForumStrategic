import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {topicCoverWidth} from '../../../shared/topic-cover';

const images = new Map<string, Promise<Buffer | null>>();
let encoding = 0;

/** Called after checking publication visibility. Cache keys change with the original bytes. */
export async function archiveTopicCover(bytes: Buffer, requestedWidth: string | null) {
  const width = topicCoverWidth(requestedWidth);
  if (!width || bytes.length > 8 * 1024 * 1024) return null;
  const key = width + ':' + createHash('sha256').update(bytes).digest('hex');
  const hit = images.get(key);
  if (hit) return hit;
  if (encoding >= 2) return null;
  encoding++;
  const output = sharp(bytes, {limitInputPixels:32_000_000}).rotate()
    .resize({width, height:1536, fit:'inside', withoutEnlargement:true})
    .avif({quality:37, effort:1, chromaSubsampling:'4:2:0'}).toBuffer()
    .then(buffer => buffer.length < bytes.length && buffer.length <= 512 * 1024 ? buffer : null)
    .catch(() => null).finally(() => { encoding--; });
  if (images.size >= 32) images.delete(images.keys().next().value!);
  images.set(key, output);
  return output;
}
