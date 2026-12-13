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
  speed = -0.45,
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

  let loopWidth = measureLoopWidth();
  if (loopWidth <= 0) {
    clonedNodes.forEach((node) => node.remove());
    return () => {};
  }

  const extraAfterSets = Math.max(1, Math.ceil(window.innerWidth / loopWidth));
  for (let i = 0; i < extraAfterSets; i++) {
    cloneSet().forEach((node) => gallery.appendChild(node));
  }

  const beforeSet = cloneSet();
  const frag = document.createDocumentFragment();
  beforeSet.forEach((node) => frag.appendChild(node));
  gallery.insertBefore(frag, originalCards[0]);

  gsap.from(beforeSet, { opacity: 0, duration: 0.35, ease: "power2.out" });

  let x = -loopWidth;
  let velocity = 0;
  let wrapX = gsap.utils.wrap(-2 * loopWidth, -loopWidth);
  const setX = gsap.quickSetter(gallery, "x", "px");

  setX(x);

  const observer = Observer.create({
    target,
    type: "wheel,touch,pointer",
    preventDefault: true,
    allowClicks: true,
    onPress: () => {
      velocity = 0;
    },
    onDrag: (self) => {
      const dx = self.deltaX * dragSpeed;
      x = wrapX(x + dx);
      velocity = dx; 
      setX(x);
    },
    onWheel: (self) => {
      const delta =
        Math.abs(self.deltaX) > Math.abs(self.deltaY)
          ? self.deltaX
          : self.deltaY;
      velocity -= delta * wheelSpeed;
    },
  });

  const tick = (_time: number, deltaTime: number) => {
    const dt = Math.min(deltaTime, 50) / 16.6667; 

    if (!observer.isDragging) {
      x = wrapX(x + (idleSpeed + velocity) * dt);
      velocity *= Math.pow(friction, dt);
      if (Math.abs(velocity) < 0.01) velocity = 0;
      setX(x);
    }
  };

  gsap.ticker.add(tick);

  const ro = new ResizeObserver(() => {
    const prevLoop = loopWidth;
    const nextLoop = measureLoopWidth();
    if (nextLoop > 0 && prevLoop > 0) {
      const progress = (x + prevLoop) / prevLoop;
      loopWidth = nextLoop;
      wrapX = gsap.utils.wrap(-2 * loopWidth, -loopWidth);
      x = wrapX(-loopWidth + progress * loopWidth);
      setX(x);
    }
  });
  ro.observe(gallery);

  return () => {
    ro.disconnect();
    observer.kill();
    gsap.ticker.remove(tick);
    gsap.set(gallery, { clearProps: "x" });
    clonedNodes.forEach((node) => node.remove());
  };
}