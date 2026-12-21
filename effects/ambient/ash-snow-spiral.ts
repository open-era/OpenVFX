import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { ashSnowDrift } from '../../shapes/ash-snow-spiral.ts';

type Params = 'count' | 'radius' | 'height' | 'turns' | 'inward' | 'size' | 'fallTime' | 'snowWidth' | 'ribbonWidth' | 'heat';

const DURATION = 3.2;
const GROUND = 0.075;
const FALL_DRAG = 2.1;
const MAX_DENSITY = 2;
const ROLE_CORE: readonly Role[] = ['core', 'accent', 'core', 'accent'];
const ROLE_OUTER: readonly Role[] = ['secondary', 'primary', 'secondary', 'accent'];

interface AshSeed {
  born: number;
  life: number;
  lane: number;
  angle: number;
  turns: number;
  grain: number;
  core: Role;
  outer: Role;
  spin: number;
  tilt: number;
  aspect: number;
  bob: number;
}

function fallOut(from: number): (u: number) => number {
  return u => (u <= from ? 1 : Math.max(0, 1 - (u - from) / (1 - from)));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, height, turns, inward: tighten, size, fallTime, snowWidth, ribbonWidth, heat } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = radius * k;
  const H = height * k;
  const S = snowWidth * k;
  const grainScale = size * k * (soft ? 1.08 : 0.76);
  const spiralTurns = turns * (calm ? 0.52 : 1);
  const inward = calm ? Math.max(0.62, tighten) : tighten;
  const swirl = calm ? 0.08 : 0.5;
  const fallDur = fallTime * (calm ? 1.05 : 1);
  const emit = Math.max(0.08, Math.min(0.46, DURATION - 0.36 - fallDur));
  const settle = Math.max(0.22, Math.min(0.42, DURATION - 0.10 - emit - fallDur));
  const phase = fx.rand.next();
  const baseAngle = fx.rand.next() * TAU;
  const snowQuad = S / 0.64;

  // ---- 1. Snow drift the glowing ash settles onto (declared in objects so games can supply their own snow)
  const contactAt = Math.max(0.2, fallDur * 0.88);
  const contactDur = DURATION - 0.08 - contactAt;
  const first = clamp01((fallDur - contactAt) / contactDur);
  const last = clamp01((emit + fallDur - contactAt) / contactDur);
  const peakEnd = Math.min(0.90, last + 0.16);
  const contactWarm = keys(
    [0, 0], [Math.max(0.02, first * 0.72), 0.04], [Math.max(0.06, first), 0.36],
    [Math.max(0.12, last), 1], [Math.max(0.16, peakEnd), 0.7], [0.97, 0], [1, 0],
  );
  const snowDur = DURATION * 0.98;
  const snowFirst = clamp01(fallDur / snowDur);
  const snowLast = clamp01((emit + fallDur) / snowDur);
  const snowPeak = Math.min(0.94, snowLast + 0.12);
  const snowWarm = keys(
    [0, 0], [Math.max(0.02, snowFirst * 0.84), 0], [Math.max(0.06, snowFirst), 0.28],
    [Math.max(0.12, snowLast), 1], [Math.max(0.16, snowPeak), 0.68], [0.97, 0.08], [1, 0],
  );
  const snowGrow = keys([0, 0.82], [0.12, 1], [0.93, 1], [0.99, 0], [1, 0]);
  fx.shape(ashSnowDrift, {
    name: 'snow', space: 'ground', dur: snowDur,
    size: [u => snowQuad * snowGrow(u), u => snowQuad * 0.49 * snowGrow(u)],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.2 : 0,
    alpha: 1,
    p: { heat: snowWarm, phase },
    close: { size: keys([0, 1], [1, 0]) },
  });

  // ---- 2. Three braided spiral streams descending into exact contact with the snow
  const ribbonCount = calm ? 2 : 3;
  const spiralDur = Math.min(DURATION - 0.26, emit + fallDur + 0.14);
  const paints: readonly (readonly Role[])[] = [
    ['secondary', 'secondary', 'primary', 'core'],
    ['accent', 'accent', 'primary', 'core'],
    ['secondary', 'primary', 'secondary', 'core'],
  ];
  const ribbonPulse = keys([0, ribbonWidth * 0.5], [0.08, ribbonWidth], [0.72, ribbonWidth * 0.9], [0.94, 0], [1, 0]);
  const ribbonAlpha = flat ? 1 : keys([0, 0], [0.08, 0.94], [0.7, 0.84], [0.94, 0], [1, 0]);
  const segments = Math.min(72, Math.max(36, Math.round(20 + spiralTurns * 12)));
  for (let i = 0; i < ribbonCount; i += 1) {
    const stagger = i * 0.035;
    const angle0 = baseAngle + (i / ribbonCount) * TAU;
    const paint = paints[i % paints.length] ?? paints[0]!;
    const layerDur = Math.max(0.8, spiralDur - stagger);
    fx.ribbon({
      name: 'spiral', at: stagger, dur: layerDur, segments,
      path: (s, u) => {
        const rad = R * (1 - inward * Math.pow(s, 0.82));
        const a = angle0 + spiralTurns * TAU * (0.55 * s + 0.45 * s * s) + u * swirl;
        return [
          rad * Math.cos(a),
          GROUND + (H - GROUND) * Math.pow(1 - s, 1.03) + rad * 0.16 * Math.sin(a) * (1 - s),
        ];
      },
      head: u => ease.outCubic(clamp01(u / 0.70)),
      tail: u => ease.inOut(clamp01((u - 0.18) / 0.76)),
      width: u => ribbonPulse(u) * (calm ? 1.08 : 1),
      taper: s => (0.55 + 0.45 * Math.pow(Math.sin(Math.PI * s), 0.6)) * (1 - 0.15 * s),
      color: paint, alpha: ribbonAlpha, glow: 0.84,
    });
  }

  // ---- 3. Individually tumbling glowing ash flakes riding the funnel down to the snow
  const n = Math.max(6, Math.round(count * fx.intensity));
  const pool = n * MAX_DENSITY;
  fx.sim<AshSeed[]>({
    name: 'ash',
    init(rng) {
      return Array.from({ length: pool }, (_, i) => {
        const role = i % 4;
        return {
          born: rng.range(0, emit),
          life: fallDur * rng.range(0.86, 1),
          lane: 0.24 + 0.76 * Math.sqrt(rng.next()),
          angle: rng.range(0, TAU),
          turns: spiralTurns * rng.range(0.82, 1.12),
          grain: 0.095 * grainScale * rng.range(0.76, 1.26),
          core: ROLE_CORE[role] ?? 'core',
          outer: ROLE_OUTER[role] ?? 'primary',
          spin: rng.range(-5.5, 5.5),
          tilt: rng.range(-Math.PI, Math.PI),
          aspect: rng.range(1.25, 2.05),
          bob: rng.range(0, TAU),
        };
      });
    },
    step() {},
    draw(particles, pen, t, io) {
      const shown = Math.min(particles.length, Math.round(n * io.density));
      if (shown <= 0) return;
      const g = Math.max(0, io.gravity);
      const surface = io.floor ? Math.max(GROUND, io.floor.y) : GROUND;
      const need = clamp01((H - surface) / Math.max(0.001, H - GROUND));
      for (let i = 0; i < shown; i += 1) {
        const p = particles[i]!;
        const age = t - p.born;
        if (age > 0) {
          const u = clamp01(age / p.life);
          const progress = Math.min(need, g * u * u);
          const hitU = g > 0 && need > 0 ? Math.min(1, Math.sqrt(need / g)) : 1;
          const settleAge = age - p.life * hitU;
          if (g > 0 && progress >= need - 1e-6) {
            if (settleAge < settle) {
              const s = clamp01(settleAge / settle);
              const a = p.angle + p.turns * TAU * (0.55 * need + 0.45 * need * need) + swirl * hitU;
              const rad = R * p.lane * (1 - inward * need);
              const travel = (p.life * hitU - (1 - Math.exp(-FALL_DRAG * p.life * hitU)) / FALL_DRAG) / FALL_DRAG;
              const x = rad * Math.cos(a) + io.wind * travel;
              const fade = 1 - s;
              const burst = 1 + 0.45 * Math.sin(Math.PI * Math.min(1, settleAge / 0.18));
              const contactSize = p.grain * Math.max(0.001, fade * burst);
              pen.mark({ x, y: surface + 0.025, sprite: 'shard', size: contactSize * 0.85, aspect: 1.55,
                rot: p.tilt + p.spin * p.life * hitU, color: p.outer, alpha: soft ? Math.max(0.25, fade) : 1, glow: 0.35 });
              pen.mark({ x, y: surface + 0.03, sprite: 'mote', size: contactSize * 1.15, aspect: 1.45,
                rot: p.spin * p.life * hitU, color: p.core, alpha: soft ? fade : 1, glow: 0.92 });
            }
          } else {
            const a = p.angle + p.turns * TAU * (0.55 * progress + 0.45 * progress * progress) + swirl * u;
            const rad = R * p.lane * (1 - inward * progress);
            const travel = (age - (1 - Math.exp(-FALL_DRAG * age)) / FALL_DRAG) / FALL_DRAG;
            const x = rad * Math.cos(a) + io.wind * travel;
            const y = GROUND + (H - GROUND) * (1 - progress) + rad * 0.16 * Math.sin(a) * (1 - progress)
              + 0.025 * (1 - progress) * Math.sin(a * 2 + p.bob);
            const lifeOut = clamp01((p.life + settle - age) / (settle + 0.12));
            const scale = clamp01(age / 0.12) * (0.3 + 0.7 * lifeOut);
            const body = p.grain * scale;
            if (body > 0.001) {
              const spin = p.tilt + p.spin * age;
              pen.mark({ x, y, sprite: 'shard', size: body, aspect: p.aspect, rot: spin, color: p.outer,
                alpha: soft ? Math.min(1, scale * 1.2) : 1, glow: 0.3 });
              pen.mark({ x, y, sprite: 'mote', size: body * 0.62, aspect: 1, rot: spin * 0.5, color: p.core,
                alpha: soft ? scale : 1, glow: 0.92 });
            }
          }
        }
      }
    },
  });

  // ---- 4. Warm contact light and spreading melt ring on the snow
  const contactSize = S * 0.38 * (0.75 + 0.25 * Math.min(2, heat));
  const glowSize = keys([0, 0.18], [0.16, 0.95], [0.62, 0.82], [0.9, 0.28], [1, 0]);
  fx.shape(glow, {
    name: 'contact', space: 'ground', at: contactAt, dur: contactDur,
    pos: [0, 0.035], size: u => contactSize * glowSize(u) * (0.65 + 0.35 * contactWarm(u)),
    color: 'secondary', color2: 'primary', glow: Math.min(1.6, 0.55 + 0.55 * heat), alpha: 1,
    p: { radius: 1, power: 1.8 },
  });
  if (flat) {
    fx.shape(solidRing, {
      name: 'contact', space: 'ground', at: contactAt, dur: contactDur,
      pos: [0, 0.045], size: contactSize * 1.08,
      color: 'secondary', color2: 'primary', glow: 0,
      p: {
        radius: ramp(0.14, 0.86, ease.outCubic),
        width: keys([0, 0.22], [0.14, 0.16], [0.48, 0.09], [0.62, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'contact', space: 'ground', at: contactAt, dur: contactDur,
      pos: [0, 0.045], size: contactSize * 1.16,
      color: 'secondary', color2: 'primary', glow: 0.8,
      alpha: keys([0, 0], [0.1, 0.84], [0.55, 0.45], [0.86, 0]),
      p: {
        radius: ramp(0.14, 0.94, ease.outCubic),
        width: keys([0, 0.17], [0.2, 0.12], [0.7, 0.045], [0.86, 0], [1, 0]),
        bloom: 0.82,
      },
    });
  }

  // ---- 5. Landing sparks and thin cooling steam kicked up where the ash meets the snow
  const sparkAt = Math.max(0.2, fallDur - 0.08);
  const sparkWindow = Math.min(0.8, DURATION - 0.14 - sparkAt);
  fx.sprites({
    name: 'contact', sprite: 'spark', at: sparkAt, emit: sparkWindow * 0.6,
    count: Math.round(20 * fx.intensity * (0.55 + 0.45 * Math.min(1.5, heat))),
    from: { shape: 'disc', r: Math.max(0.16, R * 0.26), at: [0, GROUND] },
    dir: Math.PI / 2, spread: 1.85, speed: [0.45 * (0.65 + 0.35 * heat), 1.35 * (0.65 + 0.35 * heat)],
    gravity: 5.2, drag: 2.2, life: [0.18, sparkWindow * 0.4], size: [0.05 * grainScale, 0.092 * grainScale],
    aspect: [1.6, 3.1], sizeOver: fallOut(0.32), alphaOver: fade(0.08, 0.3),
    color: ['secondary', 'primary', 'core'], glow: 0.9,
  });
  const steamAt = Math.max(0.16, fallDur - 0.08);
  const steamWindow = Math.max(0.35, Math.min(0.95, DURATION - 0.16 - steamAt));
  fx.sprites({
    name: 'steam', sprite: 'puff', at: steamAt, emit: steamWindow * 0.35,
    count: Math.round(13 * fx.intensity),
    from: { shape: 'box', w: Math.max(0.24, S * 0.42), h: 0.08, at: [0, GROUND * 0.9] },
    dir: Math.PI / 2, spread: 0.72, speed: [0.34, 0.86], gravity: -0.86, drag: 1.25,
    wobble: calm ? undefined : { amp: 0.06, freq: 1.8 },
    life: [steamWindow * 0.4, steamWindow * 0.65], size: [0.072 * grainScale, 0.15 * grainScale], aspect: [0.95, 1.38],
    rot: [-0.4, 0.4], spin: [-0.7, 0.7],
    sizeOver: keys([0, 0.42], [0.18, 1], [0.72, 0.9], [1, 0]),
    alphaOver: fade(0.14, 0.4), color: ['secondary', 'primary', 'core'], glow: 0.2,
  });

  fx.signal('contact', fallDur);
  fx.light({ name: 'contact', at: contactAt, dur: contactDur, color: 'secondary', radius: Math.max(0.8, S * 0.9),
    intensity: u => Math.sin(Math.PI * clamp01(u)) * (0.55 + 0.45 * heat) * (0.45 + 0.55 * contactWarm(u)) });
  fx.sound('whoosh', { at: 0.04, volume: 0.36, pitch: 0.76 });
  fx.sound('hiss', { at: Math.max(0.2, fallDur - 0.04), volume: 0.3, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.ash-snow-spiral',
  title: 'Glowing ash onto snow',
  category: 'ambient',
  use: 'Place over a snowdrift when glowing ash winds down a spiralling funnel, makes contact with the snow and hisses into warm embers and steam.',
  find: {
    en: ['glowing ash spiraling onto snow', 'hot ash falling on snow', 'embers spiralling down into snow', 'glowing ash settling on snow', 'ember spiral snow landing', 'ash whirling onto snow'],
    zh: ['发光的灰烬螺旋落到雪上', '余烬盘旋落雪', '火星旋落雪地', '灰烬飘落到积雪上', '发光灰烬雪地'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.42],
  extent: 2.05,
  extentMax: 2.45,
  kind: 'vortex',
  objects: ['snow'],
  elemental: true,
  params: {
    count: { default: 44, min: 18, max: 84, about: 'Number of glowing ash flakes spiralling down.' },
    radius: { default: 1.05, min: 0.75, max: 1.38, about: 'Half-width of the spiral funnel at its top.' },
    height: { default: 2.65, min: 2.05, max: 3.25, about: 'Height above the snow where the ash enters.' },
    turns: { default: 2.6, min: 1.2, max: 3.5, about: 'Full spiral windings from top to snow.' },
    inward: { default: 0.82, min: 0.35, max: 0.96, about: 'How tightly the funnel narrows into the contact point.' },
    size: { default: 1, min: 0.72, max: 1.35, about: 'Size of the ash flakes and glowing cores.' },
    fallTime: { default: 2.05, min: 1.55, max: 2.35, about: 'Seconds a flake takes to spiral from top to snow.' },
    snowWidth: { default: 1.45, min: 1.1, max: 1.9, about: 'Half-width of the snowdrift at its widest.' },
    ribbonWidth: { default: 0.19, min: 0.1, max: 0.32, about: 'Thickness of the glowing spiral streams.' },
    heat: { default: 0.85, min: 0.35, max: 1.3, about: 'Brightness of the warm contact and landing embers.' },
  },
  variants: {
    gentle: {
      about: 'A sparse, slow fall of cool ash over a broad snow patch with soft contact glow.',
      params: { count: 22, radius: 1.2, turns: 1.8, inward: 0.62, size: 0.86, fallTime: 2.25, snowWidth: 1.78, ribbonWidth: 0.14, heat: 0.55 },
      speed: 0.9,
    },
    furnace: {
      about: 'Dense hot embers wind quickly into a tight bright landing on compact snow.',
      colors: ['#ff7b24', '#6b2433', '#ffc84b', '#fff4cf'],
      params: { count: 72, radius: 0.9, height: 2.85, turns: 3.1, inward: 0.9, size: 1.15, fallTime: 1.72, snowWidth: 1.34, ribbonWidth: 0.27, heat: 1.24 },
      speed: 1.1,
    },
    coldAsh: {
      about: 'Pale blue-grey flakes spin down a wide lazy funnel and barely warm the snow.',
      colors: ['#9fdcff', '#3d5b8f', '#d8f7ff', '#f4fdff'],
      params: { count: 34, radius: 1.25, height: 2.45, turns: 2.1, inward: 0.7, size: 0.95, fallTime: 2.18, snowWidth: 1.62, ribbonWidth: 0.16, heat: 0.45 },
      glow: 0.55,
    },
    suspendedDust: {
      about: 'Fine warm dust motes drift and spiral slowly down through still air, with no snow, embers or steam.',
      colors: ['#c0a57a', '#80694c', '#dfc9a0', '#f5e8cc'],
      params: { count: 74, radius: 1.38, height: 3.25, turns: 2.4, inward: 0.35, size: 0.72, fallTime: 2.35, ribbonWidth: 0.15 },
      speed: 0.5,
      glow: 0.25,
      sounds: { whoosh: false, hiss: false },
      parts: {
        snow: { off: true },
        contact: { off: true },
        steam: { off: true },
        spiral: { opacity: 0.38, glow: 0.16, size: 1.15 },
        ash: { glow: 0.35, size: 0.9, brightness: 0.95 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
