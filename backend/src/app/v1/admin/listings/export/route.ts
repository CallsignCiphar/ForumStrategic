import {api} from '@/server/route';
import {body} from '@/server/http';
import {ListingExport,exportListing} from '@/server/listing-export';
export const POST=api(async req=>exportListing(req,await body(req,ListingExport,16000)));
