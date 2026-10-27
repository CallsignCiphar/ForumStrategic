// Account entry and token flows remain outside search after public indexing is approved.
export const metadata={robots:{index:false,follow:false}};
export default function AuthLayout({children}:{children:React.ReactNode}) {return <><a className="skip-link" href="#main">Skip to main content</a><main id="main" tabIndex={-1}>{children}</main></>;}
