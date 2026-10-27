import {rssFeed} from '@/lib/discovery';
export const dynamic='force-dynamic';
export const GET=()=>rssFeed(undefined,'/feed.xml');
