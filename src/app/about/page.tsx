import type { Metadata } from "next";
import Header from "@/components/Header";
import AboutClient from "@/components/AboutPage";
import styles from "./style.module.scss";

export const metadata: Metadata = {
    title: "About — Qoreeb",
    description:
        "Learn more about Qoreebullah (Qoreeb), a freelance creative designer focused on art direction, web design, and motion.",
};

export default function About() {
    return (
        <main className={styles.main}>
            <Header />
            <AboutClient />
        </main>
    );
}
