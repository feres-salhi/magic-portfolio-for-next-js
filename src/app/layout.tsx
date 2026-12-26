import type { Metadata, Viewport } from "next";
import { person, SITE } from "@/content/profile";
import posters from "@/content/posters.json";
import scene from "@/three/scene.json";
import "./globals.css";
import "./posters.css";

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
// In the room it also asks early for the picture and for everything the first 3D view needs: the small textures, after the picture.
// scripts/csp.mjs puts the names of the 3D code in, and allows the script by hash.
const sets = Object.values(scene.atlases as Record<string, { files: { s: string; lamp?: string } }>).map((a) => a.files);
const early = [scene.room, ...sets.map((f) => f.s), ...sets.flatMap((f) => f.lamp ?? [])];
const gate = `(function(){var d=document.documentElement,n=navigator,c=n.connection||{},v,g,i,k,m=matchMedia;g=!!window.WebGL2RenderingContext;try{v=localStorage.getItem("view")}catch(e){}try{i=!sessionStorage.getItem("intro")}catch(e){}if(!g)d.dataset.nogl="";d.dataset.view=g&&v!=="text"&&!(c.saveData&&v!=="3d")?"3d":"text";k=d.dataset.poster=i&&location.hash.length<2&&!m("(prefers-reduced-motion: reduce)").matches?"start":"home";function p(h,a,q){var l=document.createElement("link");l.rel="preload";l.as=a;l.href=h;l.fetchPriority=q;document.head.appendChild(l);return l}if(location.pathname==="/"&&(d.dataset.view==="3d"||!g)){v=p("/scene/"+${JSON.stringify(posters.files)}[k+(m("(max-aspect-ratio: 4/5)").matches?"-portrait":"-landscape")],"image","high");if(g){i=new Promise(function(r){v.onload=v.onerror=r;setTimeout(r,2500)});"__THREE__".split(" ").forEach(function(f){f[0]==="/"&&p(f,"script","low")});${JSON.stringify(early)}.forEach(function(f){var r=(window.__early=window.__early||{})["/scene/"+f]=i.then(function(){return fetch("/scene/"+f,{priority:"low"})}).then(function(r){return r.ok?r.blob():null});r.catch(function(){})})}}})()`;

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
