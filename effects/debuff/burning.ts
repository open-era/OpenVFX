import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle, SpritesSpec, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { flameTongue } from '../../shapes/flame.ts';

type Params = 'flames' | 'bodyHeight' | 'bodyWidth' | 'flameSize' | 'rise' | 'smoke' | 'embers' | 'flare';

const UP = Math.PI / 2;
// Two seconds: exact whole number of frames in every stepped theme (30 at 15 fps, 24 at 12 fps),
// and three exact damage ticks of 2/3 s (0.667 s) per period.
const PERIOD = 2;
const TICK = PERIOD / 3;
// Release after stop(): flames collapse quickly into smouldering embers and a final puff of smoke.
const RELEASE = 0.72;
// Three tick flare windows inside the 2 s period (each 0.42 s wide, strictly zero at u = 0 and u = 1 so
// the loop boundary has zero seam and every flare sits exactly 2/3 s after the previous one).
const TICK_START = 0.05;
const TICK_SPAN = 0.21;
// Radial spread across the body silhouette: odd length (5, coprime with left/right alternation) so
// outer shoulders/hips and inner chest/torso spots scatter naturally across the body with no parallel rails.
const BODY_BANDS = [0.92, 0.24, 0.74, 0.98, 0.42] as const;

interface Spot {
  x: number;
  y: number;
  z: number;
  lean: number;
  scale: number;
}

/** Deterministic flame anchor spots distributed naturally across a character body silhouette. */
function bodySpots(fx: Fx<Params>, count: number): Spot[] {
  const W = fx.p.bodyWidth;
  const H = fx.p.bodyHeight;
  const flip = fx.rand.sign();
  const phase = fx.rand.int(BODY_BANDS.length);
  const spots: Spot[] = [];
  for (let k = 0; k < count; k += 1) {
    const t = count > 1 ? (k + 0.5) / count : 0.5;
    // Narrower at ankles and crown, fuller across hips, torso and shoulders.
    const contour = 0.62 + 0.38 * Math.sin(t * Math.PI);
    const side = (k % 2 === 0 ? 1 : -1) * flip;
    const band = BODY_BANDS[(k + phase) % BODY_BANDS.length]!;
    const jx = (fx.rand.next() - 0.5) * 0.16 * W;
    const jy = (fx.rand.next() - 0.5) * 0.12 * (H / Math.max(2, count));
    const x = side * 0.5 * W * contour * band + jx;
    const y = (t - 0.5) * 0.84 * H + jy;
    // Outer spots lean slightly outward away from the body as they lick upward.
    const lean = (x / Math.max(0.25, W)) * 0.24;
    const scale = 0.86 + fx.rand.next() * 0.28;
    // Wrap pairs of spots around opposite faces of the torso, with less depth at the sides.
    const front = (k + phase) % 4 < 2 ? 1 : -1;
    const z = front * 0.35 * W * contour * Math.sqrt(1 - band * band);
    spots.push({ x, y, z, lean, scale });
  }
  return spots;
}

/** Local 0..1 progress inside whichever of the three 0.667 s damage ticks is active at period phase u, or null. */
function activeTick(u: number): { index: number; v: number } | null {
  for (let j = 0; j < 3; j += 1) {
    const start = TICK_START + j / 3;
    if (u >= start && u <= start + TICK_SPAN) {
      return { index: j, v: (u - start) / TICK_SPAN };
    }
  }
  return null;
}

/** Both versions share one builder; `calm` is the reduced-motion version with gentle flames and no camera shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.flames);
  const H = fx.p.bodyHeight;
  const W = fx.p.bodyWidth;
  const fSize = fx.p.flameSize;
  const rise = fx.p.rise;
  const smokeAmt = fx.p.smoke;
  const flareAmt = fx.p.flare;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const spots = bodySpots(fx, count);

  // Pick three well-separated spots for the three 0.667 s damage ticks per period.
  const tickOffset = fx.rand.int(count);
  const tickStep = count >= 3 ? Math.max(1, Math.floor(count / 3)) : 1;
  const tickSpots: readonly Spot[] = [
    spots[tickOffset % count]!,
    spots[(tickOffset + tickStep) % count]!,
    spots[(tickOffset + tickStep * 2) % count]!,
  ];

  // Close curves over the release: flames collapse rapidly and solidly so flat themes show no ghost or checker.
  const closeFast = { size: keys([0, 1], [0.24, 0]) };
  const closeStream = { size: keys([0, 1], [0.32, 0]) };

  // Emit directly from the seeded spots. Each spot gets a share of the
  // budget, and crosses the floor in the same coordinates as the body.
  const scatter = (spec: SpritesSpec, tiltFlame = false): void => {
    const origin = spec.from ?? { shape: 'point' };
    if (origin.shape === 'line') return;
    const total = spec.rate ?? spec.count ?? 0;
    const groups = Math.min(count, Math.max(0, Math.ceil(total)));
    const drift = (spec.name === 'flames' ? 0.24 * fSize : 0.68 * rise) * (calm ? 0.5 : 1);
    for (let i = 0; i < groups; i += 1) {
      const s = spots[Math.floor(i * count / groups)]!;
      const at: Vec2 = [s.x + (origin.at?.[0] ?? 0), s.y + (origin.at?.[1] ?? 0)];
      fx.sprites({
        ...spec, from: { ...origin, at },
        depthOffset: p => s.z + (p.r[3] - 0.5) * (0.08 * fSize + drift * p.u),
        rate: spec.rate === undefined ? undefined : total / groups,
        count: spec.count === undefined ? undefined : total / groups,
        each: tiltFlame ? (p: Particle) => {
          p.size *= s.scale;
          const tilt = Math.atan2(p.vx, Math.max(0.85, p.vy)) * 0.65;
          const flutter = calm ? 0 : Math.sin(p.age * 15 + p.r[0] * TAU) * 0.24 * (0.3 + 0.7 * p.u);
          p.rot = -UP - tilt - s.lean * 0.55 + flutter;
        } : undefined,
      });
    }
  };
  const soot = fx.recoloured('smoke') ? 'primary' : 'dark';

  // ---- 1. Warm body heat glow behind the spots (soft-light themes only; flat themes stay crisp).
  if (soft) {
    fx.shape(glow, {
      name: 'heat',
      loop: false,
      dur: 0.22,
      pos: [0, 0.05 * H],
      size: [W * 0.72 + 0.26 * fSize, H * 0.62 + 0.26 * fSize],
      color: 'secondary',
      color2: 'primary',
      glow: 0.9,
      alpha: keys([0, 0.26], [0.35, 0.22], [1, 0]),
      p: { power: 1.9 },
    });
    fx.shape(glow, {
      name: 'heat',
      pos: [0, 0.08 * H],
      size: [W * 0.85 + 0.34 * fSize, H * 0.7 + 0.34 * fSize],
      color: 'secondary',
      color2: 'primary',
      glow: 0.9,
      alpha: (u) => {
        const tick = activeTick(u);
        const boost = tick ? (calm ? 0.08 : 0.22) * flareAmt * bump(0.24)(tick.v) : 0;
        return Math.min(0.65, 0.26 + 0.05 * Math.sin(u * TAU * 3) + boost);
      },
      p: { power: 1.75 },
      close: { alpha: keys([0, 1], [0.3, 0]), size: keys([0, 1], [0.36, 0.45]) },
    });
  }

  // ---- 2. Thin curling trail of smoke rising off the flames (world: true so it trails behind a moving body).
  // Lit from below (secondary) and cooling to dark charcoal wisps as it rises; pixel uses solid alpha on smaller puffs.
  if (smokeAmt > 0) {
    const smokeAlpha = pixel ? 0.8 : soft ? 0.52 : 0.62;
    const smokeScale = pixel ? 0.78 : 1;
    scatter({
      name: 'smoke',
      sprite: 'puff',
      world: true,
      rate: (2.4 + count * 0.55) * smokeAmt * n,
      life: [0.65, 1],
      from: { shape: 'box', w: 0.14 * W, h: 0.1 * H, at: [0, 0.22 * H + 0.16 * rise] },
      dir: UP,
      spread: 0.34,
      speed: [0.5 * rise, 0.85 * rise],
      gravity: -1.2 * rise,
      drag: 1.25,
      size: [0.11 * fSize * smokeScale, 0.19 * fSize * smokeScale],
      sizeOver: keys([0, 0.35], [0.25, 0.95], [0.76, 1.15], [1, 0.2]),
      rot: [0, TAU],
      spin: calm ? [-0.3, 0.3] : [-1.2, 1.2],
      wobble: calm ? { amp: 0.03, freq: 1.5 } : { amp: 0.12, freq: 2.6 },
      color: ['secondary', 'secondary', soot, soot],
      alpha: smokeAlpha,
      alphaOver: pixel ? fade(0.08, 0.22) : fade(0.16, 0.4),
      glow: 0.1,
      close: closeStream,
    });
  }

  // ---- 3. Opening ignition: immediate catch-fire licks across the spots (loop: false).
  scatter({
    name: 'flames',
    loop: false,
    sprite: 'drop',
    world: true,
    count: count * 2 * k,
    emit: 0,
    life: [0.22, 0.34],
    from: { shape: 'disc', r: 0.04 * fSize },
    dir: UP,
    spread: 0.45,
    speed: [0.55 * rise, 1.1 * rise],
    gravity: -2.2 * rise,
    drag: 2.0,
    size: [0.15 * fSize, 0.22 * fSize],
    aspect: [0.75, 1.0],
    sizeOver: keys([0, 0.75], [0.22, 1.1], [1, 0.05]),
    alphaOver: fade(0.02, 0.25),
    color: ['core', 'primary', 'secondary'],
    glow: 0.85,
  }, true);

  // ---- 4. Standing tongues of flame clinging to the body spots (world: true so they lean back when moving).
  // `drop` already has an intrinsic 1.76:1 height-to-width ratio, so aspect 0.72..1.05 yields plump, organic
  // licking flames rather than thin vertical needles.
  // Plump fiery base licks anchored close to each spot.
  scatter({
    name: 'flames',
    sprite: 'drop',
    world: true,
    rate: count * 5.5 * n,
    life: [0.2, PERIOD / 6],
    from: { shape: 'disc', r: 0.04 * fSize },
    dir: UP,
    spread: calm ? 0.15 : 0.36,
    speed: [0.18 * rise, 0.42 * rise],
    gravity: -1.6 * rise,
    drag: 2.2,
    size: [0.14 * fSize, 0.21 * fSize],
    aspect: [0.68, 0.88],
    sizeOver: keys([0, 0.65], [0.24, 1.0], [0.72, 0.65], [1, 0.05]),
    alphaOver: fade(0.04, 0.24),
    wobble: calm ? { amp: 0.012, freq: 2 } : { amp: 0.045, freq: 5.5 },
    color: ['core', 'core', 'primary', 'secondary'],
    glow: 0.8,
    close: closeFast,
  }, true);

  // Taller licking flame tongues rising and curling off each spot.
  scatter({
    name: 'flames',
    sprite: 'drop',
    world: true,
    rate: count * 7.5 * n,
    life: [0.28, 0.5],
    from: { shape: 'disc', r: 0.05 * fSize },
    dir: UP,
    spread: calm ? 0.18 : 0.44,
    speed: [0.38 * rise, 0.8 * rise],
    gravity: -2.4 * rise,
    drag: 1.7,
    size: [0.15 * fSize, 0.24 * fSize],
    aspect: [0.76, 1.06],
    sizeOver: keys([0, 0.55], [0.2, 1.0], [0.66, 0.68], [1, 0.05]),
    alphaOver: fade(0.06, 0.26),
    wobble: calm ? { amp: 0.018, freq: 2.4 } : { amp: 0.09, freq: 5.2 },
    color: ['core', 'primary', 'secondary', 'secondary'],
    glow: 0.74,
    close: closeFast,
  }, true);

  // Soft-theme incandescent inner flame hearts right on each spot (no nested ink outlines on flat themes).
  if (soft) {
    scatter({
      name: 'flames',
      sprite: 'mote',
      world: true,
      rate: count * 6 * n,
      life: [0.18, PERIOD / 6],
      from: { shape: 'disc', r: 0.03 * fSize },
      dir: UP,
      spread: 0.2,
      speed: [0.2 * rise, 0.45 * rise],
      gravity: -1.4 * rise,
      drag: 2.0,
      size: [0.1 * fSize, 0.15 * fSize],
      sizeOver: keys([0, 0.55], [0.25, 1.0], [1, 0.08]),
      alphaOver: fade(0.06, 0.3),
      color: ['core', 'core', 'primary'],
      glow: 1,
      close: closeFast,
    });
  }

  // ---- 5. Every 0.667 s (2/3 s), one body spot flares noticeably brighter and taller as burn damage ticks.
  const tickShapeCurve = (v: number): number => {
    if (v < 0.22) return ease.outBack(v / 0.22);
    if (v < 0.44) return 1.0;
    return 1 - ease.in((v - 0.44) / 0.56);
  };
  const flareW = 0.36 * fSize * (0.62 + 0.52 * flareAmt);
  const flareH = 0.64 * fSize * (0.62 + 0.52 * flareAmt);

  fx.shape(flameTongue, {
    name: 'ticks',
    facing: 'upright',
    pos: u => {
      const t = activeTick(u);
      const s = tickSpots[t?.index ?? 0]!;
      if (!t) return [s.x, s.y, s.z];
      return [s.x, s.y + 0.34 * flareH * (0.35 + 0.65 * ease.out(t.v)), s.z];
    },
    size: [
      (u) => {
        const t = activeTick(u);
        return t ? flareW * Math.max(0, tickShapeCurve(t.v)) : 0;
      },
      (u) => {
        const t = activeTick(u);
        return t ? flareH * Math.max(0, tickShapeCurve(t.v)) : 0;
      },
    ],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: calm ? 0.65 : 0.95,
    alpha: 1,
    p: {
      width: 0.4,
      lean: (u) => {
        const t = activeTick(u);
        if (!t) return 0;
        return Math.max(-0.35, Math.min(0.35, tickSpots[t.index]!.lean + fx.look.wind * 0.04));
      },
      sway: calm ? 0.04 : 0.16,
      flicker: calm ? 1 : 3,
      core: 0.68,
      bloom: calm ? 0.6 : 1.25,
      lick: 0.85,
    },
    close: closeFast,
  });

  // Quick pop of hot flare sparks shooting off the flaring flame tip on each 0.667 s tick (world: true).
  for (let j = 0; j < 3; j += 1) {
    const s = tickSpots[j]!;
    fx.sprites({
      name: 'ticks',
      sprite: 'spark',
      world: true,
      at: TICK_START * PERIOD + j * TICK,
      dur: PERIOD,
      count: Math.max(3, Math.round(5.5 * flareAmt * k)),
      emit: 0.07,
      life: [0.18, 0.3],
      from: { shape: 'point', at: [s.x, s.y + 0.24 * fSize] },
      depthOffset: p => s.z + (p.r[3] - 0.5) * rise * (calm ? 0.3 : 0.8) * p.u,
      dir: UP,
      spread: calm ? 0.45 : 0.95,
      speed: calm ? [0.8 * rise, 1.4 * rise] : [1.3 * rise, 2.5 * rise],
      gravity: -2.0 * rise,
      drag: 2.3,
      size: [0.048 * Math.sqrt(fSize), 0.076 * Math.sqrt(fSize)],
      aspect: [1.8, 3.0],
      sizeOver: keys([0, 0.65], [0.2, 1], [1, 0]),
      alphaOver: fade(0.04, 0.25),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
      close: closeFast,
    });
  }

  // ---- 6. Embers flying up from the burning body (world: true so they stream behind as the character moves).
  if (fx.p.embers > 0) {
    scatter({
      name: 'embers',
      sprite: 'mote',
      world: true,
      rate: fx.p.embers * n,
      life: [0.55, 1],
      from: { shape: 'point' },
      dir: UP,
      spread: calm ? 0.35 : 0.8,
      speed: calm ? [0.45 * rise, 0.85 * rise] : [0.7 * rise, 1.45 * rise],
      gravity: -1.45 * rise,
      drag: 1.15,
      size: [0.055, 0.095],
      sizeOver: keys([0, 0.55], [0.15, 1], [0.75, 0.78], [1, 0]),
      alphaOver: fade(0.06, 0.26),
      wobble: calm ? { amp: 0.03, freq: 1.8 } : { amp: 0.15, freq: 3.4 },
      color: ['core', 'primary', 'secondary'],
      glow: 1,
      close: closeStream,
    });
  }

  // ---- 7. Dynamic flickering firelight for hosts with lighting.
  fx.light({
    name: 'light',
    pos: [0, 0.12 * H],
    color: 'primary',
    radius: 2.4 + W + 0.8 * fSize,
    intensity: (u) => {
      const tick = activeTick(u);
      const flareBoost = tick ? 0.6 * flareAmt * bump(0.24)(tick.v) : 0;
      const flicker = calm ? 0 : 0.12 * Math.sin(u * TAU * 6);
      return 0.75 + flicker + flareBoost;
    },
    close: { alpha: keys([0, 1], [0.42, 0]) },
  });

  // ---- 8. On stop: flames shrink away (`closeFast` above) into glowing smouldering embers and a curling puff of smoke.
  // All stop layers finish cleanly before RELEASE (0.72 s) so stepped themes end completely empty with zero pop.
  if (smokeAmt > 0) {
    const stopSmokeAlpha = pixel ? 0.78 : soft ? 0.5 : 0.62;
    const stopSmokeScale = pixel ? 0.72 : 0.92;
    scatter({
      name: 'smoke',
      when: 'stop',
      at: 0.04,
      sprite: 'puff',
      world: true,
      count: (3.5 + count * 0.65) * Math.min(smokeAmt, 2) * k,
      emit: 0.08,
      life: [0.28, 0.44],
      from: { shape: 'box', w: 0.22 * W, h: 0.18 * H, at: [0, 0.18 * H] },
      dir: UP,
      spread: 0.85,
      speed: [0.6 * rise, 1.25 * rise],
      gravity: -1.15 * rise,
      drag: 1.8,
      size: [0.12 * fSize * stopSmokeScale, 0.2 * fSize * stopSmokeScale],
      sizeOver: keys([0, 0.45], [0.32, 1.1], [0.74, 0.82], [1, 0]),
      rot: [0, TAU],
      spin: [-0.9, 0.9],
      wobble: { amp: 0.08, freq: 2.4 },
      color: ['secondary', soot, soot],
      alpha: stopSmokeAlpha,
      alphaOver: pixel ? fade(0.08, 0.22) : fade(0.12, 0.28),
      glow: 0.08,
    });
  }

  // Smouldering embers drawn on top of the stop smoke so hot coals clearly linger and drift up as the fire dies.
  const emberShrink = keys([0, 0.9], [0.58, 1], [1, 0]);
  scatter({
    name: 'embers',
    when: 'stop',
    at: 0.03,
    sprite: 'mote',
    world: true,
    count: fx.p.embers > 0 ? Math.max(1, Math.round((count * 2.2 + fx.p.embers * 0.5) * k)) : 0,
    emit: 0.1,
    life: [0.3, 0.46],
    from: { shape: 'point' },
    dir: UP,
    spread: 1.0,
    speed: [0.35 * rise, 1.0 * rise],
    gravity: -1.0 * rise,
    drag: 2.0,
    size: [0.05, 0.082],
    sizeOver: emberShrink,
    alphaOver: fade(0.04, 0.22),
    wobble: { amp: 0.08, freq: 3.2 },
    color: ['core', 'primary', 'secondary'],
    glow: 0.95,
  });

  // ---- 9. Audio and camera feel.
  fx.sound('whoosh', { volume: 0.65, pitch: 1.15 });
  fx.sound('rain', { loop: true, volume: 0.35, pitch: 0.55 });
  fx.sound('pop', { when: 'stop', volume: 0.45, pitch: 0.72 });
  if (!calm) {
    fx.feel({ shake: 0.06, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'debuff.burning',
  title: 'Burning',
  kind: 'flame',
  category: 'debuff',
  use: 'A character is on fire: tongues of flame cling to spots across the body, flare on each 0.66 s burn tick and trail behind as they move. Play it at the character centre and stop it when the burn ends.',
  find: {
    en: ['burning', 'burn', 'on fire', 'ignite', 'debuff', 'burn damage', 'fire debuff', 'aflames', 'scorch', 'char'],
    zh: ['燃烧', '灼烧', '着火', '点燃', '持续灼伤', '火焰减益'],
  },
  events: ['debuff.burn', 'fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 1.7,
  center: [0, 0.45],
  extentMax: 3.2,
  elemental: true,
  params: {
    flames: { default: 6, min: 3, max: 12, about: 'Number of flame spots clinging to the body; rounded to a whole number.' },
    bodyHeight: { default: 1.45, min: 0.6, max: 2.6, about: 'Height of the burning body in units, from lower legs to shoulders.' },
    bodyWidth: { default: 0.9, min: 0.35, max: 1.6, about: 'Width of the burning body in units, across the torso and shoulders.' },
    flameSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of each licking flame tongue, as a share of the usual size.' },
    rise: { default: 1, min: 0.5, max: 1.7, about: 'How high and fast the flames, embers and smoke rise above each spot.' },
    smoke: { default: 1, min: 0, max: 2.5, about: 'Amount of smoke trailing off the fire and puffing on stop; 0 leaves clean flames.' },
    embers: { default: 12, min: 0, max: 32, about: 'Embers flying up per second, 0 for none during the burn or on stop.' },
    flare: { default: 1, min: 0.4, max: 2, about: 'Size and brightness of the single flame flare every 0.66 s as burn damage ticks.' },
  },
  variants: {
    inferno: {
      about: 'Engulfed in a raging blaze: many tall flames, thick smoke, fierce damage flares and a shower of embers.',
      colors: ['#ff8c1a', '#d42200', '#ffe966'],
      params: { flames: 11, flameSize: 1.45, rise: 1.35, smoke: 2, embers: 28, flare: 1.7 },
      shake: 1.6,
      volume: 1.2,
    },
    smoulder: {
      about: 'A slow dying burn: a few low tongues of flame, subtle flares and heavy lingering smoke.',
      colors: ['#ff5a1f', '#7a190a', '#ffb84d'],
      speed: 0.75,
      params: { flames: 4, flameSize: 0.65, rise: 0.65, smoke: 2.2, embers: 8, flare: 0.5 },
      parts: { heat: { opacity: 0.5 } },
      volume: 0.6,
      shake: 0.3,
    },
    cursed: {
      about: 'Ghostly green witchfire: tall, clean flames with no smoke and sharp diamond embers.',
      colors: ['#4dff7a', '#0c8a4b', '#d9ff8c'],
      shapes: { mote: 'diamond', spark: 'diamond' },
      params: { flames: 7, flameSize: 1.2, rise: 1.35, smoke: 0, embers: 20, flare: 1.4 },
      parts: { smoke: { off: true } },
      pitch: 1.25,
    },
    arcane: {
      about: 'Violet soulfire clinging tightly to a narrow frame, with bright star sparks and no smoke.',
      colors: ['#b55cff', '#4b14b8', '#ff9ef7'],
      shapes: { mote: 'star', spark: 'star' },
      params: { flames: 5, bodyWidth: 0.5, flameSize: 0.9, smoke: 0, embers: 18, flare: 1.5 },
      parts: { smoke: { off: true } },
      pitch: 1.35,
    },
    boss: {
      about: 'A towering creature ablaze: many wide flames spread across a massive body with dramatic flares.',
      params: { flames: 12, bodyHeight: 2.4, bodyWidth: 1.4, flameSize: 1.4, smoke: 1.6, embers: 26, flare: 1.8 },
      shake: 1.8,
      pitch: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
