import type { MDXComponents } from "mdx/types";
import sizes from "@/content/images.json";

const components: MDXComponents = {
  img: ({ src, alt }) => {
    const [width, height] = (sizes as unknown as Record<string, [number, number]>)[String(src)] ?? [];
    return (
      <a className="shot" href={String(src)}>
        <img src={String(src)} alt={alt ?? ""} width={width} height={height} loading="lazy" />
      </a>
    );
  },
};

export function useMDXComponents(): MDXComponents {
  return components;
}
