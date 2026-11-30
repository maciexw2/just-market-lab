"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Newspaper } from "lucide-react";
import { NEWS_REFRESH_MS, type NewsArticle, type NewsHeadline } from "@/types/news";

interface NewsState {
  symbol: string;
  articles: NewsArticle[];
  status: "loading" | "ready" | "error";
}

export function useTickerNews(symbol: string): NewsState {
  const [news, setNews] = useState<NewsState>();
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch(`/api/news?symbol=${encodeURIComponent(symbol)}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("News unavailable");
        const { articles } = await response.json() as { articles: NewsArticle[] };
        if (!controller.signal.aborted) setNews((previous) =>
          previous?.symbol === symbol && previous.status === "ready" && JSON.stringify(previous.articles) === JSON.stringify(articles)
            ? previous : { symbol, articles, status: "ready" });
      } catch {
        if (!controller.signal.aborted) setNews((previous) => ({
          symbol, articles: previous?.symbol === symbol ? previous.articles : [], status: "error",
        }));
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, NEWS_REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [symbol]);

  return news?.symbol === symbol ? news : { symbol, articles: [], status: "loading" };
}

export function briefingHeadlines(articles: NewsArticle[]): NewsHeadline[] {
  const notable = articles.findIndex((article) => article.topic !== "Market coverage" && !article.title.endsWith("?"));
  const selected = notable > 2 ? [...articles.slice(0, 2), articles[notable]] : articles.slice(0, 3);
  return selected.map(({ title, publisher, topic }) => ({ title, publisher, topic }));
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short",
});

export function TickerNews({ news }: { news: NewsState }) {
  return <section className="glass lower-card news-card" id="ticker-news" aria-labelledby="ticker-news-title">
    <header className="section-header">
      <div className="section-title"><span className="icon-tile"><Newspaper size={17} /></span><h2 id="ticker-news-title">{news.symbol} news</h2></div>
      <span className="pill">Yahoo Finance</span>
    </header>
    {news.status === "loading" && <p className="news-status" role="status">Loading headlines…</p>}
    {news.status === "error" && <p className="news-status" role="status">{news.articles.length ? "Refresh failed. Showing the last loaded headlines." : "News is temporarily unavailable."}</p>}
    {news.status === "ready" && !news.articles.length && <p className="news-status">No recent headlines found for this ticker.</p>}
    {news.articles.length > 0 && <ul className="news-list">
      {news.articles.map((article) => <li key={article.url}>
        <a href={article.url} target="_blank" rel="noopener noreferrer">{article.title}<ExternalLink size={14} aria-hidden="true" /></a>
        <p><span>{article.publisher}</span><time dateTime={article.publishedAt}>{dateFormat.format(new Date(article.publishedAt))}</time><span className="news-topic">{article.topic}</span></p>
      </li>)}
    </ul>}
  </section>;
}
