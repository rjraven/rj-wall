import type { Metadata, Viewport } from "next";
import "@fontsource-variable/caveat";
import "@fontsource/patrick-hand";
import "./globals.css";

export const metadata: Metadata = {
  title: "RJ's Wall",
  description: "A 2008 Facebook-style Wall, painted in watercolor. By RJ Raven Lariosa. Next.js + Supabase.",
};

export const viewport: Viewport = {
  themeColor: "#3b5998",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
