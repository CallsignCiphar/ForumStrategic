import {api} from '@/server/route';
import {exportActivity} from '@/server/activity-log';
export const GET=api(exportActivity);
