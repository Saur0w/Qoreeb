"use client";

import styles from "./CaseStudyView.module.scss";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import Image from "next/image";
import { Fragment, useRef, useState } from "react";
import { usePageTransition } from "@/components/PageTransition";
import type { CaseStudyProject } from "./projects";

gsap.registerPlugin(SplitText, ScrollTrigger, useGSAP);

interface CaseStudyViewProps {
    project: CaseStudyProject;
    afterSection?: Record<string, React.ReactNode>;
}

interface PreparedBlock {
    block: HTMLElement;
    targets: HTMLElement[];
    splits: SplitText[];
    revealed: boolean;
}

/** Shared case study layout, scroll choreography, and WebGL transition target. */
export default function CaseStudyView({
    project,
    afterSection,
}: CaseStudyViewProps) {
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

        const offset = window.innerWidth <= 768 ? -80 : -110;

        if (lenisRef.current) {
            lenisRef.current.scrollTo(target, { offset });
        } else {
            const top =
                target.getBoundingClientRect().top + window.scrollY + offset;
            window.scrollTo({ top, behavior: "auto" });
        }
    };

    useGSAP(
        () => {
            const container = containerRef.current;
            if (!container) return;

            setActiveSection(project.sections[0]?.id ?? "summary");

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

                let disposed = false;
                let splitsReady = false;
                let heroRevealed = false;
                let pendingHeroDelay: number | null = null;
                let scrollInitialized = false;
                let scrollInitRequested = false;

                let heroSplits: SplitText[] = [];
                const preparedBlocks: PreparedBlock[] = [];

                const createSplit = (el: HTMLElement, initialY = 120) => {
                    const split = SplitText.create(el, {
                        type: "lines",
                        mask: "lines",
                        linesClass: "cs-split-line",
                    });
                    splits.push(split);
                    if (initialY === 0) {
                        gsap.set(split.lines, { clearProps: "transform" });
                    } else {
                        gsap.set(split.lines, { yPercent: initialY });
                    }
                    gsap.set(el, { autoAlpha: 1 });
                    return split;
                };

                const revertSplit = (split: SplitText) => {
                    gsap.killTweensOf(split.lines);
                    split.revert();
                    const idx = splits.indexOf(split);
                    if (idx !== -1) splits.splice(idx, 1);
                };

                gsap.set(heroLinks, { autoAlpha: 1, yPercent: 120 });

                const playHeroTextEntrance = (baseDelay = 0) => {
                    if (heroRevealed || disposed) return;
                    if (!splitsReady) {
                        pendingHeroDelay = baseDelay;
                        return;
                    }
                    heroRevealed = true;

                    // Keep SplitText nodes intact after settle to avoid revert() reflow/kerning snap.
                    heroSplits.forEach((split, index) => {
                        gsap.to(split.lines, {
                            yPercent: 0,
                            duration: 0.72,
                            stagger: 0.032,
                            delay: baseDelay + index * 0.024,
                            ease: "power4.out",
                            clearProps: "transform",
                        });
                    });

                    if (heroLinks.length > 0) {
                        gsap.to(heroLinks, {
                            yPercent: 0,
                            duration: 0.68,
                            stagger: { amount: 0.22, from: "start" },
                            delay: baseDelay + 0.05,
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

                const initScrollReveals = () => {
                    if (scrollInitialized || disposed) return;
                    if (!splitsReady) {
                        scrollInitRequested = true;
                        return;
                    }
                    scrollInitialized = true;

                    preparedBlocks.forEach((item) => {
                        scrollTriggers.push(
                            ScrollTrigger.create({
                                trigger: item.block,
                                start: "top 92%",
                                once: true,
                                onEnter: () => {
                                    item.revealed = true;
                                    item.splits.forEach((split, i) => {
                                        gsap.to(split.lines, {
                                            yPercent: 0,
                                            duration: 0.74,
                                            stagger: 0.035,
                                            delay: i * 0.04,
                                            ease: "power4.out",
                                            clearProps: "transform",
                                        });
                                    });
                                },
                            })
                        );
                    });

                    ScrollTrigger.refresh();
                };

                const prepareSplits = () => {
                    if (disposed || splitsReady) return;
                    splitsReady = true;

                    heroSplits = heroTargets.map((el) => createSplit(el, 120));

                    scrollBlocks.forEach((block) => {
                        const targets = gsap.utils.toArray<HTMLElement>(
                            "[data-reveal]",
                            block
                        );
                        preparedBlocks.push({
                            block,
                            targets,
                            splits: targets.map((el) => createSplit(el, 120)),
                            revealed: false,
                        });
                    });

                    if (pendingHeroDelay !== null) {
                        const delay = pendingHeroDelay;
                        pendingHeroDelay = null;
                        playHeroTextEntrance(delay);
                    }

                    if (scrollInitRequested) {
                        initScrollReveals();
                    }

                    ScrollTrigger.refresh();
                };

                // Wait for webfonts and a committed layout frame before measuring line breaks.
                const schedulePrepareSplits = () => {
                    requestAnimationFrame(() => {
                        if (!disposed) prepareSplits();
                    });
                };

                if (
                    typeof document !== "undefined" &&
                    document.fonts &&
                    document.fonts.status !== "loaded"
                ) {
                    document.fonts.ready.then(schedulePrepareSplits);
                } else {
                    schedulePrepareSplits();
                }

                // Re-split only when viewport width changes (ignores mobile URL bar height jitter).
                let lastWidth = window.innerWidth;
                let resizeTimer: number | null = null;

                const handleResize = () => {
                    const currentWidth = window.innerWidth;
                    if (currentWidth === lastWidth) return;
                    lastWidth = currentWidth;

                    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
                    resizeTimer = window.setTimeout(() => {
                        if (disposed || !splitsReady) return;

                        heroSplits.forEach(revertSplit);
                        heroSplits = heroTargets.map((el) =>
                            createSplit(el, heroRevealed ? 0 : 120)
                        );

                        preparedBlocks.forEach((item) => {
                            item.splits.forEach(revertSplit);
                            item.splits = item.targets.map((el) =>
                                createSplit(el, item.revealed ? 0 : 120)
                            );
                        });

                        ScrollTrigger.refresh();
                    }, 150);
                };

                window.addEventListener("resize", handleResize, {
                    passive: true,
                });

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
                                if (
                                    Math.abs(video.currentTime - targetTime) >
                                    0.04
                                ) {
                                    video.currentTime = targetTime;
                                }
                                const completeSync = () => {
                                    void video.play().catch(() => {});
                                    requestAnimationFrame(() => onReady?.());
                                };
                                if (video.seeking) {
                                    video.addEventListener(
                                        "seeked",
                                        completeSync,
                                        {
                                            once: true,
                                            signal: videoSyncAbort.signal,
                                        }
                                    );
                                } else {
                                    completeSync();
                                }
                            };

                            if (video.readyState >= 2) {
                                syncAndPlay();
                            } else {
                                video.addEventListener(
                                    "loadeddata",
                                    syncAndPlay,
                                    {
                                        once: true,
                                        signal: videoSyncAbort.signal,
                                    }
                                );
                            }
                        },
                    });

                if (heroWrap) {
                    const isInView = (el: HTMLElement) => {
                        const r = el.getBoundingClientRect();
                        return r.bottom > 0 && r.top < window.innerHeight;
                    };

                    const playExit = () => {
                        disposed = true;
                        lenis?.stop();

                        // Animate already-split visible lines directly — no revert/re-split jump on exit.
                        const exitLines: Element[] = [];
                        if (heroRevealed) {
                            heroTargets.forEach((el, idx) => {
                                const split = heroSplits[idx];
                                if (split && isInView(el)) {
                                    exitLines.push(...split.lines);
                                }
                            });
                        }

                        preparedBlocks.forEach((item) => {
                            if (!item.revealed) return;
                            item.targets.forEach((el, idx) => {
                                const split = item.splits[idx];
                                if (split && isInView(el)) {
                                    exitLines.push(...split.lines);
                                }
                            });
                        });

                        if (exitLines.length > 0) {
                            gsap.killTweensOf(exitLines);
                            gsap.to(exitLines, {
                                yPercent: -120,
                                duration: 0.22,
                                stagger: { amount: 0.05, from: "start" },
                                ease: "power3.in",
                            });
                        }

                        if (heroLinks.length > 0) {
                            gsap.killTweensOf(heroLinks);
                            gsap.to(heroLinks, {
                                yPercent: -120,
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
                        imageSrc:
                            project.heroImage?.src ??
                            project.cardImageSrc ??
                            "",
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

                return () => {
                    disposed = true;
                    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
                    window.removeEventListener("resize", handleResize);
                };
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
        { scope: containerRef, dependencies: [project.id] }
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
                <aside
                    className={styles.sidebar}
                    aria-label="Case study details"
                >
                    <h1 className={styles.title} data-hero-reveal>
                        {project.title}
                    </h1>

                    <dl className={styles.metaGrid}>
                        {project.meta.map(({ label, lines }) => (
                            <div key={label} className={styles.metaRow}>
                                <dt className={styles.metaLabel}>
                                    <span className={styles.mask}>
                                        <span
                                            className={styles.lineInner}
                                            data-hero-link
                                        >
                                            {label}
                                        </span>
                                    </span>
                                </dt>
                                <dd className={styles.metaValue}>
                                    {lines.map((line) => (
                                        <span
                                            key={line}
                                            className={styles.mask}
                                        >
                                            <span
                                                className={styles.lineInner}
                                                data-hero-link
                                            >
                                                {line}
                                            </span>
                                        </span>
                                    ))}
                                </dd>
                            </div>
                        ))}

                        <div className={styles.metaRow}>
                            <dt className={styles.metaLabel}>
                                <span className={styles.mask}>
                                    <span
                                        className={styles.lineInner}
                                        data-hero-link
                                    >
                                        Dev
                                    </span>
                                </span>
                            </dt>
                            <dd className={styles.metaValue}>
                                <span className={styles.mask}>
                                    <a
                                        href={project.dev.href}
                                        onClick={(e) =>
                                            handlePlaceholderClick(
                                                e,
                                                project.dev.href
                                            )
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
                            <dt
                                className={styles.metaLabel}
                                aria-hidden="true"
                            />
                            <dd className={styles.metaValue}>
                                <a
                                    href={project.liveSiteHref}
                                    onClick={(e) =>
                                        handlePlaceholderClick(
                                            e,
                                            project.liveSiteHref
                                        )
                                    }
                                    className={styles.liveSite}
                                >
                                    <span className={styles.mask}>
                                        <span
                                            className={styles.liveText}
                                            data-hero-link
                                        >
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
                                    <span
                                        className={styles.liveLine}
                                        aria-hidden="true"
                                    />
                                </a>
                            </dd>
                        </div>
                    </dl>

                    <nav
                        className={styles.indexGrid}
                        aria-label="Case study sections"
                    >
                        <span className={styles.metaLabel}>
                            <span className={styles.mask}>
                                <span
                                    className={styles.lineInner}
                                    data-hero-link
                                >
                                    Case
                                </span>
                            </span>
                            <span className={styles.mask}>
                                <span
                                    className={styles.lineInner}
                                    data-hero-link
                                >
                                    Study
                                </span>
                            </span>
                        </span>
                        <ul className={styles.indexList}>
                            {project.sections.map(({ id, label }) => {
                                const isActive = activeSection === id;
                                return (
                                    <li key={id} className={styles.indexItem}>
                                        <span className={styles.mask}>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    scrollToSection(id)
                                                }
                                                data-hero-link
                                                className={`${styles.indexBtn} ${
                                                    isActive
                                                        ? styles.indexActive
                                                        : ""
                                                }`}
                                                aria-current={
                                                    isActive
                                                        ? "true"
                                                        : undefined
                                                }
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
                            poster={project.heroImage?.src}
                            autoPlay
                            loop
                            muted
                            playsInline
                            preload="auto"
                            className={styles.heroImage}
                            aria-label={project.heroImage?.alt ?? project.title}
                        />
                    ) : project.heroImage ? (
                        <Image
                            src={project.heroImage.src}
                            alt={project.heroImage.alt}
                            fill
                            preload
                            sizes={
                                project.heroLayout === "wide"
                                    ? "(max-width: 768px) 92vw, (max-width: 1100px) 65vw, 52vw"
                                    : "(max-width: 768px) 92vw, 28vw"
                            }
                            className={styles.heroImage}
                        />
                    ) : null}
                </div>
            </div>

            <div className={styles.narrative}>
                {project.sections.map(
                    ({
                        id,
                        label,
                        entries,
                        mediaBefore,
                        subSections,
                    }) => {
                        const hasSubheadings = entries.some((e) => e.subheading);
                        return (
                            <div key={id} className={styles.sectionGroup}>
                                {mediaBefore && (
                                    <div
                                        className={styles.mediaWrap}
                                        style={{
                                            aspectRatio:
                                                mediaBefore.aspectRatio ??
                                                "1440 / 1024",
                                        }}
                                    >
                                        {mediaBefore.video ? (
                                            <video
                                                src={mediaBefore.video}
                                                poster={mediaBefore.src}
                                                autoPlay
                                                loop
                                                muted
                                                playsInline
                                                preload="metadata"
                                                className={styles.heroImage}
                                                aria-label={mediaBefore.alt}
                                            />
                                        ) : (
                                            <Image
                                                src={mediaBefore.src}
                                                alt={mediaBefore.alt}
                                                fill
                                                sizes="(max-width: 768px) 92vw, (max-width: 1100px) 92vw, 52vw"
                                                className={styles.heroImage}
                                            />
                                        )}
                                    </div>
                                )}

                                <section
                                    id={id}
                                    className={styles.storySection}
                                    data-scroll-block
                                >
                                    <h2
                                        className={styles.sectionHeading}
                                        data-reveal
                                    >
                                        {label}
                                    </h2>
                                    <div
                                        className={`${styles.sectionBody} ${
                                            hasSubheadings
                                                ? ""
                                                : styles.sectionBodyPlain
                                        }`}
                                    >
                                        {entries.map((entry, index) => (
                                            <div
                                                key={index}
                                                className={styles.entryBlock}
                                            >
                                                {entry.subheading && (
                                                    <h3
                                                        className={
                                                            styles.entryHeading
                                                        }
                                                        data-reveal
                                                    >
                                                        {entry.subheading}
                                                    </h3>
                                                )}
                                                <p
                                                    className={styles.bodyText}
                                                    data-reveal
                                                >
                                                    {entry.body}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                {afterSection?.[id] && (
                                    <div className={styles.mediaWrapAfter}>
                                        {afterSection[id]}
                                    </div>
                                )}

                                {subSections && subSections.length > 0 && (
                                    <div className={styles.subSections}>
                                        {subSections.map((sub, subIndex) => {
                                            const subHasHeadings =
                                                sub.entries.some(
                                                    (e) => e.subheading
                                                );
                                            const labelLines =
                                                sub.label.split("\n");
                                            return (
                                                <div
                                                    key={subIndex}
                                                    className={
                                                        styles.subSectionGroup
                                                    }
                                                >
                                                    <div
                                                        className={
                                                            styles.storySection
                                                        }
                                                        data-scroll-block
                                                    >
                                                        <h3
                                                            className={
                                                                styles.sectionHeading
                                                            }
                                                            data-reveal
                                                        >
                                                            {labelLines.map(
                                                                (line, i) => (
                                                                    <Fragment
                                                                        key={i}
                                                                    >
                                                                        {line}
                                                                        {i <
                                                                            labelLines.length -
                                                                                1 && (
                                                                            <br />
                                                                        )}
                                                                    </Fragment>
                                                                )
                                                            )}
                                                        </h3>
                                                        <div
                                                            className={`${
                                                                styles.sectionBody
                                                            } ${
                                                                subHasHeadings
                                                                    ? ""
                                                                    : styles.sectionBodyPlain
                                                            }`}
                                                        >
                                                            {sub.entries.map(
                                                                (
                                                                    entry,
                                                                    entryIndex
                                                                ) => (
                                                                    <div
                                                                        key={
                                                                            entryIndex
                                                                        }
                                                                        className={
                                                                            styles.entryBlock
                                                                        }
                                                                    >
                                                                        {entry.subheading && (
                                                                            <h4
                                                                                className={
                                                                                    styles.entryHeading
                                                                                }
                                                                                data-reveal
                                                                            >
                                                                                {
                                                                                    entry.subheading
                                                                                }
                                                                            </h4>
                                                                        )}
                                                                        <p
                                                                            className={
                                                                                styles.bodyText
                                                                            }
                                                                            data-reveal
                                                                        >
                                                                            {
                                                                                entry.body
                                                                            }
                                                                        </p>
                                                                    </div>
                                                                )
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    }
                )}
            </div>
        </section>
    );
}