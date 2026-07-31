import type { Metadata } from "next";
import "./globals.css";
import "./no-gradients.css";

export const metadata: Metadata = {
  title: {
    default: "Event Lens — Stock Price & Event Intelligence",
    template: "%s · Event Lens",
  },
  description: "A transparent event-study dashboard for US equities using public, free data.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: "Event Lens",
    description: "See how filings and news line up with stock-price movement.",
    type: "website",
    images: ["/social-preview.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
