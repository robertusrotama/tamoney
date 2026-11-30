import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Manrope } from "next/font/google";
import { cookies } from "next/headers";
import { I18nProvider } from "@/components/I18n";
import { PointerCursor } from "@/components/shell/PointerCursor";
import { THEME_COOKIE } from "@/components/shell/prefs";
import { asLang, LANG_COOKIE } from "@/lib/i18n";
import { MotionProvider } from "@/components/ui/MotionProvider";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-display",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "TaMoney",
  description: "Catat dan pantau keuangan pribadi",
  applicationName: "TaMoney",
  // Home Screen app on iOS: full screen, content runs under a translucent status bar (safe areas handled)
  appleWebApp: { capable: true, title: "TaMoney", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icons/32.png", sizes: "32x32", type: "image/png" }], apple: "/icons/apple-180.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const jar = await cookies();
  const theme = jar.get(THEME_COOKIE)?.value;
  const lang = asLang(jar.get(LANG_COOKIE)?.value);
  return (
    <html lang={lang} className={`h-full ${manrope.variable} ${geist.variable} ${geistMono.variable}`} data-theme={theme === "light" || theme === "dark" ? theme : undefined}>
      <body className="min-h-full font-sans antialiased">
        <I18nProvider lang={lang}>
          <MotionProvider>
            {children}
            <PointerCursor />
          </MotionProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
