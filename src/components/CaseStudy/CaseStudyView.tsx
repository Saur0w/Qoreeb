"use client";

import styles from "./CaseStudyView.module.scss";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import Image from "next/image";
import { useRef, useState } from "react";
import { usePageTransition } from "@/components/PageTransition";
import type { CaseStudyProject } from "./projects";

gsap.registerPlugin(SplitText, ScrollTrigger, useGSAP);

interface CaseStudyViewProps {
    project: CaseStudyProject;
}

/** Shared case study layout, scroll choreography, and WebGL transition target. */
export default function CaseStudyView({ project }: CaseStudyViewProps) {
    const { registerSource, registerTarget } = usePageTransition();
    const containerRef = useRef<HTMLElement>(null);
    const heroImageWrapRef = useRef<HTMLDivElement>(null);
    const heroVideoRef = useRef<HTMLVideoElement>(null);
    const lenisRef = useRef<Lenis | null>(null);
    const [activeSection, setActiveSection] = useState(
        project.sections[0]?.id ?? "summary"
    );

    const scrollToSection = (id: string) => {
        const target = document.getElementById(id);
        if (!target) return;

        if (lenisRef.current) {
            lenisRef.current.scrollTo(target, { offset: -110 });
        } else {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    };

    useGSAP(
        () => {
            const container = containerRef.current;
            if (!container) return;

            const reducedMotion = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;

            let lenis: Lenis | null = null;
            let lenisTick: ((time: number) => void) | null = null;

            if (!reducedMotion) {
                lenis = new Lenis({ smoothWheel: true, lerp: 0.1 });
                lenisRef.current = lenis;
                lenis.on("scroll", ScrollTrigger.update);
                lenisTick = (time: number) => {
                    lenis?.raf(time * 1000);
                };
                gsap.ticker.add(lenisTick);
            }

            const splits: SplitText[] = [];
            const videoSyncAbort = new AbortController();
            const scrollTriggers: ScrollTrigger[] = [];
            const mm = gsap.matchMedia();

            mm.add("(prefers-reduced-motion: reduce)", () => {
                gsap.set(
                    container.querySelectorAll(
                        "[data-hero-reveal], [data-hero-link], [data-reveal]"
                    ),
                    { autoAlpha: 1, yPercent: 0 }
                );
                gsap.set(`.${styles.liveArrowWrap}`, { autoAlpha: 1, x: 0 });
                gsap.set(`.${styles.liveLine}`, { scaleX: 1 });
                gsap.set(`.${styles.heroImageWrap}`, { autoAlpha: 1 });
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                const heroWrap = heroImageWrapRef.current;
                const heroTargets = gsap.utils.toArray<HTMLElement>(
                    "[data-hero-reveal]",
                    container
                );
                const heroLinks = gsap.utils.toArray<HTMLElement>(
                    "[data-hero-link]",
                    container
                );
                const liveArrow = container.querySelector<HTMLElement>(
                    `.${styles.liveArrowWrap}`
                );
                const liveLine = container.querySelector<HTMLElement>(
                    `.${styles.liveLine}`
                );
                const scrollBlocks = gsap.utils.toArray<HTMLElement>(
                    "[data-scroll-block]",
                    container
                );

                // Pre-split on mount so revealing during the mesh settle is pure GPU transform (zero reflow).
                const preSplit = (el: HTMLElement) => {
                    const split = SplitText.create(el, {
                        type: "lines",
                        mask: "lines",
                    });
                    splits.push(split);
                    gsap.set(split.lines, { yPercent: 110 });
                    gsap.set(el, { autoAlpha: 1 });
                    return split;
                };

                const heroSplits = heroTargets.map(preSplit);
                gsap.set(heroLinks, { autoAlpha: 1, yPercent: 110 });

                const preparedBlocks = scrollBlocks.map((block) => ({
                    block,
                    splits: Array.from(
                        block.querySelectorAll<HTMLElement>("[data-reveal]")
                    ).map(preSplit),
                }));

                let heroRevealed = false;
                const playHeroTextEntrance = (baseDelay = 0) => {
                    if (heroRevealed) return;
                    heroRevealed = true;

                    heroSplits.forEach((split, index) => {
                        gsap.to(split.lines, {
                            yPercent: 0,
                            duration: 0.72,
                            stagger: 0.032,
                            delay: baseDelay + index * 0.024,
                            ease: "power4.out",
                            clearProps: "transform",
                            onComplete: () => {
                                split.revert();
                            },
                        });
                    });

                    if (heroLinks.length > 0) {
                        gsap.to(heroLinks, {
                            yPercent: 0,
                            duration: 0.68,
                            stagger: 0.028,
                            delay: baseDelay + 0.06,
                            ease: "power4.out",
                            clearProps: "transform",
                        });
                    }

                    if (liveArrow) {
                        gsap.fromTo(
                            liveArrow,
                            { autoAlpha: 0, x: -6 },
                            {
                                autoAlpha: 1,
                                x: 0,
                                duration: 0.5,
                                delay: baseDelay + 0.16,
                                ease: "power4.out",
                                clearProps: "transform",
                            }
                        );
                    }

                    if (liveLine) {
                        gsap.to(liveLine, {
                            scaleX: 1,
                            duration: 0.72,
                            delay: baseDelay + 0.08,
                            ease: "power3.inOut",
                        });
                    }
                };

                let scrollInitialized = false;
                const initScrollReveals = () => {
                    if (scrollInitialized) return;
                    scrollInitialized = true;

                    preparedBlocks.forEach(({ block, splits: blockSplits }) => {
                        scrollTriggers.push(
                            ScrollTrigger.create({
                                trigger: block,
                                start: "top 92%",
                                once: true,
                                onEnter: () => {
                                    blockSplits.forEach((split, i) => {
                                        gsap.to(split.lines, {
                                            yPercent: 0,
                                            duration: 0.74,
                                            stagger: 0.035,
                                            delay: i * 0.04,
                                            ease: "power4.out",
                                            clearProps: "transform",
                                            onComplete: () => {
                                                split.revert();
                                            },
                                        });
                                    });
                                },
                            })
                        );
                    });

                    ScrollTrigger.refresh();
                };

                const arriving =
                    heroWrap &&
                    registerTarget(project.id, heroWrap, {
                        onTextReveal: () => {
                            playHeroTextEntrance();
                            initScrollReveals();
                        },
                        onArrive: (handoff, onReady) => {
                            playHeroTextEntrance();
                            initScrollReveals();
                            gsap.set(heroWrap, { autoAlpha: 1 });
                            lenis?.start();

                            const video = heroVideoRef.current;
                            const targetTime = handoff?.videoCurrentTime;
                            if (!video || typeof targetTime !== "number") {
                                requestAnimationFrame(() => onReady?.());
                                return;
                            }

                            const syncAndPlay = () => {
                                if (Math.abs(video.currentTime - targetTime) > 0.04) {
                                    video.currentTime = targetTime;
                                }
                                const completeSync = () => {
                                    void video.play().catch(() => {});
                                    requestAnimationFrame(() => onReady?.());
                                };
                                if (video.seeking) {
                                    video.addEventListener("seeked", completeSync, {
                                        once: true,
                                        signal: videoSyncAbort.signal,
                                    });
                                } else {
                                    completeSync();
                                }
                            };

                            if (video.readyState >= 2) {
                                syncAndPlay();
                            } else {
                                video.addEventListener("loadeddata", syncAndPlay, {
                                    once: true,
                                    signal: videoSyncAbort.signal,
                                });
                            }
                        },
                    });

                if (heroWrap) {
                    const exitSplitTargets = gsap.utils.toArray<HTMLElement>(
                        "[data-hero-reveal], [data-reveal]",
                        container
                    );
                    const playExit = () => {
                        lenis?.stop();
                        splits.forEach((s) => s.revert());
                        splits.length = 0;

                        const exitTargets = exitSplitTargets.filter((el) => {
                            const r = el.getBoundingClientRect();
                            return r.bottom > 0 && r.top < window.innerHeight;
                        });
                        if (exitTargets.length > 0) {
                            const exitSplit = SplitText.create(exitTargets, {
                                type: "lines",
                                mask: "lines",
                            });
                            splits.push(exitSplit);
                            gsap.to(exitSplit.lines, {
                                yPercent: -115,
                                duration: 0.22,
                                stagger: { amount: 0.05, from: "start" },
                                ease: "power3.in",
                            });
                        }
                        if (heroLinks.length > 0) {
                            gsap.to(heroLinks, {
                                yPercent: -115,
                                duration: 0.22,
                                stagger: { amount: 0.04, from: "start" },
                                ease: "power3.in",
                            });
                        }
                        if (liveArrow) {
                            gsap.to(liveArrow, {
                                x: 6,
                                autoAlpha: 0,
                                duration: 0.2,
                                ease: "power3.in",
                            });
                        }
                        if (liveLine) {
                            gsap.to(liveLine, {
                                scaleX: 0,
                                duration: 0.22,
                                ease: "power3.inOut",
                            });
                        }
                    };

                    registerSource(project.id, {
                        el: heroWrap,
                        video: heroVideoRef.current,
                        imageSrc: project.heroImage.src,
                        cardImageSrc: project.cardImageSrc,
                        onExit: playExit,
                    });
                }

                if (arriving) {
                    lenis?.stop();
                    gsap.set(heroWrap, { autoAlpha: 0 });
                } else {
                    if (heroWrap) {
                        gsap.set(heroWrap, { autoAlpha: 1 });
                    }
                    playHeroTextEntrance(0.06);
                    initScrollReveals();
                }
            });

            project.sections.forEach(({ id }) => {
                const sectionEl = document.getElementById(id);
                if (!sectionEl) return;

                scrollTriggers.push(
                    ScrollTrigger.create({
                        trigger: sectionEl,
                        start: "top 48%",
                        end: "bottom 48%",
                        onEnter: () => setActiveSection(id),
                        onEnterBack: () => setActiveSection(id),
                    })
                );
            });

            ScrollTrigger.refresh();

            return () => {
                videoSyncAbort.abort();
                registerSource(project.id, null);
                registerTarget(project.id, null);
                scrollTriggers.forEach((t) => t.kill());
                splits.forEach((s) => s.revert());
                if (lenisTick) gsap.ticker.remove(lenisTick);
                lenis?.destroy();
                lenisRef.current = null;
            };
        },
        { scope: containerRef }
    );

    const handlePlaceholderClick = (
        e: React.MouseEvent<HTMLAnchorElement>,
        href: string
    ) => {
        if (href.startsWith("#")) e.preventDefault();
    };

    return (
        <section
            className={`${styles.caseStudy} ${
                project.heroLayout === "wide" ? styles.wide : ""
            }`}
            ref={containerRef}
        >
            <div className={styles.heroStage}>
                <aside className={styles.sidebar} aria-label="Case study details">
                    <h1 className={styles.title} data-hero-reveal>
                        {project.title}
                    </h1>

                    <dl className={styles.metaGrid}>
                        {project.meta.map(({ label, lines }) => (
                            <div key={label} className={styles.metaRow}>
                                <dt className={styles.metaLabel} data-hero-reveal>
                                    {label}
                                </dt>
                                <dd className={styles.metaValue} data-hero-reveal>
                                    {lines.map((line, i) => (
                                        <span key={line}>
                                            {line}
                                            {i < lines.length - 1 && <br />}
                                        </span>
                                    ))}
                                </dd>
                            </div>
                        ))}

                        <div className={styles.metaRow}>
                            <dt className={styles.metaLabel} data-hero-reveal>
                                Dev
                            </dt>
                            <dd className={styles.metaValue}>
                                <span className={styles.mask}>
                                    <a
                                        href={project.dev.href}
                                        onClick={(e) =>
                                            handlePlaceholderClick(e, project.dev.href)
                                        }
                                        className={styles.devLink}
                                        data-hero-link
                                    >
                                        {project.dev.name}
                                    </a>
                                </span>
                            </dd>
                        </div>

                        <div className={styles.metaRow}>
                            <dt className={styles.metaLabel} aria-hidden="true" />
                            <dd className={styles.metaValue}>
                                <a
                                    href={project.liveSiteHref}
                                    onClick={(e) =>
                                        handlePlaceholderClick(e, project.liveSiteHref)
                                    }
                                    className={styles.liveSite}
                                >
                                    <span className={styles.mask}>
                                        <span className={styles.liveText} data-hero-link>
                                            Live Site
                                        </span>
                                    </span>
                                    <span className={styles.liveArrowWrap}>
                                        <svg
                                            className={styles.liveArrow}
                                            width="14"
                                            height="14"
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
                                    <span className={styles.liveLine} aria-hidden="true" />
                                </a>
                            </dd>
                        </div>
                    </dl>

                    <nav className={styles.indexGrid} aria-label="Case study sections">
                        <span className={styles.metaLabel} data-hero-reveal>
                            Case
                            <br />
                            Study
                        </span>
                        <ul className={styles.indexList}>
                            {project.sections.map(({ id, label }) => {
                                const isActive = activeSection === id;
                                return (
                                    <li key={id} className={styles.indexItem}>
                                        <span className={styles.mask}>
                                            <button
                                                type="button"
                                                onClick={() => scrollToSection(id)}
                                                data-hero-link
                                                className={`${styles.indexBtn} ${
                                                    isActive ? styles.indexActive : ""
                                                }`}
                                                aria-current={isActive ? "true" : undefined}
                                            >
                                                {label}
                                            </button>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>
                </aside>

                <div
                    className={styles.heroImageWrap}
                    ref={heroImageWrapRef}
                    style={
                        project.heroAspectRatio
                            ? { aspectRatio: project.heroAspectRatio }
                            : undefined
                    }
                >
                    {project.heroVideo ? (
                        <video
                            ref={heroVideoRef}
                            src={project.heroVideo}
                            poster={project.heroImage.src}
                            autoPlay
                            loop
                            muted
                            playsInline
                            preload="auto"
                            className={styles.heroImage}
                            aria-label={project.heroImage.alt}
                        />
                    ) : (
                        <Image
                            src={project.heroImage.src}
                            alt={project.heroImage.alt}
                            fill
                            preload
                            sizes={
                                project.heroLayout === "wide"
                                    ? "(max-width: 768px) 92vw, 56vw"
                                    : "(max-width: 768px) 88vw, 25vw"
                            }
                            className={styles.heroImage}
                        />
                    )}
                </div>
            </div>

            <div className={styles.narrative}>
                {project.sections.map(({ id, label, entries, indented }) => (
                    <section
                        key={id}
                        id={id}
                        className={styles.storySection}
                        data-scroll-block
                    >
                        <h2 className={styles.sectionHeading} data-reveal>
                            {label}
                        </h2>
                        <div className={styles.sectionBody}>
                            {entries.map((entry, index) => (
                                <div key={index} className={styles.entryBlock}>
                                    {entry.subheading && (
                                        <h3 className={styles.entryHeading} data-reveal>
                                            {entry.subheading}
                                        </h3>
                                    )}
                                    <p
                                        className={`${styles.bodyText} ${
                                            indented ? styles.indented : ""
                                        }`}
                                        data-reveal
                                    >
                                        {entry.body}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </section>
    );
}
