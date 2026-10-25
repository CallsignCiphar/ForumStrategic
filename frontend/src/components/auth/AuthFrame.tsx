import {publicationBrand} from '@/lib/page-content';
import Image from "next/image";
import Link from "next/link";
import "@/styles/auth.css";
export async function AuthFrame({children,wide=false,panel=true}:{children:React.ReactNode;wide?:boolean;panel?:boolean}){
 const brand=await publicationBrand();
 return <div className="auth-page"><div className="auth-site-brand"><Link href="/" aria-label={brand.name+", home"}><Image src={brand.logo} alt="" width={48} height={48}/><span>{brand.name==='Pakistan Strategic Forum'?<><span>Pakistan</span><span>Strategic Forum</span></>:<span>{brand.name}</span>}</span></Link></div>{panel?<section className={"auth-panel"+(wide?" auth-wide":"")}>{children}</section>:children}<p className="auth-copyright">© 2019–{new Date().getFullYear()} {brand.name}. All rights reserved.</p></div>;
}
