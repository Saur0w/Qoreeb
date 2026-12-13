import gsap from "gsap";
import { Observer } from "gsap/Observer";

gsap.registerPlugin(Observer);

interface InfiniteGalleryOptions {
  gallery: HTMLElement;
  target?: HTMLElement;
  speed?: number;   
  wheelSpeed?: number;
  dragSpeed?: number;  
  friction?: number;   
}

export function createInfiniteGallery({
  gallery,
  target = gallery,
  speed = 0,
  wheelSpeed = 0.25,
  dragSpeed = 1,
  friction = 0.94,
}: InfiniteGalleryOptions) {
  const originalCards = Array.from(gallery.children) as HTMLElement[];
  if (originalCards.length === 0) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const idleSpeed = reducedMotion ? 0 : speed;
  const clonedNodes: HTMLElement[] = [];

  const cloneSet = () =>
    originalCards.map((card) => {
      const clone = card.cloneNode(true) as HTMLElement;
      clone.setAttribute("aria-hidden", "true");
      clonedNodes.push(clone);
      return clone;
    });

  const firstAfterSet = cloneSet();
  firstAfterSet.forEach((node) => gallery.appendChild(node));

  gallery.dataset.phase = "marquee";

  const measureLoopWidth = () =>
    firstAfterSet[0].offsetLeft - originalCards[0].offsetLeft;

  let gutter = originalCards[0].offsetLeft;
  let loopWidth = measureLoopWidth();
  if (loopWidth <= 0) {
    clonedNodes.forEach((node) => node.remove());
    return () => {};
  }

  const extraAfterSets = Math.max(1, Math.ceil(window.innerWidth / loopWidth));
  for (let i = 0; i < extraAfterSets; i++) {
    cloneSet().forEach((node) => gallery.appendChild(node));
  }

  let x = 0;
  let velocity = 0;
  let dragDist = 0;
  let dragMoved = false;
  const setX = gsap.quickSetter(gallery, "x", "px");

  const normalizeX = (value: number) => {
    if (value >= 0) return 0;
    const minX = -loopWidth - gutter;
    if (value > minX) return value;
    return -gutter - ((-gutter - value) % loopWidth);
  };

  setX(x);

  const observer = Observer.create({
    target,
    type: "wheel,touch,pointer",
    preventDefault: true,
    allowClicks: true,
    onPress: () => {
      velocity = 0;
      dragDist = 0;
      dragMoved = false;
    },
    onDrag: (self) => {
      dragDist += Math.abs(self.deltaX);
      if (dragDist > 6) dragMoved = true;

      const dx = self.deltaX * dragSpeed;
      const next = normalizeX(x + dx);
      if (next === 0 && dx > 0) {
        x = 0;
        velocity = 0;
      } else {
        x = next;
      }
      setX(x);
    },
    onDragEnd: (self) => {
      if (x === 0 && self.velocityX > 0) {
        velocity = 0;
        return;
      }
      const releaseVelocity = (self.velocityX / 60) * dragSpeed;
      velocity = Number.isFinite(releaseVelocity)
        ? Math.max(-60, Math.min(60, releaseVelocity))
        : 0;
    },
    onWheel: (self) => {
      const delta =
        Math.abs(self.deltaX) > Math.abs(self.deltaY)
          ? self.deltaX
          : self.deltaY;
      if (x === 0 && delta < 0) return;
      velocity -= delta * wheelSpeed;
    },
  });

  const tick = (_time: number, deltaTime: number) => {
    if (observer.isDragging || (idleSpeed === 0 && velocity === 0)) return;

    const dt = Math.min(deltaTime, 50) / 16.6667;
    const step = (idleSpeed + velocity) * dt;
    const next = normalizeX(x + step);

    if (next === 0 && step >= 0) {
      x = 0;
      velocity = 0;
    } else {
      x = next;
      velocity *= Math.pow(friction, dt);
      if (Math.abs(velocity) < 0.01) velocity = 0;
    }
    setX(x);
  };

  gsap.ticker.add(tick);

  const ro = new ResizeObserver(() => {
    const prevLoop = loopWidth;
    const nextLoop = measureLoopWidth();
    gutter = originalCards[0].offsetLeft;
    if (nextLoop > 0 && prevLoop > 0) {
      const ratio = x / prevLoop;
      loopWidth = nextLoop;
      x = normalizeX(ratio * loopWidth);
      setX(x);
    }
  });
  ro.observe(gallery);

  const handleClick = (e: MouseEvent) => {
    if (!dragMoved) return;
    e.preventDefault();
    e.stopPropagation();
    dragMoved = false;
  };
  gallery.addEventListener("click", handleClick, true);

  return () => {
    gallery.removeEventListener("click", handleClick, true);
    ro.disconnect();
    observer.kill();
    gsap.ticker.remove(tick);
    gsap.set(gallery, { clearProps: "x" });
    clonedNodes.forEach((node) => node.remove());
  };
}