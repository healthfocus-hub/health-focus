import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order Confirmation",
  robots: {
    index: false,
    follow: false,
    noarchive: true,
  },
};

export default function PrivatePageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
