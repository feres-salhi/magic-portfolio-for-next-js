import { person, SITE } from "@/content/profile";

const ID = `${SITE}/#person`;

export const profilePage = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  mainEntity: {
    "@type": "Person",
    "@id": ID,
    name: person.name,
    url: SITE,
    image: `${SITE}/images/avatar.jpg`,
    jobTitle: person.role,
    worksFor: { "@type": "Organization", name: person.employer },
    alumniOf: { "@type": "CollegeOrUniversity", name: "Technische Universität Darmstadt" },
    sameAs: [person.github, person.linkedin, person.instagram],
  },
};

export const article = (p: { slug: string; title: string; summary: string; published: string }) => ({
  "@context": "https://schema.org",
  "@type": "TechArticle",
  headline: p.title,
  description: p.summary,
  datePublished: p.published,
  url: `${SITE}/work/${p.slug}`,
  author: { "@type": "Person", "@id": ID, name: person.name, url: SITE },
});

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
