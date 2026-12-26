import { CanvasTexture, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from "three";
import { age, getNews, isLive, type NewsItem, startNews, subscribeNews, wrap } from "../state/news";
import { getState, subscribe } from "../state/store";
import { dimmable } from "./material";

const MIDNIGHT = "#101a2e";
const PAPER = "#dfe4ea";
const RADAR = "#8fb9bd";
const SIGNAL = "#ff6a2b";
const GRAPHITE = "#1a1e25";
const SANS = '"Archivo", "Archivo fallback", Arial, sans-serif';
const MONO = '"B612 Mono", Consolas, monospace';
const HOLD = 7; // seconds per headline
const FADE = 0.35;
const MAX_TEXTURE = 4096;
const TICKER_ITEMS = 12;

function texture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** A new size needs new GPU storage, so the old one is released first. */
function resize(map: CanvasTexture, width: number, height: number) {
  const c = map.image as HTMLCanvasElement;
  if (c.width !== width || c.height !== height) {
    map.dispose();
    c.width = width;
    c.height = height;
  }
  map.needsUpdate = true;
  return c.getContext("2d")!;
}

function font(ctx: CanvasRenderingContext2D, weight: number, size: number, family = SANS, stretch: CanvasFontStretch = "normal") {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fontStretch = stretch; // after `font`, which resets it
}

/**
 * The live news screen on `node` (+Z faces the viewer, userData.w and .h in metres).
 * `update` takes seconds and CSS pixels per metre, and says whether the picture changed.
 */
export function createNewsScreen(
  node: Object3D,
  { invalidate, reduced, uDim }: { invalidate: () => void; reduced: boolean | { readonly matches: boolean }; uDim: { value: number } },
) {
  const { w = 0.66, h = 0.46 } = node.userData as { w?: number; h?: number };
  const still = () => (typeof reduced === "boolean" ? reduced : reduced.matches);
  const geometry = new PlaneGeometry(w, 1);

  const plane = () => {
    const material = dimmable(new MeshBasicMaterial({ map: texture(), toneMapped: false, transparent: true, depthWrite: false }), uDim);
    const mesh = new Mesh(geometry, material);
    mesh.name = "news-live"; // poster.cjs hides these
    mesh.position.z = 0.002;
    mesh.visible = false;
    node.add(mesh);
    return mesh;
  };
  const faces = [plane(), plane()]; // two, so that one headline can fade over the last
  const strip = [plane(), plane()]; // two quads are enough to show any window of the ticker
  const faceMaps = faces.map((m) => m.material.map as CanvasTexture);
  const spare = strip.map((m) => m.material.map as CanvasTexture);

  let front = 0;
  let size = { W: 0, H: 0, bar: 0, scale: 1 };
  let shown = "";
  let shownUrl = "";
  let lastW = 0;
  let index = 0;
  let held = 0;
  let fonts = false;
  let dead = false;

  let pieces: CanvasTexture[] = [];
  let total = 0; // ticker length in CSS px
  let scrolled = 0; // metres, so that a new size does not jump
  let built: NewsItem[] | null = null;

  function layout(W: number) {
    const H = (W * h) / w;
    const bar = Math.round(Math.max(17, H * 0.16));
    const width = Math.round(Math.min(1280, Math.max(256, W * Math.min(devicePixelRatio || 1, 2))));
    size = { W, H, bar, scale: width / W };
    faces.forEach((m) => {
      m.scale.y = (h * (H - bar)) / H;
      m.position.y = (h * bar) / H / 2;
    });
    strip.forEach((m) => {
      m.scale.y = (h * bar) / H;
      m.position.y = -h / 2 + (h * bar) / H / 2;
    });
    shown = "";
    shownUrl = "";
    built = null;
  }

  function drawFace(map: CanvasTexture, item: NewsItem | undefined, live: boolean, when: string) {
    const { W, H, bar, scale } = size;
    const height = H - bar;
    const ctx = resize(map, Math.round(W * scale), Math.round(height * scale));
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.textBaseline = "middle";

    const compact = W < 220;
    const pad = Math.max(5, W * 0.045);
    const small = Math.max(9, W * 0.042);
    const head = Math.round(small * (compact ? 1.4 : 2.1));
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, height);
    ctx.fillStyle = MIDNIGHT;
    ctx.fillRect(0, 0, W, head);
    ctx.fillStyle = SIGNAL;
    ctx.fillRect(0, height - Math.max(1.5, W * 0.008), W, Math.max(1.5, W * 0.008));

    let x = pad;
    if (live) {
      font(ctx, 800, small, SANS, "semi-condensed");
      const label = ctx.measureText("LIVE").width + small;
      ctx.fillRect(x, head * 0.14, label, head * 0.72);
      ctx.fillStyle = GRAPHITE;
      ctx.fillText("LIVE", x + small / 2, head / 2 + small * 0.05);
      x += label + small * 0.7;
    }
    ctx.fillStyle = PAPER;
    font(ctx, 700, small, MONO);
    ctx.fillText(item?.category ?? "News", x, head / 2 + small * 0.05, W - x - pad);

    ctx.fillStyle = MIDNIGHT;
    const headline = Math.max(13, Math.round(W * (compact ? 0.08 : 0.086)));
    const leading = headline * (compact ? 1 : 1.1);
    const foot = small * (compact ? 1.2 : 1.5);
    const air = compact ? 0 : pad;
    const top = head + air * 0.4;
    const room = height - top - foot - air * 0.3;
    if (!item) {
      font(ctx, 800, headline * 1.6, SANS, "condensed");
      ctx.fillText("News", pad, top + headline);
      font(ctx, 600, Math.max(10, small), SANS, "condensed");
      const note = getNews().tried ? "The news feeds cannot be reached right now." : "Headlines are loading.";
      map.userData = { live, headline: 0 };
      wrap(note, W - 2 * pad, 3, (s) => ctx.measureText(s).width).forEach((l, i) =>
        ctx.fillText(l, pad, top + headline * 2.3 + i * Math.max(10, small) * 1.25),
      );
      return;
    }
    font(ctx, 800, headline, SANS, compact ? "extra-condensed" : "condensed");
    const lines = wrap(item.title, W - 2 * pad, Math.max(1, Math.min(5, Math.floor(room / leading))), (s) => ctx.measureText(s).width);
    map.userData = { live, headline, title: item.title }; // for tests/smoke.cjs
    const first = top + (room - lines.length * leading) / 2 + leading / 2;
    lines.forEach((line, i) => ctx.fillText(line, pad, first + i * leading));
    ctx.fillStyle = "#3a4557";
    font(ctx, 400, small, MONO);
    ctx.fillText(`${item.source} · ${when}`, pad, height - foot / 2 - (compact ? 1 : pad * 0.3), W - 2 * pad);
  }

  /** One long strip, cut into equal textures of at most 4096 px. Uploaded once, then only moved. */
  function buildTicker(items: NewsItem[]) {
    built = items;
    const { W, bar, scale } = size;
    for (const p of pieces) p.dispose();
    pieces = [];
    const height = Math.round(bar * scale);
    const px = Math.max(10, bar * 0.52);
    const gap = px * 2.2;
    const probe = resize(spare[0], 2, 2);
    const width = (value: string, weight: number, family: string) => {
      font(probe, weight, weight === 700 ? px * 0.82 : px, family, family === SANS ? "semi-condensed" : "normal");
      return probe.measureText(value).width;
    };
    const parts = items.slice(0, TICKER_ITEMS).map((i) => {
      const source = width(i.source, 700, MONO);
      return { ...i, sourceWidth: source, width: source + px * 0.6 + width(i.title, 600, SANS) + gap };
    });
    let length = parts.reduce((sum, p) => sum + p.width, 0);
    if (!length) length = W;
    // never shorter than the window, or the loop would show an empty stretch
    const copies = Math.max(1, Math.ceil(W / length));
    const count = Math.ceil((length * copies * scale) / MAX_TEXTURE);
    const each = Math.ceil((length * copies * scale) / count);
    total = (count * each) / scale;
    for (let n = 0; n < count; n++) {
      const map = texture();
      if (count === 1) map.wrapS = RepeatWrapping;
      const ctx = resize(map, each, height);
      ctx.fillStyle = MIDNIGHT;
      ctx.fillRect(0, 0, each, height);
      ctx.setTransform(scale, 0, 0, scale, -n * each, 0);
      ctx.textBaseline = "middle";
      let x = gap / 2;
      for (let c = 0; c < copies; c++) {
        for (const p of parts) {
          ctx.fillStyle = RADAR;
          font(ctx, 700, px * 0.82, MONO);
          ctx.fillText(p.source, x, bar / 2);
          ctx.fillStyle = PAPER;
          font(ctx, 600, px, SANS, "semi-condensed");
          ctx.fillText(p.title, x + p.sourceWidth + px * 0.6, bar / 2);
          ctx.fillStyle = SIGNAL;
          ctx.fillRect(x + p.width - gap / 2 - px * 0.17, bar / 2 - px * 0.17, px * 0.34, px * 0.34);
          x += p.width;
        }
      }
      pieces.push(map);
    }
  }

  function show(quad: (typeof strip)[number], map: CanvasTexture, offset: number, repeat: number, from: number, to: number) {
    quad.material.map = map;
    map.offset.x = offset;
    map.repeat.x = repeat;
    quad.scale.x = (to - from) / size.W;
    quad.position.x = ((from + to) / 2 / size.W - 0.5) * w;
    quad.visible = true;
  }

  function placeTicker(ppm: number) {
    const { W } = size;
    const at = (scrolled * ppm) % total;
    strip[1].visible = false;
    if (pieces.length === 1) return show(strip[0], pieces[0], at / total, W / total, 0, W);
    const each = total / pieces.length;
    const n = Math.floor(at / each) % pieces.length;
    const inside = at - n * each;
    const first = Math.min(W, each - inside);
    show(strip[0], pieces[n], inside / each, first / each, 0, first);
    if (first < W) show(strip[1], pieces[(n + 1) % pieces.length], 0, (W - first) / each, first, W);
  }

  function update(dt: number, pxPerMetre: number) {
    const W = w * pxPerMetre;
    if (dead || !fonts || !(W >= 40)) return false;
    // during a zoom redraw for a real change of size only; exactly once the camera rests
    const slack = W === lastW ? 1.02 : 1.15;
    lastW = W;
    if (!size.W || W > size.W * slack || W < size.W / slack) layout(W);

    const news = getNews();
    const reducedNow = still();
    const moving = !reducedNow && !getState().newsPaused;
    if (moving && news.items.length > 1) {
      held += Math.min(dt, 1);
      if (held >= HOLD) {
        held = 0;
        index++;
      }
    }
    index = reducedNow || !news.items.length ? 0 : index % news.items.length;

    let changed = false;
    const item = news.items[index];
    const live = isLive(news);
    const when = item ? age(item.time) : "";
    const key = `${item?.url}|${item?.title}|${live}|${when}|${news.tried}`;
    if (key !== shown) {
      const url = item?.url ?? "";
      const fade = shownUrl !== "" && url !== shownUrl && !reducedNow;
      if (fade) front ^= 1;
      shown = key;
      shownUrl = url;
      drawFace(faceMaps[front], item, live, when);
      faces[front].visible = true;
      faces[front].renderOrder = 2;
      faces[front].material.opacity = fade ? 0 : 1;
      faces[front ^ 1].renderOrder = 1;
      faces[front ^ 1].visible = fade;
      changed = true;
    }
    const material = faces[front].material;
    if (material.opacity < 1) {
      material.opacity = Math.min(1, material.opacity + Math.min(dt, 0.1) / FADE);
      if (material.opacity === 1) faces[front ^ 1].visible = false;
      changed = true;
    }

    const rebuilt = built !== news.items;
    if (rebuilt) buildTicker(news.items);
    const run = moving && news.items.length > 0;
    // same reading speed on screen at every size, a little slower on small ones
    if (run) scrolled += (Math.max(20, size.W * 0.12) / pxPerMetre) * Math.min(dt, 0.1);
    if (run || rebuilt) {
      placeTicker(pxPerMetre);
      changed = true;
    }
    return changed;
  }

  const stop = startNews();
  const offNews = subscribeNews(invalidate);
  const offStore = subscribe(invalidate);
  // age and the LIVE label must stay true while the ticker is paused
  const clock = setInterval(invalidate, 30_000);
  Promise.allSettled(
    [`600 16px ${SANS}`, `800 16px ${SANS}`, `400 16px ${MONO}`, `700 16px ${MONO}`].map((f) => document.fonts.load(f)),
  ).then(() => {
    fonts = true;
    if (!dead) invalidate();
  });

  return {
    update,
    dispose() {
      if (dead) return;
      dead = true;
      stop();
      offNews();
      offStore();
      clearInterval(clock);
      for (const map of [...faceMaps, ...spare, ...pieces]) map.dispose();
      for (const mesh of [...faces, ...strip]) {
        mesh.material.dispose();
        mesh.removeFromParent();
      }
      geometry.dispose();
    },
  };
}
