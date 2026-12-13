"use client";

import styles from "./style.module.scss";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, useEffect } from "react";

gsap.registerPlugin(useGSAP);

interface LoaderProps {
    onComplete: () => void;
}

export default function Loader({ onComplete }: LoaderProps) {
    const loaderRef = useRef<HTMLElement>(null);
    const labelRef = useRef<HTMLSpanElement>(null);
    const lineRef = useRef<HTMLSpanElement>(null);
    const percentRef = useRef<HTMLSpanElement>(null);
    const onCompleteRef = useRef(onComplete);

    useEffect(() => {
        onCompleteRef.current = onComplete;
    }, [onComplete]);

    useGSAP(() => {
            const mm = gsap.matchMedia();

            mm.add("(prefers-reduced-motion: reduce)", () => {
                if (percentRef.current) {
                    percentRef.current.textContent = "100%";
                }

                gsap.set(lineRef.current, {
                    scaleX: 1,
                });

                onCompleteRef.current();
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                const counter = { value: 0 };
                const tl = gsap.timeline();

                tl.to(counter, {
                    value: 100,
                    duration: 5,
                    ease: "none",
                    onUpdate: () => {
                        if (percentRef.current) {
                            percentRef.current.textContent = `${Math.round(counter.value)}%`;
                        }
                    },
                })
                    .to(
                        lineRef.current,
                        {
                            scaleX: 1,
                            duration: 5.5,
                            ease: "power2.inOut",
                        },
                        "<"
                    )
                    .to(lineRef.current, {
                        scaleX: 0,
                        duration: 0.85,
                        opacity: 0,
                        ease: "expo.inOut",
                    })
                    .to(
                        [labelRef.current, percentRef.current],
                        {
                            yPercent: -110,
                            duration: 0.75,
                            stagger: 0.08,
                            ease: "power3.inOut",
                        },
                        "-=0.55"
                    )

                    .to(
                        loaderRef.current,
                        {
                            clipPath: "inset(0% 0% 100% 0%)",
                            duration: 0.9,
                            ease: "expo.inOut",
                            onComplete: () => {
                                onCompleteRef.current();
                            },
                        },
                        "-=0.35"
                    );
            });
        },
        { scope: loaderRef }
    );

    return (
        <section
            className={styles.loader}
            ref={loaderRef}
            aria-label="Loading portfolio"
        >
            <div className={styles.bottomBar}>
                <div className={styles.left}>
          <span className={styles.textMask}>
            <span className={styles.label} ref={labelRef}>
              Pls be patient
            </span>
          </span>
                    <span className={styles.track} aria-hidden="true">
            <span className={styles.fill} ref={lineRef} />
          </span>
                </div>

                <span className={`${styles.textMask} ${styles.percentMask}`}>
          <span className={styles.percent} ref={percentRef}>
            0%
          </span>
        </span>
            </div>
        </section>
    );
}