import Link from 'next/link';
import {headers} from 'next/headers';
import {AuthFrame} from '@/components/auth/AuthFrame';
import {JoinChooser} from '@/components/auth/JoinChooser';
import {Info} from 'lucide-react';
import {sectionImage} from '@/lib/cms-public';
import {publicPlatformConfig} from '@/lib/platform-config';
export const metadata={title:'Contribute to PSF',robots:{index:false,follow:false}};
export default async function Join(){const [configuration,image]=await Promise.all([publicPlatformConfig(await headers()),sectionImage('join.aside')]);const research=configuration.modules.research.enabled;return <AuthFrame wide kind="join" panel={false}><h1 className="font-serif text-[32px] sm:text-[36px] font-semibold">Contribute to PSF</h1><p className="mt-3 mb-7 text-ink-600">Share your expertise, your perspective or your photographs.</p><JoinChooser research={research} image={image}/><p className="join-invitation-note"><Info size={20} aria-hidden/><span>{research?'Reviewers and Pakistan Strategic Forum Experts':'Pakistan Strategic Forum Experts'} are invited by our team and cannot sign up here.</span></p><p className="auth-link-note">Already have an account? <Link href="/sign-in">Sign in</Link></p></AuthFrame>;}
