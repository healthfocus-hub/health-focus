import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import StoreAnalyticsTracker from "@/app/components/store-analytics-tracker";
import MobileBottomNav from "@/app/components/mobile-bottom-nav";
import StorefrontSupportControls from "@/app/components/storefront-support-controls";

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
          hasMerchantReturnPolicy: {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "SS",
            returnPolicyCategory:
              "https://schema.org/MerchantReturnFiniteReturnWindow",
            merchantReturnDays: 7,
            itemCondition: "https://schema.org/NewCondition",
            returnPolicyDescription:
              "Returns are accepted within 7 days from the date the customer receives the product, provided the product remains sealed, unopened, unused, and undamaged.",
          },
          hasShippingService: {
            "@type": "ShippingService",
            "@id": `${siteUrl}/#shipping-policy`,
            name: "Health Focus South Sudan Delivery",
            description:
              "Delivery within Juba costs USD 2 for product subtotals below USD 150. Delivery to other locations in South Sudan costs USD 5 for product subtotals below USD 150. Delivery is free when the product subtotal is USD 150 or more. The subtotal is calculated before delivery charges.",
            shippingConditions: [
              {
                "@type": "ShippingConditions",
                shippingDestination: {
                  "@type": "DefinedRegion",
                  addressCountry: "SS",
                },
                orderValue: {
                  "@type": "MonetaryAmount",
                  minValue: 150,
                  currency: "USD",
                },
                shippingRate: {
                  "@type": "MonetaryAmount",
                  value: 0,
                  currency: "USD",
                },
              },
            ],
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
        <Suspense fallback={null}>
          <StoreAnalyticsTracker />
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <StorefrontSupportControls />
        </Suspense>
      </body>
    </html>
  );
}