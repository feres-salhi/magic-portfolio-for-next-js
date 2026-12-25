import createMDX from "@next/mdx";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Fully static. Headers and redirects live in vercel.json; the CSP is added by scripts/csp.mjs.
  output: "export",
  images: { unoptimized: true },
};

export default createMDX()(nextConfig);
