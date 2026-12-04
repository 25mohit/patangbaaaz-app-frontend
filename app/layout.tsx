import type { Metadata } from "next";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "./globals.css";
const gameName = "PATANGBAAAZ";
const title = `${gameName} · Rooftop kite flying`;
const description = "Fly paper kites over the rooftops of Ahmedabad and Jaipur.";

export const metadata: Metadata = {
  metadataBase: new URL("https://patangbaaaz.in"),
  applicationName: gameName,
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: gameName, url: "/", title, description },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
