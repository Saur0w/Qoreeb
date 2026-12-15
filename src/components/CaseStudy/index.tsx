"use client";

import styles from "./style.module.scss";
import QR from "./QR";
import Orbita from "./Orbita";

export type CaseStudySlug = "qr" | "orbita";

const CASE_STUDIES: Record<CaseStudySlug, React.ComponentType> = {
    qr: QR,
    orbita: Orbita,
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
