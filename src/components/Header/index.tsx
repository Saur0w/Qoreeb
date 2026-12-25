"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { usePageTransition } from "@/components/PageTransition";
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
            if (targets.length === 0) return;

            const shouldAnimate =
                wasHiddenRef.current &&
                !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            wasHiddenRef.current = false;

            if (!shouldAnimate) {
                gsap.set(targets, { autoAlpha: 1 });
                return;
            }

            const visibleTargets = targets.filter(
                (el) => el.offsetParent !== null
            );
            if (visibleTargets.length === 0) {
                gsap.set(targets, { autoAlpha: 1 });
                return;
            }

            const split = SplitText.create(visibleTargets, {
                type: "lines",
                mask: "lines",
                linesClass: "header-split-line",
            });

            gsap.set(visibleTargets, { autoAlpha: 1 });

            const tl = gsap.timeline({
                delay: 0.3,
                onComplete: () => {
                    split.revert();
                    gsap.set(targets, { autoAlpha: 1 });
                },
            });

            tl.from(split.lines, {
                yPercent: 115,
                duration: 0.8,
                stagger: 0.045,
                ease: "power3.out",
                clearProps: "transform",
            });

            return () => {
                tl.kill();
                split.revert();
            };
        },
        { scope: headerRef, dependencies: [revealed] }
    );

    return (
        <header
            className={styles.header}
            ref={headerRef}
            data-revealed={revealed}
        >
            <div className={styles.inner}>
                <Link
                    href="/"
                    className={styles.logo}
                    onClick={handleHomeClick}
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
            </div>
        </header>
    )
}