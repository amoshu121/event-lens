import type { Metadata } from "next";
import "./globals.css";
import "./no-gradients.css";
import "./redesign.css";
import "./chart-v3.css";
import "./chart-v4.css";

export const metadata: Metadata = {
  title: {
    default: "Event Lens — Stock Price & Event Intelligence",
    template: "%s · Event Lens",
  },
  description: "A transparent event-study dashboard for US equities using public, free data.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  openGraph: {
    title: "Event Lens",
    description: "Click an event. Read the evidence. Measure the market response.",
    type: "website",
    images: ["/social-preview.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Event Lens",
    description: "Click an event. Read the evidence. Measure the market response.",
    images: ["/social-preview.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
