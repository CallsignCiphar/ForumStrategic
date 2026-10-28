import type {PublicNavigationSummary} from '@psf/contracts';
import {currentPublicArticles} from './public-visibility';
import {featuredContent} from './featured';
import {toSummary} from '@/lib/content';

import {navigationSummary} from '../../../shared/public-navigation';

export async function publicNavigation(includeRecent=false):Promise<PublicNavigationSummary>{
 const articles=await currentPublicArticles();
 const keys=[...new Set(articles.map(a=>'topic_featured:'+a.topic.slug))];
 const featured=keys.length?await featuredContent(keys):{slots:{}};
 return navigationSummary(articles.map(toSummary),featured.slots,includeRecent);
}
