import { useSyncExternalStore } from "react";

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  category: string;
  time: number;
}

export interface News {
  items: NewsItem[];
  /** when a feed last answered; 0 = never */
  updated: number;
  failed: string[];
  /** the last request to /api/news worked */
  ok: boolean;
  /** at least one request has finished */
  tried: boolean;
}

export const REFRESH = 10 * 60_000;
const LIVE_FOR = 20 * 60_000;
const KEY = "news";

const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;

/** The network answer and localStorage are both untrusted. Returns null when nothing usable is left. */
export function parseNews(raw: unknown, now = Date.now()): Pick<News, "items" | "updated" | "failed"> | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { updated, failed, items } = raw as Record<string, unknown>;
  // a day of slack, for visitors whose clock is off
  const time = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= now + 86_400_000;
  if (!time(updated) || !Array.isArray(items) || !Array.isArray(failed)) return null;
  const good = items.slice(0, 100).flatMap((i: unknown) => {
    const { title, url, source, category, time: at } = (i ?? {}) as Record<string, unknown>;
    if (!text(title, 200) || !text(url, 2000) || !text(source, 60) || !text(category, 30) || !time(at)) return [];
    try {
      const u = new URL(url);
      if (u.protocol !== "https:" || u.username || u.password) return [];
      return [{ title, url: u.href, source, category, time: at }];
    } catch {
      return [];
    }
  });
  return good.length ? { updated, items: good, failed: failed.filter((f) => text(f, 100)).slice(0, 20) as string[] } : null;
}

export const isLive = (news: Pick<News, "ok" | "updated">, now = Date.now()) =>
  news.ok && news.updated > 0 && now - news.updated < LIVE_FOR;

export function age(time: number, now = Date.now()) {
  const min = Math.floor(Math.max(0, now - time) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
}

/** Word wrap for the canvas screen; the last line gets an ellipsis when the text does not fit. */
export function wrap(value: string, width: number, maxLines: number, measure: (s: string) => number) {
  const lines: string[] = [];
  let line = "";
  for (let word of value.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    // a single word wider than the screen is cut into pieces
    while (measure(word) > width && word.length > 1) {
      const chars = Array.from(word);
      let n = chars.length - 1;
      while (n > 1 && measure(chars.slice(0, n).join("")) > width) n--;
      lines.push(chars.slice(0, n).join(""));
      word = chars.slice(n).join("");
    }
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = Array.from(kept[maxLines - 1]);
  while (last.length && measure(`${last.join("")}…`) > width) last.pop();
  kept[maxLines - 1] = `${last.join("").replace(/[\s.,:;–-]+$/, "")}…`;
  return kept;
}

const initial: News = { items: [], updated: 0, failed: [], ok: false, tried: false };
let news = initial;
const listeners = new Set<() => void>();

export const getNews = () => news;

export function subscribeNews(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useNews = () => useSyncExternalStore(subscribeNews, getNews, () => initial);

function set(patch: Partial<News>) {
  news = { ...news, ...patch };
  for (const l of listeners) l();
}

async function load() {
  try {
    const res = await fetch("/api/news", { signal: AbortSignal.timeout(15_000) });
    const answer = res.ok ? parseNews(await res.json()) : null;
    if (!answer) throw new Error("no news");
    set({ ...answer, ok: true, tried: true });
    try {
      localStorage.setItem(KEY, JSON.stringify(answer));
    } catch {
      // storage full or blocked: the news still shows
    }
  } catch {
    set({ ok: false, tried: true }); // what we already have stays, with its real times
  }
}

let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastTry = 0;

/** Asks every 10 minutes while the tab is visible, and at once on return when that is overdue. */
function tick() {
  clearTimeout(timer);
  if (document.hidden) return;
  if (Date.now() - lastTry >= REFRESH) {
    lastTry = Date.now();
    void load();
  }
  timer = setTimeout(tick, lastTry + REFRESH - Date.now());
}

/** Safe to call from several places; the returned function undoes one call. */
export function startNews(): () => void {
  if (users++ === 0) {
    if (!news.items.length) {
      try {
        const kept = parseNews(JSON.parse(localStorage.getItem(KEY) ?? "null"));
        if (kept) set(kept);
      } catch {
        // blocked or damaged storage counts as empty
      }
    }
    document.addEventListener("visibilitychange", tick);
    tick();
  }
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    if (--users) return;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", tick);
  };
}
