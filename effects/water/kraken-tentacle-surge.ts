import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { dawnSurface, krakenTentacle } from '../../shapes/water-kraken-tentacle-surge.ts';

type Params =
  | 'armHeight'
  | 'foamSpread'
  | 'dawnGlow'
  | 'armThickness'
  | 'curl'
  | 'suckers'
  | 'sprayCount'
  | 'foamPuffs';

const DURATION = 1.08;
const UP = Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const armH = fx.p.armHeight;
  const foamR = fx.p.foamSpread;
  const dawnG = fx.p.dawnGlow;
  const thick = fx.p.armThickness;
  const curl = fx.p.curl;
  const suckers = Math.round(fx.p.suckers);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Per-play organic breach lean, curl nuance and ripple offset so consecutive surges visibly vary.
  const flipPick = fx.rand.next();
  const dir = flipPick < 0.48 ? 1 : -1;
  const leanJitter = fx.rand.range(-0.18, 0.18);
  const curlJitter = fx.rand.range(0.86, 1.14);
  const wavePhase = fx.rand.next();
  // Slap-down impact moment when the arching arm whips forward and crashes onto the flat sea.
  const slapAt = 0.57;
  // Horizontal point where the slapping arm hits the water, aligned with the tentacle's reach.
  const slapX = dir * (0.48 + 0.14 * curl) * (armH / 2.3) * k;

  // ---- 1. Pale dawn sky glow & sculpted undulating sea-swell crest aligned exactly on the waterline (y = 0)
  const dawnDur = 0.96;
  const dawnH = (0.85 + 0.48 * armH) * k;
  const dawnW = (0.08 + 0.045 * dawnG) * (flat ? Math.max(1, chunk * 0.85) : 1);
  const dawnAlpha = flat ? 1 : keys([0, 0.25], [0.16, 1], [0.74, 0.88], [1, 0]);

  fx.shape(dawnSurface, {
    name: 'dawnGlow',
    dur: dawnDur,
    // wy = -0.35 in dawnSurface uv, so pos.y = 0.35 * dawnH puts the waterline crest exactly at y = 0.
    pos: [0, 0.35 * dawnH],
    size: [foamR * 1.28 * k, dawnH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.72,
    alpha: dawnAlpha,
    p: {
      width: keys([0, 0.02], [0.15, dawnW], [0.74, dawnW * 0.85], [0.95, 0]),
      glow: (u) => dawnG * keys([0, 0.35], [0.22, 1], [0.76, 0.85], [1, 0])(u),
      spread: keys([0, 0.42], [0.2, 0.85], [0.74, 0.92], [0.96, 0.18]),
      wave: (u) => wavePhase + u * (calm ? 0.25 : 0.9),
    },
  });

  fx.light({
    name: 'dawnGlow',
    dur: 0.9,
    pos: [0, 0.45 * armH],
    color: 'accent',
    intensity: (u) => 1.2 * dawnG * keys([0, 0.2], [0.26, 1], [0.66, 1.25], [1, 0])(u),
    radius: foamR * 2.6 + 1,
  });

  // ---- 2. Expanding sea-surface foam rings: breach swell and heavy slap-down impact ring
  const breachRingSize = foamR * 0.76 * k;
  const slapRingSize = foamR * 1.12 * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'foamRing',
      space: 'ground',
      at: 0.04,
      dur: 0.42,
      size: breachRingSize,
      color: 'secondary',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.92, ease.outCubic),
        width: ramp(0.13 * chunk, 0),
      },
    });
    fx.shape(solidRing, {
      name: 'foamRing',
      space: 'ground',
      at: slapAt,
      dur: 0.4,
      pos: [slapX * 0.55, 0],
      size: slapRingSize,
      color: 'secondary',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.16, 0.95, ease.outCubic),
        width: ramp(0.16 * chunk, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'foamRing',
      space: 'ground',
      at: 0.04,
      dur: 0.44,
      size: breachRingSize,
      color: 'secondary',
      color2: 'core',
      glow: 0.65,
      alpha: fall(0.18, ease.out),
      p: {
        radius: ramp(0.18, 0.92, ease.outCubic),
        width: ramp(0.13, 0.025, ease.out),
        bloom: 0.6,
      },
    });
    fx.shape(ring, {
      name: 'foamRing',
      space: 'ground',
      at: slapAt,
      dur: 0.42,
      pos: [slapX * 0.55, 0],
      size: slapRingSize,
      color: 'secondary',
      color2: 'core',
      glow: 0.8,
      alpha: fall(0.16, ease.out),
      p: {
        radius: ramp(0.16, 0.95, ease.outCubic),
        width: ramp(0.16, 0.025, ease.out),
        bloom: 0.72,
      },
    });
  }

  // ---- 3. Massive kraken tentacle arm rising from the flat sea, bending as it climbs, and slapping back down
  const armDur = 0.8;
  const armQuad = armH * 0.94 * k;
  const armAlpha = flat ? 1 : keys([0, 0.85], [0.06, 1], [0.88, 1], [1, 0]);

  fx.shape(krakenTentacle, {
    name: 'tentacle',
    dur: armDur,
    // waterY = -0.80 in krakenTentacle uv, so pos.y = 0.80 * armQuad aligns its sea-breach collar exactly at y = 0.
    pos: [leanJitter * armH * 0.18, armQuad * 0.8],
    size: armQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.42,
    alpha: armAlpha,
    p: {
      rise: (u) => {
        if (u < 0.44) return 0.18 + 0.82 * ease.outCubic(u / 0.44);
        if (u < 0.72) return 1 - 0.06 * ((u - 0.44) / 0.28);
        return 0.94 * (1 - ease.in(Math.min(1, (u - 0.72) / 0.24)));
      },
      slam: (u) => {
        if (u < 0.46) return 0;
        const t = Math.min(1, (u - 0.46) / 0.26);
        return (calm ? 0.55 : 1) * ease.inCubic(t);
      },
      curl: (u) => curl * curlJitter * (0.78 + 0.34 * Math.sin(u * Math.PI)),
      thick,
      suckers,
      sheen: dawnG,
      dir,
      vis: keys([0, 1], [0.82, 1], [0.96, 0]),
    },
  });

  // ---- 4. Long white curtains of water sheeting off the rising and overhanging tentacle back into the sea
  const sheetCount = calm ? 2 : 4;
  const sheetAlpha = flat ? 1 : fade(0.1, 0.28);
  const sheetBaseW = (0.14 + 0.045 * chunk) * Math.min(1.25, 0.55 + 0.45 * thick) * k;

  for (let i = 0; i < sheetCount; i += 1) {
    const frac = 0.26 + i * (0.58 / Math.max(sheetCount - 1, 1));
    const sheetAt = 0.12 + i * 0.06;
    const sheetDur = 0.48;
    fx.ribbon({
      name: 'waterCurtain',
      at: sheetAt,
      dur: sheetDur,
      segments: 14,
      path: (s, u) => {
        const drop = ease.out(u);
        const topX = dir * (-0.2 + frac * (0.56 + 0.22 * curl)) * armH * 0.68 * k;
        const topY = (0.34 + frac * 0.74 * (1 - 0.35 * drop)) * armH * k;
        const driftX = dir * s * (0.16 + 0.18 * drop) * foamR * 0.42 * k;
        const y = Math.max(-0.02, topY * (1 - s * (0.85 + 0.15 * drop)));
        return [topX + driftX, y];
      },
      head: ramp(0.08, 1, ease.outCubic),
      tail: keys([0, 0], [0.3, 0], [1, 1]),
      width: (u) => sheetBaseW * keys([0, 0.25], [0.22, 1], [0.7, 0.75], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI) * (1 - 0.2 * s),
      color: ['core', 'accent', 'secondary'],
      alpha: sheetAlpha,
      glow: 0.82,
    });
  }

  // ---- 5. Salt spray droplets shedding off the breaching arm and exploding in a tall crown on slap-down
  if (fx.p.sprayCount >= 1) {
    const breachSpray = Math.max(1, Math.round(fx.p.sprayCount * 0.36));
    const slapSpray = Math.max(1, Math.round(fx.p.sprayCount * 0.64));
    fx.sprites({
      name: 'spray',
      at: 0.1,
      sprite: 'spark',
      count: breachSpray * fx.intensity,
      emit: 0.28,
      life: [0.24, 0.42],
      from: { shape: 'line', from: [0, armH * 0.18], to: [dir * armH * 0.32, armH * 0.88] },
      dir: UP - dir * 0.3,
      spread: 1.5,
      speed: [1.8, 3.6 + foamR * 0.65],
      drag: 1.3,
      gravity: 9.2,
      size: [0.075, 0.12],
      aspect: [1.8, 3.4],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.55], [0.16, 1], [0.76, 0.8], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.06, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
    fx.sprites({
      name: 'spray',
      at: slapAt,
      sprite: 'spark',
      count: slapSpray * fx.intensity,
      emit: 0.08,
      life: [0.2, 0.34],
      from: { shape: 'box', w: foamR * 0.8, h: 0.24, at: [slapX * 0.5, 0.12] },
      dir: UP - dir * 0.2,
      spread: 2.0,
      speed: [3.0 + foamR * 0.9, 5.2 + foamR * 1.1],
      drag: 1.8,
      gravity: 9.8,
      size: [0.08, 0.135],
      aspect: [2.0, 3.8],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.6], [0.15, 1], [0.75, 0.8], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fade(0.04, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- 6. Churning white-crest sea foam puffs thrown across the bow on breach and heavy slap
  if (fx.p.foamPuffs >= 1) {
    const breachFoam = Math.max(1, Math.round(fx.p.foamPuffs * 0.36));
    const slapFoam = Math.max(1, Math.round(fx.p.foamPuffs * 0.64));
    fx.sprites({
      name: 'foam',
      at: 0.05,
      sprite: 'puff',
      count: breachFoam * fx.intensity,
      emit: 0.16,
      life: [0.26, 0.42],
      from: { shape: 'box', w: foamR * 0.6, h: 0.2, at: [0, 0.08] },
      dir: UP,
      spread: 2.2,
      speed: [1.3, 2.7 + foamR * 0.5],
      drag: 2.5,
      gravity: 4.5,
      size: [0.14, 0.24],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.8], [1, 0]) : bump(0.26),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: ['core', 'secondary', 'secondary'],
      glow: 0.55,
    });
    fx.sprites({
      name: 'foam',
      at: slapAt,
      sprite: 'puff',
      count: slapFoam * fx.intensity,
      emit: 0.08,
      life: [0.22, 0.35],
      from: { shape: 'box', w: foamR * 0.9, h: 0.26, at: [slapX * 0.55, 0.14] },
      dir: UP - dir * 0.25,
      spread: 2.2,
      speed: [2.0 + foamR * 0.65, 3.8 + foamR * 0.95],
      drag: 2.6,
      gravity: 4.8,
      size: [0.16, 0.28],
      sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.75, 0.8], [1, 0]) : bump(0.24),
      alphaOver: pix ? undefined : fade(0.06, 0.4),
      color: ['core', 'secondary', 'secondary'],
      glow: 0.6,
    });
  }

  fx.feel({ at: 0.08, shake: 0.1, zoom: 0.02 });
  fx.feel({ at: slapAt, shake: 0.24, zoom: 0.04, hitstop: 35 });
  fx.sound('whoosh', { at: 0.06, volume: 0.65, pitch: 0.78 });
  fx.sound('heavy', { at: slapAt, volume: 0.85, pitch: 0.9 });
  fx.sound('rain', { at: slapAt + 0.05, volume: 0.45, pitch: 1.1 });
}

export default defineEffect({
  id: 'water.kraken-tentacle-surge',
  title: 'Kraken Tentacle Surge',
  category: 'water',
  kind: 'drops',
  objects: ['tentacle'],
  use: 'A giant sea tentacle breaches out of flat water under pale dawn light, sheds curtains of water, and slaps back down in a burst of foam; play at the waterline.',
  find: {
    en: ['kraken tentacle surge', 'kraken arm', 'sea monster breach', 'tentacle slam', 'ocean splash', 'tentacle attack', 'sea swell'],
    zh: ['海怪触手破浪', '克拉肯触手', '触手猛击', '海浪拍击', '触手涌出', '深海巨兽'],
  },
  events: ['water.splash', 'attack.heavy', 'spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  attack: 0.2,
  extent: 2.55,
  center: [0, 0.95],
  // At max armHeight (3.4), foamSpread (2.5), armThickness (1.65), curl (1.8), dawnGlow (2), all shapes and spray stay inside 4.8 units of center.
  extentMax: 4.8,
  elemental: true,
  source: 'kraken-tentacle-surge/kraken-arm-breach-at-dawn',
  params: {
    armHeight: { default: 2.3, min: 1.2, max: 3.4, about: 'How high the kraken arm rises above the waterline in units.' },
    foamSpread: { default: 1.5, min: 0.7, max: 2.5, about: 'How wide the foaming slap rings and sea-spray burst spread across the water in units.' },
    dawnGlow: { default: 1, min: 0.25, max: 2, about: 'Strength and reach of the pale dawn light over the sea and wet sheen on the arm.' },
    armThickness: { default: 1, min: 0.55, max: 1.65, about: 'Thickness of the surging tentacle from base to tapering tip.' },
    curl: { default: 1, min: 0.3, max: 1.8, about: 'How tightly the breaching tentacle bends and hooks over before slapping down.' },
    suckers: { default: 8, min: 4, max: 14, about: 'Number of pale sucker cups lining the underside of the arm.' },
    sprayCount: { default: 24, min: 0, max: 52, about: 'Salt spray droplets flung off the rising arm and slap crown; 0 for none.' },
    foamPuffs: { default: 16, min: 0, max: 36, about: 'Churning sea-foam puffs thrown across the bow on breach and slap; 0 for none.' },
  },
  variants: {
    abyssalTide: {
      about: 'A towering midnight-teal kraken arm breaching with bioluminescent cyan suckers, heavy thickness and violent spray.',
      colors: ['#2b5c6e', '#1a234a', '#5ef2e8', '#e6ffff'],
      params: { armHeight: 2.9, armThickness: 1.4, dawnGlow: 1.5, sprayCount: 42, foamSpread: 2.0 },
    },
    dawnBreach: {
      about: 'A grey-green sea arm rising into first rose-gold sunrise light with bright sheen and broad sheets of foam.',
      colors: ['#567d73', '#2e4a47', '#ffd1a6', '#fff5e6'],
      params: { dawnGlow: 1.75, foamSpread: 1.9, curl: 1.35, foamPuffs: 26 },
    },
    whipLash: {
      about: 'A fast, slender, tightly hooked tentacle lashing out rapidly with crisp high-speed spray and minimal foam.',
      speed: 1.35,
      params: { armThickness: 0.65, curl: 1.7, armHeight: 1.95, foamPuffs: 6, sprayCount: 36 },
    },
    calmSwell: {
      about: 'A slow, looming deep-sea surge with a heavy thick arm, gentle arch, dense foam puffs and no loose spray.',
      speed: 0.78,
      params: { armThickness: 1.45, curl: 0.45, dawnGlow: 0.7, sprayCount: 0, foamPuffs: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
