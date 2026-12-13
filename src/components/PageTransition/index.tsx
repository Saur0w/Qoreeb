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
    imageSrc: string;
    fromRect: DOMRect;
    href: string;
    targetId: string;
}

interface TargetEntry {
    el: HTMLElement;
    onTextReveal?: () => void;
    onArrive?: () => void;
}

interface ActiveJob {
    targetId: string;
    imageSrc: string;
    fromRect: DOMRect;
    stage: "leaving" | "flying";
    startedFlight: boolean;
}

interface PageTransitionContextValue {
    isTransitioning: boolean;
    transitionTargetId: string | null;
    preloadTexture: (src: string) => void;
    startTransition: (payload: TransitionPayload) => void;
    registerTarget: (
        targetId: string,
        el: HTMLElement | null,
        callbacks?: { onTextReveal?: () => void; onArrive?: () => void }
    ) => void;
}

const PageTransitionContext = createContext<PageTransitionContextValue>({
    isTransitioning: false,
    transitionTargetId: null,
    preloadTexture: () => {},
    startTransition: () => {},
    registerTarget: () => {},
});

export function usePageTransition() {
    return useContext(PageTransitionContext);
}

function domRectToCenteredVec4(rect: DOMRect, vw: number, vh: number): THREE.Vector4 {
    return new THREE.Vector4(
        rect.left + rect.width / 2 - vw / 2,
        -(rect.top + rect.height / 2 - vh / 2),
        rect.width,
        rect.height
    );
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
    const router = useRouter();
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [isActive, setIsActive] = useState(false);
    const [activeTargetId, setActiveTargetId] = useState<string | null>(null);

    const jobRef = useRef<ActiveJob | null>(null);
    const targetsRef = useRef<Map<string, TargetEntry>>(new Map());
    const textureCacheRef = useRef<Map<string, THREE.Texture>>(new Map());
    const loaderRef = useRef<THREE.TextureLoader | null>(null);
    const tweenRef = useRef<gsap.core.Tween | null>(null);
    const timeoutRef = useRef<number | null>(null);
    const rafRef = useRef<number | null>(null);

    const glRef = useRef<{
        renderer: THREE.WebGLRenderer;
        scene: THREE.Scene;
        camera: THREE.PerspectiveCamera;
        mesh: THREE.Mesh;
        material: THREE.ShaderMaterial;
        geometry: THREE.PlaneGeometry;
    } | null>(null);

    const renderFrame = useCallback(() => {
        const gl = glRef.current;
        if (!gl) return;
        gl.renderer.render(gl.scene, gl.camera);
    }, []);

    const clearJob = useCallback(() => {
        if (timeoutRef.current !== null) {
            window.clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
        if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        tweenRef.current?.kill();
        tweenRef.current = null;
        jobRef.current = null;
        setActiveTargetId(null);
        setIsActive(false);
        const gl = glRef.current;
        if (gl) {
            gl.renderer.clear();
        }
    }, []);

    const ensureGL = useCallback(() => {
        if (glRef.current) return glRef.current;
        const canvas = canvasRef.current;
        if (!canvas) return null;

        const renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        renderer.setSize(vw, vh, false);

        const scene = new THREE.Scene();
        const fov = 45;
        const dist = vh / (2 * Math.tan((fov * Math.PI) / 360));
        const camera = new THREE.PerspectiveCamera(fov, vw / vh, 1, dist * 4);
        camera.position.set(0, 0, dist);

        const geometry = new THREE.PlaneGeometry(1, 1, 64, 64);
        const material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            uniforms: {
                uProgress: { value: 0 },
                uStartRect: { value: new THREE.Vector4(0, 0, 1, 1) },
                uEndRect: { value: new THREE.Vector4(0, 0, 1, 1) },
                uViewport: { value: new THREE.Vector2(vw, vh) },
                uTexture: { value: null },
                uImageSize: { value: new THREE.Vector2(1, 1) },
                uOpacity: { value: 1 },
            },
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.frustumCulled = false;
        scene.add(mesh);

        glRef.current = { renderer, scene, camera, mesh, material, geometry };
        return glRef.current;
    }, []);

    const loadTexture = useCallback((src: string): Promise<THREE.Texture> => {
        const cached = textureCacheRef.current.get(src);
        if (cached) return Promise.resolve(cached);

        if (!loaderRef.current) {
            loaderRef.current = new THREE.TextureLoader();
        }

        return new Promise((resolve, reject) => {
            loaderRef.current!.load(
                src,
                (tex) => {
                    tex.colorSpace = THREE.SRGBColorSpace;
                    tex.minFilter = THREE.LinearFilter;
                    tex.magFilter = THREE.LinearFilter;
                    tex.generateMipmaps = false;
                    textureCacheRef.current.set(src, tex);
                    resolve(tex);
                },
                undefined,
                reject
            );
        });
    }, []);

    const preloadTexture = useCallback(
        (src: string) => {
            void loadTexture(src).catch(() => {});
        },
        [loadTexture]
    );

    const launchFlight = useCallback(
        (job: ActiveJob, target: TargetEntry) => {
            if (job.startedFlight) return;
            const gl = ensureGL();
            if (!gl) {
                target.onArrive?.();
                clearJob();
                return;
            }

            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const toRect = target.el.getBoundingClientRect();

            if (toRect.width <= 0 || toRect.height <= 0) {
                target.onArrive?.();
                clearJob();
                return;
            }

            job.startedFlight = true;
            job.stage = "flying";

            gl.material.uniforms.uStartRect.value.copy(
                domRectToCenteredVec4(job.fromRect, vw, vh)
            );
            gl.material.uniforms.uEndRect.value.copy(
                domRectToCenteredVec4(toRect, vw, vh)
            );
            gl.material.uniforms.uViewport.value.set(vw, vh);
            gl.material.uniforms.uProgress.value = 0;
            gl.material.uniforms.uOpacity.value = 1;
            renderFrame();

            tweenRef.current?.kill();
            let textRevealed = false;
            tweenRef.current = gsap.to(gl.material.uniforms.uProgress, {
                value: 1,
                duration: 1.05,
                ease: "power1.inOut",
                onUpdate: () => {
                    renderFrame();
                    if (!textRevealed && gl.material.uniforms.uProgress.value >= 0.72) {
                        textRevealed = true;
                        target.onTextReveal?.();
                    }
                },
                onComplete: () => {
                    if (!textRevealed) {
                        textRevealed = true;
                        target.onTextReveal?.();
                    }
                    target.onArrive?.();
                    tweenRef.current = gsap.to(gl.material.uniforms.uOpacity, {
                        value: 0,
                        duration: 0.16,
                        ease: "power2.out",
                        onUpdate: renderFrame,
                        onComplete: clearJob,
                    });
                },
            });
        },
        [clearJob, ensureGL, renderFrame]
    );

    const registerTarget = useCallback(
        (
            targetId: string,
            el: HTMLElement | null,
            callbacks?: { onTextReveal?: () => void; onArrive?: () => void }
        ) => {
            if (!el) {
                targetsRef.current.delete(targetId);
                if (
                    rafRef.current !== null &&
                    jobRef.current?.targetId === targetId &&
                    !jobRef.current.startedFlight
                ) {
                    cancelAnimationFrame(rafRef.current);
                    rafRef.current = null;
                }
                return;
            }

            const entry: TargetEntry = {
                el,
                onTextReveal: callbacks?.onTextReveal,
                onArrive: callbacks?.onArrive,
            };
            targetsRef.current.set(targetId, entry);

            const job = jobRef.current;
            if (job && job.targetId === targetId && !job.startedFlight) {
                if (timeoutRef.current !== null) {
                    window.clearTimeout(timeoutRef.current);
                    timeoutRef.current = null;
                }
                if (rafRef.current !== null) {
                    cancelAnimationFrame(rafRef.current);
                }
                rafRef.current = requestAnimationFrame(() => {
                    rafRef.current = null;
                    const currentJob = jobRef.current;
                    if (!currentJob || currentJob.targetId !== targetId) return;
                    launchFlight(currentJob, entry);
                });
            }
        },
        [launchFlight]
    );

    const startTransition = useCallback(
        async ({ imageSrc, fromRect, href, targetId }: TransitionPayload) => {
            if (jobRef.current) return;

            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                router.push(href);
                return;
            }

            const gl = ensureGL();
            if (!gl) {
                router.push(href);
                return;
            }

            const job: ActiveJob = {
                targetId,
                imageSrc,
                fromRect,
                stage: "leaving",
                startedFlight: false,
            };
            jobRef.current = job;
            setActiveTargetId(targetId);
            setIsActive(true);

            try {
                const texture = await loadTexture(imageSrc);
                if (jobRef.current !== job) return;

                const img = texture.image as
                    | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
                    | undefined;
                const iw = img?.naturalWidth || img?.width || fromRect.width;
                const ih = img?.naturalHeight || img?.height || fromRect.height;

                const vw = window.innerWidth;
                const vh = window.innerHeight;

                gl.material.uniforms.uTexture.value = texture;
                gl.material.uniforms.uImageSize.value.set(iw, ih);
                gl.material.uniforms.uStartRect.value.copy(
                    domRectToCenteredVec4(fromRect, vw, vh)
                );
                gl.material.uniforms.uEndRect.value.copy(
                    domRectToCenteredVec4(fromRect, vw, vh)
                );
                gl.material.uniforms.uViewport.value.set(vw, vh);
                gl.material.uniforms.uProgress.value = 0;
                gl.material.uniforms.uOpacity.value = 1;
                renderFrame();

                router.push(href);

                // Fallback cleanup if target never mounts or stalls
                timeoutRef.current = window.setTimeout(() => {
                    if (jobRef.current === job && !job.startedFlight) {
                        const target = targetsRef.current.get(job.targetId);
                        target?.onTextReveal?.();
                        target?.onArrive?.();
                        clearJob();
                    }
                }, 2500);
            } catch {
                clearJob();
                router.push(href);
            }
        },
        [clearJob, ensureGL, loadTexture, renderFrame, router]
    );

    useEffect(() => {
        const handleResize = () => {
            const gl = glRef.current;
            if (!gl) return;
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const dist = vh / (2 * Math.tan((45 * Math.PI) / 360));
            gl.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            gl.renderer.setSize(vw, vh, false);
            gl.camera.aspect = vw / vh;
            gl.camera.position.set(0, 0, dist);
            gl.camera.far = dist * 4;
            gl.camera.updateProjectionMatrix();
            gl.material.uniforms.uViewport.value.set(vw, vh);
            if (jobRef.current) renderFrame();
        };

        window.addEventListener("resize", handleResize);
        window.addEventListener("popstate", clearJob);
        return () => {
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("popstate", clearJob);
        };
    }, [clearJob, renderFrame]);

    useEffect(() => {
        const textureCache = textureCacheRef.current;
        return () => {
            clearJob();
            textureCache.forEach((tex) => tex.dispose());
            textureCache.clear();
            if (glRef.current) {
                glRef.current.geometry.dispose();
                glRef.current.material.dispose();
                glRef.current.renderer.dispose();
                glRef.current = null;
            }
        };
    }, [clearJob]);

    return (
        <PageTransitionContext.Provider
            value={{
                isTransitioning: isActive,
                transitionTargetId: activeTargetId,
                preloadTexture,
                startTransition,
                registerTarget,
            }}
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
