import {taxonomySnapshot,type TaxonomyReader} from './taxonomy';
import {LEGACY_ARTICLE_LABELS,RESERVED_PUBLICATION_TYPES,reservedLabel} from '../../../shared/editorial-labels';
import {bad} from './http';
/** Names never grant a permission family. Old unchanged labels remain readable/editable. */
export async function validateArticleLabel(type:string,reader:TaxonomyReader,previous?:string,allowLegacy=false){
 if((RESERVED_PUBLICATION_TYPES as readonly string[]).includes(type))return;
 if(reservedLabel(type))throw bad('Use the correct report or research submission type.','type');
 if(previous===type)return;
 if(allowLegacy&&(LEGACY_ARTICLE_LABELS as readonly string[]).includes(type))return;
 const t=await taxonomySnapshot(reader),label=t.label(type),prior=previous?t.label(previous):undefined;if(label&&prior?.id===label.id)return;if(!label||!t.enabled(label))throw bad('Choose an active content label.','type');
}
