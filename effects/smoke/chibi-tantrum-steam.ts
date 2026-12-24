import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chibiCloud, chibiTick } from '../../shapes/smoke-chibi-tantrum-steam.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'puffSize' | 'puffCount' | 'riseSpeed' | 'earSpan' | 'curl' | 'steamRings' | 'plume' | 'tickSize';

const DURATION = 1.4;
const UP = Math.PI / 2;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const puffSize = fx.p.puffSize;
  const puffCount = Math.round(fx.p.puffCount);
  const riseSpeed = fx.p.riseSpeed;
  const earSpan = fx.p.earSpan;
  const curl = calm ? fx.p.curl * 0.2 : fx.p.curl;
  const ringCount = Math.round(fx.p.steamRings);
  const tickScale = fx.p.tickSize;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const seedPhase = fx.rand.next();

  // Scale sizes modestly with intensity so plays stay crisp and well framed.
  const sizeK = Math.min(1.22, 0.8 + 0.2 * k);
  const riseH = 1.92 * riseSpeed;
  const outPush = 0.64 + 0.24 * puffSize;

  // ---- 1. Ear heat flush at twin ear vents (-earSpan, 0) and (+earSpan, 0)
  for (const side of [-1, 1] as const) {
    const ex = side * earSpan;
    if (flat) {
      fx.shape(solidRing, {
        name: 'earFlush', at: 0, dur: 0.24, pos: [ex, 0], size: 0.52 * puffSize * sizeK,
        color: 'secondary', color2: 'primary', glow: 0,
        p: { radius: ramp(0.18, 0.88, ease.outCubic), width: ramp(0.18, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'earFlush', at: 0, dur: 0.28, pos: [ex, 0], size: 0.58 * puffSize * sizeK,
        color: 'secondary', color2: 'primary', glow: 0.85,
        alpha: calm ? keys([0, 0], [0.25, 0.6], [1, 0]) : fall(0.2, ease.out),
        p: { radius: ramp(0.18, 0.9, ease.outCubic), width: ramp(0.18, 0.03, ease.out), bloom: 1.2 },
      });
    }
  }

  // ---- 2. Kettle-spout hiss jets shooting sideways out of each ear and curling upward
  for (const side of [-1, 1] as const) {
    const ex = side * earSpan;
    const hissDur = 0.4;
    fx.ribbon({
      name: 'hiss', at: 0, dur: hissDur, segments: 16,
      path: (s, u): Vec2 => {
        const reach = (0.82 + 0.3 * puffSize) * ease.outCubic(clamp01(u / 0.42));
        const x = ex + side * reach * s;
        const lift = (0.48 * riseSpeed * s * s) * ease.out(u);
        const wriggle = curl * 0.07 * Math.sin(s * 7 - u * 18 + seedPhase * TAU) * s;
        return [x, lift + wriggle];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.34)),
      tail: (u) => ease.in(clamp01((u - 0.3) / 0.7)),
      width: (u) => {
        const w = (flat ? 0.19 : 0.15) * puffSize * (1 - ease.in(clamp01((u - 0.52) / 0.48)));
        return flat && w < 0.028 ? 0 : w;
      },
      taper: (s) => 0.3 + 0.7 * Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : keys([0, 0.95], [0.7, 0.9], [1, 0]),
      glow: 0.8,
    });
  }

  // ---- 3. Crisp kettle steam rings popping sideways off each ear spout
  if (ringCount >= 1) {
    for (let i = 0; i < ringCount; i += 1) {
      const startAt = 0.03 + i * 0.13;
      const dur = 0.36;
      for (const side of [-1, 1] as const) {
        const ex = side * earSpan;
        const pos = (u: number): Vec2 => {
          const e = ease.outCubic(u);
          const x = ex + side * (0.28 + (0.58 + 0.18 * i) * e) * (0.72 + 0.28 * puffSize);
          const y = (0.34 + 0.2 * i) * riseSpeed * ease.inOut(u) + curl * 0.05 * Math.sin(u * 10 + i);
          return [x, y];
        };
        const rSize: readonly [number, number] = [0.28 * puffSize * sizeK, 0.48 * puffSize * sizeK];
        if (flat) {
          fx.shape(solidRing, {
            name: 'steamRings', at: startAt, dur, pos, size: rSize,
            rot: (u) => side * (-0.32 + 0.62 * ease.out(u)),
            color: 'accent', color2: 'core', glow: 0,
            p: { radius: ramp(0.24, 0.88, ease.outCubic), width: ramp(0.18, 0) },
          });
        } else {
          fx.shape(ring, {
            name: 'steamRings', at: startAt, dur, pos, size: rSize,
            rot: (u) => side * (-0.32 + 0.62 * ease.out(u)),
            color: 'accent', color2: 'core', glow: 0.85,
            alpha: calm ? keys([0, 0], [0.2, 0.65], [1, 0]) : fall(0.28, ease.out),
            p: { radius: ramp(0.24, 0.88, ease.outCubic), width: ramp(0.18, 0.04, ease.out) },
          });
        }
      }
    }
  }

  // ---- 4. Hero kettle steam puffs (`chibiCloud`) popping out, swelling, wobbling & curling up past the hair
  for (let i = 0; i < puffCount; i += 1) {
    const stagger = puffCount === 1 ? 0 : (i / Math.max(1, puffCount - 1)) * 0.34;
    const startAt = 0.04 + stagger;
    const puffDur = Math.min(DURATION - 0.1 - startAt, 0.86 + 0.05 * (i % 2));
    const rankScale = 1 - 0.12 * (i / Math.max(1, puffCount));
    const baseHalf = 0.84 * puffSize * rankScale * sizeK;

    for (const side of [-1, 1] as const) {
      const ex = side * earSpan;
      const pPhase = seedPhase + i * 0.27 + (side > 0 ? 0.5 : 0);
      fx.shape(chibiCloud, {
        name: 'steamPuffs', at: startAt, dur: puffDur,
        pos: (u): Vec2 => {
          const popOut = ease.outCubic(clamp01(u / 0.32));
          const climb = ease.out(clamp01((u - 0.04) / 0.96));
          // Soft outward-then-inward S-curl past the hair as the puff rises.
          const sway = curl * 0.26 * Math.sin(u * Math.PI * 1.85 + i * 0.9) * climb;
          const x = ex + side * (outPush * (0.76 + 0.24 * rankScale) * popOut + sway);
          const y = 0.08 + riseH * (0.76 + 0.24 * (i / Math.max(1, puffCount))) * climb;
          return [x, y];
        },
        size: (u) => {
          const grow = calm ? ease.outCubic(clamp01(u / 0.22)) : ease.outBack(clamp01(u / 0.22));
          const shrink = 1 - ease.in(clamp01((u - 0.7) / 0.3));
          const s = baseHalf * (0.28 + 0.72 * grow) * shrink;
          return flat && s < 0.09 ? 0 : s;
        },
        rot: (u) => side * (-0.18 * (1 - clamp01(u / 0.3)) + curl * 0.14 * Math.sin(u * 9 + pPhase * TAU)),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.24,
        alpha: flat ? 1 : keys([0, 0.95], [0.7, 0.95], [1, 0]),
        p: {
          wobble: calm ? 0.15 : 0.65 + 0.55 * curl,
          phase: pPhase,
          squash: (u) => 1 + (calm ? 0.06 : 0.22) * Math.sin(clamp01(u / 0.26) * Math.PI) * (1 - clamp01(u / 0.4)),
        },
      });
    }
  }

  // ---- 5. Buoyant trailing steam plume & sparkling mist (real negative gravity for `forces-kept`)
  if (fx.p.plume >= 1) {
    const puffScale = 1 / Math.sqrt(fx.look.chunk);
    const plumeCount = fx.p.plume * n;
    for (const side of [-1, 1] as const) {
      const ex = side * earSpan;
      fx.sprites({
        name: 'plume', sprite: 'puff', at: 0.06, count: plumeCount * 0.45, emit: 0.38, life: [0.46, 0.8],
        from: { shape: 'disc', r: 0.18 * puffSize, at: [ex + side * 0.22, 0.06] },
        dir: side > 0 ? 0.55 : Math.PI - 0.55, spread: 0.65,
        speed: calm ? [0.5 * riseSpeed, 1.0 * riseSpeed] : [0.9 * riseSpeed, 1.8 * riseSpeed],
        drag: 1.5, gravity: -3.2 * riseSpeed,
        size: [0.16 * puffSize * puffScale, 0.28 * puffSize * puffScale],
        sizeOver: pix ? keys([0, 0.4], [0.22, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.35], [0.25, 1], [0.8, 1.15], [1, 0.15]),
        rot: [0, TAU], spin: [-1.4, 1.4], wobble: { amp: 0.07 * Math.max(0.2, curl), freq: 2.2 },
        color: ['core', 'primary', 'secondary'], alpha: flat ? 0.95 : 0.8,
        alphaOver: pix ? undefined : fade(0.14, 0.48), glow: 0.25,
      });
    }
    // Playful rising steam glints / fizzy droplets above the head.
    fx.sprites({
      name: 'plume', sprite: 'mote', at: 0.08, count: plumeCount * 0.35, emit: 0.4, life: [0.42, 0.78],
      from: { shape: 'box', w: earSpan * 2.2 + 0.5, h: 0.35, at: [0, 0.35] },
      dir: UP, spread: 0.55, speed: [0.45 * riseSpeed, 1.1 * riseSpeed],
      drag: 1.1, gravity: -2.8 * riseSpeed,
      size: [0.055 * puffSize, 0.095 * puffSize],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.8, 0.7], [1, 0]) : bump(0.25),
      alphaOver: pix ? undefined : fade(0.1, 0.45),
      wobble: { amp: 0.08 * Math.max(0.2, curl), freq: 2.8 },
      color: ['accent', 'core'], glow: 0.9,
    });
  }

  // ---- 6. Bouncy chibi comic fluster / cross-vein mark popping above the temple
  if (tickScale > 0.01) {
    const tickDur = 0.86;
    const tx = earSpan * 0.55;
    const ty = 0.76 + 0.22 * riseSpeed;
    fx.shape(chibiTick, {
      name: 'tickMark', at: 0.06, dur: tickDur,
      pos: (u): Vec2 => {
        const hop = calm ? 0.04 * Math.sin(u * Math.PI) : 0.16 * Math.sin(clamp01(u / 0.28) * Math.PI);
        const bob = calm ? 0 : 0.045 * Math.sin(u * 18);
        return [tx, ty + hop + bob];
      },
      size: (u) => {
        const pop = calm ? ease.outCubic(clamp01(u / 0.2)) : ease.outBack(clamp01(u / 0.18));
        const throb = calm ? 1 : 1 + 0.12 * Math.sin(u * 20) * (1 - clamp01((u - 0.7) / 0.3));
        const close = 1 - ease.in(clamp01((u - 0.74) / 0.26));
        const s = 0.58 * tickScale * sizeK * pop * throb * close;
        return flat && s < 0.08 ? 0 : s;
      },
      rot: (u) => 0.18 + (calm ? 0 : 0.08 * Math.sin(u * 16)),
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.5,
      alpha: flat ? 1 : keys([0, 0.95], [0.76, 0.95], [1, 0]),
      p: { width: flat ? 0.19 : 0.14, spread: 0.48 },
    });
  }

  // ---- 7. Light, playful camera pop, and kettle-whistle / steam-hiss audio cues
  fx.light({
    name: 'light', dur: 0.55, pos: [0, 0.4], color: 'primary',
    intensity: keys([0, 0.9], [0.16, 1.3], [1, 0]), radius: 2.6 + earSpan,
  });
  fx.feel(calm ? { at: 0, hitstop: 15 } : { at: 0.02, shake: 0.12, zoom: 0.025 });
  fx.sound('pop', { at: 0, volume: 0.85, pitch: 1.35 });
  fx.sound('whoosh', { at: 0.05, volume: 0.72, pitch: 1.45 });
  if (puffCount >= 3) {
    fx.sound('pop', { at: 0.2, volume: 0.58, pitch: 1.5 });
  }
}

export default defineEffect({
  id: 'smoke.chibi-tantrum-steam',
  title: 'Chibi Tantrum Steam',
  category: 'smoke',
  kind: 'vapour',
  objects: [],
  source: 'chibi-tantrum-steam/chibi-ear-kettle-puff',
  use: 'A tiny character throws a playful tantrum and pops kettle-like puffs of steam from their ears; place at head/ear height.',
  find: {
    en: ['chibi steam', 'tantrum steam', 'ear steam', 'kettle puff', 'cartoon anger', 'anime steam', 'flustered emote', 'puff of steam'],
    zh: ['气到冒烟', '耳朵冒蒸汽', 'Q版生气', '水壶蒸汽', '卡通气呼呼', '头顶冒烟'],
  },
  events: ['enemy.alert', 'ui.error'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  center: [0, 0.95],
  // At puffSize 1.65, riseSpeed 1.65, earSpan 1.05 and curl 2.2 the rising puffs and buoyant plume reach ~3.5 units from center.
  extentMax: 4.1,
  elemental: true,
  params: {
    puffSize: {
      default: 1, min: 0.55, max: 1.65,
      about: 'Size of the kettle steam puffs and rising cloudlets; 0.55 is dainty puffs, 1.65 big bouncy cartoon clouds.',
    },
    puffCount: {
      default: 3, min: 1, max: 4,
      about: 'Number of plump steam puffs popping in sequence from each ear; rounded to a whole number.',
    },
    riseSpeed: {
      default: 1, min: 0.55, max: 1.65,
      about: 'How fast and how high the steam puffs and buoyant wisps climb past the hair.',
    },
    earSpan: {
      default: 0.48, min: 0.2, max: 1.05,
      about: 'Half-width between the twin ear vents in units; 0.2 suits a tiny head, 1.05 a wide mascot head.',
    },
    curl: {
      default: 1, min: 0, max: 2.2,
      about: 'Sideways wobble and curling S-sway of the rising kettle puffs; 0 lifts them straight up.',
    },
    steamRings: {
      default: 2, min: 0, max: 4,
      about: 'Number of crisp steam rings popping sideways off each ear spout; 0 for none. Rounded to a whole number.',
    },
    plume: {
      default: 16, min: 0, max: 36,
      about: 'Number of buoyant trailing steam wisps and sparkling mist motes rising behind the puffs; 0 for none.',
    },
    tickSize: {
      default: 1, min: 0, max: 1.7,
      about: 'Size of the bouncy cartoon fluster mark above the temple; 0 for none.',
    },
  },
  variants: {
    boiling: {
      about: 'A full kettle boil in rosy crimson and cream: four big stacked puffs, tall climb, extra steam rings and a huge fluster mark.',
      colors: ['#ff5e62', '#c82848', '#ffe066', '#fff9ee'],
      params: { puffSize: 1.35, puffCount: 4, riseSpeed: 1.35, steamRings: 3, plume: 28, tickSize: 1.45 },
      shake: 1.6,
    },
    huff: {
      about: 'A small cute pastel huff: one compact lavender-blue puff per ear with gentle rise and no cartoon anger mark.',
      colors: ['#8ed6ff', '#5c7cfa', '#ffd6e7', '#ffffff'],
      params: { puffSize: 0.72, puffCount: 1, riseSpeed: 0.72, curl: 0.6, steamRings: 1, plume: 8, tickSize: 0 },
      parts: { tickMark: { off: true } },
    },
    teakettle: {
      about: 'A brisk whistling teakettle spout: straight tall columns of mint-teal vapour, four stacked rings per side and no fluster mark.',
      colors: ['#74f0ed', '#2a8fa8', '#fff08a', '#f7ffff'],
      speed: 1.25,
      params: { puffCount: 4, riseSpeed: 1.45, curl: 0.25, steamRings: 4, tickSize: 0 },
      parts: { tickMark: { off: true } },
    },
    spicy: {
      about: 'A spicy-food steam burst: fiery orange-gold clouds wobbling wildly upward with glowing mist and a big throb mark.',
      colors: ['#ff8a1f', '#d92638', '#ffe45e', '#fffbe6'],
      speed: 0.82, glow: 1.35,
      params: { puffSize: 1.25, curl: 2.0, plume: 32, tickSize: 1.35 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
