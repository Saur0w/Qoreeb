"use client";

import styles from "./style.module.scss";
import QR from "./QR";

export default function index() {
    return (
        <section className={styles.work}>
            <QR />
        </section>
    );
}