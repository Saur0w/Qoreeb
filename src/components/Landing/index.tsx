"use client";

import styles from "./style.module.scss";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { useCallback, useRef, useState } from "react";
import Loader from "@/components/Loader";
import Image from "next/image";
import Link from "next/link";
import { createInfiniteGallery } from "@/utils/infiniteGallery";
import { usePageTransition } from "@/components/PageTransition";

gsap.registerPlugin(useGSAP, Flip, SplitText);

interface GalleryItem {
    url: string;
    title: string;
    href?: string;
    targetId?: string;
}

const IMG: GalleryItem[] = [
    {
        url: "/images/projects/1.png",
        title: "OR Architecture (01)",
        href: "/case-study/qr",
        targetId: "qr",
    },
    { url: "/images/projects/2.png", title: "Orbita Lamp (02)" },
    { url: "/images/projects/3.png", title: "Nicolas Pomares (03)" },
    { url: "/images/projects/5.png", title: "Naseeb by Qadr (05)" },
    { url: "/images/projects/6.jpg", title: "Arte Della Luce (06)" },
    { url: "/images/projects/7.jpg", title: "Stride(07)" },
];

export default function Landing() {
    const { preloadTexture, startTransition } = usePageTransition();
    const landingRef = useRef<HTMLElement>(null);
    const galleryRef = useRef<HTMLDivElement>(null);
    const introRef = useRef<HTMLDivElement>(null);
    const introCopyRef = useRef<HTMLParagraphElement>(null);
    const ctaTextRef = useRef<HTMLSpanElement>(null);
    const ctaArrowRef = useRef<HTMLSpanElement>(null);
    const ctaLineRef = useRef<HTMLSpanElement>(null);
    const hasFlippedRef = useRef(false);
    const cleanupLoopRef = useRef<(() => void) | null>(null);
    const splitRef = useRef<SplitText | null>(null);
    const introSplitRef = useRef<SplitText | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [leavingUrl, setLeavingUrl] = useState<string | null>(null);

    const handleLoadComplete = useCallback(() => {
        setIsLoaded(true);
    }, []);

    const handleGalleryClick = useCallback(
        (e: React.MouseEvent<HTMLDivElement>) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                return;
            }
            const anchor = (e.target as HTMLElement).closest<HTMLAnchorElement>(
                "a[href]"
            );
            const href = anchor?.getAttribute("href");
            if (!href || !href.startsWith("/")) return;

            const item = IMG.find((entry) => entry.href === href);
            if (!item) return;

            const cardInner =
                anchor?.querySelector<HTMLElement>(`.${styles.cardInner}`) ?? anchor;
            if (!cardInner) return;

            e.preventDefault();
            const fromRect = cardInner.getBoundingClientRect();
            setLeavingUrl(item.url);

            startTransition({
                imageSrc: item.url,
                fromRect,
                href,
                targetId: item.targetId ?? "qr",
            });
        },
        [startTransition]
    );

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

            const cleanupAll = () => {
                introSplitRef.current?.revert();
                introSplitRef.current = null;
                splitRef.current?.revert();
                splitRef.current = null;
                cleanupLoopRef.current?.();
                cleanupLoopRef.current = null;
            };

            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                gallery.dataset.phase = "expanded";
                gsap.set(cardInners, { clipPath: "inset(0% 0% 0% 0%)" });
                if (introRef.current) gsap.set(introRef.current, { autoAlpha: 1 });
                if (ctaArrowRef.current) gsap.set(ctaArrowRef.current, { autoAlpha: 1, x: 0 });
                if (ctaLineRef.current) gsap.set(ctaLineRef.current, { scaleX: 1 });
                cleanupLoopRef.current?.();
                cleanupLoopRef.current = createInfiniteGallery({ gallery });
                IMG.forEach((item) => {
                    if (item.href) preloadTexture(item.url);
                });
                gsap.set(
                    gallery.querySelectorAll(`.${styles.cardTitle}`),
                    { autoAlpha: 1 }
                );
                return cleanupAll;
            }

            if (introRef.current && introCopyRef.current && ctaTextRef.current) {
                introSplitRef.current?.revert();
                const introSplit = SplitText.create(
                    [introCopyRef.current, ctaTextRef.current],
                    { type: "lines", mask: "lines" }
                );
                introSplitRef.current = introSplit;

                gsap.set(introRef.current, { autoAlpha: 1 });

                const introTl = gsap.timeline({
                    delay: 0.3,
                    onComplete: () => {
                        introSplit.revert();
                        if (introSplitRef.current === introSplit) {
                            introSplitRef.current = null;
                        }
                    },
                });

                introTl.from(introSplit.lines, {
                    yPercent: 110,
                    duration: 0.8,
                    stagger: 0.06,
                    ease: "power3.out",
                    clearProps: "transform",
                });

                if (ctaArrowRef.current) {
                    introTl.fromTo(
                        ctaArrowRef.current,
                        { autoAlpha: 0, x: -6 },
                        { autoAlpha: 1, x: 0, duration: 0.5, ease: "power3.out", clearProps: "transform" },
                        "-=0.45"
                    );
                }

                if (ctaLineRef.current) {
                    introTl.to(
                        ctaLineRef.current,
                        { scaleX: 1, duration: 0.75, ease: "power3.inOut" },
                        "-=0.55"
                    );
                }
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
                    splitRef.current?.revert();
                    cleanupLoopRef.current?.();
                    cleanupLoopRef.current = createInfiniteGallery({ gallery });
                    IMG.forEach((item) => {
                        if (item.href) preloadTexture(item.url);
                    });

                    const originalTitles = Array.from(
                        gallery.querySelectorAll<HTMLElement>(
                            `.${styles.card}:not([aria-hidden="true"]) .${styles.cardTitle}`
                        )
                    );
                    const clonedTitles = Array.from(
                        gallery.querySelectorAll<HTMLElement>(
                            `.${styles.card}[aria-hidden="true"] .${styles.cardTitle}`
                        )
                    );

                    gsap.set([...originalTitles, ...clonedTitles], { autoAlpha: 1 });

                    const split = SplitText.create(originalTitles, {
                        type: "lines",
                        mask: "lines",
                    });
                    splitRef.current = split;

                    gsap.from(split.lines, {
                        yPercent: 110,
                        duration: 0.75,
                        stagger: 0.06,
                        ease: "power3.out",
                        clearProps: "transform",
                    });
                },
            });

            return cleanupAll;
        },
        { scope: landingRef, dependencies: [isLoaded] }
    );

    return (
        <section
            className={`${styles.landing} ${leavingUrl ? styles.isLeaving : ""}`}
            ref={landingRef}
        >
            {!isLoaded && <Loader onComplete={handleLoadComplete} />}

            <div className={styles.content} data-ready={isLoaded}>
                <div className={styles.intro} ref={introRef} data-landing-reveal>
                    <p className={styles.introCopy} ref={introCopyRef}>
                        I believe great design goes beyond aesthetics. Through
                        thoughtful art direction and purposeful design, I create
                        digital experiences that connect with people, elevate
                        brands, and leave lasting impressions.
                    </p>

                    <Link href="/about" className={styles.cta}>
                        <span className={styles.ctaText} ref={ctaTextRef}>
                            Know More About Me
                        </span>
                        <span className={styles.ctaArrowWrap} ref={ctaArrowRef}>
                            <svg
                                className={styles.ctaArrow}
                                width="16"
                                height="16"
                                viewBox="0 0 16 16"
                                fill="none"
                                aria-hidden="true"
                            >
                                <path
                                    d="M3 8H13M13 8L9 4M13 8L9 12"
                                    stroke="currentColor"
                                    strokeWidth="1.4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </span>
                        <span className={styles.ctaLine} ref={ctaLineRef} aria-hidden="true" />
                    </Link>
                </div>

                <div
                    ref={galleryRef}
                    className={styles.gallery}
                    data-phase="stacked"
                    onClick={handleGalleryClick}
                >
                    {IMG.map((item, index) => {
                        const cardBody = (
                            <>
                                <span className={styles.cardTitle}>{item.title}</span>
                                <div className={styles.cardInner}>
                                    <Image
                                        src={item.url}
                                        alt={item.title}
                                        fill
                                        priority
                                        sizes="(max-width: 768px) 62vw, 23vw"
                                        className={styles.image}
                                    />
                                </div>
                            </>
                        );

                        return (
                            <div
                                key={item.url}
                                className={styles.card}
                                data-clickable={item.href ? "true" : undefined}
                                style={{ "--stack-z": IMG.length - index } as React.CSSProperties}
                            >
                                {item.href ? (
                                    <Link
                                        href={item.href}
                                        className={styles.cardLink}
                                        draggable={false}
                                        aria-label={`Open ${item.title} case study`}
                                    >
                                        {cardBody}
                                    </Link>
                                ) : (
                                    cardBody
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}