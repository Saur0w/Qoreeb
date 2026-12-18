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
    preloadVideo: () => {},
    startTransition: () => {},
    registerTarget: () => false,
});

export function usePageTransition() {
    return useContext(PageTransitionContext);
}

const EXIT_DURATION = 0.12;
const FLIGHT_DURATION = 1.05;
const TRAVEL_START = 0.15;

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
    const geometry = new THREE.PlaneGeometry(1, 1, 40, 96);
    const uniforms = {
        uProgress: { value: 0 },
        uExitProgress: { value: TRAVEL_START },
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

function createVideoElement(src: string) {
    const video = document.createElement("video");
    video.src = src;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    return video;
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
    const router = useRouter();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const stageRef = useRef<ReturnType<typeof createStage> | null>(null);
    const jobRef = useRef<ActiveJob | null>(null);
    const videoCacheRef = useRef<Map<string, HTMLVideoElement>>(new Map());
    const [isActive, setIsActive] = useState(false);

    const getOrCreateVideo = useCallback((src: string) => {
        const existing = videoCacheRef.current.get(src);
        if (existing) return existing;
        const video = createVideoElement(src);
        videoCacheRef.current.set(src, video);
        // Decode the first keyframe silently ahead of click so VideoTexture renders immediately.
        const warmFrame = () => {
            if (!videoCacheRef.current.has(src) || jobRef.current?.video === video) {
                return;
            }
            void video
                .play()
                .then(() => {
                    if (jobRef.current?.video !== video) {
                        video.pause();
                    }
                })
                .catch(() => {});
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
                    duration: 0.07,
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
            };
            jobRef.current = job;
            const navigate = () => {
                router.push(href);
                // Release the overlay even if the destination fails to mount.
                job.timeout = window.setTimeout(clearJob, 4000);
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
                    // Fallback to the front image on the back face until a video frame is ready.
                    uniforms.uBackTexture.value = texture;
                    uniforms.uBackSize.value.set(image.naturalWidth, image.naturalHeight);
                    uniforms.uBackIsVideo.value = 0;

                    if (backVideoSrc) {
                        const video = getOrCreateVideo(backVideoSrc);
                        job.video = video;
                        if (video.currentTime > 0.25) {
                            video.currentTime = 0;
                        }
                        void video.play().catch(() => {});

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
                                videoTexture.minFilter = THREE.LinearFilter;
                                videoTexture.magFilter = THREE.LinearFilter;
                                job.videoTexture = videoTexture;
                            }
                            uniforms.uBackTexture.value = job.videoTexture;
                            uniforms.uBackSize.value.set(
                                video.videoWidth,
                                video.videoHeight
                            );
                            uniforms.uBackIsVideo.value = 1;
                            if (renderNow) stage.render();
                        };

                        const onVideoEvent = () => attachVideo(true);
                        if (video.readyState >= 2) {
                            attachVideo(false);
                        }
                        video.addEventListener("loadeddata", onVideoEvent);
                        video.addEventListener("canplay", onVideoEvent);
                        video.addEventListener("playing", onVideoEvent);
                        job.cleanupVideoListeners = () => {
                            video.removeEventListener("loadeddata", onVideoEvent);
                            video.removeEventListener("canplay", onVideoEvent);
                            video.removeEventListener("playing", onVideoEvent);
                        };
                    }

                    stage.render();
                    image.dataset.flightSource = "";

                    // Single continuous flight loop avoids a pause between exit and target mount.
                    const tick: gsap.TickerCallback = (_time, deltaMs) => {
                        if (jobRef.current !== job) {
                            gsap.ticker.remove(tick);
                            return;
                        }

                        const dt = Math.min(Math.max(deltaMs, 0) / 1000, 0.05);
                        job.elapsed += dt;

                        if (!job.navigated && job.elapsed >= EXIT_DURATION) {
                            job.navigated = true;
                            navigate();
                        }

                        let progress = job.elapsed / FLIGHT_DURATION;
                        if (!job.targetReady && progress > TRAVEL_START) {
                            progress = TRAVEL_START;
                            job.elapsed = TRAVEL_START * FLIGHT_DURATION;
                        }

                        const clamped = Math.min(progress, 1);
                        uniforms.uProgress.value = clamped;
                        stage.render();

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
            // Wait for route layout and scroll restoration before measuring the hero.
            job.frame = requestAnimationFrame(() => {
                if (jobRef.current !== job) return;
                window.clearTimeout(job.timeout);
                stage.uniforms.uEndRect.value.copy(centeredRect(el.getBoundingClientRect()));
                job.targetReady = true;
            });
            return true;
        },
        [clearJob]
    );

    useEffect(() => {
        const videoCache = videoCacheRef.current;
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
            videoCache.forEach((video) => {
                video.pause();
                video.removeAttribute("src");
                video.load();
            });
            videoCache.clear();
            stageRef.current?.dispose();
            stageRef.current = null;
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
