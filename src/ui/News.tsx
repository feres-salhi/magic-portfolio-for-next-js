"use client";

import { useEffect, useState } from "react";
import { age, isLive, startNews, useNews } from "../state/news";
import { setState, useWorkspace } from "../state/store";
import "../app/news.css";

export function NewsPause() {
  const paused = useWorkspace((s) => s.newsPaused);
  return (
    <button type="button" className="newsPause" aria-label="Pause news" title="Pause news" aria-pressed={paused} onClick={() => setState({ newsPaused: !paused })}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M9 5v14M15 5v14" />
      </svg>
      <span className="word">Pause news</span>
    </button>
  );
}

const stamp = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function News() {
  const news = useNews();
  const [now, setNow] = useState(0);
  const [only, setOnly] = useState("");
  const [all, setAll] = useState(false);

  useEffect(() => {
    const stop = startNews();
    const clock = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      stop();
      clearInterval(clock);
    };
  }, []);
  // a fresh answer must not be judged by a clock that is up to 30 s old
  useEffect(() => setNow(Date.now()), [news]);

  const categories = [...new Set(news.items.map((i) => i.category))];
  const chosen = categories.includes(only) ? only : "";
  const items = chosen ? news.items.filter((i) => i.category === chosen) : news.items;

  return (
    <div className="screen news" data-screen="news">
      <div className="screenIn">
        <div className="newsHead">
          <h2>Security and AI news</h2>
          {now > 0 && news.items.length > 0 && (
            <p className="newsState">
              {isLive(news, now) ? (
                <strong className="live">LIVE</strong>
              ) : (
                news.updated > 0 && (
                  <>
                    Last update <time dateTime={new Date(news.updated).toISOString()}>{stamp.format(news.updated)}</time>
                  </>
                )
              )}
            </p>
          )}
          <NewsPause />
        </div>

        {categories.length > 1 && (
          <div className="newsFilter" role="group" aria-label="Filter by category">
            {["", ...categories].map((c) => (
              <button key={c} type="button" aria-pressed={chosen === c} onClick={() => setOnly(c)}>
                {c || "All"}
              </button>
            ))}
          </div>
        )}

        {items.length === 0 ? (
          <p className="newsEmpty">
            {news.tried ? "The news feeds cannot be reached right now." : "Loading the latest headlines."}
            <noscript> Headlines need JavaScript.</noscript>
          </p>
        ) : (
          <ul className="newsList" data-all={all || undefined}>
            {items.map((i) => (
              <li key={i.url}>
                <a href={i.url} target="_blank" rel="noopener noreferrer">
                  {i.title}
                  <span className="sr"> (opens in a new tab)</span>
                </a>
                <p>
                  <span className="newsCat">{i.category}</span> · {i.source} ·{" "}
                  <time dateTime={new Date(i.time).toISOString()}>{age(i.time, now || i.time)}</time>
                </p>
              </li>
            ))}
          </ul>
        )}

        {items.length > 8 && !all && (
          <button type="button" className="newsAll" onClick={() => setAll(true)}>
            Show all {items.length} headlines
          </button>
        )}
      </div>
    </div>
  );
}
