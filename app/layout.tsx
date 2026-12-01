import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "sonner";
import { Providers } from "./providers";
import { LiquidBackground } from "@/components/liquid/liquid-background";
import { Pwa } from "@/components/liquid/pwa";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://xsplitter.vercel.app'),
  title: "XSplitter — Split expenses effortlessly",
  description:
    "Split expenses effortlessly with friends, family, and roommates. Track shared costs and settle debts with an iOS-grade experience.",
  openGraph: {
    title: "XSplitter — Split any bill, without the math.",
    description: "Who paid, who owes, and what it’s worth in anyone’s currency.",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "XSplitter" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "XSplitter — Split any bill, without the math.",
    description: "Who paid, who owes, and what it’s worth in anyone’s currency.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "256x256" },
      { url: "/logo.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "XSplitter",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('theme');var d=t?t!=='light':matchMedia('(prefers-color-scheme: dark)').matches;if(d){document.documentElement.classList.add('dark')}if(t==='amoled'){document.documentElement.classList.add('amoled')}}catch(e){}",
          }}
        />
        <Providers>
          <LiquidBackground />
          <Pwa />
          {children}
          <Toaster
            position="top-center"
            offset="calc(env(safe-area-inset-top) + 4.25rem)"
            toastOptions={{
              className: "glass-strong rounded-2xl! border-0! text-foreground shadow-ios-lg",
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
