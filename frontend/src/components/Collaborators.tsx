import {publishedCollaborators} from '@/lib/cms-public';
import {StaticImage} from './StaticImage';
import {CollaboratorLogo} from './CollaboratorLogo';

export async function Collaborators({title, eyebrow}: {title?: string; eyebrow?: string}) {
  const data = await publishedCollaborators();
  if (!data?.items.length) return null;
  const heading = title || data.title;

  return (
    <section className="container-site mt-14 sm:mt-20" aria-label={heading}>
      <div className="mb-6">
        {eyebrow && <p className="eyebrow text-brand-600">{eyebrow}</p>}
        <h2 className="mt-2 font-serif text-[28px] sm:text-[34px] font-semibold leading-normal">{heading}</h2>
      </div>
      <ul role="list" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {data.items.map((item, index) => (
          <li key={item.href + ':' + index} className="min-w-0">
            <a href={item.href} target="_blank" rel="noopener noreferrer" className="group card card-hover h-full p-4 flex flex-col items-center gap-3 text-center">
              <CollaboratorLogo width={item.asset.width} height={item.asset.height} frame={item.logo?.frame}>
                <StaticImage src={item.asset.url} fill alt="" sizes="(max-width:639px) 42vw, 200px" unoptimized={item.asset.url.split('?')[0].endsWith('.svg')} className="object-contain grayscale group-hover:grayscale-0 group-focus-visible:grayscale-0 transition"/>
              </CollaboratorLogo>
              <span className="text-[13px] font-semibold text-ink-700 group-hover:text-brand-800 leading-snug [overflow-wrap:anywhere]">{item.name}<span className="sr-only"> (opens in a new tab)</span></span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
