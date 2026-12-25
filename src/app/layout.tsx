import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: "RukunTetangga — Sistem Manajemen Lingkungan RT",
  description:
    "Portal Warga dan Dashboard Pengelola RT terpadu dengan Google Sheets dan Google Drive.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("rw-theme");if(!t&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches){t="dark";}if(t&&["light","dark","amoled"].indexOf(t)!==-1){document.documentElement.setAttribute("data-theme",t);document.documentElement.style.background=({light:"#F1F7F6",dark:"#021B1A",amoled:"#000000"})[t];}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={outfit.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
