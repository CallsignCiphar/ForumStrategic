import Image from 'next/image';
import Link from 'next/link';
import './prelaunch.css';
export function PrelaunchShell({children,name='Pakistan Strategic Forum',film=false}:{children:React.ReactNode;name?:string;film?:boolean}){
  return <div className={film?"prelaunch-shell prelaunch-film-shell":"prelaunch-shell"}><a className="skip-link" href="#main">Skip to main content</a>{!film&&<header className="prelaunch-header"><Link href="/" className="prelaunch-brand"><Image src="/brand/psf-emblem-300.png" width={60} height={60} alt="" priority/><span>{name}</span></Link><span className="prelaunch-label">A new chapter</span></header>}<main id="main" tabIndex={-1}>{children}</main><footer className="prelaunch-footer"><p>© {new Date().getFullYear()} {name}</p><nav aria-label="Essential links"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link><Link href="/sign-in">Staff sign in</Link></nav></footer></div>;
}
