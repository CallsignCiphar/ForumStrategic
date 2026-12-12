/** Lets a record dialog open straight from a list's three-dot menu instead of its detail-page panel. */
export type RowDialog={trigger:HTMLElement|null;onClose:()=>void;onDone:(message:string)=>void};
