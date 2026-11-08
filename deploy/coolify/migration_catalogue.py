"""Exact catalogue semantics for the reviewed November migration, never arbitrary masking."""
import hashlib,json
TABLES=('platform_roles','taxonomy_categories','taxonomy_aliases')
def require(value):
    if not value:raise ValueError('migration_catalogue_invalid')
def digest(value):return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
def inventory(rows):
    require(isinstance(rows,dict) and set(rows)==set(TABLES))
    for values in rows.values():require(isinstance(values,list) and len(values)<=10000 and all(isinstance(r,dict) for r in values))
    for table,key in [('platform_roles','id'),('taxonomy_categories','id'),('taxonomy_aliases','path'),('platform_roles','key')]:
        values=[r.get(key) for r in rows[table]];require(all(isinstance(v,str) and 0<len(v)<=500 for v in values) and len(set(values))==len(values))
def identities(rows):
    inventory(rows);return {'roles':sorted(r['id'] for r in rows['platform_roles']),'categories':sorted(r['id'] for r in rows['taxonomy_categories']),'aliases':sorted(r['path'] for r in rows['taxonomy_aliases'])}
def catalogue_digest(rows,original):
    inventory(rows);require(isinstance(original,dict) and set(original)=={'roles','categories','aliases'})
    for values in original.values():require(isinstance(values,list) and len(values)<=10000 and all(isinstance(v,str) and 0<len(v)<=500 for v in values) and len(set(values))==len(values))
    current=identities(rows);require(all(set(original[k])<=set(current[k]) for k in original))
    categories={r['id']:r for r in rows['taxonomy_categories']};old_roles=set(original['roles']);old_categories=set(original['categories']);old_aliases=set(original['aliases'])
    for field in ('parent_id','merged_into_id'):
        def visit(identifier,path):
            require(len(path)<64 and identifier not in path and identifier in categories)
            target=categories[identifier].get(field)
            if target is not None:visit(target,path|{identifier})
        for identifier in categories:visit(identifier,set())
    resolved={}
    def category(identifier):
        if identifier is None:return None
        require(identifier in categories)
        if identifier in old_categories:return identifier
        if identifier not in resolved:
            row=categories[identifier];require(isinstance(row.get('kind'),str) and isinstance(row.get('slug'),str))
            resolved[identifier]={'newCategory':[row['kind'],category(row.get('parent_id')),row['slug']]}
        return resolved[identifier]
    normalized={t:[] for t in TABLES}
    for r in rows['platform_roles']:
        value={k:v for k,v in r.items() if k!='updated_at' and not(k=='created_at' and r['id'] not in old_roles)}
        if r['id'] not in old_roles:value['id']={'newRole':r['key']}
        normalized['platform_roles'].append(value)
    for r in rows['taxonomy_categories']:
        value={k:v for k,v in r.items() if k!='updated_at' and not(k=='created_at' and r['id'] not in old_categories)}
        for key in ('id','parent_id','merged_into_id'):
            if key in value:value[key]=category(r.get(key))
        normalized['taxonomy_categories'].append(value)
    for r in rows['taxonomy_aliases']:
        value={k:v for k,v in r.items() if not(k=='created_at' and r['path'] not in old_aliases)};value['category_id']=category(r.get('category_id'));normalized['taxonomy_aliases'].append(value)
    return digest({t:sorted(values,key=lambda r:json.dumps(r,sort_keys=True,separators=(',',':'),ensure_ascii=False)) for t,values in normalized.items()})
