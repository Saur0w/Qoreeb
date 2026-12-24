"use client";

import Parallax from "@/components/Parallax";
import CaseStudyView from "../CaseStudyView";
import { QR_PROJECT } from "../projects";

export default function QR() {
    return (
        <CaseStudyView
            project={QR_PROJECT}
            afterSection={{
                "the-process": <Parallax />,
            }}
        />
    );
}
