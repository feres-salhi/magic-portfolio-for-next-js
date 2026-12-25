import { SiteHeader } from "@/ui/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="paper">
        <h1>This page is not here</h1>
        <p>The address may be old: the blog and the gallery were removed.</p>
        <p className="actions">
          <a className="primary" href="/">
            Go to the start
          </a>
          <a href="/work">All projects</a>
        </p>
      </main>
    </>
  );
}
