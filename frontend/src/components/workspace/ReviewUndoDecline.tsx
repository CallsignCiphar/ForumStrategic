"use client";
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {accountApi} from '@/lib/auth-client';
import {btn} from '@/components/ui';

export function ReviewUndoDecline({id,title}:{id:string;title:string}) {
  const router=useRouter();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function undo() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await accountApi('/reviews/'+id,'POST',{action:'undo_decline'});
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return <div className="max-w-full lg:max-w-60">
    <button type="button" className={btn('secondary','md','rounded-full')} disabled={busy} onClick={()=>void undo()}>{busy?'Restoring…':'Undo decline'}<span className="sr-only"> for {title}</span></button>
    {error&&<p className="mt-2 text-sm text-danger-700" role="alert">{error}</p>}
  </div>;
}
