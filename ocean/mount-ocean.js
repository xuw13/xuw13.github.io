// Local canvas integration for the MIT-licensed simulation in this directory.
import { World } from './world.js?v=splash';
import { AsciiRenderer } from './renderer.js?v=splash';
import { createMobileSwimmer } from './mobile-swimmer.js?v=swim3';

const step = 1 / 60;
const foreground = [
  'a', 'button', 'input', 'textarea', 'select', 'label', 'summary', '[tabindex]', '[contenteditable]',
  'nav', '.hero-playground', 'article', 'details', '.contact', '.about-monogram',
  'h1', 'h2', 'h3', 'p', 'li', '.skills', '.availability', '.hero-disciplines'
].join(',');

/** Mount one dark-ink or light-ink ocean. The caller controls the canvas's CSS box. */
export function mountOcean(canvas, { dark = true, fullscreen = !dark } = {}) {
  const renderer = new AsciiRenderer(canvas, { sharksOnly: fullscreen });
  renderer.setFontFamily('ui-monospace, Menlo, monospace');
  renderer.setCellSize(4);
  renderer.setPalette(dark);
  renderer.setBackdrop('transparent');
  renderer.setGrid(false);

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const touchInput = matchMedia('(pointer: coarse)');
  let world;
  let swimmer = null;
  let lastPaint = 0;
  let nextPaint = 0;
  let raf = null;
  let visible = fullscreen;
  let hasSize = false;
  let destroyed = false;
  let ratio = 0;
  let press = null;

  let narrow;
  let cellSize = 4;

  function compose(shark, x, y, length, heading) {
    shark.length = length;
    shark.heading = heading;
    const count = shark.nodes.length / 2;
    for (let i = 0; i < count; i++) {
      const distance = (.5 - i / (count - 1)) * length;
      shark.nodes[2 * i] = x + Math.cos(heading) * distance;
      shark.nodes[2 * i + 1] = y + Math.sin(heading) * distance;
    }
  }

  function mobileLayout(width, height) {
    return fullscreen && (width < 760 || (touchInput.matches && width > height && height <= 540));
  }

  function primaryLength(width, height) {
    if (!fullscreen) return Math.min(width * .53, height * .97, 285);
    if (mobileLayout(width, height)) return Math.min(156, Math.min(width, height) * .39);
    return Math.min(340, width * .25, height * .33);
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    hasSize = width > 0 && height > 0;
    if (!hasSize || destroyed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2400000 / (width * height)));
    if (width === world?.width && height === world?.height && ratio === dpr) return;
    renderer.clearSplash();
    world?.cancelInvestigation();
    ratio = dpr;
    const mobile = mobileLayout(width, height);
    const useSwimmer = mobile && typeof canvas.animate === 'function';
    const cell = fullscreen ? Math.min(12, Math.max(4, Math.round(width / 220))) : 4;
    if (cell !== cellSize) {
      renderer.setCellSize(cell);
      cellSize = cell;
    }
    // Until the first tap, mobile cruising needs no viewport-sized pixel buffers.
    if (!useSwimmer || renderer.width) renderer.resize(width, height, dpr);
    if (world && narrow === mobile) {
      swimmer?.resize(width, height, primaryLength(width, height));
      // Keep the current scene when browser chrome changes the usable height.
      const scaleX = width / world.width;
      const scaleY = height / world.height;
      const scale = primaryLength(width, height) / primaryLength(world.width, world.height);
      for (const fish of world.fish) { fish.x *= scaleX; fish.y *= scaleY; }
      for (const shark of world.sharks) {
        const x = shark.nodes[0], y = shark.nodes[1];
        for (let i = 0; i < shark.nodes.length; i += 2) {
          shark.nodes[i] = x * scaleX + (shark.nodes[i] - x) * scale;
          shark.nodes[i + 1] = y * scaleY + (shark.nodes[i + 1] - y) * scale;
        }
        shark.length *= scale;
        shark.orbitRadius *= scale;
      }
      world.resize(width, height, renderer.cellWidth, renderer.cellHeight);
    } else {
      narrow = mobile;
      swimmer?.destroy();
      swimmer = useSwimmer ? createMobileSwimmer(canvas, width, height, primaryLength(width, height)) : null;
      const desktop = fullscreen && !mobile;
      const species = swimmer ? [] : [{kind: 'classic', size: 1}];
      if (desktop) species.push({kind: 'hammerhead', size: .76}, {kind: 'mako', size: .60});
      const count = fullscreen ? 0 : Math.max(16, Math.round(width / 13));
      world = new World(species, count);
      world.resize(width, height, renderer.cellWidth, renderer.cellHeight);
      const main = world.sharks.find(shark => shark.kind === 'classic');
      if (desktop) {
        compose(main, width * .71, height * .16, primaryLength(width, height), -.17);
        const second = world.sharks.find(shark => shark.kind === 'hammerhead');
        compose(second, width * .27, height * .85, Math.min(238, width * .17, height * .25), -2.8);
        const third = world.sharks.find(shark => shark.kind === 'mako');
        compose(third, width * .16, height * .17, Math.min(195, width * .14, height * .21), .32);
      } else if (mobile && !swimmer) {
        compose(main, width * .70, Math.min(110, height * .145), primaryLength(width, height), Math.PI - .14);
        main.speed = 36;
      } else if (!mobile) {
        compose(main, width * .51, height * .49, primaryLength(width, height), -.32);
      }
    }
    renderer.render(world, step);
  }

  function tick(timestamp) {
    if (timestamp + .5 >= nextPaint) {
      const period = 1000 / (fullscreen && !narrow ? 24 : 30);
      nextPaint += (1 + Math.floor(Math.max(0, timestamp + .5 - nextPaint) / period)) * period;
      // Integrate real elapsed time independently of how often the browser lets us paint.
      const dt = Math.min(Math.max(0, timestamp - lastPaint) / 1000, 1);
      lastPaint = timestamp;
      const swimTime = dt * (fullscreen ? .76 : .64);
      const steps = Math.ceil(swimTime / step);
      for (let i = 0; i < steps; i++) world.step(swimTime / steps);
      renderer.render(world, dt);
    }
    // Mobile cruising is composited independently. The viewport canvas only paints a tap splash.
    if (swimmer && !renderer.splashActive) {
      raf = null;
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function sync() {
    if (destroyed || !world) return;
    const playing = visible && hasSize && !document.hidden && !motion.matches;
    swimmer?.setPlaying(playing);
    if (!playing) {
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
      press = null;
      renderer.clearSplash();
      world.cancelInvestigation();
      if (hasSize && !document.hidden) renderer.render(world, step);
      return;
    }
    if (swimmer && !renderer.splashActive) {
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
      return;
    }
    if (raf !== null) return;
    lastPaint = nextPaint = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function move(event) {
    if (!world || motion.matches || event.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    world.pointer.x = event.clientX - rect.left;
    world.pointer.y = event.clientY - rect.top;
    world.pointer.active = event.clientX >= rect.left && event.clientX < rect.right
      && event.clientY >= rect.top && event.clientY < rect.bottom;
  }
  function leave() { if (world) world.pointer.active = false; }
  function splash(event) {
    if (!world || motion.matches || event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    if (event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom) {
      world.splash(event.clientX - rect.left, event.clientY - rect.top);
    }
  }

  function splashAt(x, y) {
    if (!world || motion.matches || document.hidden || !visible) return;
    const rect = canvas.getBoundingClientRect();
    if (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) return;
    const localX = x - rect.left, localY = y - rect.top;
    if (swimmer) {
      swimmer.investigate(localX, localY);
      if (!renderer.width) renderer.resize(world.width, world.height, ratio);
    }
    else if (world.investigate(localX, localY) == null) return;
    world.splash(localX, localY);
    renderer.render(world, 0);
    sync();
  }
  function isOpenWater(element) {
    return element instanceof Element && !element.closest(foreground);
  }
  function rememberPress(event) {
    press = null;
    if (event.isPrimary && event.button === 0 && isOpenWater(event.target)) {
      press = { x: event.clientX, y: event.clientY };
    }
  }
  function clearPress() { press = null; }
  function tapBackground(event) {
    const start = press;
    press = null;
    if (!start || event.defaultPrevented || !isOpenWater(event.target) || !window.getSelection()?.isCollapsed) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 9) splashAt(event.clientX, event.clientY);
  }
  const sizeObserver = new ResizeObserver(() => { resize(); sync(); });
  // The fixed homepage canvas already fills the viewport on its first layout.
  const visibilityObserver = fullscreen ? null : new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  resize();
  sizeObserver.observe(canvas);
  visibilityObserver?.observe(canvas);
  sync();
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  if (fullscreen) {
    document.addEventListener('pointerdown', rememberPress, {passive:true});
    document.addEventListener('pointercancel', clearPress, {passive:true});
    document.addEventListener('click', tapBackground);
  } else {
    canvas.addEventListener('pointermove', move, {passive:true});
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointerdown', splash, {passive:true});
    window.addEventListener('blur', leave);
  }

  return () => {
    destroyed = true;
    swimmer?.destroy();
    if (raf !== null) cancelAnimationFrame(raf);
    sizeObserver.disconnect();
    visibilityObserver?.disconnect();
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    document.removeEventListener('pointerdown', rememberPress);
    document.removeEventListener('pointercancel', clearPress);
    document.removeEventListener('click', tapBackground);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerleave', leave);
    window.removeEventListener('blur', leave);
    canvas.removeEventListener('pointerdown', splash);
  };
}
