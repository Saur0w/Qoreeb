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

export type TransitionDirection = "forward" | "reverse";

export interface TransitionPayload {
    image: HTMLImageElement;
    href: string;
    targetId: string;
    backVideoSrc?: string;
    backImageSrc?: string;
}

export interface SourceRegistration {
    el: HTMLElement | null;
    video?: HTMLVideoElement | null;
    imageSrc: string;
    cardImageSrc?: string;
    onExit?: () => void;
}

// Normalized placement of a zoomed card image relative to its clipped frame.
// Drawing with 5-arg drawImage(dx, dy, dw, dh) avoids srcset naturalWidth mismatches.
interface CardPlacement {
    aspect: number;
    dx: number;
    dy: number;
    dw: number;
    dh: number;
}

export interface TransitionHandoff {
    videoCurrentTime?: number;
}

interface TargetCallbacks {
    onTextReveal?: () => void;
    onArrive: (handoff?: TransitionHandoff, onReady?: () => void) => void;
}

interface RegisteredSource {
    targetId: string;
    el: HTMLElement;
    video: HTMLVideoElement | null;
    image: HTMLImageElement;
    cardImage: HTMLImageElement;
    onExit?: () => void;
}

interface ActiveJob {
    direction: TransitionDirection;
    targetId: string;
    sourceEl: HTMLElement;
    targetEl?: HTMLElement;
    texture: THREE.Texture | null;
    backTexture: THREE.Texture | null;
    video: HTMLVideoElement | null;
    videoTexture: THREE.VideoTexture | null;
    cleanupVideoListeners?: () => void;
    callbacks?: TargetCallbacks;
    tick?: gsap.TickerCallback;
    elapsed: number;
    navigated: boolean;
    targetReady: boolean;
    revealed: boolean;
    holdStart: number;
    holdCeiling: number;
    tween?: gsap.core.Tween;
    delayedNavigate?: gsap.core.Tween;
    timeout?: number;
    frame?: number;
}

interface PageTransitionContextValue {
    isTransitioning: boolean;
    transitionDirection: TransitionDirection | null;
    preloadVideo: (src: string) => void;
    preloadImage: (src: string) => void;
    startTransition: (payload: TransitionPayload) => void;
    registerSource: (targetId: string, source: SourceRegistration | null) => void;
    startReverseTransition: (href?: string, skipExit?: boolean) => boolean;
    hasPendingReturn: () => string | null;
    registerTarget: (
        targetId: string,
        el: HTMLElement | null,
        callbacks?: TargetCallbacks
    ) => boolean;
}

const PageTransitionContext = createContext<PageTransitionContextValue>({
    isTransitioning: false,
    transitionDirection: null,
    preloadVideo: () => {},
    preloadImage: () => {},
    startTransition: () => {},
    registerSource: () => {},
    startReverseTransition: () => false,
    hasPendingReturn: () => null,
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
const DIR_STORAGE_PREFIX = "page-transition:dir:";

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
        uDirection: { value: 1 },
        uReverse: { value: 0 },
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

function computeCardPlacement(
    image: HTMLImageElement,
    frameEl: HTMLElement
): CardPlacement | null {
    const natW = image.naturalWidth;
    const natH = image.naturalHeight;
    const imgRect = image.getBoundingClientRect();
    const frameRect = frameEl.getBoundingClientRect();
    if (!natW || !natH || !imgRect.width || !imgRect.height || !frameRect.width || !frameRect.height) {
        return null;
    }

    const isCropped =
        frameEl !== image &&
        (Math.abs(imgRect.width - frameRect.width) > 1 ||
            Math.abs(imgRect.height - frameRect.height) > 1 ||
            Math.abs(imgRect.left - frameRect.left) > 1 ||
            Math.abs(imgRect.top - frameRect.top) > 1);
    if (!isCropped) return null;

    // Match CSS object-fit: cover inside imgRect using pure aspect ratio (immune to srcset density).
    const texAspect = natW / natH;
    const boxAspect = imgRect.width / imgRect.height;
    const drawnW = texAspect > boxAspect ? imgRect.height * texAspect : imgRect.width;
    const drawnH = texAspect > boxAspect ? imgRect.height : imgRect.width / texAspect;

    const pos = getComputedStyle(image).objectPosition.split(/\s+/);
    const px = pos[0]?.endsWith("%") ? parseFloat(pos[0]) / 100 : 0.5;
    const py = pos[1]?.endsWith("%") ? parseFloat(pos[1]) / 100 : 0.5;
    const leftInFrame = imgRect.left - frameRect.left + (imgRect.width - drawnW) * px;
    const topInFrame = imgRect.top - frameRect.top + (imgRect.height - drawnH) * py;

    return {
        aspect: frameRect.width / frameRect.height,
        dx: leftInFrame / frameRect.width,
        dy: topInFrame / frameRect.height,
        dw: drawnW / frameRect.width,
        dh: drawnH / frameRect.height,
    };
}

function captureToTexture(
    canvas: HTMLCanvasElement,
    source: HTMLImageElement | HTMLVideoElement,
    sourceWidth: number,
    sourceHeight: number,
    maxEdge: number,
    placement?: CardPlacement | null
) {
    if (placement) {
        const w =
            placement.aspect >= 1
                ? maxEdge
                : Math.max(1, Math.round(maxEdge * placement.aspect));
        const h =
            placement.aspect >= 1
                ? Math.max(1, Math.round(maxEdge / placement.aspect))
                : maxEdge;
        canvas.width = w;
        canvas.height = h;
        const context = canvas.getContext("2d", { alpha: true });
        if (!context) throw new Error("Cannot capture transition texture");
        context.drawImage(
            source,
            placement.dx * w,
            placement.dy * h,
            placement.dw * w,
            placement.dh * h
        );
    } else {
        const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
        canvas.width = Math.max(1, Math.round(sourceWidth * scale));
        canvas.height = Math.max(1, Math.round(sourceHeight * scale));
        const context = canvas.getContext("2d", { alpha: true });
        if (!context) throw new Error("Cannot capture transition texture");
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return { texture, width: canvas.width, height: canvas.height };
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
    const router = useRouter();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const backCaptureCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const stageRef = useRef<ReturnType<typeof createStage> | null>(null);
    const jobRef = useRef<ActiveJob | null>(null);
    const activeSourceRef = useRef<RegisteredSource | null>(null);
    const videoCacheRef = useRef(new Map<string, HTMLVideoElement>());
    const imageCacheRef = useRef(new Map<string, HTMLImageElement>());
    const cardCropRef = useRef(new Map<string, CardPlacement>());
    const forwardDirectionRef = useRef(new Map<string, number>());
    const [transitionDirection, setTransitionDirection] =
        useState<TransitionDirection | null>(null);

    const saveForwardDirection = useCallback((targetId: string, dir: number) => {
        forwardDirectionRef.current.set(targetId, dir);
        try {
            window.sessionStorage.setItem(`${DIR_STORAGE_PREFIX}${targetId}`, String(dir));
        } catch {
            // Ignore storage restrictions.
        }
    }, []);

    const getForwardDirection = useCallback((targetId: string) => {
        const cached = forwardDirectionRef.current.get(targetId);
        if (cached !== undefined) return cached;
        try {
            const raw = window.sessionStorage.getItem(`${DIR_STORAGE_PREFIX}${targetId}`);
            if (raw === "1" || raw === "-1") {
                const parsed = Number(raw);
                forwardDirectionRef.current.set(targetId, parsed);
                return parsed;
            }
        } catch {
            // Ignore storage restrictions.
        }
        return 1;
    }, []);

    const getOrCreateVideo = useCallback((src: string) => {
        const cache = videoCacheRef.current;
        const existing = cache.get(src);
        if (existing) {
            cache.delete(src);
            cache.set(src, existing);
            return existing;
        }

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
        job.backTexture?.dispose();
        job.texture?.dispose();
        if (stageRef.current) {
            stageRef.current.uniforms.uTexture.value = null;
            stageRef.current.uniforms.uBackTexture.value = null;
            stageRef.current.uniforms.uBackIsVideo.value = 0;
            stageRef.current.uniforms.uReverse.value = 0;
        }
        if (captureCanvasRef.current) {
            captureCanvasRef.current.width = 0;
            captureCanvasRef.current.height = 0;
        }
        if (backCaptureCanvasRef.current) {
            backCaptureCanvasRef.current.width = 0;
            backCaptureCanvasRef.current.height = 0;
        }
        delete job.sourceEl.dataset.flightSource;
        if (job.targetEl) delete job.targetEl.dataset.flightSource;
        jobRef.current = null;
        setTransitionDirection(null);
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

    const attachTicker = useCallback(
        (job: ActiveJob, navigate: () => void) => {
            const stage = stageRef.current;
            if (!stage) return;
            const { uniforms } = stage;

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

                if (!job.targetReady) {
                    const currentProgress = job.elapsed / FLIGHT_DURATION;
                    if (currentProgress >= job.holdStart) {
                        const headroom = Math.max(0, job.holdCeiling - currentProgress);
                        const damping = headroom / (job.holdCeiling - job.holdStart);
                        dt *= damping * damping;
                    }
                }

                job.elapsed += dt;
                const clamped = Math.min(job.elapsed / FLIGHT_DURATION, 1);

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
        },
        [finishArrival]
    );

    const getOrCreateImage = useCallback((src: string) => {
        const cache = imageCacheRef.current;
        const existing = cache.get(src);
        if (existing) return existing;
        const img = new Image();
        img.src = src;
        cache.set(src, img);
        return img;
    }, []);

    const preloadImage = useCallback(
        (src: string) => {
            getOrCreateImage(src);
        },
        [getOrCreateImage]
    );

    const registerSource = useCallback(
        (targetId: string, source: SourceRegistration | null) => {
            if (!source || !source.el) {
                if (activeSourceRef.current?.targetId === targetId) {
                    activeSourceRef.current = null;
                }
                return;
            }
            const image = getOrCreateImage(source.imageSrc);
            const cardImage = source.cardImageSrc
                ? getOrCreateImage(source.cardImageSrc)
                : image;
            activeSourceRef.current = {
                targetId,
                el: source.el,
                video: source.video ?? null,
                image,
                cardImage,
                onExit: source.onExit,
            };
        },
        [getOrCreateImage]
    );

    const hasPendingReturn = useCallback(() => {
        const job = jobRef.current;
        return job && job.direction === "reverse" ? job.targetId : null;
    }, []);

    const startReverseTransition = useCallback(
        (href = "/", skipExit = false) => {
            if (jobRef.current) return false;
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                return false;
            }

            const source = activeSourceRef.current;
            if (!source) return false;

            const rect = source.el.getBoundingClientRect();
            const inViewport =
                rect.width > 0 &&
                rect.height > 0 &&
                rect.bottom > 0 &&
                rect.top < window.innerHeight;
            if (!inViewport) return false;

            const hasVideoFrame =
                source.video &&
                source.video.readyState >= 2 &&
                source.video.videoWidth > 0 &&
                source.video.videoHeight > 0;
            const hasImageFrame = source.image.complete && source.image.naturalWidth > 0;
            if (!hasVideoFrame && !hasImageFrame) return false;

            const job: ActiveJob = {
                direction: "reverse",
                targetId: source.targetId,
                sourceEl: source.el,
                texture: null,
                backTexture: null,
                video: null,
                videoTexture: null,
                elapsed: 0,
                navigated: skipExit,
                targetReady: false,
                revealed: false,
                holdStart: HOLD_SOFT_START,
                holdCeiling: HOLD_CEILING,
            };
            jobRef.current = job;

            const navigate = () => {
                if (skipExit) return;
                router.push(href);
                job.timeout = window.setTimeout(clearJob, 4000);
            };
            if (skipExit) {
                job.timeout = window.setTimeout(clearJob, 4000);
            }

            try {
                if (!canvasRef.current) {
                    clearJob();
                    return false;
                }
                const stage = (stageRef.current ??= createStage(canvasRef.current));
                const { uniforms } = stage;
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const maxEdge = Math.max(
                    MIN_FRONT_TEX_EDGE,
                    Math.min(
                        MAX_FRONT_TEX_EDGE,
                        Math.ceil(
                            Math.max(
                                rect.width,
                                rect.height,
                                Math.min(window.innerWidth, window.innerHeight)
                            ) * dpr
                        )
                    )
                );

                const frontCanvas = (captureCanvasRef.current ??=
                    document.createElement("canvas"));
                const front = hasVideoFrame
                    ? captureToTexture(
                          frontCanvas,
                          source.video!,
                          source.video!.videoWidth,
                          source.video!.videoHeight,
                          maxEdge
                      )
                    : captureToTexture(
                          frontCanvas,
                          source.image,
                          source.image.naturalWidth,
                          source.image.naturalHeight,
                          maxEdge
                      );
                job.texture = front.texture;

                const hasDistinctCardImage = source.cardImage !== source.image;
                const cardImageReady =
                    source.cardImage.complete && source.cardImage.naturalWidth > 0;
                const savedCrop = cardCropRef.current.get(source.targetId);

                let back = front;
                if (cardImageReady && (hasVideoFrame || hasDistinctCardImage)) {
                    const backCanvas = (backCaptureCanvasRef.current ??=
                        document.createElement("canvas"));
                    back = captureToTexture(
                        backCanvas,
                        source.cardImage,
                        source.cardImage.naturalWidth,
                        source.cardImage.naturalHeight,
                        maxEdge,
                        savedCrop
                    );
                    job.backTexture = back.texture;
                } else if (!cardImageReady && (hasVideoFrame || hasDistinctCardImage)) {
                    const onBackImageLoad = () => {
                        if (jobRef.current !== job || !source.cardImage.naturalWidth) return;
                        try {
                            const backCanvas = (backCaptureCanvasRef.current ??=
                                document.createElement("canvas"));
                            const loadedBack = captureToTexture(
                                backCanvas,
                                source.cardImage,
                                source.cardImage.naturalWidth,
                                source.cardImage.naturalHeight,
                                maxEdge,
                                cardCropRef.current.get(source.targetId)
                            );
                            job.backTexture?.dispose();
                            job.backTexture = loadedBack.texture;
                            uniforms.uBackTexture.value = loadedBack.texture;
                            uniforms.uBackSize.value.set(loadedBack.width, loadedBack.height);
                            stage.render();
                        } catch {
                            // Keep front-frame fallback.
                        }
                    };
                    source.cardImage.addEventListener("load", onBackImageLoad, { once: true });
                    job.cleanupVideoListeners = () => {
                        source.cardImage.removeEventListener("load", onBackImageLoad);
                    };
                }

                uniforms.uTexture.value = front.texture;
                uniforms.uImageSize.value.set(front.width, front.height);
                uniforms.uBackTexture.value = back.texture;
                uniforms.uBackSize.value.set(back.width, back.height);
                uniforms.uBackIsVideo.value = 0;
                uniforms.uDirection.value = getForwardDirection(source.targetId);
                uniforms.uReverse.value = 1;
                uniforms.uStartRect.value.copy(centeredRect(rect));
                uniforms.uEndRect.value.copy(uniforms.uStartRect.value);
                uniforms.uProgress.value = 0;
                uniforms.uExitProgress.value = job.holdStart;
                uniforms.uOpacity.value = 1;

                stage.render();
                source.el.dataset.flightSource = "";
                if (!skipExit) source.onExit?.();

                attachTicker(job, navigate);
                setTransitionDirection("reverse");
                return true;
            } catch {
                clearJob();
                return false;
            }
        },
        [attachTicker, clearJob, getForwardDirection, router]
    );

    const startTransition = useCallback(
        ({ image, href, targetId, backVideoSrc, backImageSrc }: TransitionPayload) => {
            if (jobRef.current) return;
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                router.push(href);
                return;
            }

            const job: ActiveJob = {
                direction: "forward",
                sourceEl: image,
                targetId,
                texture: null,
                backTexture: null,
                video: null,
                videoTexture: null,
                elapsed: 0,
                navigated: false,
                targetReady: false,
                revealed: false,
                holdStart: HOLD_SOFT_START,
                holdCeiling: HOLD_CEILING,
            };
            jobRef.current = job;

            const navigate = () => {
                router.push(href);
                job.timeout = window.setTimeout(clearJob, 4000);
            };

            try {
                if (canvasRef.current && image.naturalWidth) {
                    const stage = (stageRef.current ??= createStage(canvasRef.current));
                    const { uniforms } = stage;
                    const frameEl = image.closest<HTMLElement>("[data-card-frame]") ?? image;
                    const rect = frameEl.getBoundingClientRect();
                    const dpr = Math.min(window.devicePixelRatio || 1, 2);

                    const targetMaxEdge = Math.max(
                        MIN_FRONT_TEX_EDGE,
                        Math.min(
                            MAX_FRONT_TEX_EDGE,
                            Math.ceil(
                                Math.max(
                                    rect.width,
                                    rect.height,
                                    Math.min(window.innerWidth, window.innerHeight)
                                ) * dpr
                            )
                        )
                    );
                    const placement = computeCardPlacement(image, frameEl);
                    if (placement) {
                        cardCropRef.current.set(targetId, placement);
                    } else {
                        cardCropRef.current.delete(targetId);
                    }
                    const frame = (captureCanvasRef.current ??=
                        document.createElement("canvas"));
                    const front = captureToTexture(
                        frame,
                        image,
                        image.naturalWidth,
                        image.naturalHeight,
                        targetMaxEdge,
                        placement
                    );
                    job.texture = front.texture;

                    const startVec = centeredRect(rect);
                    const forwardDir = startVec.x > 0 ? -1 : 1;
                    saveForwardDirection(targetId, forwardDir);

                    uniforms.uTexture.value = front.texture;
                    uniforms.uImageSize.value.set(front.width, front.height);
                    uniforms.uStartRect.value.copy(startVec);
                    uniforms.uEndRect.value.copy(startVec);
                    uniforms.uDirection.value = forwardDir;
                    uniforms.uReverse.value = 0;
                    uniforms.uProgress.value = 0;
                    uniforms.uExitProgress.value = HOLD_SOFT_START;
                    uniforms.uOpacity.value = 1;

                    uniforms.uBackTexture.value = front.texture;
                    uniforms.uBackSize.value.set(front.width, front.height);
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
                    } else if (backImageSrc) {
                        const backImg = getOrCreateImage(backImageSrc);
                        const attachBackImage = (renderNow: boolean) => {
                            if (jobRef.current !== job || !backImg.naturalWidth) return;
                            try {
                                const backCanvas = (backCaptureCanvasRef.current ??=
                                    document.createElement("canvas"));
                                const back = captureToTexture(
                                    backCanvas,
                                    backImg,
                                    backImg.naturalWidth,
                                    backImg.naturalHeight,
                                    targetMaxEdge
                                );
                                job.backTexture?.dispose();
                                job.backTexture = back.texture;
                                uniforms.uBackTexture.value = back.texture;
                                uniforms.uBackSize.value.set(back.width, back.height);
                                uniforms.uBackIsVideo.value = 0;
                                job.cleanupVideoListeners?.();
                                job.cleanupVideoListeners = undefined;
                                if (renderNow) stage.render();
                            } catch {
                                // Keep front-image fallback.
                            }
                        };

                        if (backImg.complete && backImg.naturalWidth > 0) {
                            attachBackImage(false);
                        } else {
                            const onBackLoad = () => attachBackImage(true);
                            backImg.addEventListener("load", onBackLoad, { once: true });
                            job.cleanupVideoListeners = () => {
                                backImg.removeEventListener("load", onBackLoad);
                            };
                        }
                    }

                    stage.render();
                    image.dataset.flightSource = "";
                    attachTicker(job, navigate);
                }
            } catch {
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
            setTransitionDirection("forward");
        },
        [attachTicker, clearJob, getOrCreateImage, getOrCreateVideo, router, saveForwardDirection]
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

            job.targetEl = el;
            job.callbacks = callbacks;
            job.frame = requestAnimationFrame(() => {
                if (jobRef.current !== job) return;
                window.clearTimeout(job.timeout);
                const measureEl = el.closest<HTMLElement>("[data-card-frame]") ?? el;
                const endVec = centeredRect(measureEl.getBoundingClientRect());
                stage.uniforms.uEndRect.value.copy(endVec);
                if (job.direction === "reverse" && el instanceof HTMLImageElement && el.naturalWidth) {
                    const placement = computeCardPlacement(el, measureEl);
                    if (placement) {
                        cardCropRef.current.set(targetId, placement);
                    } else {
                        cardCropRef.current.delete(targetId);
                    }
                }
                if (job.direction === "reverse") {
                    saveForwardDirection(targetId, endVec.x > 0 ? -1 : 1);
                }
                stage.uniforms.uExitProgress.value = Math.max(
                    job.holdStart,
                    Math.min(stage.uniforms.uProgress.value, job.holdCeiling)
                );
                job.targetReady = true;
            });
            return true;
        },
        [clearJob, saveForwardDirection]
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
        const handlePopState = () => {
            if (jobRef.current) {
                clearJob();
                return;
            }
            if (window.location.pathname === "/" && activeSourceRef.current) {
                startReverseTransition("/", true);
            }
        };
        const handleContextLost = (e: Event) => {
            e.preventDefault();
            clearJob();
            stageRef.current?.dispose();
            stageRef.current = null;
        };

        window.addEventListener("resize", handleResize);
        window.addEventListener("popstate", handlePopState);
        canvas?.addEventListener("webglcontextlost", handleContextLost);

        return () => {
            if (idleId !== undefined && typeof win.cancelIdleCallback === "function") {
                win.cancelIdleCallback(idleId);
            }
            if (timeoutId !== undefined) win.clearTimeout(timeoutId);
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("popstate", handlePopState);
            canvas?.removeEventListener("webglcontextlost", handleContextLost);
            clearJob();
            videoCache.forEach(releaseVideoElement);
            videoCache.clear();
            stageRef.current?.dispose();
            stageRef.current = null;
            captureCanvasRef.current = null;
            backCaptureCanvasRef.current = null;
        };
    }, [clearJob, startReverseTransition]);

    const isActive = transitionDirection !== null;

    return (
        <PageTransitionContext.Provider
            value={{
                isTransitioning: isActive,
                transitionDirection,
                preloadVideo,
                preloadImage,
                startTransition,
                registerSource,
                startReverseTransition,
                hasPendingReturn,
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