import type { Metadata, Viewport } from "next";
import { person, SITE } from "@/content/profile";
import "./globals.css";

const description = `${person.name}: working student in software engineering and security, computer science at TU Darmstadt. Projects with code, measured results and known limits.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: `${person.name} | Software Engineering and Security`, template: `%s | ${person.name}` },
  description,
  openGraph: { type: "website", siteName: person.name, locale: "en_US", images: [{ url: "/images/og/workspace.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#101a2e", colorScheme: "dark light", viewportFit: "cover" };

// Decides the view and the first picture before first paint, so nothing shifts afterwards.
// data-poster="start" also tells src/three to play the opening shot.
// It is inline, so scripts/csp.mjs allows it by hash.
const gate = `(function(){var d=document.documentElement,v,g,i;try{g=!!document.createElement("canvas").getContext("webgl2")}catch(e){}try{v=localStorage.getItem("view")}catch(e){}try{i=!sessionStorage.getItem("intro")}catch(e){}if(!g)d.dataset.nogl="";d.dataset.view=g&&v!=="text"&&!(navigator.connection&&navigator.connection.saveData&&v!=="3d")?"3d":"text";d.dataset.poster=i&&location.hash.length<2&&!matchMedia("(prefers-reduced-motion: reduce)").matches?"start":"home"})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: gate }} />
        <link rel="preload" href="/graphics/fonts/archivo-wdth-wght.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
