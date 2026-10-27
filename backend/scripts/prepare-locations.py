from pathlib import Path
import json,zipfile,datetime,hashlib,shutil,sys,gzip
r=Path(__file__).resolve().parents[2];src=Path(sys.argv[1]);out=r/'backend/data/geography';out.mkdir(parents=True,exist_ok=True)
def region(c):
 if c['cca2']=='IR':return 'middle-east'
 if c['cca2']=='MX':return 'latin-america'
 return {'Southern Asia':'south-asia','Western Asia':'middle-east','Central Asia':'central-asia','Eastern Asia':'east-asia','South-Eastern Asia':'southeast-asia','Northern America':'north-america','North America':'north-america','Central America':'latin-america','Caribbean':'latin-america','South America':'latin-america'}.get(c['subregion']) or {'Europe':'europe','Africa':'africa','Oceania':'oceania'}.get(c['region'])
def divisions(filename):
 return {c[0]:c[1] for line in (src/filename).read_text().splitlines() if len(c:=line.split('\t'))>=2}
admin1=divisions('admin1CodesASCII.txt');admin2=divisions('admin2Codes.txt')
countries={};rows={};excluded=[]
for c in json.loads((src/'countries.json').read_text()):
 reg=region(c)
 if not reg:excluded.append(c['name']['common']);continue
 lat,lon=c['latlng'];code=c['cca2'];name=c['name']['common'];countries[code]=(name,reg)
 rows['country-'+code.lower()]={'id':'country-'+code.lower(),'name':name,'region':reg,'countryCode':code,'countryName':name,'administrativeArea':None,'district':None,'population':0,'lon':lon,'lat':lat}
for filename,entry in [('cities15000.zip','cities15000.txt'),('PK.zip','PK.txt')]:
 with zipfile.ZipFile(src/filename) as z:
  for line in z.read(entry).decode('utf8').splitlines():
   c=line.split('\t')
   if len(c)<19 or c[6]!='P' or c[8] not in countries:continue
   if filename=='PK.zip' and c[7] in ['PPLH','PPLQ','PPLW']:continue
   name,reg=countries[c[8]];key='geonames-'+c[0]
   rows[key]={'id':key,'name':c[1],'region':reg,'countryCode':c[8],'countryName':name,'administrativeArea':admin1.get(c[8]+'.'+c[10]),'district':admin2.get(c[8]+'.'+c[10]+'.'+c[11]),'population':int(c[14] or 0),'lon':float(c[5]),'lat':float(c[4])}
dataset=sorted(rows.values(),key=lambda v:v['id']);payload=json.dumps(dataset,ensure_ascii=False,separators=(',',':'))+'\n';(out/'locations.json.gz').write_bytes(gzip.compress(payload.encode(),mtime=0))
sources=json.loads((src/'sources.json').read_text());receipt={'preparedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'countries':len(countries),'cities':len(dataset)-len(countries),'pakistanPlaces':sum(x['countryCode']=='PK' and x['id'].startswith('geonames-') for x in dataset),'excludedUnmappedCountries':excluded,'datasetSha256':hashlib.sha256(payload.encode()).hexdigest(),'sources':sources};(out/'sources.json').write_text(json.dumps(receipt,indent=2)+'\n')
shutil.copyfile(src/'countries-LICENSE.txt',out/'ODbL.txt');shutil.copyfile(src/'geonames-readme.txt',out/'GeoNames-readme.txt')
(out/'README.md').write_text('''# PSF location dataset

Country names, ISO codes and coordinates: [mledoze/countries](https://github.com/mledoze/countries), Open Database License (ODbL). City/place coordinates and names: [GeoNames](https://www.geonames.org/), CC BY 4.0. Original notices and acquisition hashes are alongside this file. The derived geography dataset is available under ODbL with GeoNames attribution; this licence applies to the geography data, not PSF articles or private account records.

Includes countries mapped to the ten PSF analytical regions; GeoNames cities15000 (cities over 15,000 plus capitals); and current populated places in the Pakistan extract, excluding historical, abandoned and destroyed settlement records. Country-wide entries use the country dataset coordinates. Iran is assigned to Middle East and Mexico to Latin America and the Caribbean; other regional mappings follow the source subregion/continent. Antarctica-related entries with no matching PSF analytical region are listed in sources.json. Search results use population to distinguish the principal city from smaller places with the same name, and display province and district names from the GeoNames administrative-code files. Names and administrative assignment follow the source; no custom sovereignty claims have been added. The disputed-area grouping remains an owner decision.

This is a reproducible input for `src/db/import-locations.ts`. Imports are additive/upserting only and never delete a referenced location. Application code does not edit the standard dataset. The public download endpoint exposes only these geographic records and their source notice.
''')
print(json.dumps({k:v for k,v in receipt.items() if k!='sources'},indent=2))
