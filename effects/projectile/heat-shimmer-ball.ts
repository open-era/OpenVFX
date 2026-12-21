import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { heatWakeWarp, heatWakeWisps, hotBall } from '../../shapes/heat-shimmer-ball.ts';

type PName =
  | 'reach'
  | 'arc'
  | 'radius'
  | 'flight'
  | 'trail'
  | 'height'
  | 'strands'
  | 'curl'
  | 'shimmer'
  | 'motes';

const DURATION = 1.4;

/**
 * Shared builder for full and reduced-motion (`calm`) plays: a hot ball flies from the thrower or to a target along a
 * shallow arc, bending the air behind it and streaming wavy heat strands and glowing flecks in its wake. The wake
 * lingers and dissipates after the ball arrives. In reduced motion the warp is dropped, the strands hold still and the
 * ball spins slower, so the effect stays calm but still reads.
 */
function make(fx: Fx<PName>, calm: boolean): void {
  const { reach, arc, radius, flight, trail, height, strands, curl, shimmer, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const seed = fx.rand.range(0, TAU);
  const spinTurns = 2.2 + fx.rand.range(-0.35, 0.35);

  // Motion: gentle decelerating flight along a shallow arc, locking at the target (or the far end of `reach`).
  const moveEase = (raw: number) => raw * 0.88 + ease.out(raw) * 0.12;
  const progress = (age: number) => moveEase(clamp01(age / flight));
  const startX = () => (fx.target ? 0 : -reach / 2);
  const goal = (): [number, number] => (fx.target ? [fx.target[0], fx.target[1]] : [reach / 2, 0]);
  const posAt = (age: number): [number, number] => {
    const pr = progress(age);
    const g = goal();
    return [lerp(startX(), g[0], pr), lerp(0, g[1], pr) + arc * 4 * pr * (1 - pr)];
  };
  fx.motion((age) => posAt(age));

  // ---- 1. The flying hot ball (the object part) ----
  const ballSize = (radius * k) / 0.58;
  const ballDur = Math.min(DURATION - 0.08, flight + 0.12);
  const hitU = clamp01(flight / ballDur);
  const popIn = (u: number) => ease.outCubic(clamp01(u / 0.07));
  const dieOut = (u: number) => (u <= hitU ? 1 : Math.max(0, 1 - ease.inOut((u - hitU) / Math.max(1e-4, 1 - hitU))));
  const flareAt = (age: number) => {
    const launch = Math.max(0, 1 - age / 0.13);
    const arrival = Math.max(0, 1 - Math.abs(age - flight) / 0.12);
    return clamp01(Math.max(launch, arrival));
  };
  fx.shape(hotBall, {
    name: 'ball',
    dur: ballDur,
    size: (u) => ballSize * popIn(u) * dieOut(u),
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.5,
    p: {
      turn: (u) => seed + spinTurns * TAU * u * (calm ? 0.35 : 1),
      flare: (u) => flareAt(u * ballDur),
    },
  });
  fx.light({
    name: 'ball', dur: ballDur, color: 'primary', radius: Math.max(1.2, radius * 8),
    intensity: (u) => {
      const age = u * ballDur;
      const rise = clamp01(age / 0.08);
      const fall = 1 - ease.in(clamp01((age - flight) / Math.max(1e-4, ballDur - flight)));
      return rise * fall * 0.85 * k;
    },
  });

  // ---- 2. The heat shimmer in its wake: scene warp, drawn wisps and a hot slipstream trail ----
  const wakeSec = trail;
  const wakeDur = Math.min(DURATION, flight + 0.6);
  const wakeH = height * k;
  const hitWakeU = clamp01(flight / wakeDur);
  const wakeChord = (age: number) => {
    const curAge = Math.min(age, flight);
    const pastAge = Math.max(0, curAge - wakeSec);
    const a = posAt(curAge);
    const b = posAt(pastAge);
    const dx = a[0] - b[0];
    const dy = a[1] - b[1];
    return { dx, dy, len: Math.hypot(dx, dy) };
  };
  const gainAt = (u: number) => {
    const hold = hitWakeU + 0.04;
    const tailSpan = Math.max(0.08, 0.94 - hold);
    return 1 - ease.inOut(clamp01((u - hold) / tailSpan));
  };
  const closeAt = (u: number) => 1 - ease.inOut(clamp01((u - 0.84) / 0.13));
  const wakeLive = (len: number) => (len <= 0.38 ? 0 : 1);
  const wakeRamp = (len: number) => ease.smooth(clamp01((len - 0.4) / 0.5));

  if (!calm) {
    fx.post(heatWakeWarp, {
      name: 'heatWake', dur: wakeDur, anchored: true, fallback: 'none',
      alpha: (u) => gainAt(u),
      p: {
        span: (u) => Math.max(0.02, Math.abs(wakeChord(u * wakeDur).dx)),
        height: wakeH * 1.15,
        amount: (u) => gainAt(u) * 0.16 * shimmer * k,
        curl,
        grain: 0.3 + 0.1 * Math.min(1, radius),
        rise: 1.1 * curl,
      },
    });
  }

  fx.shape(heatWakeWisps, {
    name: 'heatWake', dur: wakeDur,
    pos: (u) => {
      const c = wakeChord(u * wakeDur);
      return [-c.dx * 0.5, -c.dy * 0.5];
    },
    rot: (u) => {
      const c = wakeChord(u * wakeDur);
      return Math.atan2(c.dy, c.dx);
    },
    size: [
      (u) => {
        const c = wakeChord(u * wakeDur);
        return Math.max(0, c.len * 0.7 * closeAt(u) * wakeLive(c.len));
      },
      (u) => {
        const c = wakeChord(u * wakeDur);
        return Math.max(0, wakeH * closeAt(u) * wakeLive(c.len));
      },
    ],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.4,
    p: {
      waves: Math.round(strands),
      curl,
      thick: 0.72 + 0.38 * shimmer,
      drift: calm ? 0 : 0.85 * curl,
      gain: (u) => gainAt(u) * wakeRamp(wakeChord(u * wakeDur).len),
      solid,
    },
  });

  const trailDur = Math.min(DURATION - 0.04, flight + wakeSec + 0.06);
  const trailW = Math.max(0.14, radius * 1.35) * k;
  const trailSpan = Math.max(0.05, trailDur - flight);
  fx.trail({
    name: 'heatWake', dur: trailDur, length: wakeSec, segments: 24,
    width: (u) => {
      const age = u * trailDur;
      const grow = ease.outCubic(clamp01(age / Math.max(0.05, flight * 0.16)));
      const left = 1 - ease.inOut(clamp01((age - flight) / trailSpan));
      return trailW * grow * left;
    },
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: 0.55,
  });

  // ---- 3. Glowing heat flecks shed into the wake ----
  const moteSize = (0.055 * k) / (flat ? Math.sqrt(fx.look.chunk) : 1);
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.02, emit: flight, count: motes * fx.intensity,
    life: [0.22, 0.38],
    from: { shape: 'disc', r: radius * k * 0.6 },
    dir: Math.PI, spread: 1.4, speed: [0.15, 0.75], drag: 2.4, gravity: -1.5,
    size: [moteSize * 0.75, moteSize * 1.55],
    aspect: [1.3, 2.2],
    sizeOver: keys([0, 0.22], [0.25, 1], [0.7, 0.75], [1, 0]),
    alphaOver: (u) => 1 - u * u,
    rot: 'velocity',
    wobble: calm ? undefined : { amp: 0.05, freq: 2.2 },
    color: ['core', 'accent', 'primary'],
    glow: 0.72, world: true,
  });

  fx.sound('whoosh', { at: 0.02, volume: 0.5, pitch: 1.15 });
  fx.sound('hiss', { at: 0.06, volume: 0.28, pitch: 0.9 });
}

export default defineEffect({
  id: 'projectile.heat-shimmer-ball',
  title: 'Heat shimmer behind flying ball',
  category: 'projectile',
  use: 'Play at the thrower pointing along +x, or at the target, to send a hot ball flying with a shimmering heat wake in its trail.',
  find: {
    en: [
      'heat shimmer behind flying ball',
      'flying ball heat haze',
      'hot ball wake shimmer',
      'ball trailing heat distortion',
      'projectile mirage wake',
      'heated ball shimmer trail',
    ],
    zh: ['飞行球体后的热浪', '飞球热浪拖尾', '热球飞行空气扭曲', '弹丸热霾尾迹', '飞行球体热浪扭曲'],
  },
  events: ['projectile.fire'],
  timing: 'once',
  duration: DURATION,
  extent: 3.15,
  center: [0, 0.4],
  extentMax: 4.45,
  kind: 'shimmer',
  objects: ['ball'],
  needs: ['scene-image'],
  params: {
    reach: { default: 4.4, min: 3.0, max: 6.0, about: 'Distance the ball flies from launch to target, in units.' },
    arc: { default: 0.42, min: 0, max: 0.9, about: 'Height of the flight arc above its chord, in units; 0 for a straight flight.' },
    radius: { default: 0.26, min: 0.15, max: 0.36, about: 'Radius of the flying ball, in units.' },
    flight: { default: 0.78, min: 0.5, max: 0.9, about: 'Seconds the ball takes from launch to arrival.' },
    trail: { default: 0.34, min: 0.16, max: 0.5, about: 'Seconds of flight the shimmering wake keeps behind the ball.' },
    height: { default: 0.62, min: 0.38, max: 0.95, about: 'Half-height of the heat wake at its broadest, in units.' },
    strands: { default: 4, min: 2, max: 7, about: 'Number of wavy heat strands through the wake; rounded to a whole number.' },
    curl: { default: 1, min: 0.35, max: 2, about: 'How tightly the heat strands undulate and how strongly the mirage ripples.' },
    shimmer: { default: 1, min: 0.35, max: 2, about: 'Strength of the air distortion and of the heat wisps.' },
    motes: { default: 26, min: 6, max: 60, about: 'Number of glowing heat flecks shed into the wake.' },
  },
  variants: {
    fastball: {
      about: 'A hard, flat shot: fast straight flight with a tight bright wake and only a few flecks.',
      params: { reach: 5.6, arc: 0.08, flight: 0.55, trail: 0.42, radius: 0.21, height: 0.5, shimmer: 1.1, motes: 16, curl: 0.9 },
    },
    heavyLob: {
      about: 'A slow heavy lob that climbs high and drags a broad, churning wake behind it.',
      params: { reach: 4.0, arc: 0.88, flight: 0.9, trail: 0.5, radius: 0.34, height: 0.92, strands: 5, curl: 1.4, shimmer: 1.45, motes: 34 },
      speed: 0.9,
    },
    searing: {
      about: 'A scorching copper-orange shot whose air shimmers hard and sheds dense hot flecks.',
      colors: ['#ff8a2a', '#c9300b', '#ffd166', '#fff1c2'],
      params: { shimmer: 1.85, curl: 1.7, strands: 6, motes: 52, trail: 0.46, height: 0.72 },
    },
    thinMirage: {
      about: 'A pale cool shot that leaves a faint, wide, slowly curling mirage with only a few drifting motes.',
      colors: ['#7fc8ff', '#2e5d8a', '#c9f0ff', '#eaf8ff'],
      params: { reach: 4.6, arc: 0.5, flight: 0.86, trail: 0.34, radius: 0.24, height: 0.88, strands: 4, curl: 0.6, shimmer: 0.72, motes: 16 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
