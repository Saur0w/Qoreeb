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
    "Art direction",
    "Web design",
    "Motion design",
    "(Animation)",
    "Web Development",
] as const;

const CLIENT_STUDIOS = [
    "Tetrotom,",
    "Layertwo, and",
    "Studio Duo.",
] as const;

const SOCIAL_LINKS = [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/qoreebullah/" },
    {
        label: "Instagram",
        href: "https://www.instagram.com/qoreeb.creative?dmpr=cjQxZDliYmNhZGQw",
    },
    { label: "Twitter/X", href: "https://x.com/QoreebA" },
    {
        label: "Contra",
        href: "https://contra.com/abubakar_qoreebullah_4z69sq04",
    },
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

        setActiveSection(id);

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
        (_, contextSafe) => {
            const container = aboutRef.current;
            if (!container || !contextSafe) return;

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

            let isCancelled = false;
            let mm: gsap.MatchMedia | null = null;
            const splits: SplitText[] = [];

            const initAnimations = contextSafe(() => {
                if (isCancelled) return;

                mm = gsap.matchMedia();

                const revealParagraph = (
                    el: HTMLElement,
                    options?: { delay?: number; stagger?: number; duration?: number }
                ) => {
                    const isIndented = el.classList.contains(styles.indented);

                    const split = SplitText.create(el, {
                        type: "lines",
                        mask: "lines",
                    });
                    splits.push(split);

                    gsap.set(split.lines, { whiteSpace: "nowrap" });

                    if (isIndented && split.lines[0]) {
                        gsap.set(split.lines[0], { textIndent: "1.75rem" });
                    }

                    gsap.set(el, { autoAlpha: 1 });

                    return gsap.from(split.lines, {
                        yPercent: 110,
                        duration: options?.duration ?? 0.75,
                        stagger: options?.stagger ?? 0.04,
                        delay: options?.delay ?? 0,
                        ease: "power3.out",
                        clearProps: "transform",
                        onComplete: () => {
                            split.revert();
                        },
                    });
                };

                const revealLines = (
                    els: HTMLElement[],
                    options?: { delay?: number; stagger?: number; duration?: number }
                ) => {
                    if (els.length === 0) return;
                    gsap.set(els, { autoAlpha: 1 });
                    gsap.from(els, {
                        yPercent: 110,
                        duration: options?.duration ?? 0.7,
                        stagger: options?.stagger ?? 0.045,
                        delay: options?.delay ?? 0,
                        ease: "power3.out",
                        clearProps: "transform",
                    });
                };

                mm.add("(prefers-reduced-motion: reduce)", () => {
                    gsap.set(
                        container.querySelectorAll(
                            "[data-hero-line], [data-hero-paragraph], [data-line-reveal], [data-paragraph-reveal], [data-chrome-reveal]"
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
                    const heroLines = gsap.utils.toArray<HTMLElement>(
                        "[data-hero-line]",
                        container
                    );
                    const heroParagraphs = gsap.utils.toArray<HTMLElement>(
                        "[data-hero-paragraph]",
                        container
                    );
                    const chromeTargets = gsap.utils.toArray<HTMLElement>(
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

                    revealLines(heroLines, {
                        delay: 0.18,
                        stagger: 0.06,
                        duration: 0.7,
                    });

                    heroParagraphs.forEach((el, index) => {
                        revealParagraph(el, {
                            delay: 0.28 + index * 0.08,
                            duration: 0.75,
                            stagger: 0.035,
                        });
                    });

                    revealLines(chromeTargets, {
                        delay: 0.25,
                        stagger: 0.035,
                        duration: 0.65,
                    });

                    const scrollBlocks = gsap.utils.toArray<HTMLElement>(
                        "[data-scroll-block]",
                        container
                    );

                    let initialVisibleIndex = 0;

                    scrollBlocks.forEach((block) => {
                        const paragraphs = [
                            ...(block.matches("[data-paragraph-reveal]") ? [block] : []),
                            ...Array.from(
                                block.querySelectorAll<HTMLElement>(
                                    "[data-paragraph-reveal]"
                                )
                            ),
                        ];
                        const lines = Array.from(
                            block.querySelectorAll<HTMLElement>("[data-line-reveal]")
                        );

                        const isInitiallyInView =
                            block.getBoundingClientRect().top < window.innerHeight * 0.9;
                        const baseDelay = isInitiallyInView
                            ? 0.4 + initialVisibleIndex++ * 0.1
                            : 0;

                        ScrollTrigger.create({
                            trigger: block,
                            start: "top 90%",
                            once: true,
                            onEnter: () => {
                                revealLines(lines, {
                                    delay: baseDelay,
                                    duration: 0.7,
                                    stagger: 0.04,
                                });

                                paragraphs.forEach((el, i) => {
                                    revealParagraph(el, {
                                        delay: baseDelay + 0.04 + i * 0.06,
                                        duration: 0.75,
                                        stagger: 0.035,
                                    });
                                });
                            },
                        });
                    });
                });

                SIDEBAR_SECTIONS.forEach(({ id }, index) => {
                    const sectionEl = document.getElementById(id);
                    if (!sectionEl) return;

                    const isLast = index === SIDEBAR_SECTIONS.length - 1;

                    ScrollTrigger.create({
                        trigger: sectionEl,
                        start: isLast ? "top 80%" : "top 45%",
                        end: "bottom 45%",
                        onEnter: () => setActiveSection(id),
                        onEnterBack: () => setActiveSection(id),
                    });
                });

                ScrollTrigger.create({
                    trigger: container,
                    start: "bottom bottom+=120",
                    onEnter: () => {
                        setHideScrollHint(true);
                        setActiveSection("socials");
                    },
                    onLeaveBack: () => setHideScrollHint(false),
                });

                ScrollTrigger.refresh();
            });

            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(initAnimations);
            } else {
                initAnimations();
            }

            return () => {
                isCancelled = true;
                splits.forEach((s) => s.revert());
                mm?.revert();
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
                <section id="about-me" className={styles.row}>
                    <h2 className={styles.label}>
                        <span className={styles.mask}>
                            <span className={styles.maskInner} data-hero-line>
                                About me
                            </span>
                        </span>
                    </h2>
                    <div className={styles.contentCol}>
                        <figure className={styles.figure}>
                            <div className={styles.photoWrap}>
                                <Image
                                    src="/images/about.jpg"
                                    alt="Qoreebullah portrait"
                                    fill
                                    preload
                                    sizes="(max-width: 768px) 90vw, 288px"
                                    className={styles.photo}
                                />
                            </div>
                            <figcaption className={styles.caption}>
                                <span className={styles.mask}>
                                    <span className={styles.maskInner} data-hero-line>
                                        (Shot on NOKIA E72)
                                    </span>
                                </span>
                            </figcaption>
                        </figure>

                        <div className={styles.bio}>
                            {BIO_PARAGRAPHS.map((paragraph, index) => (
                                <p
                                    key={index}
                                    className={`${styles.bodyText} ${styles.indented}`}
                                    {...(index === 0
                                        ? { "data-hero-paragraph": true }
                                        : {
                                            "data-paragraph-reveal": true,
                                            "data-scroll-block": true,
                                        })}
                                >
                                    {paragraph}
                                </p>
                            ))}
                        </div>
                    </div>
                </section>

                <section id="services" className={styles.row} data-scroll-block>
                    <h2 className={styles.label}>
                        <span className={styles.mask}>
                            <span className={styles.maskInner} data-line-reveal>
                                Services
                            </span>
                        </span>
                    </h2>
                    <div className={styles.contentCol}>
                        <ul className={styles.plainList}>
                            {SERVICES.map((service) => (
                                <li key={service} className={styles.bodyText}>
                                    <span className={styles.mask}>
                                        <span className={styles.maskInner} data-line-reveal>
                                            {service}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section id="clients" className={styles.row} data-scroll-block>
                    <h2 className={styles.label}>
                        <span className={styles.maskBlock}>
                            <span className={styles.maskInner} data-line-reveal>
                                Selected
                            </span>
                        </span>
                        <span className={styles.maskBlock}>
                            <span className={styles.maskInner} data-line-reveal>
                                Client
                            </span>
                        </span>
                    </h2>
                    <div className={styles.contentCol}>
                        <p
                            className={`${styles.bodyText} ${styles.indented}`}
                            data-paragraph-reveal
                        >
                            I mostly work with select individuals who appreciate
                            my style and approach to design. I’ve also had the
                            opportunity to work with creative studios, including
                        </p>
                        <ul className={styles.plainList}>
                            {CLIENT_STUDIOS.map((studio) => (
                                <li key={studio} className={styles.bodyText}>
                                    <span className={styles.mask}>
                                        <span className={styles.maskInner} data-line-reveal>
                                            {studio}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section id="collabs" className={styles.row} data-scroll-block>
                    <h2 className={styles.label}>
                        <span className={styles.mask}>
                            <span className={styles.maskInner} data-line-reveal>
                                Collab
                            </span>
                        </span>
                    </h2>
                    <div className={styles.contentCol}>
                        <p
                            className={`${styles.bodyText} ${styles.indented}`}
                            data-paragraph-reveal
                        >
                            I work with ambitious brands, creative developers,
                            studios, agencies, and individuals who value good
                            design and the thinking behind it. Those who want to
                            express their ideas, tell their stories, and create
                            something distinct.
                        </p>
                    </div>
                </section>

                <section id="get-in-touch" className={styles.row} data-scroll-block>
                    <h2 className={styles.label}>
                        <span className={styles.maskBlock}>
                            <span className={styles.maskInner} data-line-reveal>
                                Get in
                            </span>
                        </span>
                        <span className={styles.maskBlock}>
                            <span className={styles.maskInner} data-line-reveal>
                                touch
                            </span>
                        </span>
                    </h2>
                    <div className={styles.contentCol}>
                        <div className={styles.linkStack}>
                            <span className={styles.mask}>
                                <a
                                    href="mailto:qoreebullaha@gmail.com"
                                    className={styles.plainLink}
                                    data-line-reveal
                                >
                                    qoreebullaha@gmail.com
                                </a>
                            </span>
                            <span className={styles.mask}>
                                <a
                                    href="mailto:qoreebullaha@gmail.com?subject=Book%20a%20call"
                                    className={styles.underlinedLink}
                                    data-line-reveal
                                >
                                    Book a call with me
                                </a>
                            </span>
                        </div>
                    </div>
                </section>

                <section id="socials" className={styles.row} data-scroll-block>
                    <h2 className={styles.label}>
                        <span className={styles.mask}>
                            <span className={styles.maskInner} data-line-reveal>
                                Socials
                            </span>
                        </span>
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
                                            data-line-reveal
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