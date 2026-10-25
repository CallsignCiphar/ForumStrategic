import {ok} from '@/server/http';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {reviewList} from '@/server/review-list';
export const GET=api(async req=>ok(await reviewList(await requireUser(req,'review.perform'),new URL(req.url).searchParams)));
