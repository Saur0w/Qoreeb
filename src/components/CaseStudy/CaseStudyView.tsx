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
    const { registerTarget } = usePageTransition();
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
            const triggers: ScrollTrigger[] = [];
            const mm = gsap.matchMedia();

            const revealSplitBlock = (
                el: HTMLElement,
                options?: { delay?: number; stagger?: number; duration?: number }
            ) => {
                const split = SplitText.create(el, {
                    type: "lines",
                    mask: "lines",
                });
                splits.push(split);

                gsap.set(el, { autoAlpha: 1 });

                return gsap.from(split.lines, {
                    yPercent: 110,
                    duration: options?.duration ?? 0.75,
                    stagger: options?.stagger ?? 0.045,
                    delay: options?.delay ?? 0,
                    ease: "power3.out",
                    clearProps: "transform",
                    onComplete: () => {
                        split.revert();
                    },
                });
            };

            mm.add("(prefers-reduced-motion: reduce)", () => {
                gsap.set(
                    container.querySelectorAll(
                        "[data-hero-reveal], [data-hero-link], [data-reveal], [data-link-reveal]"
                    ),
                    { autoAlpha: 1, yPercent: 0 }
                );
                gsap.set(`.${styles.liveArrowWrap}`, { autoAlpha: 1, x: 0 });
                gsap.set(`.${styles.liveLine}`, { scaleX: 1 });
                gsap.set(`.${styles.heroImageWrap}`, {
                    clipPath: "inset(0% 0% 0% 0%)",
                    autoAlpha: 1,
                });
                gsap.set(`.${styles.heroImage}`, { scale: 1 });
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                const heroWrap = heroImageWrapRef.current;
                const heroMedia = container.querySelector<HTMLElement>(
                    `.${styles.heroImage}`
                );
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

                const playHeroTextEntrance = (baseDelay = 0) => {
                    heroTargets.forEach((el, index) => {
                        revealSplitBlock(el, {
                            delay: baseDelay + index * 0.04,
                            duration: 0.72,
                            stagger: 0.04,
                        });
                    });

                    if (heroLinks.length > 0) {
                        gsap.set(heroLinks, { autoAlpha: 1 });
                        gsap.from(heroLinks, {
                            yPercent: 110,
                            duration: 0.7,
                            stagger: 0.035,
                            delay: baseDelay + 0.12,
                            ease: "power3.out",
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
                                delay: baseDelay + 0.22,
                                ease: "power3.out",
                                clearProps: "transform",
                            }
                        );
                    }

                    if (liveLine) {
                        gsap.to(liveLine, {
                            scaleX: 1,
                            duration: 0.75,
                            delay: baseDelay + 0.15,
                            ease: "power3.inOut",
                        });
                    }
                };

                const initScrollReveals = () => {
                    const scrollSections = gsap.utils.toArray<HTMLElement>(
                        "[data-scroll-block]",
                        container
                    );

                    scrollSections.forEach((block) => {
                        const splitTargets = Array.from(
                            block.querySelectorAll<HTMLElement>("[data-reveal]")
                        );

                        triggers.push(
                            ScrollTrigger.create({
                                trigger: block,
                                start: "top 94%",
                                once: true,
                                onEnter: () => {
                                    splitTargets.forEach((el, i) => {
                                        revealSplitBlock(el, {
                                            delay: i * 0.05,
                                            duration: 0.75,
                                            stagger: 0.045,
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
                    heroMedia &&
                    registerTarget(project.id, heroWrap, {
                        onTextReveal: () => {
                            playHeroTextEntrance();
                            initScrollReveals();
                        },
                        onArrive: (handoff) => {
                            if (
                                heroVideoRef.current &&
                                typeof handoff?.videoCurrentTime === "number"
                            ) {
                                heroVideoRef.current.currentTime =
                                    handoff.videoCurrentTime;
                                void heroVideoRef.current.play().catch(() => {});
                            }
                            gsap.set(heroWrap, { autoAlpha: 1 });
                            lenis?.start();
                        },
                    });

                if (arriving) {
                    lenis?.stop();
                    gsap.set(heroWrap, {
                        clipPath: "inset(0% 0% 0% 0%)",
                        autoAlpha: 0,
                    });
                    gsap.set(heroMedia, { scale: 1 });
                } else {
                    if (heroWrap && heroMedia) {
                        gsap.set(heroWrap, { clipPath: "inset(100% 0% 0% 0%)" });
                        gsap.set(heroMedia, { scale: 1.12 });

                        gsap.to(heroWrap, {
                            clipPath: "inset(0% 0% 0% 0%)",
                            duration: 0.95,
                            delay: 0.1,
                            ease: "power3.inOut",
                        });
                        gsap.to(heroMedia, {
                            scale: 1,
                            duration: 1.15,
                            delay: 0.1,
                            ease: "power3.out",
                        });
                    }

                    playHeroTextEntrance(0.12);
                    initScrollReveals();
                }
            });

            project.sections.forEach(({ id }) => {
                const sectionEl = document.getElementById(id);
                if (!sectionEl) return;

                ScrollTrigger.create({
                    trigger: sectionEl,
                    start: "top 48%",
                    end: "bottom 48%",
                    onEnter: () => setActiveSection(id),
                    onEnterBack: () => setActiveSection(id),
                });
            });

            ScrollTrigger.refresh();

            return () => {
                registerTarget(project.id, null);
                triggers.forEach((t) => t.kill());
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

                <div className={styles.heroImageWrap} ref={heroImageWrapRef}>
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
