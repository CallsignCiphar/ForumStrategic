import {rssFeed} from '@/lib/discovery';
export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{topic:string}>}){const {topic}=await params;if(!/^[a-z0-9-]+\.xml$/.test(topic))return new Response('Not found',{status:404});return rssFeed(topic.slice(0,-4),'/rss/'+topic);}
