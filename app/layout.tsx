import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import { MascotProvider } from "../components/mascot-companion";
import { brand } from "../lib/brand";
import { themeBootstrap } from "../lib/theme";
import "@fontsource/geist/latin-400.css";
import "@fontsource/geist/latin-600.css";
import "@fontsource/instrument-serif/latin-400.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://afterframe.live"),
  title: brand.name,
  description: brand.tagline,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-type="software" data-radius="soft" data-buttons="pill" data-motion="" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700);document.addEventListener('contextmenu',function(e){e.preventDefault();});${themeBootstrap}` }} />
      </head>
      <body>
        <MascotProvider>{children}</MascotProvider>
        {process.env.VERCEL === "1" && process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
