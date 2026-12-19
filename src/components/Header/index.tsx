"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePageTransition } from "@/components/PageTransition";
import styles from "./style.module.scss";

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

export default function Header() {
    const headerRef = useRef<HTMLElement>(null);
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
    return (
        <header className={styles.header} ref={headerRef}>
            <div className={styles.inner}>
                <Link href="/" className={styles.logo} onClick={handleHomeClick}>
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
                            >
                                {label}
                            </Link>
                        );
                    })}
                </nav>

                <div className={styles.meta}>
                    <span className={styles.time}>
                        {timeLabel || "\u00A0"}
                    </span>
                    <a href="mailto:qoreebullaha@gmail.com" className={styles.email}>
                        Email me
                    </a>
                </div>
            </div>
        </header>
    )
}