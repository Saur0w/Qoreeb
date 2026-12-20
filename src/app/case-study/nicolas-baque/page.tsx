import type { Metadata } from "next";
import Header from "@/components/Header";
import CaseStudy from "@/components/CaseStudy";

export const metadata: Metadata = {
    title: "Nicolas Baque (04) — Qoreeb",
    description:
        "Case study for Nicolas Baque: art direction, web design, and motion design by Qoreeb.",
};

export default function NicolasBaqueCaseStudyPage() {
    return (
        <main>
            <Header />
            <CaseStudy slug="nicolas-baque" />
        </main>
    );
}
