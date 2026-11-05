"""Deterministic display geometry. Requires Shapely2.1.2; never a runtime dependency.
Input: JSON {countries,borders} from world-atlas2.0.2 countries110m via topojson-client.
Pakistan coverage/native strokes/LoC dots are the pinned owner-approved source.
Only intersecting neighbour fills are cut; native LoC and frontier gaps remain separate.
"""
import json,sys,hashlib
from pathlib import Path
from shapely.geometry import shape,mapping,Polygon,MultiPolygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union,linemerge
ROOT=Path(__file__).resolve().parents[2]
source=ROOT/'brand/maps'
raw=json.loads(Path(sys.argv[1]).read_text())
fc=json.loads((source/'pakistan-official-2020.geojson').read_text())
original_coverage=unary_union([shape(f['geometry']) for f in fc['features']])
coverage=original_coverage.simplify(.006,preserve_topology=True)
assert coverage.is_valid and not coverage.is_empty
assert len(coverage.geoms)==len(original_coverage.geoms)
# d3-geo uses clockwise exterior rings for polygons smaller than a hemisphere.
def clockwise(g):
 if isinstance(g,Polygon):return orient(g,sign=-1)
 if isinstance(g,MultiPolygon):return MultiPolygon([orient(p,sign=-1) for p in g.geoms])
 return g
changed=[];countries=[]
for row in raw['countries']:
 g=shape(row['geometry'])
 if row['code']=='PK':continue
 if g.intersects(coverage):
  cut=g.difference(coverage)
  assert cut.is_valid and not cut.is_empty
  row={**row,'geometry':mapping(clockwise(cut))};changed.append(row['code'])
 countries.append(row)
countries.append({'code':'PK','name':'Pakistan','geometry':mapping(clockwise(coverage))})
# Remove the old administrative boundaries near the official coverage. Do not
# stroke the closed coverage polygon: the primary source leaves frontier gaps.
borders=shape(raw['borders']).difference(coverage.buffer(.015))
native_source=json.loads((source/'official-boundaries.geojson').read_text())
# Weld only floating-point endpoint noise (<0.12m). Genuine source gaps remain.
native_source['coordinates']=[[[round(x,6),round(y,6)] for x,y in line] for line in native_source['coordinates']]
native=linemerge(shape(native_source)).simplify(.004,preserve_topology=True)
assert not native.is_empty
hashes={name:hashlib.sha256((source/name).read_bytes()).hexdigest() for name in ['pakistan-official-2020.geojson','official-boundaries.geojson','official-loc-dots.json']}
out={'schemaVersion':1,'source':'Survey of Pakistan political map,5th edition2020 (Pakistan depiction); Natural Earth110m elsewhere','sourceHashes':hashes,'displayDerivation':{'coverageToleranceDegrees':.006,'nativeStrokeToleranceDegrees':.004,'nativeEndpointWeldDecimalPlaces':6,'coverageSymmetricDifferenceSquareDegrees':coverage.symmetric_difference(original_coverage).area,'sourceComponentCount':len(original_coverage.geoms)},'neighbourFillsClipped':changed,'countries':countries,'borders':mapping(borders),'official':{'coverage':mapping(clockwise(coverage)),'outline':mapping(native),'lineOfControl':{'type':'MultiPoint','coordinates':json.loads((source/'official-loc-dots.json').read_text())},'undefinedFrontier':'Native source stroke gaps are retained; never stroke the closed coverage boundary.'}}
(ROOT/'shared/data/world-cartography.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
print(json.dumps({'countries':len(countries),'neighboursClipped':changed,'coverageAreaSquareDegrees':coverage.area,'sourceHashes':hashes,'outputBytes':(ROOT/'shared/data/world-cartography.json').stat().st_size}))
