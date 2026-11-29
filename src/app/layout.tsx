import type { Metadata, Viewport } from "next";
import { Cal_Sans, Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const calSans = Cal_Sans({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-cal-sans",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PulseDeck",
    template: "%s · PulseDeck",
  },
  description: "Panel self-hosted para programar y gestionar tus redes sociales.",
  manifest: "/manifest.json",
  applicationName: "PulseDeck",
  appleWebApp: {
    capable: true,
    title: "PulseDeck",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#f4f4f4",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${calSans.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-paper font-sans text-graphite selection:bg-ink selection:text-white">
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#ffffff",
              color: "#242424",
              border: "1px solid #e5e7eb",
              borderRadius: "12px",
              boxShadow:
                "rgba(19, 19, 22, 0.7) 0px 1px 5px -4px, rgba(34, 42, 53, 0.1) 0px 0px 0px 1px, rgba(34, 42, 53, 0.05) 0px 4px 8px 0px",
              fontFamily: "var(--font-sans)",
              fontSize: "13px",
            },
          }}
        />
      </body>
    </html>
  );
}
