import type { Metadata } from "next";
import Header from "@/components/Header";
import CaseStudy from "@/components/CaseStudy";

export const metadata: Metadata = {
    title: "OR Architecture (01) — Qoreeb",
    description:
        "Case study for OR Architecture: art direction, web design, and motion design by Qoreeb.",
};

export default function QRCaseStudyPage() {
    return (
        <main>
            <Header />
            <CaseStudy slug="qr" />
        </main>
    );
}
