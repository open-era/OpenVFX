import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, burst, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';

type Param = 'reach' | 'arc' | 'width' | 'radius' | 'rings' | 'count' | 'spread' | 'plume' | 'travel';

const DURATION = 1.2;

const smooth = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/**
 * The lance's burning heartbeat: a plasma streak that sweeps an arc from the launch point to the landing point,
 * every few metres shaking a shockwave ring off the ground below it and shedding a boiling wake of plasma.
 * `calm` is the reduced-motion build: a slow, steady sweep with softer rings and no shake.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { reach, arc, width, radius, rings, count, spread, plume, travel } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const n = Math.max(2, Math.round(rings));
  const travelS = calm ? Math.min(0.72, travel * 1.35) : travel;
  const travelT = travelS / DURATION;
  const soft = !calm && fx.look.edge > 0.2;

  // The head's place along the arc, 0 at launch to 1 at the landing point. Fast out, slow settle.
  const headS = (u: number): number => {
    const t = clamp01(u / travelT);
    return calm ? ease.smooth(t) : ease.out(t);
  };
  // Time (0..1 of the play) at which the head passes s.
  const passAt = (s: number): number => (
    calm ? travelT * s : travelT * (1 - Math.sqrt(1 - clamp01(s)))
  ) * DURATION;
  // The arc in space, with a small plasma ripple along its length.
  const arcPoint = (s: number, u: number): Vec2 => {
    const env = Math.sin(Math.PI * clamp01(s));
    const y = arc * env + (calm ? 0.05 : 0.1) * k * env * Math.sin(5.4 * s + phase + u * (calm ? 3 : 14));
    return [reach * s, y];
  };

  // ---- 1. Launch flash: a short solar starburst where the streak leaves the hand.
  fx.shape(burst, {
    name: 'flash', dur: calm ? 0.3 : 0.22, pos: [0.04, 0.06], rot: phase,
    size: (u) => ramp(0.55, 1.05, ease.outExpo)(u) * k * (calm ? 0.72 : 1),
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: fall(calm ? 0.15 : 0.2, ease.out), glow: 0.9,
    p: { radius: 0.9, spikes: 9, sharp: 1.7, inner: 0.26, jitter: 0.5 },
  });

  // ---- 2. The plasma ribbon: a wide turbulent body, a hot inner filament and (soft themes only) a soft corona.
  const head = (u: number): number => clamp01(headS(u));
  const tailEnd = 0.84;
  const tailLag = Math.min(0.5, travelT + 0.14);
  const tail = (u: number): number => smooth(clamp01((u - tailLag) / (tailEnd - tailLag)));
  const body = (u: number): number => width * k * smooth(u / 0.07) * smooth((1 - u) / 0.16);
  const taper = (q: number): number => 0.16 + 0.84 * clamp01(q) ** 0.7;
  const ribbonAlpha = keys([0, 0], [0.06, 1], [0.56, 1], [tailEnd, 0]);

  if (soft) {
    fx.ribbon({
      name: 'lance', dur: DURATION, segments: 22, head, tail,
      path: (s, u) => arcPoint(s, u), width: (u) => body(u) * 1.9, taper,
      color: ['secondary', 'primary', 'accent'], alpha: (u) => 0.38 * ribbonAlpha(u), glow: 0.7,
    });
  }
  fx.ribbon({
    name: 'lance', dur: DURATION, segments: 36, head, tail,
    path: (s, u) => arcPoint(s, u), width: body, taper, alpha: ribbonAlpha,
    color: ['secondary', 'primary', 'accent', 'core'], glow: 0.45,
  });
  fx.ribbon({
    name: 'lance', dur: DURATION, segments: 30, head, tail,
    path: (s, u) => {
      const [x, y] = arcPoint(s, u);
      const env = Math.sin(Math.PI * clamp01(s));
      return [x, y + 0.15 * k * env * Math.sin(9.5 * s - u * (calm ? 4 : 20) + phase * 1.7)];
    },
    width: (u) => body(u) * 0.36, taper: (q) => 0.25 + 0.75 * Math.sin(Math.PI * clamp01(q)) ** 0.5,
    alpha: ribbonAlpha,
    color: ['primary', 'accent', 'core'], glow: 0.95,
  });

  // ---- 3. The blazing head that rides the arc and swells for a breath when it lands.
  fx.shape(burst, {
    name: 'blaze', dur: DURATION, pos: (u) => arcPoint(head(u), u), rot: (u) => phase + u * 3,
    size: (u) => (0.78 + 0.16 * Math.sin(Math.PI * clamp01(u / Math.max(0.2, travelT)))) * k
      * (0.85 + 0.2 * smooth((travelT + 0.06 - u) / 0.2)),
    color: 'accent', color2: 'core',
    alpha: keys([0, 0], [0.05, 1], [0.74, 1], [0.9, 0]), glow: 0.95,
    p: { radius: 0.9, spikes: 7, sharp: 1.5, inner: 0.34, jitter: 0.55 },
  });
  fx.shape(disc, {
    name: 'blaze', dur: DURATION, pos: (u) => arcPoint(head(u), u),
    size: (u) => (0.42 + 0.12 * Math.sin(Math.PI * clamp01(u / Math.max(0.2, travelT)))) * k
      * (0.85 + 0.2 * smooth((travelT + 0.06 - u) / 0.2)),
    color: 'core', color2: 'accent',
    alpha: keys([0, 0], [0.05, 1], [0.74, 1], [0.9, 0]), glow: 1,
    p: { radius: 0.62, hole: -0.1, bloom: 1.1 },
  });

  // ---- 4. Shockwave rings: a torus of plasma pushed out along the floor beneath every point the streak passes.
  for (let i = 0; i < n; i += 1) {
    const ti = (i + 0.6) / (n + 0.2);
    const at = Math.max(0, Math.min(DURATION - 0.32, passAt(ti)));
    const dur = DURATION - at;
    const x = reach * ti;
    const grow = calm ? ease.smooth : ease.outCubic;
    fx.mesh({
      name: 'shockwave', geometry: 'ring3', count: 1, at, dur, pos: [x, 0, 0],
      size: (u) => radius * k * (0.08 + 0.92 * grow(u)),
      erode: (u) => clamp01((u - 0.16) / 0.84),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.9, variation: 0.08,
      fallback: {
        shape: ring,
        spec: {
          name: 'shockwave', space: 'ground', at, dur, pos: [x, 0], size: radius * k * 1.06,
          color: 'primary', color2: 'core',
          alpha: keys([0, 1], [0.5, 0.85], [1, 0]), glow: 0.75,
          p: { radius: ramp(0.14, 0.94, grow), width: ramp(0.16, 0.035, ease.out), bloom: 1.2 },
        },
      },
    });
  }

  // ---- 5. The boiling plasma cloud left hanging in the wake (fx.volume; billow is its ordinary fallback).
  for (const ti of [0.3, 0.56]) {
    const at = Math.max(0, Math.min(DURATION - 0.45, passAt(ti)));
    const dur = DURATION - at;
    const x = reach * ti;
    const y0 = arc * Math.sin(Math.PI * ti) + 0.18 + 0.14 * plume * k;
    fx.volume({
      name: 'plasma', material: 'fire', fallback: billow, at, dur, pos: [x, y0],
      size: (u) => plume * k * (0.42 + 0.5 * ease.outCubic(u)),
      thickness: 0.9, density: 1, turbulence: 0.9, flow: 0.6,
      color: 'core', color2: 'accent', color3: 'secondary',
      alpha: keys([0, 0.65], [0.16, 1], [1, 0]), glow: 0.85,
      p: { age: (u) => u, light: (u) => 2.25 * (1 - u), relief: 1 },
    });
  }

  // ---- 6. Ejecta: hot plasma motes fanning out of a box of plane along the trail (from3d; the line is its 2D projection).
  fx.field({
    name: 'ejecta', sprite: 'spark', count: Math.round(count * fx.intensity),
    at: 0.02, emit: travelS * 0.85, life: [0.32, 0.6],
    from: { shape: 'line', from: [reach * 0.12, 0.14 + arc * 0.25], to: [reach * 0.78, 0.2 + arc * 0.5] },
    from3d: { shape: 'box', w: reach * 0.66, h: 0.34 + arc * 0.7, d: 0.44, at: [reach * 0.44, 0.2 + arc * 0.42, 0] },
    dir: 0, spread, tilt: 0.06,
    speed: [1.2, 3.4], drag: 2.4, dragZ: 2.4, gravity: 2.4, gravityZ: -0.4,
    size: [0.06, 0.11], aspect: [2, 3.6], sizeOver: fall(0.35), alphaOver: fall(0.3), rot: 'velocity',
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9,
    flow: { strength: 0.3, scale: 0.5, scroll: 0.8 },
  });

  // ---- 7. Light: the solar flare the streak throws over its surroundings.
  fx.light({
    name: 'flare', color: 'primary', radius: 4.6 * k, pos: [reach * 0.5, arc * 0.45],
    intensity: keys([0, 0], [0.08, 2.2], [travelT, 2.4], [Math.min(1, travelT + 0.3), 0]),
  });

  fx.feel(calm ? { hitstop: 40 } : { shake: 0.35, hitstop: 40 });
  fx.sound('whoosh', { volume: 0.9 });
  fx.sound('boom', { at: travelS, pitch: 0.9, volume: 0.8 });
}

export default defineEffect({
  id: 'projectile.solar-plasma-shockwave-trail',
  title: 'Solar plasma shockwave trail',
  category: 'projectile',
  use: 'Fire a solar plasma bolt across the ground: play it at the launch point, aimed along +x, and let it leave expanding shockwave rings along its trail.',
  find: {
    en: ['solar plasma shockwave trail', 'plasma comet', 'sun fire trail', 'shockwave wake', 'plasma bolt trail'],
    zh: ['太阳等离子冲击波轨迹', '等离子拖尾', '太阳耀斑冲击波', '能量拖尾冲击环'],
  },
  events: ['projectile.fire', 'attack.shoot', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3,
  extentMax: 3.6,
  center: [1.6, 0],
  kind: 'trail',
  objects: [],
  elemental: true,
  params: {
    reach: { default: 3.2, min: 2.4, max: 4.2, about: 'Distance the streak travels over the ground to its landing point.' },
    arc: { default: 0.55, min: 0.2, max: 1, about: 'Height the streak arcs above the ground at mid-flight.' },
    width: { default: 0.64, min: 0.34, max: 0.85, about: 'Breadth of the plasma body along the trail.' },
    radius: { default: 0.62, min: 0.4, max: 0.95, about: 'Reach of each shockwave ring on the ground.' },
    rings: { default: 3, min: 2, max: 4, about: 'Number of shockwave rings shaken off along the trail.' },
    count: { default: 520, min: 180, max: 1000, about: 'Number of hot plasma motes thrown off along the trail.' },
    spread: { default: 0.6, min: 0.25, max: 0.95, about: 'Fan angle of the thrown motes, in radians.' },
    plume: { default: 0.8, min: 0.45, max: 1.25, about: 'Size of the boiling plasma cloud left hanging in the wake.' },
    travel: { default: 0.42, min: 0.28, max: 0.6, about: 'Seconds the streak takes to cross to its landing point.' },
  },
  variants: {
    solarFlare: {
      about: 'A wide boiling eruption with bigger ground shockwaves and a thick, hot plasma sheet.',
      colors: ['#ffb347', '#ff5a1f', '#fff2a8'],
      params: { width: 0.85, radius: 0.92, rings: 4, plume: 1.2, count: 950 },
    },
    coronaWhip: {
      about: 'A slim, fast lance that cracks across the field throwing a dense fan of sparks.',
      colors: ['#ffe066', '#ff8a00', '#fffbe6'], speed: 1.2,
      params: { width: 0.36, travel: 0.3, radius: 0.48, count: 900, spread: 0.85, plume: 0.5 },
    },
    duskWraith: {
      about: 'A slow violet plasma comet with broad lingering rings for a dark or undead caster.',
      colors: ['#c9a6ff', '#5b21b6', '#fbe8ff'], speed: 0.9,
      params: { travel: 0.58, radius: 0.92, rings: 4, arc: 0.95, plume: 1.1, spread: 0.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
