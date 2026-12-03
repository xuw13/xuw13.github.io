// The transparent atlas contains ten phases of the local AsciiRenderer's classic shark.
const atlasURL = new URL('./mobile-shark-atlas.png', import.meta.url).href;
const frames = 10;
const tau = Math.PI * 2;
// Match the mobile simulation's established 36 units/s at its 0.76 time scale.
const cruiseSpeed = 36 * .76;
const angleDifference = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

function circuit(width, height) {
  return [
    {x: .70 * width, y: Math.min(110, height * .145), a: Math.PI - .14},
    {x: .17 * width, y: .32 * height, a: 1.87},
    {x: .29 * width, y: .76 * height, a: .70},
    {x: .76 * width, y: .80 * height, a: -.54},
    {x: .83 * width, y: .37 * height, a: -1.69}
  ];
}

// Sample a cubic with matching tangents. WAAPI interpolates between samples on the compositor.
function curve(path, end, width, height) {
  const start = path.at(-1);
  const span = distance(start, end);
  if (span < .5) return;
  const handle = Math.min(span * .42, width * .24, height * .20);
  const x1 = start.x + handle * Math.cos(start.a), y1 = start.y + handle * Math.sin(start.a);
  const x2 = end.x - handle * Math.cos(end.a), y2 = end.y - handle * Math.sin(end.a);
  const count = Math.max(8, Math.ceil(span / 12));
  for (let i = 1; i <= count; i++) {
    const t = i / count, u = 1 - t;
    const x = u**3 * start.x + 3*u*u*t*x1 + 3*u*t*t*x2 + t**3 * end.x;
    const y = u**3 * start.y + 3*u*u*t*y1 + 3*u*t*t*y2 + t**3 * end.y;
    const dx = u*u*(x1-start.x) + 2*u*t*(x2-x1) + t*t*(end.x-x2);
    const dy = u*u*(y1-start.y) + 2*u*t*(y2-y1) + t*t*(end.y-y2);
    path.push({x, y, a: Math.atan2(dy, dx)});
  }
}

function approach(path, target) {
  // Bank toward the most recent tap for up to five seconds.
  const dt = .125;
  for (let i = 0; i < 5 / dt; i++) {
    const p = path.at(-1);
    if (distance(p, target) < 17) break;
    const turn = angleDifference(Math.atan2(target.y - p.y, target.x - p.x) - p.a);
    const a = p.a + Math.max(-1.1 * dt, Math.min(1.1 * dt, turn));
    path.push({x: p.x + cruiseSpeed * dt * Math.cos(a), y: p.y + cruiseSpeed * dt * Math.sin(a), a});
  }
}

function nextWaypoint(start, waypoints) {
  const scores = waypoints.map(p => {
    const direction = Math.atan2(p.y - start.y, p.x - start.x);
    const turn = angleDifference(direction - start.a);
    const arrival = angleDifference(p.a - direction);
    return distance(p, start) + 90 * (1 - Math.cos(turn)) + 65 * (1 - Math.cos(arrival));
  });
  return scores.indexOf(Math.min(...scores));
}

export function createMobileSwimmer(canvas, width, height, length) {
  const sprite = document.createElement('div');
  sprite.className = 'mobile-shark-swimmer';
  sprite.setAttribute('aria-hidden', 'true');
  Object.assign(sprite.style, {
    position: 'fixed', zIndex: '0', overflow: 'hidden', pointerEvents: 'none',
    transformOrigin: 'center', willChange: 'transform'
  });
  const strip = document.createElement('img');
  strip.alt = '';
  strip.draggable = false;
  Object.assign(strip.style, {
    display: 'block', width: `${frames * 100}%`, maxWidth: 'none', height: '100%',
    pointerEvents: 'none', willChange: 'transform'
  });
  strip.src = atlasURL;
  sprite.append(strip);
  canvas.after(sprite);

  function sizeSprite() {
    // Each 192 × 108 logical tile was rendered with a 152 px spine.
    const w = length * 192 / 152, h = length * 108 / 152;
    Object.assign(sprite.style, {width: `${w}px`, height: `${h}px`, left: `${-w / 2}px`, top: `${-h / 2}px`});
  }
  sizeSprite();
  const tail = strip.animate([{transform: 'translate3d(0,0,0)'}, {transform: 'translate3d(-100%,0,0)'}],
    {duration: 1500, iterations: Infinity, easing: `steps(${frames}, end)`});
  tail.pause();
  tail.currentTime = 0;

  let swimming = false, journey, path, duration, plannedHeight;

  function currentPose() {
    const clock = Math.max(0, journey.currentTime ?? 0);
    const t = journey.effect.getTiming().iterations === Infinity ? clock % duration : Math.min(clock, duration);
    const i = path.findIndex(p => p.time >= t);
    if (i <= 0) return i === 0 ? path[0] : path.at(-1);
    const a = path[i - 1], b = path[i], k = (t - a.time) / (b.time - a.time);
    return {x: a.x + (b.x-a.x)*k, y: a.y + (b.y-a.y)*k, a: a.a + (b.a-a.a)*k};
  }

  function sail(start, target, entry = 0) {
    const waypoints = circuit(width, height);
    plannedHeight = height;
    if (journey) {
      journey.onfinish = null;
      journey.cancel();
    }
    path = [{...(start ?? waypoints[entry])}];
    if (start) {
      if (target) approach(path, target);
      entry = nextWaypoint(path.at(-1), waypoints);
      curve(path, waypoints[entry], width, height);
    }
    for (let i = 1; i <= waypoints.length; i++) curve(path, waypoints[(entry + i) % waypoints.length], width, height);
    path[0].time = 0;
    for (let i = 1; i < path.length; i++) {
      const prev = path[i-1], p = path[i];
      p.a = prev.a + angleDifference(p.a - prev.a);
      p.time = prev.time + distance(prev, p) / cruiseSpeed * 1000;
    }
    duration = path.at(-1).time;
    const keys = path.map(p => ({
      offset: p.time / duration,
      transform: `translate3d(${p.x.toFixed(3)}px,${p.y.toFixed(3)}px,0) rotate(${(p.a - tau / 2).toFixed(5)}rad)`
    }));
    journey = sprite.animate(keys, {duration, iterations: start ? 1 : Infinity, fill: 'both'});
    // The entire detour and a full lap are already queued before JS is needed again.
    if (start) journey.onfinish = () => sail(null, null, entry);
    if (!swimming) {
      journey.pause();
      journey.currentTime = 0;
    }
  }
  sail();

  return {
    resize(w, h, l) {
      const replan = w !== width || Math.abs(h - plannedHeight) > Math.max(120, plannedHeight * .2);
      const pose = replan ? currentPose() : null;
      const start = pose && {x: pose.x * w / width, y: pose.y * h / plannedHeight, a: pose.a};
      width = w;
      height = h;
      if (l !== length) { length = l; sizeSprite(); }
      if (start) sail(start);
    },
    setPlaying(on) {
      if (swimming === on) return;
      swimming = on;
      for (const animation of [tail, journey]) {
        if (on) animation.play();
        else {
          const time = animation.currentTime ?? 0;
          animation.pause();
          animation.currentTime = time;
        }
      }
    },
    investigate(x, y) {
      if (swimming) sail(currentPose(), {x, y});
    },
    destroy() {
      journey.onfinish = null;
      journey.cancel();
      tail.cancel();
      sprite.remove();
    }
  };
}
