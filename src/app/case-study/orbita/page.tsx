import type { Metadata } from "next";
import Header from "@/components/Header";
import CaseStudy from "@/components/CaseStudy";

export const metadata: Metadata = {
    title: "Orbita Lamp (02) — Qoreeb",
    description:
        "Case study for Orbita Lamp: art direction, web design, and motion design by Qoreeb.",
};

export default function OrbitaCaseStudyPage() {
    return (
        <main>
            <Header />
            <CaseStudy slug="orbita" />
        </main>
    );
}
