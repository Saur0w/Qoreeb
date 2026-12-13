"use client";

import styles from "./style.module.scss";
import gsap from 'gsap';
import { useGSAP } from "@gsap/react";
import { useRef, useEffect } from "react";

gsap.registerPlugin(useGSAP);

interface LoaderProps {
    onComplete: () => void;
}

export default function Loader({ onComplete }: LoaderProps) {
    const loaderRef = useRef<HTMLElement>(null);
    return (
        <section className={styles.loader} ref={loaderRef} aria-label="Loading porfolio">
            <div className={styles.bottomBar}>

            </div>
        </section>
    );
}