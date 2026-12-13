import type { Metadata } from "next";
import localFont from 'next/font/local'
import { PageTransitionProvider } from "@/components/PageTransition";
import "./globals.css";

const africaTrial = localFont({
  src: "../../public/fonts/AfricaTrial-Drylands.woff2",
  variable: "--font-africa",
  display: "swap",
});

const neueMontreal = localFont({
  src: "../../public/fonts/NeueMontreal-Medium.woff2",
  weight: "500",
  variable: "--font-neue-montreal",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Qoreeb — UI/UX & Motion Designer",
  description: "Selected works in interface and motion design.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${africaTrial.variable} ${neueMontreal.variable}`}
    >
      <body>
        <PageTransitionProvider>{children}</PageTransitionProvider>
      </body>
    </html>
  );
}
