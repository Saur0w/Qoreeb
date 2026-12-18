"use client";

import styles from "./CaseStudyView.module.scss";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import Image from "next/image";
import { useRef, useState } from "react";
import { usePageTransition } from "@/components/PageTransition";
import type { CaseStudyProject } from "./projects";

gsap.registerPlugin(ScrollTrigger, useGSAP);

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

            const videoSyncAbort = new AbortController();
            const scrollTriggers: ScrollTrigger[] = [];
            const mm = gsap.matchMedia();

            mm.add("(prefers-reduced-motion: reduce)", () => {
                gsap.set(`.${styles.heroImageWrap}`, { autoAlpha: 1 });
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                const heroWrap = heroImageWrapRef.current;

                const arriving =
                    heroWrap &&
                    registerTarget(project.id, heroWrap, {
                        onArrive: (handoff, onReady) => {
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

                if (arriving) {
                    lenis?.stop();
                    gsap.set(heroWrap, { autoAlpha: 0 });
                } else if (heroWrap) {
                    gsap.set(heroWrap, { autoAlpha: 1 });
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
                registerTarget(project.id, null);
                scrollTriggers.forEach((t) => t.kill());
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
                    <h1 className={styles.title}>{project.title}</h1>

                    <dl className={styles.metaGrid}>
                        {project.meta.map(({ label, lines }) => (
                            <div key={label} className={styles.metaRow}>
                                <dt className={styles.metaLabel}>{label}</dt>
                                <dd className={styles.metaValue}>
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
                            <dt className={styles.metaLabel}>Dev</dt>
                            <dd className={styles.metaValue}>
                                <a
                                    href={project.dev.href}
                                    onClick={(e) =>
                                        handlePlaceholderClick(e, project.dev.href)
                                    }
                                    className={styles.devLink}
                                >
                                    {project.dev.name}
                                </a>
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
                                    <span className={styles.liveText}>Live Site</span>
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
                        <span className={styles.metaLabel}>
                            Case
                            <br />
                            Study
                        </span>
                        <ul className={styles.indexList}>
                            {project.sections.map(({ id, label }) => {
                                const isActive = activeSection === id;
                                return (
                                    <li key={id} className={styles.indexItem}>
                                        <button
                                            type="button"
                                            onClick={() => scrollToSection(id)}
                                            className={`${styles.indexBtn} ${
                                                isActive ? styles.indexActive : ""
                                            }`}
                                            aria-current={isActive ? "true" : undefined}
                                        >
                                            {label}
                                        </button>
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
                    <section key={id} id={id} className={styles.storySection}>
                        <h2 className={styles.sectionHeading}>{label}</h2>
                        <div className={styles.sectionBody}>
                            {entries.map((entry, index) => (
                                <div key={index} className={styles.entryBlock}>
                                    {entry.subheading && (
                                        <h3 className={styles.entryHeading}>
                                            {entry.subheading}
                                        </h3>
                                    )}
                                    <p
                                        className={`${styles.bodyText} ${
                                            indented ? styles.indented : ""
                                        }`}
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
