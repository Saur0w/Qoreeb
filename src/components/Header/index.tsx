"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { usePageTransition } from "@/components/PageTransition";
import Menu from "./Menu";
import styles from "./style.module.scss";

gsap.registerPlugin(SplitText, useGSAP);

const NAV_LINKS = [
  { label: "Works", href: "/" },
  { label: "About", href: "/about" },
  { label: "Playground", href: "/playground" },
] as const;

const TZ = {
  timeZone: "America/Chicago",
  label: "CST", 
};

function formatTZ(date: Date): string {
    const time = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: TZ.timeZone
    }).format(date);

    return `${time}, ${TZ.label}`;
}

interface HeaderProps {
    revealed?: boolean;
}

export default function Header({ revealed = true }: HeaderProps) {
    const headerRef = useRef<HTMLElement>(null);
    const wasHiddenRef = useRef(!revealed);
    const pathname = usePathname();
    const { startReverseTransition } = usePageTransition();
    const [timeLabel, setTimeLabel] = useState("");
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const closeMenu = useCallback(() => setIsMenuOpen(false), []);
    const toggleMenu = useCallback(() => setIsMenuOpen((open) => !open), []);

    useEffect(() => {
        const mq = window.matchMedia("(min-width: 769px)");
        const handleChange = (e: MediaQueryListEvent) => {
            if (e.matches) setIsMenuOpen(false);
        };
        mq.addEventListener("change", handleChange);
        return () => mq.removeEventListener("change", handleChange);
    }, []);

    const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (
            !pathname.startsWith("/case-study") ||
            e.metaKey ||
            e.ctrlKey ||
            e.shiftKey ||
            e.altKey ||
            e.button !== 0
        ) {
            return;
        }
        if (startReverseTransition("/")) {
            e.preventDefault();
        }
    };

    useEffect(() => {
        const update = () => setTimeLabel(formatTZ(new Date()));
        update();

        const id = window.setInterval(update, 30_000);
        return () => window.clearInterval(id);
    }, []);

    useGSAP(
        () => {
            const header = headerRef.current;
            if (!header || !revealed) return;

            const targets = gsap.utils.toArray<HTMLElement>(
                "[data-header-reveal]",
                header
            );
            const toggleBtn = header.querySelector<HTMLElement>(
                "[data-header-toggle]"
            );
            if (targets.length === 0 && !toggleBtn) return;

            const shouldAnimate =
                wasHiddenRef.current &&
                !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            wasHiddenRef.current = false;

            if (!shouldAnimate) {
                if (targets.length > 0) gsap.set(targets, { autoAlpha: 1 });
                if (toggleBtn) gsap.set(toggleBtn, { autoAlpha: 1 });
                return;
            }

            const visibleTargets = targets.filter(
                (el) => el.offsetParent !== null
            );
            if (visibleTargets.length === 0 && !toggleBtn) {
                gsap.set(targets, { autoAlpha: 1 });
                return;
            }

            const split =
                visibleTargets.length > 0
                    ? SplitText.create(visibleTargets, {
                          type: "lines",
                          mask: "lines",
                          linesClass: "header-split-line",
                      })
                    : null;

            if (visibleTargets.length > 0) {
                gsap.set(visibleTargets, { autoAlpha: 1 });
            }

            const tl = gsap.timeline({
                delay: 0.3,
                onComplete: () => {
                    split?.revert();
                    if (targets.length > 0) gsap.set(targets, { autoAlpha: 1 });
                    if (toggleBtn) {
                        gsap.set(toggleBtn, {
                            autoAlpha: 1,
                            clearProps: "transform",
                        });
                    }
                },
            });

            if (split) {
                tl.from(split.lines, {
                    yPercent: 115,
                    duration: 0.8,
                    stagger: 0.045,
                    ease: "power3.out",
                    clearProps: "transform",
                });
            }

            if (toggleBtn && toggleBtn.offsetParent !== null) {
                tl.fromTo(
                    toggleBtn,
                    { autoAlpha: 0, y: 10 },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.7,
                        ease: "power3.out",
                        clearProps: "transform",
                    },
                    split ? 0.08 : 0
                );
            } else if (toggleBtn) {
                gsap.set(toggleBtn, { autoAlpha: 1 });
            }

            return () => {
                tl.kill();
                split?.revert();
            };
        },
        { scope: headerRef, dependencies: [revealed] }
    );

    return (
        <>
            <header
                className={styles.header}
                ref={headerRef}
                data-revealed={revealed}
                data-menu-open={isMenuOpen}
            >
                <div className={styles.inner}>
                    <Link
                        href="/"
                        className={styles.logo}
                        onClick={(e) => {
                            handleHomeClick(e);
                            closeMenu();
                        }}
                        data-header-reveal
                    >
                        Qoreeb
                    </Link>

                    <nav className={styles.nav} aria-label="Primary">
                        {NAV_LINKS.map(({ label, href }) => {
                            const isActive =
                                pathname === href ||
                                (href === "/" && pathname.startsWith("/case-study"));
                            return (
                                <Link
                                    key={label}
                                    href={href}
                                    onClick={href === "/" ? handleHomeClick : undefined}
                                    className={`${styles.navLink} ${isActive ? styles.active : ""}`}
                                    aria-current={isActive ? "page" : undefined}
                                    data-header-reveal
                                >
                                    {label}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className={styles.meta}>
                        <span className={styles.time} data-header-reveal>
                            {timeLabel || "\u00A0"}
                        </span>
                        <a
                            href="mailto:qoreebullaha@gmail.com"
                            className={styles.email}
                            data-header-reveal
                        >
                            Email me
                        </a>
                    </div>

                    <button
                        type="button"
                        className={styles.toggle}
                        onClick={toggleMenu}
                        aria-expanded={isMenuOpen}
                        aria-controls="mobile-menu"
                        aria-label={isMenuOpen ? "Close menu" : "Open menu"}
                        data-header-toggle
                        data-open={isMenuOpen}
                    >
                        <span className={styles.toggleLine} aria-hidden="true" />
                        <span className={styles.toggleLine} aria-hidden="true" />
                    </button>
                </div>
            </header>

            <Menu
                isOpen={isMenuOpen}
                onClose={closeMenu}
                navLinks={NAV_LINKS}
                pathname={pathname}
                timeLabel={timeLabel}
                onHomeClick={handleHomeClick}
            />
        </>
    )
}