import type { Metadata } from "next";
import StockEventDashboardV2 from "./StockEventDashboardV2";

export const metadata: Metadata = {
  title: { absolute: "Event Lens — Stock Price & Event Intelligence" },
  description: "Click through the events, evidence, and measured market response behind one year of US stock movement.",
};

export default function Home() {
  return <StockEventDashboardV2 />;
}
