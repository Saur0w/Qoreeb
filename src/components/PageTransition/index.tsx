"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import * as THREE from "three";
import { vertexShader, fragmentShader } from "./shader";
import styles from "./style.module.scss";

export interface TransitionPayload {
    image: HTMLImageElement;
    href: string;
    targetId: string;
}

interface TargetCallbacks {
    onTextReveal: () => void;
    onArrive: () => void;
}

interface ActiveJob {
    targetId: string;
    image: HTMLImageElement;
    texture: THREE.Texture | null;
    tween?: gsap.core.Tween;
    timeout?: number;
    frame?: number;
}

interface PageTransitionContextValue {
    isTransitioning: boolean;
    startTransition: (payload: TransitionPayload) => void;
    registerTarget: (
        targetId: string,
        el: HTMLElement | null,
        callbacks?: TargetCallbacks
    ) => boolean;
}

const PageTransitionContext = createContext<PageTransitionContextValue>({
    isTransitioning: false,
    startTransition: () => {},
    registerTarget: () => false,
});

export function usePageTransition() {
    return useContext(PageTransitionContext);
}

const EXIT_DURATION = 0.3;
const FLIGHT_DURATION = 1.25;
const EXIT_PROGRESS = EXIT_DURATION / FLIGHT_DURATION;

function centeredRect(rect: DOMRect) {
    return new THREE.Vector4(
        rect.left + rect.width / 2 - window.innerWidth / 2,
        window.innerHeight / 2 - rect.top - rect.height / 2,
        rect.width,
        rect.height
    );
}

function createStage(canvas: HTMLCanvasElement) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45);
    const geometry = new THREE.PlaneGeometry(1, 1, 32, 80);
    const uniforms = {
        uProgress: { value: 0 },
        uExitProgress: { value: EXIT_PROGRESS },
        uStartRect: { value: new THREE.Vector4() },
        uEndRect: { value: new THREE.Vector4() },
        uTexture: { value: null as THREE.Texture | null },
        uImageSize: { value: new THREE.Vector2() },
        uOpacity: { value: 1 },
    };
    const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        side: THREE.DoubleSide,
        transparent: true,
    });
    material.forceSinglePass = true;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    const resize = () => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.z = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        camera.far = camera.position.z * 4;
        camera.updateProjectionMatrix();
    };
    resize();

    return {
        uniforms,
        resize,
        render: () => renderer.render(scene, camera),
        dispose: () => {
            geometry.dispose();
            material.dispose();
            renderer.dispose();
        },
    };
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
    const router = useRouter();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const stageRef = useRef<ReturnType<typeof createStage> | null>(null);
    const jobRef = useRef<ActiveJob | null>(null);
    const [isActive, setIsActive] = useState(false);

    const clearJob = useCallback(() => {
        const job = jobRef.current;
        if (!job) return;
        window.clearTimeout(job.timeout);
        if (job.frame !== undefined) cancelAnimationFrame(job.frame);
        job.tween?.kill();
        job.texture?.dispose();
        if (stageRef.current) stageRef.current.uniforms.uTexture.value = null;
        delete job.image.dataset.flightSource;
        jobRef.current = null;
        setIsActive(false);
    }, []);

    const startTransition = useCallback(
        ({ image, href, targetId }: TransitionPayload) => {
            if (jobRef.current) return;
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                router.push(href);
                return;
            }

            const job: ActiveJob = { image, targetId, texture: null };
            jobRef.current = job;
            const navigate = () => {
                router.push(href);
                // Release the overlay even if the destination fails to mount.
                job.timeout = window.setTimeout(clearJob, 3000);
            };

            try {
                if (canvasRef.current && image.naturalWidth) {
                    const stage = stageRef.current ??= createStage(canvasRef.current);
                    const { uniforms } = stage;
                    // A srcset image's density-adjusted width can differ from its GPU upload size.
                    const frame = document.createElement("canvas");
                    frame.width = image.naturalWidth;
                    frame.height = image.naturalHeight;
                    const context = frame.getContext("2d");
                    if (!context) throw new Error("Cannot capture the gallery image");
                    context.drawImage(image, 0, 0, frame.width, frame.height);
                    const texture = new THREE.CanvasTexture(frame);
                    job.texture = texture;
                    texture.colorSpace = THREE.SRGBColorSpace;
                    uniforms.uTexture.value = texture;
                    uniforms.uImageSize.value.set(image.naturalWidth, image.naturalHeight);
                    uniforms.uStartRect.value.copy(centeredRect(image.getBoundingClientRect()));
                    uniforms.uEndRect.value.copy(uniforms.uStartRect.value);
                    uniforms.uProgress.value = 0;
                    uniforms.uOpacity.value = 1;
                    stage.render();
                    image.dataset.flightSource = "";
                    job.tween = gsap.to(uniforms.uProgress, {
                        value: EXIT_PROGRESS,
                        duration: EXIT_DURATION,
                        ease: "none",
                        onUpdate: stage.render,
                        onComplete: navigate,
                    });
                }
            } catch {
                // The landing page can still fade out when WebGL is unavailable.
                job.texture?.dispose();
                job.texture = null;
            }
            job.tween ??= gsap.delayedCall(EXIT_DURATION, navigate);
            setIsActive(true);
        },
        [clearJob, router]
    );

    const registerTarget = useCallback(
        (targetId: string, el: HTMLElement | null, callbacks?: TargetCallbacks) => {
            const job = jobRef.current;
            if (!job || job.targetId !== targetId) return false;
            if (job.frame !== undefined) cancelAnimationFrame(job.frame);
            if (!el || !callbacks) return false;

            const stage = stageRef.current;
            if (!stage || !job.texture) {
                clearJob();
                return false;
            }

            // Wait for route layout and scroll restoration before measuring the hero.
            job.frame = requestAnimationFrame(() => {
                window.clearTimeout(job.timeout);
                const { uniforms } = stage;
                uniforms.uEndRect.value.copy(centeredRect(el.getBoundingClientRect()));

                let revealed = false;
                job.tween = gsap.to(uniforms.uProgress, {
                    value: 1,
                    duration: FLIGHT_DURATION - EXIT_DURATION,
                    ease: "none",
                    onUpdate: () => {
                        stage.render();
                        if (!revealed && uniforms.uProgress.value >= 0.76) {
                            revealed = true;
                            callbacks.onTextReveal();
                        }
                    },
                    onComplete: () => {
                        callbacks.onArrive();
                        job.tween = gsap.to(uniforms.uOpacity, {
                            value: 0,
                            duration: 0.12,
                            onUpdate: stage.render,
                            onComplete: clearJob,
                        });
                    },
                });
            });
            return true;
        },
        [clearJob]
    );

    useEffect(() => {
        const handleResize = () => {
            stageRef.current?.resize();
            if (jobRef.current?.texture) stageRef.current?.render();
        };
        window.addEventListener("resize", handleResize);
        window.addEventListener("popstate", clearJob);
        return () => {
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("popstate", clearJob);
            clearJob();
            stageRef.current?.dispose();
            stageRef.current = null;
        };
    }, [clearJob]);

    return (
        <PageTransitionContext.Provider
            value={{ isTransitioning: isActive, startTransition, registerTarget }}
        >
            {children}
            <div
                className={`${styles.overlay} ${isActive ? styles.active : ""}`}
                aria-hidden="true"
            >
                <canvas ref={canvasRef} className={styles.canvas} />
            </div>
        </PageTransitionContext.Provider>
    );
}
