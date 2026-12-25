"use client";

import { useCallback, useState } from "react";
import Header from "@/components/Header";
import Landing from "@/components/Landing";
import { usePageTransition } from "@/components/PageTransition";

export default function HomeClient() {
    const { hasPendingReturn } = usePageTransition();
    const [isReady, setIsReady] = useState(() => hasPendingReturn() !== null);

    const handleReady = useCallback(() => {
        setIsReady(true);
    }, []);

    return (
        <section>
            <Header revealed={isReady} />
            <Landing onLoadComplete={handleReady} />
        </section>
    );
}