import {z} from 'zod';
import {IMAGE_RULES,isImageKind,type ImageKind} from '../../../shared/image-rules';
import {bad} from './http';
import {readUpload} from './private-files';
import {prepareImage,parseImageEdits} from './image-processing';
export const ImageMetadata=z.object({alt:z.string().trim().min(3,'Describe the image with at least 3 characters.').max(300),caption:z.string().trim().max(500).default(''),credit:z.string().trim().min(2,'Add the photographer, creator or source credit.').max(200)});
const ContributorImageMetadata=ImageMetadata.extend({
 caption:z.string().trim().min(1,'Add a caption.').max(500),
 credit:z.string().trim().max(200).refine(value=>!value||value.length>=2,'Use at least two characters when adding an image credit.'),
});
/** Bounded before multipart parsing, independent of a client Content-Length. */
export async function imageUpload(req:Request,kinds:readonly ImageKind[],defaultKind?:ImageKind,options:{contributorMetadata?:boolean}={}){
 const max=Math.max(...kinds.map(k=>IMAGE_RULES[k].maxBytes)),bytes=await readUpload(req,max+100_000);
 const form=await new Request('http://upload.internal',{method:'POST',headers:{'content-type':req.headers.get('content-type')||''},body:bytes}).formData().catch(()=>null),file=form?.get('file'),kind=form?.get('kind')||defaultKind;
 if(!(file instanceof File)||!form)throw bad('Choose an image.','file');
 if(typeof kind!=='string'||!isImageKind(kind)||!kinds.includes(kind))throw bad('Choose a supported image field.','kind');
 const metadata=options.contributorMetadata?ContributorImageMetadata:ImageMetadata;
 const meta=metadata.parse({alt:form.get('alt'),caption:form.get('caption')||'',credit:form.get('credit')||''});
 const prepared=await prepareImage(file,kind,parseImageEdits(form.get('edits')));
 const uploadId=form.get('uploadId')?z.uuid().parse(form.get('uploadId')):undefined;
 return{file,kind,meta,prepared,form,uploadId};
}
