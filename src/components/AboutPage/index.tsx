"use client";

import styles from "./style.module.scss";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import Image from "next/image";
import { useRef, useState } from "react";

gsap.registerPlugin(SplitText, ScrollTrigger, useGSAP);

const SIDEBAR_SECTIONS = [
    { id: "about-me", label: "About me" },
    { id: "services", label: "Services" },
    { id: "clients", label: "Clients" },
    { id: "collabs", label: "Collabs" },
    { id: "get-in-touch", label: "Get in touch" },
    { id: "socials", label: "Socials" },
] as const;

const BIO_PARAGRAPHS = [
    "Hi I’m Qoreebullah but you can call me Qoreeb. I’m a freelance creative designer who enjoys finding creative solutions for every project I work on. For me, design goes beyond aesthetics. It’s about the process, the decisions behind every detail, and the impact it creates for the client.",
    "My approach to design is rooted in clean typography, thoughtful grids, and well-structured layouts. I also use motion to bring my ideas to life and create more engaging experiences.",
    "While I have a design style and process I often follow, no two projects are ever the same. Every project has its own story, goals, and challenges, and these are what shape the final outcome.",
    "Outside of design, I’m drawn to anything creative, exploring unique ideas, and going on adventures. Lately, I’ve been exploring filmmaking, cinematography, and colour grading.",
] as const;

const SERVICES = [
    { label: "Art direction" },
    { label: "Web design" },
    { label: "Motion design", sub: "(Animation)" },
    { label: "Web Development" },
] as const;

const SOCIAL_LINKS = [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/qoreebullah/" },
    { label: "Instagram", href: "" },
    { label: "Twitter/X", href: "https://x.com/QoreebA" },
    { label: "Contra", href: "https://contra.com/abubakar_qoreebullah_4z69sq04" },
] as const;

type SectionId = (typeof SIDEBAR_SECTIONS)[number]["id"];

export default function AboutClient() {
    const aboutRef = useRef<HTMLElement>(null);
    const lenisRef = useRef<Lenis | null>(null);
    const [activeSection, setActiveSection] = useState<SectionId>("about-me");
    const [hideScrollHint, setHideScrollHint] = useState(false);

    const scrollToSection = (id: SectionId) => {
        const target = document.getElementById(id);
        if (!target) return;

        if (lenisRef.current) {
            lenisRef.current.scrollTo(target, { offset: -110 });
        } else {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    };

    const handleScrollDown = () => {
        if (lenisRef.current) {
            lenisRef.current.scrollTo(window.scrollY + window.innerHeight * 0.65);
        } else {
            window.scrollBy({ top: window.innerHeight * 0.65, behavior: "smooth" });
        }
    };

    useGSAP(
        () => {
            const container = aboutRef.current;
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
                        "[data-hero-reveal], [data-reveal], [data-link-reveal], [data-chrome-reveal]"
                    ),
                    { autoAlpha: 1, yPercent: 0 }
                );
                gsap.set(`.${styles.photoWrap}`, {
                    clipPath: "inset(0% 0% 0% 0%)",
                });
                gsap.set(`.${styles.photo}`, { scale: 1 });
            });

            mm.add("(prefers-reduced-motion: no-preference)", () => {
                const heroPhotoWrap = container.querySelector<HTMLElement>(
                    `.${styles.photoWrap}`
                );
                const heroPhoto = container.querySelector<HTMLElement>(
                    `.${styles.photo}`
                );
                const heroTextTargets = gsap.utils.toArray<HTMLElement>(
                    "[data-hero-reveal]",
                    container
                );
                const sidebarTargets = gsap.utils.toArray<HTMLElement>(
                    "[data-chrome-reveal]",
                    container
                );

                if (heroPhotoWrap && heroPhoto) {
                    gsap.set(heroPhotoWrap, { clipPath: "inset(100% 0% 0% 0%)" });
                    gsap.set(heroPhoto, { scale: 1.12 });

                    gsap.to(heroPhotoWrap, {
                        clipPath: "inset(0% 0% 0% 0%)",
                        duration: 0.9,
                        delay: 0.1,
                        ease: "power3.inOut",
                    });
                    gsap.to(heroPhoto, {
                        scale: 1,
                        duration: 1.1,
                        delay: 0.1,
                        ease: "power3.out",
                    });
                }

                heroTextTargets.forEach((el, index) => {
                    revealSplitBlock(el, {
                        delay: 0.18 + index * 0.08,
                        duration: 0.75,
                        stagger: 0.04,
                    });
                });

                if (sidebarTargets.length > 0) {
                    gsap.set(sidebarTargets, { autoAlpha: 1 });
                    gsap.from(sidebarTargets, {
                        yPercent: 110,
                        duration: 0.65,
                        stagger: 0.04,
                        delay: 0.25,
                        ease: "power3.out",
                        clearProps: "transform",
                    });
                }

                // Scroll-triggered SplitText reveals for paragraphs & lower rows
                const scrollRows = gsap.utils.toArray<HTMLElement>(
                    "[data-scroll-block]",
                    container
                );

                scrollRows.forEach((block) => {
                    const splitTargets = [
                        ...(block.matches("[data-reveal]") ? [block] : []),
                        ...Array.from(block.querySelectorAll<HTMLElement>("[data-reveal]")),
                    ];
                    const linkTargets = Array.from(
                        block.querySelectorAll<HTMLElement>("[data-link-reveal]")
                    );

                    ScrollTrigger.create({
                        trigger: block,
                        start: "top 88%",
                        once: true,
                        onEnter: () => {
                            splitTargets.forEach((el, i) => {
                                revealSplitBlock(el, {
                                    delay: i * 0.05,
                                    duration: 0.75,
                                    stagger: 0.045,
                                });
                            });

                            if (linkTargets.length > 0) {
                                gsap.set(linkTargets, { autoAlpha: 1 });
                                gsap.from(linkTargets, {
                                    yPercent: 110,
                                    duration: 0.7,
                                    stagger: 0.05,
                                    delay: 0.06,
                                    ease: "power3.out",
                                    clearProps: "transform",
                                });
                            }
                        },
                    });
                });
            });

            // Track active section in left sidebar
            SIDEBAR_SECTIONS.forEach(({ id }) => {
                const sectionEl = document.getElementById(id);
                if (!sectionEl) return;

                ScrollTrigger.create({
                    trigger: sectionEl,
                    start: "top 45%",
                    end: "bottom 45%",
                    onEnter: () => setActiveSection(id),
                    onEnterBack: () => setActiveSection(id),
                });
            });

            // Fade out bottom-left "Scroll down" once user reaches bottom area
            ScrollTrigger.create({
                trigger: container,
                start: "bottom bottom+=120",
                onEnter: () => setHideScrollHint(true),
                onLeaveBack: () => setHideScrollHint(false),
            });

            ScrollTrigger.refresh();

            return () => {
                splits.forEach((s) => s.revert());
                if (lenisTick) gsap.ticker.remove(lenisTick);
                lenis?.destroy();
                lenisRef.current = null;
            };
        },
        { scope: aboutRef }
    );

    return (
        <section className={styles.about} ref={aboutRef}>
            <aside className={styles.sidebar} aria-label="About sections">
                <ul className={styles.sidebarList}>
                    {SIDEBAR_SECTIONS.map(({ id, label }) => {
                        const isActive = activeSection === id;
                        return (
                            <li key={id} className={styles.sidebarItem}>
                                <span className={styles.mask}>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection(id)}
                                        data-chrome-reveal
                                        className={`${styles.sidebarBtn} ${
                                            isActive ? styles.sidebarActive : ""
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
            </aside>

            <div className={styles.sections}>
                {/* About me */}
                <section id="about-me" className={styles.row}>
                    <h2 className={styles.label} data-hero-reveal>
                        About me
                    </h2>
                    <div className={styles.contentCol}>
                        <figure className={styles.figure}>
                            <div className={styles.photoWrap}>
                                <Image
                                    src="/images/about.jpg"
                                    alt="Qoreebullah portrait"
                                    fill
                                    preload
                                    sizes="(max-width: 768px) 85vw, 22rem"
                                    className={styles.photo}
                                />
                            </div>
                            <figcaption className={styles.caption} data-hero-reveal>
                                (Shot on NOKIA E72)
                            </figcaption>
                        </figure>

                        <div className={styles.bio}>
                            {BIO_PARAGRAPHS.map((paragraph, index) => (
                                <p
                                    key={index}
                                    className={styles.bodyText}
                                    {...(index === 0
                                        ? { "data-hero-reveal": true }
                                        : { "data-reveal": true, "data-scroll-block": true })}
                                >
                                    {paragraph}
                                </p>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Services */}
                <section id="services" className={styles.row} data-scroll-block>
                    <h2 className={styles.label} data-reveal>
                        Services
                    </h2>
                    <div className={styles.contentCol}>
                        <ul className={styles.servicesList}>
                            {SERVICES.map(({ label, ...rest }) => (
                                <li key={label} className={styles.bodyText} data-reveal>
                                    {label}
                                    {"sub" in rest && rest.sub ? (
                                        <>
                                            <br />
                                            {rest.sub}
                                        </>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                {/* Selected Client */}
                <section id="clients" className={styles.row} data-scroll-block>
                    <h2 className={styles.label} data-reveal>
                        Selected
                        <br />
                        Client
                    </h2>
                    <div className={styles.contentCol}>
                        <p className={styles.bodyText} data-reveal>
                            I mostly work with select individuals who appreciate
                            my style and approach to design. I’ve also had the
                            opportunity to work with creative studios, including
                            <br />
                            Tetrotom,
                            <br />
                            Layertwo, and
                            <br />
                            Studio Duo.
                        </p>
                    </div>
                </section>

                {/* Collab */}
                <section id="collabs" className={styles.row} data-scroll-block>
                    <h2 className={styles.label} data-reveal>
                        Collab
                    </h2>
                    <div className={styles.contentCol}>
                        <p className={styles.bodyText} data-reveal>
                            I work with ambitious brands, creative developers,
                            studios, agencies, and individuals who value good
                            design and the thinking behind it. Those who want to
                            express their ideas, tell their stories, and create
                            something distinct.
                        </p>
                    </div>
                </section>

                {/* Get in touch */}
                <section id="get-in-touch" className={styles.row} data-scroll-block>
                    <h2 className={styles.label} data-reveal>
                        Get in
                        <br />
                        touch
                    </h2>
                    <div className={styles.contentCol}>
                        <div className={styles.linkStack}>
                            <span className={styles.mask}>
                                <a
                                    href="mailto:qoreebullaha@gmail.com"
                                    className={styles.plainLink}
                                    data-link-reveal
                                >
                                    qoreebullaha@gmail.com
                                </a>
                            </span>
                            <span className={styles.mask}>
                                <a
                                    href="mailto:qoreebullaha@gmail.com?subject=Book%20a%20call"
                                    className={styles.underlinedLink}
                                    data-link-reveal
                                >
                                    Book a call with me
                                </a>
                            </span>
                        </div>
                    </div>
                </section>

                {/* Socials */}
                <section id="socials" className={styles.row} data-scroll-block>
                    <h2 className={styles.label} data-reveal>
                        Socials
                    </h2>
                    <div className={styles.contentCol}>
                        <ul className={styles.linkStack}>
                            {SOCIAL_LINKS.map(({ label, href }) => (
                                <li key={label}>
                                    <span className={styles.mask}>
                                        <a
                                            href={href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={styles.underlinedLink}
                                            data-link-reveal
                                        >
                                            {label}
                                        </a>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>
            </div>

            <div className={styles.bottomBar}>
                <span className={styles.mask}>
                    <button
                        type="button"
                        onClick={handleScrollDown}
                        data-chrome-reveal
                        className={`${styles.scrollDown} ${
                            hideScrollHint ? styles.scrollDownHidden : ""
                        }`}
                    >
                        Scroll down
                    </button>
                </span>

                <span className={styles.mask}>
                    <span className={styles.copyright} data-chrome-reveal>
                        ©2026 Qoreeb
                    </span>
                </span>
            </div>
        </section>
    );
}
