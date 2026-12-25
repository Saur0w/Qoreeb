"use client";

import styles from "./style.module.scss";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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
    backVideoSrc?: string;
    backImageSrc?: string;
    zoom?: number;
    objectPosition?: string;
    zoomOrigin?: string;
}

const formatIndex = (index: number) =>
    `(${String(index + 1).padStart(2, "0")})`;

const IMG: GalleryItem[] = [
    {
        url: "/images/projects/1.png",
        title: "OR Architecture",
        href: "/case-study/qr",
        targetId: "qr",
        backVideoSrc: "/videos/QR/Landing.mp4",
    },
    {
        url: "/images/projects/2.png",
        title: "Orbita Lamp",
        href: "/case-study/orbita",
        targetId: "orbita",
        backVideoSrc: "/videos/orbita/landing.mp4",
    },
    {
        url: "/images/projects/3.png",
        title: "Nicolas Pomares",
        href: "/case-study/nicolas-pomares",
        targetId: "nicolas-pomares",
        backVideoSrc: "/videos/NP/Landing.mp4",
        zoom: 2.75,
        objectPosition: "50% 4%",
        zoomOrigin: "50% 10%",
    },
    {
        url: "/images/projects/4.png",
        title: "Nicolas Baque",
        href: "/case-study/nicolas-baque",
        targetId: "nicolas-baque",
        backVideoSrc: "/videos/NB/Landing.mp4",
    },
    { url: "/images/projects/5.png", title: "Naseeb by Qadr" },
    { url: "/images/projects/6.jpg", title: "Arte Della Luce" },
    { url: "/images/projects/7.jpg", title: "Stride" },
];

const ZOOM_KEYWORDS: Record<string, number> = {
    left: 0,
    top: 0,
    center: 50,
    right: 100,
    bottom: 100,
};

function parseOriginAxis(token: string | undefined): number {
    if (!token) return 50;
    if (token in ZOOM_KEYWORDS) return ZOOM_KEYWORDS[token];
    const parsed = Number.parseFloat(token);
    return Number.isFinite(parsed) ? parsed : 50;
}

// Size the image box in layout pixels (not transform: scale) so the browser
// rasterizes the zoomed image at full resolution instead of upscaling a card-sized layer.
function getZoomBoxStyle(zoom?: number, origin?: string): React.CSSProperties | undefined {
    if (!zoom || zoom === 1) return undefined;
    const [xToken, yToken] = (origin ?? "50% 50%").trim().split(/\s+/);
    const ox = parseOriginAxis(xToken);
    const oy = parseOriginAxis(yToken ?? xToken);
    return {
        position: "absolute",
        width: `${zoom * 100}%`,
        height: `${zoom * 100}%`,
        left: `${-ox * (zoom - 1)}%`,
        top: `${-oy * (zoom - 1)}%`,
    };
}

interface LandingProps {
    onLoadComplete?: () => void;
}

export default function Landing({ onLoadComplete }: LandingProps = {}) {
    const router = useRouter();
    const {
        isTransitioning,
        transitionDirection,
        preloadVideo,
        preloadImage,
        startTransition,
        hasPendingReturn,
        registerTarget,
    } = usePageTransition();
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
    const exitSplitRef = useRef<SplitText | null>(null);
    const [isLoaded, setIsLoaded] = useState(() => hasPendingReturn() !== null);

    const handleLoadComplete = useCallback(() => {
        setIsLoaded(true);
        onLoadComplete?.();
    }, [onLoadComplete]);

    useEffect(() => {
        IMG.forEach((entry) => {
            if (entry.href) router.prefetch(entry.href);
            if (entry.backVideoSrc) preloadVideo(entry.backVideoSrc);
            if (entry.backImageSrc) preloadImage(entry.backImageSrc);
        });
    }, [preloadImage, preloadVideo, router]);

    const handleGalleryPointerOver = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            const anchor = (e.target as HTMLElement).closest<HTMLAnchorElement>(
                "a[href]"
            );
            const href = anchor?.getAttribute("href");
            if (!href) return;
            const item = IMG.find((entry) => entry.href === href);
            if (!item) return;
            if (item.href) router.prefetch(item.href);
            if (item.backVideoSrc) preloadVideo(item.backVideoSrc);
            if (item.backImageSrc) preloadImage(item.backImageSrc);
        },
        [preloadImage, preloadVideo, router]
    );

    const handleGalleryClick = useCallback(
        (e: React.MouseEvent<HTMLDivElement>) => {
            if (
                isTransitioning ||
                e.metaKey ||
                e.ctrlKey ||
                e.shiftKey ||
                e.altKey ||
                e.button !== 0
            ) {
                return;
            }
            const anchor = (e.target as HTMLElement).closest<HTMLAnchorElement>(
                "a[href]"
            );
            const href = anchor?.getAttribute("href");
            if (!href || !href.startsWith("/")) return;

            const item = IMG.find((entry) => entry.href === href);
            const image = anchor?.querySelector("img");
            if (!item?.targetId || !image) return;

            e.preventDefault();

            const reducedMotion = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;

            if (!reducedMotion) {
                exitSplitRef.current?.revert();
                exitSplitRef.current = null;
                introSplitRef.current?.revert();
                introSplitRef.current = null;
                splitRef.current?.revert();
                splitRef.current = null;

                const introTargets = [introCopyRef.current, ctaTextRef.current].filter(
                    (el): el is HTMLElement => el !== null
                );
                const titleTargets = galleryRef.current
                    ? Array.from(
                          galleryRef.current.querySelectorAll<HTMLElement>(
                              `.${styles.cardTitle}`
                          )
                      )
                    : [];

                if (introTargets.length > 0 || titleTargets.length > 0) {
                    const exitSplit = SplitText.create(
                        [...introTargets, ...titleTargets],
                        { type: "lines", mask: "lines" }
                    );
                    exitSplitRef.current = exitSplit;

                    const introSet = new Set(introTargets);
                    const introLines = exitSplit.lines.filter((line) => {
                        let node: HTMLElement | null = line as HTMLElement;
                        while (node) {
                            if (introSet.has(node)) return true;
                            node = node.parentElement;
                        }
                        return false;
                    });
                    const titleLines = exitSplit.lines.filter(
                        (line) => !introLines.includes(line)
                    );

                    if (introLines.length > 0) {
                        gsap.to(introLines, {
                            yPercent: -115,
                            duration: 0.22,
                            stagger: { amount: 0.06, from: "start" },
                            ease: "power3.in",
                        });
                    }
                    if (titleLines.length > 0) {
                        gsap.to(titleLines, {
                            yPercent: -115,
                            duration: 0.21,
                            stagger: { amount: 0.05, from: "start" },
                            ease: "power3.in",
                        });
                    }
                }

                if (ctaArrowRef.current) {
                    gsap.to(ctaArrowRef.current, {
                        x: 8,
                        autoAlpha: 0,
                        duration: 0.2,
                        ease: "power3.in",
                    });
                }
            }

            startTransition({
                image,
                href,
                targetId: item.targetId,
                backVideoSrc: item.backVideoSrc,
                backImageSrc: item.backImageSrc,
            });
        },
        [isTransitioning, startTransition]
    );

    //Mask Reveal, Stacked
    useGSAP(
        () => {
            const gallery = galleryRef.current;
            if (!gallery || hasFlippedRef.current || hasPendingReturn() !== null) return;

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
                            duration: 0.5,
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
            if (!isLoaded) return;
            const gallery = galleryRef.current;
            if (!gallery) return;

            // Next reactivates the cached page on Back. Rebuild the loop without replaying the intro.
            const pendingReturnId = hasPendingReturn();
            const returning = hasFlippedRef.current;
            hasFlippedRef.current = true;

            const cards = gsap.utils.toArray<HTMLElement>(`.${styles.card}`);
            const cardInners = gsap.utils.toArray<HTMLElement>(
                `.${styles.cardInner}`
            );

            const cleanupAll = () => {
                exitSplitRef.current?.revert();
                exitSplitRef.current = null;
                introSplitRef.current?.revert();
                introSplitRef.current = null;
                splitRef.current?.revert();
                splitRef.current = null;
                cleanupLoopRef.current?.();
                cleanupLoopRef.current = null;
            };

            if (pendingReturnId) {
                gallery.dataset.phase = "expanded";
                gsap.set(cardInners, { clipPath: "inset(0% 0% 0% 0%)" });
                gsap.set(gallery.querySelectorAll(`.${styles.image}`), { scale: 1 });
                cleanupLoopRef.current?.();
                cleanupLoopRef.current = createInfiniteGallery({ gallery });

                const returnImg = gallery.querySelector<HTMLImageElement>(
                    `.${styles.card}[data-target-id="${pendingReturnId}"]:not([aria-hidden="true"]) img`
                );

                const introTargets = [introCopyRef.current, ctaTextRef.current].filter(
                    (el): el is HTMLElement => el !== null
                );
                const titleTargets = Array.from(
                    gallery.querySelectorAll<HTMLElement>(`.${styles.cardTitle}`)
                );
                const originalTitles = Array.from(
                    gallery.querySelectorAll<HTMLElement>(
                        `.${styles.card}:not([aria-hidden="true"]) .${styles.cardTitle}`
                    )
                );

                gsap.set(titleTargets, { autoAlpha: 1 });
                if (introRef.current) gsap.set(introRef.current, { autoAlpha: 1 });
                if (ctaArrowRef.current) {
                    gsap.set(ctaArrowRef.current, { autoAlpha: 0, x: -6 });
                }
                if (ctaLineRef.current) gsap.set(ctaLineRef.current, { scaleX: 0 });

                introSplitRef.current?.revert();
                splitRef.current?.revert();
                const introSplit = SplitText.create(introTargets, {
                    type: "lines",
                    mask: "lines",
                });
                const titleSplit = SplitText.create(originalTitles, {
                    type: "lines",
                    mask: "lines",
                });
                introSplitRef.current = introSplit;
                splitRef.current = titleSplit;

                gsap.set(introSplit.lines, { yPercent: 110 });
                gsap.set(titleSplit.lines, { yPercent: 110 });

                let revealed = false;
                const playReturnReveal = () => {
                    if (revealed) return;
                    revealed = true;
                    gsap.to(introSplit.lines, {
                        yPercent: 0,
                        duration: 0.72,
                        stagger: 0.032,
                        ease: "power4.out",
                        clearProps: "transform",
                        onComplete: () => {
                            introSplit.revert();
                            if (introSplitRef.current === introSplit) {
                                introSplitRef.current = null;
                            }
                        },
                    });
                    gsap.to(titleSplit.lines, {
                        yPercent: 0,
                        duration: 0.68,
                        stagger: 0.03,
                        ease: "power4.out",
                        clearProps: "transform",
                        onComplete: () => {
                            titleSplit.revert();
                            if (splitRef.current === titleSplit) {
                                splitRef.current = null;
                            }
                        },
                    });
                    if (ctaArrowRef.current) {
                        gsap.to(ctaArrowRef.current, {
                            autoAlpha: 1,
                            x: 0,
                            duration: 0.48,
                            delay: 0.14,
                            ease: "power4.out",
                            clearProps: "transform",
                        });
                    }
                    if (ctaLineRef.current) {
                        gsap.to(ctaLineRef.current, {
                            scaleX: 1,
                            duration: 0.7,
                            delay: 0.06,
                            ease: "power3.inOut",
                        });
                    }
                };

                if (returnImg) {
                    returnImg.dataset.flightSource = "";
                    const registered = registerTarget(pendingReturnId, returnImg, {
                        onTextReveal: playReturnReveal,
                        onArrive: (_handoff, onReady) => {
                            playReturnReveal();
                            delete returnImg.dataset.flightSource;
                            requestAnimationFrame(() => onReady?.());
                        },
                    });
                    if (!registered) {
                        delete returnImg.dataset.flightSource;
                        playReturnReveal();
                    }
                } else {
                    playReturnReveal();
                }

                return () => {
                    registerTarget(pendingReturnId, null);
                    if (returnImg) delete returnImg.dataset.flightSource;
                    cleanupAll();
                };
            }

            if (returning || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                gallery.dataset.phase = "expanded";
                gsap.set(cardInners, { clipPath: "inset(0% 0% 0% 0%)" });
                if (introRef.current) gsap.set(introRef.current, { autoAlpha: 1 });
                if (ctaArrowRef.current) gsap.set(ctaArrowRef.current, { autoAlpha: 1, x: 0 });
                if (ctaLineRef.current) gsap.set(ctaLineRef.current, { scaleX: 1 });
                cleanupLoopRef.current?.();
                cleanupLoopRef.current = createInfiniteGallery({ gallery });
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
            className={`${styles.landing} ${
                isTransitioning && transitionDirection === "forward" ? styles.isLeaving : ""
            }`}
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
                    onPointerOver={handleGalleryPointerOver}
                    onClick={handleGalleryClick}
                >
                    {IMG.map((item, index) => {
                        const cardBody = (
                            <>
                                <span className={styles.cardTitle}>
                                    {item.title} {formatIndex(index)}
                                </span>
                                <div className={styles.cardInner} data-card-frame>
                                    <div
                                        className={styles.imageZoom}
                                        style={getZoomBoxStyle(item.zoom, item.zoomOrigin)}
                                    >
                                        <Image
                                            src={item.url}
                                            alt={item.title}
                                            fill
                                            priority
                                            unoptimized={Boolean(item.zoom)}
                                            sizes="(max-width: 768px) 62vw, 23vw"
                                            className={styles.image}
                                            style={
                                                item.objectPosition
                                                    ? { objectPosition: item.objectPosition }
                                                    : undefined
                                            }
                                        />
                                    </div>
                                </div>
                            </>
                        );

                        return (
                            <div
                                key={item.url}
                                className={styles.card}
                                data-target-id={item.targetId}
                                data-clickable={item.href ? "true" : undefined}
                                style={{ "--stack-z": IMG.length - index } as React.CSSProperties}
                            >
                                {item.href ? (
                                    <Link
                                        href={item.href}
                                        onNavigate={(event) => event.preventDefault()}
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
