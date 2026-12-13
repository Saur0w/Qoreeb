"use client";

import styles from "./style.module.scss";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import Image from "next/image";
import { useRef, useState } from "react";
import { usePageTransition } from "@/components/PageTransition";

gsap.registerPlugin(SplitText, ScrollTrigger, useGSAP);

const CASE_STUDY_SECTIONS = [
    {
        id: "summary",
        label: "Summary",
        paragraphs: [
            "OR Architecture is an architecture and interior design practice defined by calm spatial proportions, natural timber, and light-driven volumes. The goal was to build a digital home that mirrors the stillness and material honesty of their physical spaces.",
            "Collaborating closely with developer Joseph Subaru, we combined disciplined typographic grids with measured motion transitions so every project reads like an architectural monograph.",
        ],
    },
    {
        id: "the-before",
        label: "The Before",
        paragraphs: [
            "Their previous presence felt fragmented and overly dense, burying full-bleed architectural photography behind heavy UI chrome and generic grid templates that failed to communicate spatial scale.",
        ],
    },
    {
        id: "the-call",
        label: "The Call",
        paragraphs: [
            "From the first conversation, the studio wanted clarity over spectacle: an effortless editorial rhythm where visitors immediately sense restraint, warmth, and attention to proportion before ever reading a case study.",
        ],
    },
    {
        id: "the-process",
        label: "The Process",
        paragraphs: [
            "We stripped the layout back to paper-toned surfaces, strict column alignment, and unhurried mask reveals. Every interaction—from scroll pacing to image transitions—was tuned alongside development to preserve tactile smoothness across devices.",
        ],
    },
    {
        id: "the-outcome",
        label: "The Outcome",
        paragraphs: [
            "The finished experience pairs focused project metadata with generous negative space and kinetic typography, giving each residence and interior room to breathe without visual noise.",
        ],
    },
    {
        id: "the-impact",
        label: "The Impact",
        paragraphs: [
            "Following launch, the studio saw stronger inbound residential and hospitality inquiries from clients aligned with their quiet, craft-led aesthetic—turning the portfolio into a direct extension of their built work.",
        ],
    },
] as const;

type CaseSectionId = (typeof CASE_STUDY_SECTIONS)[number]["id"];

const PROJECT_META = [
    { label: "Industry", lines: ["Architecture", "Interior Design"] },
    {
        label: "My Role",
        lines: ["Art Director", "Web Design", "Motion Designer"],
    },
] as const;

export default function QR() {
    const { transitionTargetId, registerTarget } = usePageTransition();
    const isTransitionArrivalRef = useRef(transitionTargetId === "qr");
    const qrRef = useRef<HTMLElement>(null);
    const heroImageWrapRef = useRef<HTMLDivElement>(null);
    const lenisRef = useRef<Lenis | null>(null);
    const [activeSection, setActiveSection] = useState<CaseSectionId>("summary");

    const scrollToSection = (id: CaseSectionId) => {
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
            const container = qrRef.current;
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
                });
                gsap.set(`.${styles.heroImage}`, { scale: 1 });
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                const heroWrap = heroImageWrapRef.current;
                const heroImg = container.querySelector<HTMLElement>(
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

                if (isTransitionArrivalRef.current && heroWrap && heroImg) {
                    // Hand off seamlessly from the flying WebGL PlaneGeometry mesh
                    gsap.set(heroWrap, {
                        clipPath: "inset(0% 0% 0% 0%)",
                        autoAlpha: 0,
                    });
                    gsap.set(heroImg, { scale: 1 });

                    registerTarget("qr", heroWrap, {
                        onTextReveal: () => playHeroTextEntrance(0),
                        onArrive: () => {
                            gsap.set(heroWrap, { autoAlpha: 1 });
                        },
                    });
                } else {
                    if (heroWrap && heroImg) {
                        gsap.set(heroWrap, { clipPath: "inset(100% 0% 0% 0%)" });
                        gsap.set(heroImg, { scale: 1.12 });

                        gsap.to(heroWrap, {
                            clipPath: "inset(0% 0% 0% 0%)",
                            duration: 0.95,
                            delay: 0.1,
                            ease: "power3.inOut",
                        });
                        gsap.to(heroImg, {
                            scale: 1,
                            duration: 1.15,
                            delay: 0.1,
                            ease: "power3.out",
                        });
                    }

                    playHeroTextEntrance(0.12);
                }

                const scrollSections = gsap.utils.toArray<HTMLElement>(
                    "[data-scroll-block]",
                    container
                );

                scrollSections.forEach((block) => {
                    const splitTargets = Array.from(
                        block.querySelectorAll<HTMLElement>("[data-reveal]")
                    );

                    ScrollTrigger.create({
                        trigger: block,
                        start: "top 86%",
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
                    });
                });
            });

            CASE_STUDY_SECTIONS.forEach(({ id }) => {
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
                registerTarget("qr", null);
                splits.forEach((s) => s.revert());
                if (lenisTick) gsap.ticker.remove(lenisTick);
                lenis?.destroy();
                lenisRef.current = null;
            };
        },
        { scope: qrRef }
    );

    return (
        <section className={styles.qr} ref={qrRef}>
            <aside className={styles.sidebar} aria-label="Case study details">
                <h1 className={styles.title} data-hero-reveal>
                    OR Architecture (01)
                </h1>

                <dl className={styles.metaGrid}>
                    {PROJECT_META.map(({ label, lines }) => (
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
                                    href="#dev"
                                    onClick={(e) => e.preventDefault()}
                                    className={styles.devLink}
                                    data-hero-link
                                >
                                    Joseph Subaru
                                </a>
                            </span>
                        </dd>
                    </div>

                    <div className={styles.metaRow}>
                        <dt className={styles.metaLabel} aria-hidden="true" />
                        <dd className={styles.metaValue}>
                            <a
                                href="#live-site"
                                onClick={(e) => e.preventDefault()}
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
                        {CASE_STUDY_SECTIONS.map(({ id, label }) => {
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

            <div className={styles.content}>
                <div className={styles.heroStage}>
                    <div className={styles.heroImageWrap} ref={heroImageWrapRef}>
                        <Image
                            src="/images/projects/1.png"
                            alt="OR Architecture interior dining room"
                            fill
                            preload
                            sizes="(max-width: 768px) 88vw, 25vw"
                            className={styles.heroImage}
                        />
                    </div>
                </div>

                <div className={styles.narrative}>
                    {CASE_STUDY_SECTIONS.map(({ id, label, paragraphs }) => (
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
                                {paragraphs.map((text, index) => (
                                    <p
                                        key={index}
                                        className={`${styles.bodyText} ${styles.indented}`}
                                        data-reveal
                                    >
                                        {text}
                                    </p>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            </div>
        </section>
    );
}
