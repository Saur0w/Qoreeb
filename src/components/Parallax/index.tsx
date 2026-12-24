"use client";

import React, { useRef } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import styles from "./style.module.scss";

gsap.registerPlugin(ScrollTrigger);

interface GalleryItem {
    src: string;
    alt: string;
    aspect: string;
}

interface ColumnConfig {
    id: string;
    speed: number; // % of column height to travel (+/- sets direction)
    isWide?: boolean;
    items: GalleryItem[];
}

const COLUMNS: ColumnConfig[] = [
    {
        id: "col-1",
        speed: 9,
        items: [
            { src: "1.jpg", alt: "Modern architecture by water", aspect: "4 / 3" },
            { src: "2.png", alt: "Tamo design editorial", aspect: "2 / 3" },
            { src: "3.png", alt: "How to book spread", aspect: "4 / 3" },
            { src: "15.png", alt: "Sketch Studio collage", aspect: "1 / 1" },
        ],
    },
    {
        id: "col-2",
        speed: -9,
        items: [
            { src: "5.png", alt: "Wander magazine cover", aspect: "2 / 3" },
            { src: "6.png", alt: "Furniture design layout", aspect: "2 / 3" },
            { src: "4.png", alt: "Mission of an architect quote", aspect: "16 / 10" },
        ],
    },
    {
        id: "col-3",
        speed: 11,
        items: [
            { src: "7.png", alt: "Editorial photography spread", aspect: "4 / 3" },
            { src: "8.png", alt: "Rhapsody of Blue Mondays", aspect: "2 / 3" },
            { src: "9.png", alt: "Floors isometric layout", aspect: "3 / 4" },
            { src: "11.jpg", alt: "Timber house in forest", aspect: "4 / 3" },
        ],
    },
    {
        id: "col-4",
        speed: -8,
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

            // Full opposing parallax on desktop (respects reduced motion)
            mm.add(
                "(min-width: 769px) and (prefers-reduced-motion: no-preference)",
                () => {
                    const columns = gsap.utils.toArray<HTMLDivElement>(
                        "[data-parallax-column]",
                        containerRef.current
                    );

                    columns.forEach((col, index) => {
                        const speed = COLUMNS[index]?.speed ?? 8;

                        gsap.fromTo(
                            col,
                            { yPercent: -speed },
                            {
                                yPercent: speed,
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

            // Subtle parallax on smaller viewports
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
                {COLUMNS.map((col) => (
                    <div
                        key={col.id}
                        data-parallax-column
                        className={styles.column}
                    >
                        {col.items.map((item) => (
                            <div
                                key={item.src}
                                className={styles.imageContainer}
                                style={{ aspectRatio: item.aspect }}
                            >
                                <Image
                                    src={`/images/${item.src}`}
                                    fill
                                    alt={item.alt}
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
        </section>
    );
}