import {permanentRedirect} from 'next/navigation';
/** Supplied navigation alias; the canonical invitation screen retains its permission checks. */
export default function InviteAlias(){permanentRedirect('/admin/users/new');}
