// =========================================================
// Food-icon background that follows the visitor:
//  - vertical page scroll moves it up/down (parallax), locked to the scroll
//    position on every frame, so it never lags or swims behind the page
//  - horizontal swipes (menu, carousels) glide it left/right
//  - a slow diagonal drift keeps it alive
// One small GPU layer (screen + one tile), moved with one transform.
// Every offset is wrapped by the tile size, so the pattern never runs out
// (no gaps, no cracks), and the layer never resizes while the phone's
// address bar shows or hides (see .bg in styles.css).
// =========================================================
import { reducedMotion } from './ui.js';

const TILE = 440;
const KY = 0.35;            // how strongly the pattern follows vertical scroll
const KX = 0.3;             // ... and horizontal swipes
const SWIPE_EASE = 0.14;    // glide for swipes (per 60 fps frame)
const DRIFT = TILE / 90;    // px per second: one tile every 90 s, as before

export function initBackground() {
  const layer = document.querySelector('.bg__tile');
  const last = new WeakMap();
  if (!layer) return { addSource() {} };

  const still = reducedMotion();
  let swipe = 0;     // accumulated horizontal movement from all swipe areas
  let tx = 0;        // swipe target
  let cx = 0;        // swipe position (glides to tx)
  let drift = 0;
  let prev = 0;
  let raf = 0;
  let lastKey = '';

  const wrap = (v) => (((v % TILE) + TILE) % TILE) - TILE;   // always in [-TILE, 0)
  const paint = () => {
    const x = wrap(cx - drift);
    const y = wrap(-window.scrollY * KY - drift);
    const key = `${x.toFixed(2)},${y.toFixed(2)}`;
    if (key === lastKey) return;            // nothing moved: no work for the GPU
    lastKey = key;
    layer.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  };
  const frame = (now) => {
    const dt = prev ? Math.min(64, now - prev) : 16.7;
    prev = now;
    if (!document.body.classList.contains('is-intro')) drift = (drift + (DRIFT * dt) / 1000) % TILE;
    cx += (tx - cx) * Math.min(1, (SWIPE_EASE * dt) / 16.7);
    if (Math.abs(tx - cx) < 0.05) cx = tx;
    paint();
    raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && !still && !document.hidden) { prev = 0; raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  if (still) {
    // reduced motion: the pattern stays put; scroll still moves it, without easing
    window.addEventListener('scroll', paint, { passive: true });
  } else {
    // the scroll position is read inside the frame, so the pattern and the page move together
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }

  function addSource(node) {
    if (!node || last.has(node)) return;
    last.set(node, node.scrollLeft);
    node.addEventListener('scroll', () => {
      const p = last.get(node);
      last.set(node, node.scrollLeft);
      if (still) return;
      swipe += node.scrollLeft - p;
      tx = -swipe * KX;
    }, { passive: true });
  }

  paint();
  start();
  return { addSource };
}
