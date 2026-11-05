import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),require=createRequire(path.join(root,'frontend/package.json'));
const {geoEquirectangular,geoPath,geoArea}=await import(path.join(root,'frontend/node_modules/d3-geo/src/index.js'));
const data=JSON.parse(fs.readFileSync(path.join(root,'shared/data/world-cartography.json'),'utf8')),projection=geoEquirectangular().scale(800/(2*Math.PI)).translate([400,200]),gp=geoPath(projection).digits(1);
const pk=data.countries.find(country=>country.code==='PK');if(geoArea(pk.geometry)>1||geoArea(pk.geometry)<.01)throw Error('Invalid official polygon orientation/coverage');
const output={source:data.source,sourceHashes:data.sourceHashes,width:800,height:400,countries:data.countries.map(country=>({code:country.code,name:country.name,path:gp(country.geometry)||''})),borders:gp(data.borders)||'',official:{outline:gp(data.official.outline)||'',lineOfControl:geoPath(projection).digits(1).pointRadius(.35)(data.official.lineOfControl)||''}};
fs.writeFileSync(path.join(root,'shared/data/analytics-world-map.json'),JSON.stringify(output)+'\n');console.log(JSON.stringify({countries:output.countries.length,pakistanSteradians:geoArea(pk.geometry),bytes:JSON.stringify(output).length}));
