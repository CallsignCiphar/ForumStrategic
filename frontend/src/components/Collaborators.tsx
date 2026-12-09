import {publishedCollaborators} from '@/lib/cms-public';
import {CollaboratorStrip} from './CollaboratorStrip';

export async function Collaborators({title, eyebrow}: {title?: string; eyebrow?: string}) {
  const data = await publishedCollaborators();
  if (!data?.items.length) return null;
  const heading = title || data.title;

  return (
    <section className="collab-section container-site mt-14 sm:mt-20" aria-label={heading}>
      <div className="collab-head">
        {eyebrow && <p className="eyebrow text-brand-600">{eyebrow}</p>}
        <h2 className="font-serif text-[24px] sm:text-[28px] font-semibold leading-normal">{heading}</h2>
      </div>
      <CollaboratorStrip items={data.items.map(item => ({href: item.href, name: item.name, src: item.asset.url, width: item.asset.width, height: item.asset.height}))}/>
    </section>
  );
}
