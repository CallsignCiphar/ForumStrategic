export default function AuthLayout({children}:{children:React.ReactNode}) {return <><a className="skip-link" href="#main">Skip to main content</a><main id="main" tabIndex={-1}>{children}</main></>;}
