export interface StoryEntry {
    subheading?: string;
    body: string;
}

export interface CaseStudyMedia {
    src: string;
    alt: string;
    aspectRatio?: string;
    video?: string;
}

export interface CaseStudySubSection {
    label: string;
    entries: readonly StoryEntry[];
    mediaBefore?: CaseStudyMedia;
}

export interface CaseStudySection {
    id: string;
    label: string;
    entries: readonly StoryEntry[];
    mediaBefore?: CaseStudyMedia;
    subSections?: readonly CaseStudySubSection[];
}

export interface CaseStudyMetaRow {
    label: string;
    lines: readonly string[];
}

export interface CaseStudyProject {
    id: string;
    title: string;
    heroLayout?: "center" | "wide";
    heroAspectRatio?: string;
    heroImage: {
        src: string;
        alt: string;
    };
    cardImageSrc?: string;
    heroVideo?: string;
    meta: readonly CaseStudyMetaRow[];
    dev: {
        name: string;
        href: string;
    };
    liveSiteHref: string;
    sections: readonly CaseStudySection[];
}

export const QR_PROJECT: CaseStudyProject = {
    id: "qr",
    title: "OR Architecture (01)",
    heroLayout: "wide",
    heroImage: {
        src: "/images/projects/1.png",
        alt: "OR Architecture interior dining room",
    },
    heroVideo: "/videos/QR/Landing.mp4",
    meta: [
        { label: "Industry", lines: ["Architecture", "Interior Design"] },
        {
            label: "My Role",
            lines: ["Art Director", "Web Design", "Motion Designer"],
        },
    ],
    dev: {
        name: "Joseph Subaru",
        href: "#dev",
    },
    liveSiteHref: "#live-site",
    sections: [
        {
            id: "summary",
            label: "Summary",
            entries: [
                {
                    subheading: "Mission",
                    body: "OR Architecture had grown into an international studio, ready for larger, more ambitious projects. They needed a digital presence that reflected their work, communicated their architectural philosophy, and positioned them before discerning clients, developers, and investors.",
                },
                {
                    subheading: "Outcome",
                    body: "We designed and developed a refined five-page website for OR Architecture, bringing together elegant typography, a strong grid system, and curated architectural imagery to showcase their work.",
                },
                {
                    subheading: "Impact",
                    body: "The new digital experience gives OR Architecture a stronger platform to express its identity, showcase its portfolio, and connect with an international audience while supporting its ambitions for larger projects and new opportunities.",
                },
            ],
        },
        {
            id: "the-before",
            label: "The Before",
            mediaBefore: {
                src: "/images/qr/3.png",
                alt: "OR Architecture timber living room interior",
                aspectRatio: "1440 / 1024",
            },
            entries: [
                {
                    body: "Founded in 2012 by architects Oliver Reed and Marcus Hartmann, OR Architecture has grown from a small experimental practice into an international studio working across Europe, North America, and the Middle East.",
                },
                {
                    body: "Known for balancing strong geometry with quiet elegance, its work brings together natural materials, thoughtful details, light, and space. As the studio evolved, it needed a digital presence that reflected the same quality and craftsmanship found in its architecture.",
                },
            ],
        },
        {
            id: "the-call",
            label: "The Call",
            mediaBefore: {
                src: "/images/qr/4.png",
                alt: "OR Architecture timber living room interior",
                aspectRatio: "1440 / 1024",
            },
            entries: [
                {
                    body: "As OR Architecture prepared to take on more ambitious projects, the studio needed a website that better communicated its capabilities and architectural philosophy.",
                },
                {
                    body: "Beyond showcasing its portfolio, the website needed to express the studio's identity and present its work to discerning private clients, developers, and investors. The challenge was to create a refined, distinctive digital experience that reflected the quality of its architecture without taking attention away from the work.",
                }
            ],
        },
        {
            id: "the-process",
            label: "The Process",
            entries: [
                {
                    subheading: "01 Discovery & Briefing",
                    body: "The initial brief helped establish the studio's positioning, its audience, and the role the website would play in its next chapter. This provided a foundation for the creative decisions that followed.",
                },
            ],
            subSections: [
                {
                    label: "02 Moodboard\n& Art Direction",
                    entries: [
                        {
                            body: "With the direction becoming clearer, I moved into the moodboard phase. This was where I explored the visual language for the experience, from typography and colour to imagery, composition, and overall presentation.",
                        },
                        {
                            body: "The aim was to establish a direction that felt aligned with OR Architecture's identity: strong, elegant, and understated. The moodboard also gave the client an opportunity to review the direction and provide feedback before design began.",
                        },
                    ],
                },
                {
                    label: "03 Wireframing &\nContent Structure",
                    entries: [
                        {
                            body: "Once the creative direction was aligned, I moved into structuring the website. The wireframes focused on how the studio's story, services, and projects would be presented across the different pages.",
                        },
                        {
                            body: "Rather than treating this as layout alone, I considered the content itself identifying the most relevant information for each section and organising it into a clear narrative. This allowed the client to review the structure and content before moving into visual design.",
                        },
                    ],
                },
                {
                    label: "04 Visual Design",
                    entries: [
                        {
                            body: "With the structure and direction approved, I moved into the visual design phase, translating the agreed creative direction into a cohesive digital experience.",
                        },
                        {
                            body: "My approach was guided by the fundamentals of Swiss design: considered typography, clear hierarchy, purposeful contrast, and intentional use of whitespace. Every element needed to serve a purpose, allowing the architecture and its imagery to remain the focus.",
                        },
                    ],
                },
            ],
        },
        {
            id: "the-outcome",
            label: "The Outcome",
            entries: [
                {
                    body: "The finished experience pairs focused project metadata with generous negative space and kinetic typography, giving each residence and interior room to breathe without visual noise.",
                },
            ],
        },
        {
            id: "the-impact",
            label: "The Impact",
            entries: [
                {
                    body: "Following launch, the studio saw stronger inbound residential and hospitality inquiries from clients aligned with their quiet, craft-led aesthetic—turning the portfolio into a direct extension of their built work.",
                },
            ],
        },
    ],
};

export const ORBITA_PROJECT: CaseStudyProject = {
    id: "orbita",
    title: "Orbita Lamp (02)",
    heroLayout: "wide",
    heroImage: {
        src: "/images/projects/2.png",
        alt: "Orbita Lamp resting on a wooden side table",
    },
    heroVideo: "/videos/orbita/landing.mp4",
    meta: [
        { label: "Industry", lines: ["Modern lighting", "Product Design"] },
        {
            label: "My Role",
            lines: ["Art Director", "Web Design", "Motion Designer"],
        },
    ],
    dev: {
        name: "Saurow",
        href: "#dev",
    },
    liveSiteHref: "#live-site",
    sections: [
        {
            id: "summary",
            label: "Summary",
            entries: [
                {
                    subheading: "Mission",
                    body: "Orbita was preparing to launch its first product, a premium lighting object combining modernist design, advanced technology, and sculptural minimalism. The challenge was to communicate its €800 value to design-conscious buyers and build excitement for its first production run through pre-orders.",
                },
                {
                    subheading: "Outcome",
                    body: "Together with developer Saurow, we crafted an editorial product story built around moody still-life photography, restrained Swiss-inspired typography, and fluid motion transitions that echo the lamp's quiet poise.",
                },
                {
                    subheading: "Impact",
                    body: "The launch elevated Orbita from a standalone lighting object into a collectible design piece, drawing strong interest from interior architects, design publications, and direct buyers.",
                },
            ],
        },
        {
            id: "the-before",
            label: "The Before",
            entries: [
                {
                    body: "Early product materials treated the lamp like a standard e-commerce SKU—cramped spec sheets and bright white cutouts that flattened its warmth, shadow play, and material finishes.",
                },
            ],
        },
        {
            id: "the-call",
            label: "The Call",
            entries: [
                {
                    body: "We aligned early on pacing over volume: letting a single luminous hero frame and disciplined whitespace set the atmosphere before inviting visitors deeper into craftsmanship details.",
                },
            ],
        },
        {
            id: "the-process",
            label: "The Process",
            entries: [
                {
                    body: "From art direction and lighting studies to motion choreography, every transition was calibrated so text masks, metadata, and photography unfold with the calm precision of an industrial design monograph.",
                },
            ],
        },
        {
            id: "the-outcome",
            label: "The Outcome",
            entries: [
                {
                    body: "The resulting experience pairs soft paper textures with deep tonal imagery and responsive micro-interactions, keeping focus squarely on silhouette, proportion, and light falloff.",
                },
            ],
        },
        {
            id: "the-impact",
            label: "The Impact",
            entries: [
                {
                    body: "Post-launch engagement surged across design-focused traffic, driving pre-orders and studio placement inquiries from residential and hospitality designers.",
                },
            ],
        },
    ],
};

export const NICOLAS_BAQUE_PROJECT: CaseStudyProject = {
    id: "nicolas-baque",
    title: "Nicolas Baque (04)",
    heroLayout: "wide",
    heroAspectRatio: "16 / 9",
    heroImage: {
        src: "/images/projects/4.png",
        alt: "Nicolas Baque portrait with red typography",
    },
    heroVideo: "/videos/NB/Landing.mp4",
    meta: [
        { label: "Industry", lines: ["Creative Development", "Portfolio"] },
        {
            label: "My Role",
            lines: ["Art Director", "Web Design", "Motion Designer"],
        },
    ],
    dev: {
        name: "Nicolas Baque",
        href: "#dev",
    },
    liveSiteHref: "#live-site",
    sections: [
        {
            id: "summary",
            label: "Summary",
            entries: [
                {
                    subheading: "Mission",
                    body: "Placeholder summary — replace with the goal and creative brief behind the Nicolas Baque project.",
                },
                {
                    subheading: "Outcome",
                    body: "Placeholder outcome — describe the final design direction, typography, grid, and motion system.",
                },
                {
                    subheading: "Impact",
                    body: "Placeholder impact — share launch results, inquiries, or recognition.",
                },
            ],
        },
        {
            id: "the-before",
            label: "The Before",
            entries: [
                {
                    body: "Placeholder copy for The Before section.",
                },
            ],
        },
        {
            id: "the-call",
            label: "The Call",
            entries: [
                {
                    body: "Placeholder copy for The Call section.",
                },
            ],
        },
        {
            id: "the-process",
            label: "The Process",
            entries: [
                {
                    body: "Placeholder copy for The Process section.",
                },
            ],
        },
        {
            id: "the-outcome",
            label: "The Outcome",
            entries: [
                {
                    body: "Placeholder copy for The Outcome section.",
                },
            ],
        },
        {
            id: "the-impact",
            label: "The Impact",
            entries: [
                {
                    body: "Placeholder copy for The Impact section.",
                },
            ],
        },
    ],
};

export const NICOLAS_POMARES_PROJECT: CaseStudyProject = {
    id: "nicolas-pomares",
    title: "Nicolas Pomares (03)",
    heroLayout: "wide",
    heroAspectRatio: "16 / 10",
    heroImage: {
        src: "/images/np.jpg",
        alt: "Neon-lit alleyway at night for Nicolas Pomares",
    },
    heroVideo: "/videos/NP/Landing.mp4",
    cardImageSrc: "/images/projects/3.png",
    meta: [
        { label: "Industry", lines: ["Editorial", "Portfolio"] },
        {
            label: "My Role",
            lines: ["Art Director", "Web Design", "Motion Designer"],
        },
    ],
    dev: {
        name: "TBD",
        href: "#dev",
    },
    liveSiteHref: "#live-site",
    sections: [
        {
            id: "summary",
            label: "Summary",
            entries: [
                {
                    subheading: "Mission",
                    body: "Placeholder summary — replace with the goal and creative brief behind the Nicolas Pomares project.",
                },
                {
                    subheading: "Outcome",
                    body: "Placeholder outcome — describe the final design direction, typography, grid, and motion system.",
                },
                {
                    subheading: "Impact",
                    body: "Placeholder impact — share launch results, inquiries, or recognition.",
                },
            ],
        },
        {
            id: "the-before",
            label: "The Before",
            entries: [
                {
                    body: "Placeholder copy for The Before section.",
                },
            ],
        },
        {
            id: "the-call",
            label: "The Call",
            entries: [
                {
                    body: "Placeholder copy for The Call section.",
                },
            ],
        },
        {
            id: "the-process",
            label: "The Process",
            entries: [
                {
                    body: "Placeholder copy for The Process section.",
                },
            ],
        },
        {
            id: "the-outcome",
            label: "The Outcome",
            entries: [
                {
                    body: "Placeholder copy for The Outcome section.",
                },
            ],
        },
        {
            id: "the-impact",
            label: "The Impact",
            entries: [
                {
                    body: "Placeholder copy for The Impact section.",
                },
            ],
        },
    ],
};