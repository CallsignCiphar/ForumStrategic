"use client";
export default function ErrorPage({retry}:{retry:()=>void}){return <section className="workspace-panel"><h1>We couldn’t load this page</h1><p>Your work has not been changed. Try loading the page again.</p><button className="btn btn-primary" onClick={retry}>Try again</button></section>;}
