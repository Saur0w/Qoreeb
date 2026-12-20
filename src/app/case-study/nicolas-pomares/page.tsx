import type { Metadata } from "next";
import Header from "@/components/Header";
import CaseStudy from "@/components/CaseStudy";

export const metadata: Metadata = {
    title: "Nicolas Pomares (03) — Qoreeb",
    description:
        "Case study for Nicolas Pomares: art direction, web design, and motion design by Qoreeb.",
};

export default function NicolasPomaresCaseStudyPage() {
    return (
        <main>
            <Header />
            <CaseStudy slug="nicolas-pomares" />
        </main>
    );
}
