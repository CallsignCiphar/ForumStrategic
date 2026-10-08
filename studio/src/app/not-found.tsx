import Link from "next/link";
export default function NotFound() {
  return (
    <div className="auth-simple">
      <h1>Page not found</h1>
      <p>This part of PSF Studio doesn’t exist yet.</p>
      <Link href="/login" className="btn btn-primary">Back to sign in</Link>
    </div>
  );
}
