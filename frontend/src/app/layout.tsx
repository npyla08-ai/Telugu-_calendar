import type { Metadata } from "next";
import "@/styles/globals.css";
import { AppProvider } from "@/hooks/useAppContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "తెలుగు కాలమానం · Telugu Kaalamaanam",
  description:
    "కాలం · ఖగోళం · సంప్రదాయం — Accurate astronomical Telugu calendar, Panchangam, Live Lunar Clock, Birthday Finder, and Festivals.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="te" data-theme="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Anek+Telugu:wght@500;600;700&family=Inter:wght@400;500;600;700&family=Noto+Sans+Telugu:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
