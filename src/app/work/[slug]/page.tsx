import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { diagrams } from "@/content/diagrams";
import sizes from "@/content/images.json";
import { bySlug, projects, type Shot, workHref } from "@/content/projects";
import { Diagram } from "@/ui/Diagram";
import { article, JsonLd } from "@/ui/jsonld";
import { SiteHeader } from "@/ui/SiteHeader";

export const dynamicParams = false;
export const generateStaticParams = () => projects.map((p) => ({ slug: p.slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = bySlug((await params).slug);
  if (!p) return {};
  return {
    title: p.title,
    description: p.summary,
    alternates: { canonical: workHref(p.slug) },
    openGraph: { type: "article", title: p.title, description: p.summary, url: workHref(p.slug), publishedTime: p.published, images: ["/images/og/workspace.jpg"] },
  };
}

function Figure({ shot }: { shot: Shot }) {
  const [width, height] = (sizes as unknown as Record<string, [number, number]>)[shot.src];
  return (
    <figure>
      <a className="shot" href={shot.src}>
        <img src={shot.src} alt={shot.alt} width={width} height={height} loading="lazy" />
      </a>
      <figcaption>{shot.alt}</figcaption>
    </figure>
  );
}

export default async function Project({ params }: Props) {
  const p = bySlug((await params).slug);
  if (!p) notFound();
  const { default: Body } = await import(`@/content/work/${p.slug}.mdx`);
  const next = projects[(projects.indexOf(p) + 1) % projects.length];
  return (
    <>
      <JsonLd data={article(p)} />
      <SiteHeader />
      <main className="paper">
        <article>
          <h1>{p.title}</h1>
          <p className="lead">{p.summary}</p>
          <p className="meta">{p.role}</p>
          <p className="actions">
            <a className="primary" href={p.repo}>
              Code on GitHub
            </a>
            <a href="/work">All projects</a>
          </p>
          <Diagram diagram={diagrams[p.slug]} label={`How ${p.short} works`} />
          {p.cover && <Figure shot={p.cover} />}
          <Body />
          {p.shots.length > 0 && (
            <>
              <h2>Screenshots</h2>
              {p.shots.map((s) => (
                <Figure key={s.src} shot={s} />
              ))}
            </>
          )}
        </article>
        <p className="next">
          Next project: <a href={workHref(next.slug)}>{next.title}</a>
        </p>
      </main>
    </>
  );
}
