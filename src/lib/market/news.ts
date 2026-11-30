import YahooFinance from "yahoo-finance2";
import { NEWS_REFRESH_MS, type NewsArticle, type NewsTopic } from "@/types/news";

const yahoo = new YahooFinance({ suppressNotices: ["yahooSurvey"] });
const cache = new Map<string, { expires: number; articles: NewsArticle[] }>();
const pending = new Map<string, Promise<NewsArticle[]>>();
const maxAge = 14 * 86_400_000;

const names: Record<string, RegExp> = {
  AAPL: /\bApple\b/i,
  MSFT: /\bMicrosoft\b/i,
  NVDA: /\b(?:Nvidia|Jensen Huang)\b/i,
  TSLA: /\bTesla\b/i,
  SPY: /\b(?:SPDR|S&P 500)\b/i,
};

function topicFor(title: string): NewsTopic {
  if (/\b(lawsuit|sued|antitrust|regulators?|probe|investigation|tariffs?|export controls?|settlement)\b/i.test(title)) return "Legal and regulation";
  if (/\b(ceo|chairman|chairwoman|executive|leadership|resigns?|steps down|jensen huang)\b/i.test(title)) return "Leadership";
  if (/\b(earnings|quarterly results|profit|revenue|guidance)\b/i.test(title)) return "Earnings";
  if (/\b(launch|launches|partnership|acquisition|merger|deal|ships|unveils|new product)\b/i.test(title)) return "Products and business";
  return "Market coverage";
}

async function fetchArticles(symbol: string): Promise<NewsArticle[]> {
  const { news } = await yahoo.search(symbol, {
    quotesCount: 0, newsCount: 25, enableNavLinks: false, enableCb: false,
  }, { fetchOptions: { signal: AbortSignal.timeout(4500) } });

  const directTicker = new RegExp(`(?:^|[^a-z0-9])${symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^a-z0-9])`, "i");
  const now = Date.now();
  const candidates = news.flatMap((story) => {
    const title = story.title.trim().slice(0, 220);
    const publisher = story.publisher.trim().slice(0, 80);
    const timestamp = story.providerPublishTime.getTime();
    const url = URL.canParse(story.link) ? new URL(story.link) : null;
    if (!title || !publisher || !url || url.protocol !== "https:" || url.username || url.password ||
        !Number.isFinite(timestamp) || timestamp > now || now - timestamp > maxAge) return [];
    const direct = (Object.hasOwn(names, symbol) && names[symbol].test(title)) || directTicker.test(title);
    if (!direct && story.relatedTickers?.[0] !== symbol) return [];
    return [{ title, publisher, url: url.href, publishedAt: new Date(timestamp).toISOString(), topic: topicFor(title), direct }];
  });
  const seen = new Set<string>();
  const links = new Set<string>();
  return candidates.sort((a, b) => Number(b.direct) - Number(a.direct) || b.publishedAt.localeCompare(a.publishedAt)).filter((article) => {
    const key = article.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (seen.has(key) || links.has(article.url)) return false;
    seen.add(key);
    links.add(article.url);
    return true;
  }).slice(0, 6).map(({ direct: _direct, ...article }) => article)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function getTickerNews(symbol: string): Promise<NewsArticle[]> {
  if (process.env.MARKET_DEMO_MODE === "true") return [];
  const previous = cache.get(symbol);
  if (previous && previous.expires > Date.now()) return previous.articles;
  const active = pending.get(symbol);
  if (active) return active;

  const request = fetchArticles(symbol).then((articles) => {
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(symbol, { articles, expires: Date.now() + NEWS_REFRESH_MS });
    return articles;
  }).finally(() => pending.delete(symbol));
  pending.set(symbol, request);
  return request;
}
