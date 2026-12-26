"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import styles from "./style.module.scss";

gsap.registerPlugin(useGSAP);

export interface MenuNavLink {
    label: string;
    href: string;
}

interface MenuProps {
    isOpen: boolean;
    onClose: () => void;
    navLinks: readonly MenuNavLink[];
    pathname: string;
    timeLabel: string;
    onHomeClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

const formatIndex = (index: number) =>
    `(${String(index + 1).padStart(2, "0")})`;

export default function Menu({
    isOpen,
    onClose,
    navLinks,
    pathname,
    timeLabel,
    onHomeClick,
}: MenuProps) {
    const overlayRef = useRef<HTMLDivElement>(null);
    const hasMountedRef = useRef(false);
    const tlRef = useRef<gsap.core.Timeline | null>(null);

    // Close on Escape key and lock background scroll while open
    useEffect(() => {
        if (!isOpen) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onClose]);

    useGSAP(
        () => {
            const overlay = overlayRef.current;
            if (!overlay) return;

            tlRef.current?.kill();

            const reducedMotion = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;
            const revealItems = gsap.utils.toArray<HTMLElement>(
                "[data-menu-reveal]",
                overlay
            );
            const lines = gsap.utils.toArray<HTMLElement>(
                "[data-menu-line]",
                overlay
            );

            // Avoid running close animation on initial mount
            if (!hasMountedRef.current) {
                hasMountedRef.current = true;
                gsap.set(overlay, {
                    autoAlpha: 0,
                    clipPath: "inset(0% 0% 100% 0%)",
                });
                gsap.set(revealItems, { yPercent: 115 });
                gsap.set(lines, { scaleX: 0 });
                return;
            }

            if (reducedMotion) {
                if (isOpen) {
                    gsap.set(overlay, {
                        autoAlpha: 1,
                        clipPath: "inset(0% 0% 0% 0%)",
                    });
                    gsap.set(revealItems, { yPercent: 0 });
                    gsap.set(lines, { scaleX: 1 });
                } else {
                    gsap.set(overlay, {
                        autoAlpha: 0,
                        clipPath: "inset(0% 0% 100% 0%)",
                    });
                    gsap.set(revealItems, { yPercent: 115 });
                    gsap.set(lines, { scaleX: 0 });
                }
                return;
            }

            if (isOpen) {
                const tl = gsap.timeline();
                tlRef.current = tl;

                tl.set(overlay, { autoAlpha: 1 })
                    .fromTo(
                        overlay,
                        { clipPath: "inset(0% 0% 100% 0%)" },
                        {
                            clipPath: "inset(0% 0% 0% 0%)",
                            duration: 0.62,
                            ease: "expo.inOut",
                        }
                    )
                    .fromTo(
                        lines,
                        { scaleX: 0 },
                        {
                            scaleX: 1,
                            duration: 0.55,
                            stagger: 0.06,
                            ease: "power3.inOut",
                        },
                        "-=0.35"
                    )
                    .fromTo(
                        revealItems,
                        { yPercent: 115 },
                        {
                            yPercent: 0,
                            duration: 0.68,
                            stagger: 0.05,
                            ease: "power4.out",
                            clearProps: "transform",
                        },
                        "-=0.45"
                    );
            } else {
                const tl = gsap.timeline({
                    onComplete: () => {
                        gsap.set(overlay, { autoAlpha: 0 });
                        gsap.set(revealItems, { yPercent: 115 });
                    },
                });
                tlRef.current = tl;

                tl.to(revealItems, {
                    yPercent: -115,
                    duration: 0.24,
                    stagger: 0.025,
                    ease: "power3.in",
                })
                    .to(
                        lines,
                        {
                            scaleX: 0,
                            duration: 0.26,
                            ease: "power3.inOut",
                        },
                        "<"
                    )
                    .to(
                        overlay,
                        {
                            clipPath: "inset(0% 0% 100% 0%)",
                            duration: 0.44,
                            ease: "expo.inOut",
                        },
                        "-=0.08"
                    );
            }
        },
        { scope: overlayRef, dependencies: [isOpen] }
    );

    const handleLinkClick = (
        e: React.MouseEvent<HTMLAnchorElement>,
        href: string
    ) => {
        if (href === "/") {
            onHomeClick(e);
        }
        onClose();
    };

    return (
        <div
            id="mobile-menu"
            ref={overlayRef}
            className={styles.overlay}
            data-open={isOpen}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            aria-hidden={!isOpen}
        >
            <div className={styles.inner}>
                <span className={styles.rule} data-menu-line aria-hidden="true" />

                <nav className={styles.nav} aria-label="Mobile navigation">
                    <ul className={styles.list}>
                        {navLinks.map(({ label, href }, index) => {
                            const isActive =
                                pathname === href ||
                                (href === "/" &&
                                    pathname.startsWith("/case-study"));
                            return (
                                <li key={href} className={styles.item}>
                                    <span className={styles.mask}>
                                        <Link
                                            href={href}
                                            onClick={(e) =>
                                                handleLinkClick(e, href)
                                            }
                                            tabIndex={isOpen ? 0 : -1}
                                            className={`${styles.link} ${
                                                isActive ? styles.active : ""
                                            }`}
                                            aria-current={
                                                isActive ? "page" : undefined
                                            }
                                            data-menu-reveal
                                        >
                                            <span className={styles.linkLabel}>
                                                {label}
                                            </span>
                                            <span className={styles.linkIndex}>
                                                {formatIndex(index)}
                                            </span>
                                        </Link>
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <div className={styles.footer}>
                    <span
                        className={styles.rule}
                        data-menu-line
                        aria-hidden="true"
                    />
                    <div className={styles.footerRow}>
                        <span className={styles.mask}>
                            <span className={styles.time} data-menu-reveal>
                                {timeLabel || "\u00A0"}
                            </span>
                        </span>
                        <span className={styles.mask}>
                            <a
                                href="mailto:qoreebullaha@gmail.com"
                                className={styles.email}
                                tabIndex={isOpen ? 0 : -1}
                                onClick={onClose}
                                data-menu-reveal
                            >
                                <span>Email me</span>
                                <svg
                                    className={styles.arrow}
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
                            </a>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
