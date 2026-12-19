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
    backVideoSrc?: string;
}

export interface TransitionHandoff {
    videoCurrentTime?: number;
}

interface TargetCallbacks {
    onTextReveal?: () => void;
    onArrive: (handoff?: TransitionHandoff, onReady?: () => void) => void;
}

interface ActiveJob {
    targetId: string;
    image: HTMLImageElement;
    texture: THREE.Texture | null;
    video: HTMLVideoElement | null;
    videoTexture: THREE.VideoTexture | null;
    cleanupVideoListeners?: () => void;
    callbacks?: TargetCallbacks;
    tick?: gsap.TickerCallback;
    elapsed: number;
    navigated: boolean;
    targetReady: boolean;
    revealed: boolean;
    tween?: gsap.core.Tween;
    delayedNavigate?: gsap.core.Tween;
    timeout?: number;
    frame?: number;
}

interface PageTransitionContextValue {
    isTransitioning: boolean;
    preloadVideo: (src: string) => void;
    startTransition: (payload: TransitionPayload) => void;
    registerTarget: (
        targetId: string,
        el: HTMLElement | null,
        callbacks?: TargetCallbacks
    ) => boolean;
}

const PageTransitionContext = createContext<PageTransitionContextValue>({
    isTransitioning: false,
    preloadVideo: () => { },
    startTransition: () => { },
    registerTarget: () => false,
});

export function usePageTransition() {
    return useContext(PageTransitionContext);
}

const EXIT_DURATION = 0.3;
const FLIGHT_DURATION = 1.28;
const HOLD_SOFT_START = 0.25;
const HOLD_CEILING = 0.34;
const MAX_FRONT_TEX_EDGE = 1600;
const MIN_FRONT_TEX_EDGE = 512;
const MAX_CACHED_VIDEOS = 4;

function centeredRect(rect: DOMRect) {
    return new THREE.Vector4(
        rect.left + rect.width / 2 - window.innerWidth / 2,
        window.innerHeight / 2 - rect.top - rect.height / 2,
        rect.width,
        rect.height
    );
}

function createStage(canvas: HTMLCanvasElement) {
    const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        depth: true,
        stencil: false,
        powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45);
    // 16x96 prevents diagonal non-planar quad faceting at peak helical twist.
    const geometry = new THREE.PlaneGeometry(1, 1, 16, 96);
    const uniforms = {
        uProgress: { value: 0 },
        uExitProgress: { value: HOLD_SOFT_START },
        uStartRect: { value: new THREE.Vector4() },
        uEndRect: { value: new THREE.Vector4() },
        uTexture: { value: null as THREE.Texture | null },
        uImageSize: { value: new THREE.Vector2() },
        uBackTexture: { value: null as THREE.Texture | null },
        uBackSize: { value: new THREE.Vector2() },
        uBackIsVideo: { value: 0 },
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
        camera.near = Math.max(1, camera.position.z * 0.05);
        camera.far = camera.position.z * 4;
        camera.updateProjectionMatrix();
    };
    resize();

    const prewarm = () => {
        const dummy = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
        dummy.needsUpdate = true;
        uniforms.uTexture.value = dummy;
        uniforms.uBackTexture.value = dummy;
        renderer.compile(scene, camera);
        uniforms.uTexture.value = null;
        uniforms.uBackTexture.value = null;
        dummy.dispose();
    };

    return {
        uniforms,
        resize,
        prewarm,
        render: () => renderer.render(scene, camera),
        dispose: () => {
            geometry.dispose();
            material.dispose();
            renderer.dispose();
        },
    };
}

function createVideoElement(src: string) {
    const video = document.createElement("video");
    video.src = src;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    return video;
}

function releaseVideoElement(video: HTMLVideoElement) {
    video.pause();
    video.removeAttribute("src");
    video.load();
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
    const router = useRouter();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const stageRef = useRef<ReturnType<typeof createStage> | null>(null);
    const jobRef = useRef<ActiveJob | null>(null);
    const videoCacheRef = useRef(new Map<string, HTMLVideoElement>());
    const [isActive, setIsActive] = useState(false);

    const getOrCreateVideo = useCallback((src: string) => {
        const cache = videoCacheRef.current;
        const existing = cache.get(src);
        if (existing) {
            // Refresh LRU order
            cache.delete(src);
            cache.set(src, existing);
            return existing;
        }

        // Evict oldest inactive video when cache exceeds cap
        if (cache.size >= MAX_CACHED_VIDEOS) {
            for (const [key, cachedVideo] of cache) {
                if (cachedVideo !== jobRef.current?.video) {
                    releaseVideoElement(cachedVideo);
                    cache.delete(key);
                    break;
                }
            }
        }

        const video = createVideoElement(src);
        cache.set(src, video);

        // Decode the first keyframe silently ahead of click so VideoTexture renders immediately.
        const warmFrame = () => {
            if (!cache.has(src) || jobRef.current?.video === video) {
                return;
            }
            void video
                .play()
                .then(() => {
                    if (jobRef.current?.video !== video) {
                        video.pause();
                    }
                })
                .catch(() => { });
        };
        video.addEventListener("loadeddata", warmFrame, { once: true });
        video.load();
        return video;
    }, []);

    const preloadVideo = useCallback(
        (src: string) => {
            getOrCreateVideo(src);
        },
        [getOrCreateVideo]
    );

    const clearJob = useCallback(() => {
        const job = jobRef.current;
        if (!job) return;
        window.clearTimeout(job.timeout);
        if (job.frame !== undefined) cancelAnimationFrame(job.frame);
        if (job.tick) gsap.ticker.remove(job.tick);
        job.tween?.kill();
        job.delayedNavigate?.kill();
        job.cleanupVideoListeners?.();
        job.video?.pause();
        job.videoTexture?.dispose();
        job.texture?.dispose();
        if (stageRef.current) {
            stageRef.current.uniforms.uTexture.value = null;
            stageRef.current.uniforms.uBackTexture.value = null;
            stageRef.current.uniforms.uBackIsVideo.value = 0;
        }
        if (captureCanvasRef.current) {
            captureCanvasRef.current.width = 0;
            captureCanvasRef.current.height = 0;
        }
        delete job.image.dataset.flightSource;
        jobRef.current = null;
        setIsActive(false);
    }, []);

    const finishArrival = useCallback(
        (job: ActiveJob) => {
            const stage = stageRef.current;
            if (jobRef.current !== job || !stage) return;

            const handoff: TransitionHandoff = {};
            if (job.video && job.video.readyState >= 2) {
                handoff.videoCurrentTime = job.video.currentTime;
                job.video.pause();
            }

            let faded = false;
            const fadeOut = () => {
                if (faded || jobRef.current !== job) return;
                faded = true;
                window.clearTimeout(job.timeout);
                job.tween?.kill();
                job.tween = gsap.to(stage.uniforms.uOpacity, {
                    value: 0,
                    duration: 0.08,
                    ease: "power2.out",
                    onUpdate: stage.render,
                    onComplete: clearJob,
                });
            };

            job.timeout = window.setTimeout(fadeOut, 160);
            if (job.callbacks) {
                job.callbacks.onArrive(handoff, fadeOut);
            } else {
                fadeOut();
            }
        },
        [clearJob]
    );

    const startTransition = useCallback(
        ({ image, href, targetId, backVideoSrc }: TransitionPayload) => {
            if (jobRef.current) return;
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                router.push(href);
                return;
            }

            const job: ActiveJob = {
                image,
                targetId,
                texture: null,
                video: null,
                videoTexture: null,
                elapsed: 0,
                navigated: false,
                targetReady: false,
                revealed: false,
            };
            jobRef.current = job;

            const navigate = () => {
                router.push(href);
                // Release the overlay even if the destination fails to mount.
                job.timeout = window.setTimeout(clearJob, 4000);
            };

            try {
                if (canvasRef.current && image.naturalWidth) {
                    const stage = (stageRef.current ??= createStage(canvasRef.current));
                    const { uniforms } = stage;
                    const rect = image.getBoundingClientRect();
                    const dpr = Math.min(window.devicePixelRatio || 1, 2);

                    // Size scratch canvas to actual viewport/card needs to cut upload time & VRAM.
                    const targetMaxEdge = Math.max(
                        MIN_FRONT_TEX_EDGE,
                        Math.min(
                            MAX_FRONT_TEX_EDGE,
                            Math.ceil(
                                Math.max(rect.width, rect.height, Math.min(window.innerWidth, window.innerHeight)) *
                                dpr
                            )
                        )
                    );
                    const frame = (captureCanvasRef.current ??= document.createElement("canvas"));
                    const scale = Math.min(
                        1,
                        targetMaxEdge / Math.max(image.naturalWidth, image.naturalHeight)
                    );
                    frame.width = Math.max(1, Math.round(image.naturalWidth * scale));
                    frame.height = Math.max(1, Math.round(image.naturalHeight * scale));

                    const context = frame.getContext("2d", { alpha: true });
                    if (!context) throw new Error("Cannot capture the gallery image");
                    context.drawImage(image, 0, 0, frame.width, frame.height);

                    const texture = new THREE.CanvasTexture(frame);
                    texture.colorSpace = THREE.SRGBColorSpace;
                    texture.generateMipmaps = false;
                    texture.minFilter = THREE.LinearFilter;
                    texture.magFilter = THREE.LinearFilter;
                    job.texture = texture;

                    uniforms.uTexture.value = texture;
                    uniforms.uImageSize.value.set(frame.width, frame.height);
                    uniforms.uStartRect.value.copy(centeredRect(rect));
                    uniforms.uEndRect.value.copy(uniforms.uStartRect.value);
                    uniforms.uProgress.value = 0;
                    uniforms.uExitProgress.value = HOLD_SOFT_START;
                    uniforms.uOpacity.value = 1;

                    // Fallback to the front image on the back face until a video frame is ready.
                    uniforms.uBackTexture.value = texture;
                    uniforms.uBackSize.value.set(frame.width, frame.height);
                    uniforms.uBackIsVideo.value = 0;

                    if (backVideoSrc) {
                        const video = getOrCreateVideo(backVideoSrc);
                        job.video = video;
                        if (video.currentTime > 0.25) {
                            video.currentTime = 0;
                        }
                        void video.play().catch(() => { });

                        const attachVideo = (renderNow: boolean) => {
                            if (
                                jobRef.current !== job ||
                                video.readyState < 2 ||
                                !video.videoWidth ||
                                !video.videoHeight
                            ) {
                                return;
                            }
                            if (!job.videoTexture) {
                                const videoTexture = new THREE.VideoTexture(video);
                                videoTexture.colorSpace = THREE.SRGBColorSpace;
                                videoTexture.generateMipmaps = false;
                                videoTexture.minFilter = THREE.LinearFilter;
                                videoTexture.magFilter = THREE.LinearFilter;
                                job.videoTexture = videoTexture;
                            }
                            uniforms.uBackTexture.value = job.videoTexture;
                            uniforms.uBackSize.value.set(video.videoWidth, video.videoHeight);
                            uniforms.uBackIsVideo.value = 1;
                            job.cleanupVideoListeners?.();
                            job.cleanupVideoListeners = undefined;
                            if (renderNow) stage.render();
                        };

                        if (video.readyState >= 2) {
                            attachVideo(false);
                        } else {
                            const onVideoEvent = () => attachVideo(true);
                            video.addEventListener("loadeddata", onVideoEvent);
                            video.addEventListener("canplay", onVideoEvent);
                            video.addEventListener("playing", onVideoEvent);
                            job.cleanupVideoListeners = () => {
                                video.removeEventListener("loadeddata", onVideoEvent);
                                video.removeEventListener("canplay", onVideoEvent);
                                video.removeEventListener("playing", onVideoEvent);
                            };
                        }
                    }

                    stage.render();
                    image.dataset.flightSource = "";

                    const tick: gsap.TickerCallback = (_time, deltaMs) => {
                        if (jobRef.current !== job) {
                            gsap.ticker.remove(tick);
                            return;
                        }

                        let dt = Math.min(Math.max(deltaMs, 0) / 1000, 0.05);

                        if (!job.navigated && job.elapsed + dt >= EXIT_DURATION) {
                            job.navigated = true;
                            navigate();
                        }

                        // Soft asymptotic time-dilation if the next route hasn't mounted yet,
                        // keeping lift/tilt alive without ever hitting a hard pause wall.
                        if (!job.targetReady) {
                            const currentProgress = job.elapsed / FLIGHT_DURATION;
                            if (currentProgress >= HOLD_SOFT_START) {
                                const headroom = Math.max(0, HOLD_CEILING - currentProgress);
                                const damping = headroom / (HOLD_CEILING - HOLD_SOFT_START);
                                dt *= damping * damping;
                            }
                        }

                        job.elapsed += dt;
                        const clamped = Math.min(job.elapsed / FLIGHT_DURATION, 1);

                        // Keep travel pinned at 0 until targetReady locks uEndRect & uExitProgress.
                        if (!job.targetReady) {
                            uniforms.uExitProgress.value = clamped;
                        }

                        uniforms.uProgress.value = clamped;
                        stage.render();

                        if (!job.revealed && job.targetReady && clamped >= 0.62) {
                            job.revealed = true;
                            job.callbacks?.onTextReveal?.();
                        }

                        if (clamped >= 1) {
                            gsap.ticker.remove(tick);
                            job.tick = undefined;
                            finishArrival(job);
                        }
                    };

                    job.tick = tick;
                    gsap.ticker.add(tick);
                }
            } catch {
                // The landing page can still fade out when WebGL is unavailable.
                job.cleanupVideoListeners?.();
                job.video?.pause();
                job.videoTexture?.dispose();
                job.videoTexture = null;
                job.texture?.dispose();
                job.texture = null;
            }

            if (!job.tick) {
                job.delayedNavigate = gsap.delayedCall(EXIT_DURATION, navigate);
            }
            setIsActive(true);
        },
        [clearJob, finishArrival, getOrCreateVideo, router]
    );

    const registerTarget = useCallback(
        (targetId: string, el: HTMLElement | null, callbacks?: TargetCallbacks) => {
            const job = jobRef.current;
            if (!job || job.targetId !== targetId) return false;
            if (job.frame !== undefined) cancelAnimationFrame(job.frame);
            if (!el || !callbacks) {
                job.callbacks = undefined;
                return false;
            }

            const stage = stageRef.current;
            if (!stage || !job.texture) {
                clearJob();
                return false;
            }

            job.callbacks = callbacks;
            // Wait one frame for route layout & scroll restoration before locking destination rect.
            job.frame = requestAnimationFrame(() => {
                if (jobRef.current !== job) return;
                window.clearTimeout(job.timeout);
                stage.uniforms.uEndRect.value.copy(centeredRect(el.getBoundingClientRect()));
                // Lock travel start to the current progress so travel begins at 0.0 with zero pop.
                stage.uniforms.uExitProgress.value = Math.min(
                    stage.uniforms.uProgress.value,
                    HOLD_CEILING
                );
                job.targetReady = true;
            });
            return true;
        },
        [clearJob]
    );

    useEffect(() => {
        const videoCache = videoCacheRef.current;
        const canvas = canvasRef.current;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let idleId: number | undefined;
        let timeoutId: number | undefined;

        const warmStage = () => {
            if (reducedMotion || !canvas || stageRef.current) return;
            try {
                const stage = createStage(canvas);
                stage.prewarm();
                stageRef.current = stage;
            } catch {
                // Leave stageRef empty; click handler falls back gracefully.
            }
        };

        const win: Window & typeof globalThis = window;
        if (typeof win.requestIdleCallback === "function") {
            idleId = win.requestIdleCallback(warmStage, { timeout: 1500 });
        } else {
            timeoutId = win.setTimeout(warmStage, 300);
        }

        const handleResize = () => {
            stageRef.current?.resize();
            if (jobRef.current?.texture) stageRef.current?.render();
        };
        const handleContextLost = (e: Event) => {
            e.preventDefault();
            clearJob();
            stageRef.current?.dispose();
            stageRef.current = null;
        };

        window.addEventListener("resize", handleResize);
        window.addEventListener("popstate", clearJob);
        canvas?.addEventListener("webglcontextlost", handleContextLost);

        return () => {
            if (idleId !== undefined && typeof win.cancelIdleCallback === "function") {
                win.cancelIdleCallback(idleId);
            }
            if (timeoutId !== undefined) win.clearTimeout(timeoutId);
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("popstate", clearJob);
            canvas?.removeEventListener("webglcontextlost", handleContextLost);
            clearJob();
            videoCache.forEach(releaseVideoElement);
            videoCache.clear();
            stageRef.current?.dispose();
            stageRef.current = null;
            captureCanvasRef.current = null;
        };
    }, [clearJob]);

    return (
        <PageTransitionContext.Provider
            value={{
                isTransitioning: isActive,
                preloadVideo,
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