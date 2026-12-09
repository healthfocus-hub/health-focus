import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import WhatsAppButton from "@/app/components/whatsapp-button";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "";

const structuredData = siteUrl
  ? {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Organization",
          "@id": `${siteUrl}/#organization`,
          name: "Health Focus",
          url: siteUrl,
          description:
            "Health Focus offers health and wellness products in Juba, South Sudan.",
          areaServed: {
            "@type": "Country",
            name: "South Sudan",
          },
        },
        {
          "@type": "WebSite",
          "@id": `${siteUrl}/#website`,
          name: "Health Focus",
          url: siteUrl,
          description:
            "Explore health and wellness products at Health Focus in Juba, South Sudan.",
          inLanguage: "en",
          publisher: {
            "@id": `${siteUrl}/#organization`,
          },
        },
      ],
    }
  : null;

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: {
    default: "Health Focus | Health and Wellness Products in South Sudan",
    template: "%s | Health Focus",
  },
  description:
    "Discover health and wellness products at Health Focus in Juba, South Sudan. Explore our collections and order conveniently online.",
  applicationName: "Health Focus",
  keywords: [
    "Health Focus",
    "health and wellness products",
    "wellness products South Sudan",
    "health products Juba",
    "online health shop Juba",
    "South Sudan wellness store",
  ],
  openGraph: {
    type: "website",
    siteName: "Health Focus",
    title: "Health Focus | Your Health, Our Priority",
    description:
      "Explore health and wellness products at Health Focus in Juba, South Sudan.",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Health Focus | Your Health, Our Priority",
    description:
      "Explore health and wellness products at Health Focus in Juba, South Sudan.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#25BDB8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {structuredData && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
            }}
          />
        )}
        {children}
        <WhatsAppButton />
      </body>
    </html>
  );
}