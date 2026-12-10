import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://carlosautodealership.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default:
      "Carlos Auto Dealership | Premium Quality Cars & Affordable Down Payments",
    template: "%s | Carlos Auto Dealership",
  },
  description:
    "Shop fully inspected used and repossessed cars, luxury sedans, SUVs, and trucks at Carlos Auto Dealership. Down payments starting from $500, easy financing for everyone, and nationwide delivery.",
  keywords: [
    "Carlos Auto Dealership",
    "used cars",
    "repossessed cars",
    "affordable down payments",
    "$500 down cars",
    "easy auto financing",
    "nationwide car delivery",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Carlos Auto Dealership",
    title:
      "Carlos Auto Dealership | Premium Quality Cars & Affordable Down Payments",
    description:
      "Handpicked, fully inspected cars, SUVs & trucks with down payments from $500, instant approvals, and direct WhatsApp support nationwide.",
    images: [
      {
        url: "/images/hero-showroom.jpg",
        width: 1200,
        height: 675,
        alt: "Carlos Auto Dealership Luxury Showroom",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Carlos Auto Dealership | Affordable Quality Cars Nationwide",
    description:
      "Down payments from $500, instant approvals, direct WhatsApp support, and nationwide delivery.",
    images: ["/images/hero-showroom.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#09111E",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#09111E] font-sans text-slate-100 antialiased selection:bg-blue-600/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
