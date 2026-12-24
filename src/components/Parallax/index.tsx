"use client";

import React, { useRef } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import styles from "./style.module.scss";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface GalleryItem {
    src: string;
    alt: string;
    aspect: string;
}

interface ColumnConfig {
    id: string;
    startY: number; 
    speed: number;  
    isWide?: boolean;
    items: GalleryItem[];
}

const COPIES = 4;

const COLUMNS: ColumnConfig[] = [
    {
        id: "col-1",
        startY: -27,
        speed: 12,
        items: [
            { src: "1.jpg", alt: "Modern architecture by water", aspect: "4 / 3" },
            { src: "2.png", alt: "Tamo design editorial", aspect: "3 / 4" },
            { src: "3.png", alt: "How to book spread", aspect: "4 / 3" },
            { src: "15.png", alt: "Sketch Studio collage", aspect: "1 / 1" },
        ],
    },
    {
        id: "col-2",
        startY: -33,
        speed: -14,
        items: [
            { src: "5.png", alt: "Wander magazine cover", aspect: "2 / 3" },
            { src: "6.png", alt: "Furniture design layout", aspect: "2 / 3" },
            { src: "4.png", alt: "Mission of an architect quote", aspect: "16 / 10" },
        ],
    },
    {
        id: "col-3",
        startY: -29,
        speed: 15,
        items: [
            { src: "7.png", alt: "Editorial photography spread", aspect: "4 / 3" },
            { src: "8.png", alt: "Rhapsody of Blue Mondays", aspect: "2 / 3" },
            { src: "9.png", alt: "Floors isometric layout", aspect: "3 / 4" },
            { src: "11.jpg", alt: "Timber house in forest", aspect: "4 / 3" },
        ],
    },
    {
        id: "col-4",
        startY: -34,
        speed: -11,
        isWide: true,
        items: [
            { src: "12.jpg", alt: "Stone and timber residence", aspect: "16 / 11" },
            { src: "13.png", alt: "Architectural model book spread", aspect: "16 / 11" },
            { src: "14.png", alt: "Fluid Glass architectural detail", aspect: "16 / 11" },
        ],
    },
];

export default function Parallax() {
    const containerRef = useRef<HTMLDivElement>(null);

    useGSAP(
        () => {
            if (!containerRef.current) return;

            const mm = gsap.matchMedia();

            // Seamless infinite-wrap parallax on desktop
            mm.add(
                "(min-width: 769px) and (prefers-reduced-motion: no-preference)",
                () => {
                    const columns = gsap.utils.toArray<HTMLDivElement>(
                        "[data-parallax-column]",
                        containerRef.current
                    );

                    // 4 identical sets => 25% equals one exact cycle.
                    // Wrapping inside [-50, -25] guarantees >=1 set above and >=2 sets below at all times.
                    const wrapY = gsap.utils.wrap(-50, -25);

                    columns.forEach((col, index) => {
                        const { startY, speed } = COLUMNS[index];

                        gsap.fromTo(
                            col,
                            { yPercent: startY },
                            {
                                yPercent: startY + speed,
                                ease: "none",
                                modifiers: {
                                    yPercent: (y: string | number) =>
                                        wrapY(parseFloat(String(y))),
                                },
                                scrollTrigger: {
                                    trigger: containerRef.current,
                                    start: "top bottom",
                                    end: "bottom top",
                                    scrub: 1,
                                    invalidateOnRefresh: true,
                                },
                            }
                        );
                    });
                }
            );

            // Subtle parallax on smaller viewports (single set visible via CSS)
            mm.add(
                "(max-width: 768px) and (prefers-reduced-motion: no-preference)",
                () => {
                    const columns = gsap.utils.toArray<HTMLDivElement>(
                        "[data-parallax-column]",
                        containerRef.current
                    );

                    columns.forEach((col, index) => {
                        const direction = index % 2 === 0 ? 1 : -1;

                        gsap.fromTo(
                            col,
                            { yPercent: -4 * direction },
                            {
                                yPercent: 4 * direction,
                                ease: "none",
                                scrollTrigger: {
                                    trigger: containerRef.current,
                                    start: "top bottom",
                                    end: "bottom top",
                                    scrub: 1,
                                    invalidateOnRefresh: true,
                                },
                            }
                        );
                    });
                }
            );
        },
        { scope: containerRef }
    );

    return (
        <section className={styles.parallax}>
            <div className={styles.gallery} ref={containerRef}>
                <div className={styles.grid}>
                    {COLUMNS.map((col) => (
                        <div
                            key={col.id}
                            data-parallax-column
                            className={styles.column}
                        >
                            {Array.from({ length: COPIES }).map((_, copyIndex) => (
                                <div
                                    key={`${col.id}-set-${copyIndex}`}
                                    className={styles.trackSet}
                                    aria-hidden={copyIndex > 0}
                                >
                                    {col.items.map((item) => (
                                        <div
                                            key={`${item.src}-${copyIndex}`}
                                            className={styles.imageContainer}
                                            style={{ aspectRatio: item.aspect }}
                                        >
                                            <Image
                                                src={`/images/parallax/${item.src}`}
                                                fill
                                                loading="eager"
                                                alt={copyIndex === 0 ? item.alt : ""}
                                                sizes={
                                                    col.isWide
                                                        ? "(max-width: 768px) 50vw, 40vw"
                                                        : "(max-width: 768px) 50vw, 22vw"
                                                }
                                            />
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}