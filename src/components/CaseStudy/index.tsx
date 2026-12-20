"use client";

import styles from "./style.module.scss";
import QR from "./QR";
import Orbita from "./Orbita";
import NicolasBaque from "./NicolasBaque";
import NicolasPomares from "./NicolasPomares";

export type CaseStudySlug = "qr" | "orbita" | "nicolas-baque" | "nicolas-pomares";

const CASE_STUDIES: Record<CaseStudySlug, React.ComponentType> = {
    qr: QR,
    orbita: Orbita,
    "nicolas-baque": NicolasBaque,
    "nicolas-pomares": NicolasPomares,
};

interface CaseStudyProps {
    slug?: CaseStudySlug;
}

export default function CaseStudy({ slug = "qr" }: CaseStudyProps) {
    const ActiveProject = CASE_STUDIES[slug];

    return (
        <section className={styles.work}>
            <ActiveProject />
        </section>
    );
}
