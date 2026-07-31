import type { Metadata } from "next";
import StockEventDashboard from "./StockEventDashboard";

export const metadata: Metadata = {
  title: { absolute: "Event Lens — Stock Price & Event Intelligence" },
  description: "Connect one year of US stock price movement with SEC filings and public news events.",
};

export default function Home() {
  return <StockEventDashboard />;
}
