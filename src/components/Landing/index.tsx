"use client";

import styles from "./style.module.scss";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";
import { useCallback, useRef, useState } from "react";
import Loader from "@/components/Loader";
import Image from "next/image";
import { createInfiniteGallery } from "@/utils/infiniteGallery";

gsap.registerPlugin(useGSAP, Flip);

const IMG = [
    { url: "/images/flip/1.png" },
    { url: "/images/flip/2.png" },
    { url: "/images/flip/3.png" },
    { url: "/images/flip/5.png" },
    { url: "/images/flip/6.jpg" },
];

export default function Landing() {
    const landingRef = useRef<HTMLElement>(null);
    const galleryRef = useRef<HTMLDivElement>(null);
    const hasFlippedRef = useRef(false);
    const cleanupLoopRef = useRef<(() => void) | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);

    const handleLoadComplete = useCallback(() => {
        setIsLoaded(true);
    }, []);

    //Mask Reveal, Stacked
    useGSAP(
        () => {
            const gallery = galleryRef.current;
            if (!gallery) return;

            const cardInners = gsap.utils.toArray<HTMLElement>(
                `.${styles.cardInner}`
            );
            const images = gsap.utils.toArray<HTMLElement>(`.${styles.image}`);
            const mm = gsap.matchMedia();

            mm.add("(prefers-reduced-motion: reduce)", () => {
                gallery.dataset.phase = "expanded";
                gsap.set(cardInners, { clipPath: "inset(0% 0% 0% 0%)" });
                gsap.set(images, { scale: 1 });
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                const reversedInners = [...cardInners].reverse();
                const reversedImages = [...images].reverse();

                gsap.set(cardInners, { clipPath: "inset(100% 0% 0% 0%)" });
                gsap.set(images, { scale: 1.12 });

                const tl = gsap.timeline({ delay: 0.35 });

                reversedInners.forEach((inner, i) => {
                    const startAt = i * 0.85;

                    tl.to(
                        inner,
                        {
                            clipPath: "inset(0% 0% 0% 0%)",
                            duration: 0.75,
                            ease: "power3.inOut",
                        },
                        startAt
                    ).to(
                        reversedImages[i],
                        {
                            scale: 1,
                            duration: 0.9,
                            ease: "power3.out",
                        },
                        startAt
                    );
                });
            });
        },
        { scope: landingRef }
    );

    // Flip
    useGSAP(
        () => {
            if (!isLoaded || hasFlippedRef.current) return;
            const gallery = galleryRef.current;
            if (!gallery) return;

            hasFlippedRef.current = true;

            const cards = gsap.utils.toArray<HTMLElement>(`.${styles.card}`);
            const cardInners = gsap.utils.toArray<HTMLElement>(
                `.${styles.cardInner}`
            );

            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                gallery.dataset.phase = "expanded";
                gsap.set(cardInners, { clipPath: "inset(0% 0% 0% 0%)" });
                cleanupLoopRef.current?.();
                cleanupLoopRef.current = createInfiniteGallery({ gallery });
                return () => {
                    cleanupLoopRef.current?.();
                    cleanupLoopRef.current = null;
                };
            }

            gsap.set(cardInners, { clipPath: "inset(0% 0% 0% 0%)" });

            gallery.dataset.phase = "queue";

            const state = Flip.getState(cards);

            gallery.dataset.phase = "expanded";

            Flip.from(state, {
                duration: 1.35,
                ease: "expo.inOut",
                stagger: 0.085,
                absolute: true,
                scale: true,
                clearProps: "zIndex",
                onComplete: () => {
                    if (!gallery.isConnected) return;
                    cleanupLoopRef.current?.();
                    cleanupLoopRef.current = createInfiniteGallery({ gallery });
                },
            });

            return () => {
                cleanupLoopRef.current?.();
                cleanupLoopRef.current = null;
            };
        },
        { scope: landingRef, dependencies: [isLoaded] }
    );

    return (
        <section className={styles.landing} ref={landingRef}>
            {!isLoaded && <Loader onComplete={handleLoadComplete} />}

            <div className={styles.content} data-ready={isLoaded}>
                <div
                    ref={galleryRef}
                    className={styles.gallery}
                    data-phase="stacked"
                >
                    {IMG.map((item, index) => (
                        <div
                            key={item.url}
                            className={styles.card}
                            style={{ "--stack-z": IMG.length - index } as React.CSSProperties}
                        >
                            <div className={styles.cardInner}>
                                <Image
                                    src={item.url}
                                    alt={`Featured work ${index + 1}`}
                                    fill
                                    priority
                                    sizes="(max-width: 768px) 62vw, 23vw"
                                    className={styles.image}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}