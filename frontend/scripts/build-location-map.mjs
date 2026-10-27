// Derive a border-free reference map from the existing world-atlas dataset.
// Country labels and disputed boundaries remain governed by the editorial location catalogue.
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const require=createRequire(new URL('../package.json',import.meta.url));
const {geoEquirectangular,geoPath}=await import(require.resolve('d3-geo'));
const {feature}=await import(require.resolve('topojson-client'));
const world=JSON.parse(await readFile(require.resolve('world-atlas/land-110m.json'),'utf8'));
const shape=geoPath(geoEquirectangular().scale(720/(2*Math.PI)).translate([360,180])).digits(1)(feature(world,world.objects.land));
const target=new URL('../public/assets/location-reference.svg',import.meta.url);await mkdir(new URL('../public/assets/',import.meta.url),{recursive:true});
await writeFile(target,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360"><rect width="720" height="360" fill="#F4F5EE"/><path d="${shape}" fill="#D6E1D3" stroke="#A9BBA5" stroke-width=".6"/></svg>\n`);
