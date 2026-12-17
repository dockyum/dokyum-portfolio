import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@fontsource-variable/geist-mono/wght.css";
import "@fontsource/instrument-serif/400.css";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";

import { SiteChrome } from "@/components/site-chrome";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { resolveSiteUrl } from "@/lib/site-url";

import "./globals.css";

const siteUrl = resolveSiteUrl();

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: "dokyum kim — Product Portfolio",
    template: "%s — dokyum kim",
  },
  description:
    "운영 병목을 제품으로 바꿔 비용·매출을 숫자로 증명하는 0→1 PM, dokyum kim의 포트폴리오입니다.",
  authors: [{ name: "dokyum kim" }],
  creator: "dokyum kim",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    locale: "ko_KR",
    type: "website",
    title: "dokyum kim — Product Portfolio",
    description: "운영 병목을 제품으로 바꿔 비용·매출을 숫자로 증명하는 0→1 PM.",
    url: "/",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "DOKYUM KIM — 운영 병목을 제품으로 바꿔 비용·매출을 숫자로 증명하는 0→1 PM",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "dokyum kim — Product Portfolio",
    description: "운영 병목을 제품으로 바꿔 비용·매출을 숫자로 증명하는 0→1 PM.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ko" data-scroll-behavior="smooth">
      <body>
        <SiteChrome>
          <SiteHeader />
        </SiteChrome>
        {children}
        <SiteChrome>
          <SiteFooter />
        </SiteChrome>
      </body>
    </html>
  );
}
