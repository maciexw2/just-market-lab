export const NEWS_TOPICS = ["Leadership", "Legal and regulation", "Earnings", "Products and business", "Market coverage"] as const;
export type NewsTopic = typeof NEWS_TOPICS[number];

export interface NewsHeadline {
  title: string;
  publisher: string;
  topic: NewsTopic;
}

export interface NewsArticle extends NewsHeadline {
  url: string;
  publishedAt: string;
}

export const NEWS_REFRESH_MS = 5 * 60_000;
