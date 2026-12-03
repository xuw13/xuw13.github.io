const phoneLayout = window.matchMedia(
  '(max-width: 759px), (pointer: coarse) and (orientation: landscape) and (max-height: 540px)'
);
let unmount;

async function updateOcean() {
  if (phoneLayout.matches) {
    unmount?.();
    unmount = undefined;
    return;
  }

  const { mountOcean } = await import('./ocean/mount-ocean.js?v=desktop');
  // The viewport may have changed while the desktop modules were loading.
  if (phoneLayout.matches || unmount) return;
  const canvas = document.createElement('canvas');
  canvas.id = 'sharkCanvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const stop = mountOcean(canvas, { dark: false, fullscreen: true });
  unmount = () => {
    stop();
    canvas.remove();
  };
}

phoneLayout.addEventListener('change', updateOcean);
updateOcean();
