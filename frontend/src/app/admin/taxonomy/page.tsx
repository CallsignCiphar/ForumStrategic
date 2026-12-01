import {redirect} from 'next/navigation';

type Query = Record<string, string | string[] | undefined>;

export default async function TaxonomyPage({searchParams}: {searchParams: Promise<Query>}) {
  const {tab, ...filters} = await searchParams;
  const section = tab === 'gallery' ? 'gallery-categories' : 'topics';
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) value.forEach(item => query.append(key, item));
    else if (value !== undefined) query.append(key, value);
  }
  redirect('/admin/taxonomy/' + section + (query.size ? '?' + query : ''));
}
