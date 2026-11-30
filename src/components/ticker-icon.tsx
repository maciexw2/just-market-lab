import Image from "next/image";
import type { WATCHLIST } from "@/types/market";

const logos = {
  AAPL: "/tickers/AAPL.svg",
  MSFT: "/tickers/MSFT.svg",
  NVDA: "/tickers/NVDA.svg",
  TSLA: "/tickers/TSLA.svg",
  SPY: "/tickers/SPY.svg",
} satisfies Record<keyof typeof WATCHLIST, string>;

export function TickerIcon({ symbol, large = false }: { symbol: string; large?: boolean }) {
  const logo = Object.hasOwn(logos, symbol) ? logos[symbol as keyof typeof logos] : undefined;
  const size = large ? 36 : 17;
  return <span aria-hidden="true" className={large ? "ticker-icon ticker-icon-large" : "ticker-icon"}>
    {logo
      ? <Image src={logo} alt="" width={size} height={size} unoptimized />
      : <span className="ticker-monogram">{symbol.replace(/^[^A-Z0-9]+/, "").slice(0, 2)}</span>}
  </span>;
}
