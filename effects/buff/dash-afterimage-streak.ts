import { defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dashChevron, dashGhost } from '../../shapes/buff-dash-afterimage-streak.ts';

type Params = 'copyCount' | 'copyGap' | 'copySize' | 'drift' | 'lean' | 'wakeWidth' | 'dustCount' | 'sparkCount';

const DURATION = 0.48;

/** Shared builder for full and reduced-motion versions so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(2, Math.round(fx.p.copyCount));
  const gap = fx.p.copyGap;
  const copySize = fx.p.copySize;
  const drift = fx.p.drift * (calm ? 0.25 : 1);
  const lean = fx.p.lean;
  const wakeWidth = fx.p.wakeWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  // Dash corridor spans symmetrically around (0, 0), pointing along +x.
  const halfSpan = ((count - 1) * gap) * 0.5;
  const xLaunch = -halfSpan - 0.18;
  const xFront = halfSpan + 0.36;

  // A part recoloured on its own uses primary in place of core so a single-colour part override never washes to white.
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

  // ---- 1. Air-wake ribbons: crisp aerodynamic slipstream bands framing the dash corridor along +x.
  // Started just after launch (0.018 s) so frame 1 is a clean sonic launch burst; widths close to 0 cleanly for flat themes.
  const wakeHead = ramp(0, 1, ease.outQuint);
  const wakeStart = xLaunch - 0.28;
  const wakeEnd = xFront + 0.42;

  const makeWakePath = (yOff: number, bow: number) => (s: number, u: number): readonly [number, number] => {
    const x = lerp(wakeStart, wakeEnd, s);
    const wave = calm ? 0 : Math.sin(s * Math.PI) * bow * (0.6 + 0.4 * ease.out(u));
    return [x, yOff * copySize + wave];
  };

  // Fast central slipstream flash — sweeps through cleanly and clears early so the silhouettes stay crisp.
  fx.ribbon({
    name: 'wake',
    at: 0.018,
    dur: 0.21,
    path: makeWakePath(0.04, 0.06 * lean),
    head: wakeHead,
    tail: keys([0, 0], [0.22, 0], [1, 1]),
    width: keys([0, wakeWidth * 0.45], [0.16, wakeWidth * 0.88], [0.58, wakeWidth * 0.44], [0.9, 0]),
    taper: (s) => Math.sin(Math.pow(s, 0.75) * Math.PI),
    color: soft ? ['secondary', 'primary', hot('wake')] : ['secondary', 'primary'],
    alpha: flat ? 1 : keys([0, 0.92], [0.6, 0.78], [1, 0]),
    glow: lightBg ? 0.2 : 0.85,
    segments: 24,
  });

  // Upper aerodynamic slipstream ribbon skimming above the head crest.
  fx.ribbon({
    name: 'wake',
    at: 0.022,
    dur: 0.27,
    path: makeWakePath(0.58, 0.12 * lean),
    head: wakeHead,
    tail: keys([0, 0], [0.28, 0], [1, 1]),
    width: keys([0, wakeWidth * 0.32], [0.18, wakeWidth * 0.72], [0.62, wakeWidth * 0.36], [0.9, 0]),
    taper: (s) => Math.sin(Math.pow(s, 0.78) * Math.PI),
    color: ['accent', 'primary', hot('wake')],
    alpha: flat ? 1 : keys([0, 0.95], [0.62, 0.8], [1, 0]),
    glow: lightBg ? 0.2 : 0.9,
    segments: 22,
  });

  // Lower wind-shear ribbon skimming along the stride line.
  fx.ribbon({
    name: 'wake',
    at: 0.026,
    dur: 0.25,
    path: makeWakePath(-0.48, -0.08 * lean),
    head: wakeHead,
    tail: keys([0, 0], [0.26, 0], [1, 1]),
    width: keys([0, wakeWidth * 0.28], [0.2, wakeWidth * 0.64], [0.62, wakeWidth * 0.3], [0.9, 0]),
    taper: (s) => Math.sin(Math.pow(s, 0.8) * Math.PI),
    color: ['secondary', 'accent'],
    alpha: flat ? 1 : keys([0, 0.9], [0.6, 0.74], [1, 0]),
    glow: lightBg ? 0.15 : 0.75,
    segments: 20,
  });

  // ---- 2. Launch push-off chevron: sharp sonic bow wave bursting forward from the dash origin.
  // Sized with generous quad margin around the tips and halo so the bow wave never clips its quad border.
  const launchW = 0.2 + 0.09 * lean;
  fx.shape(dashChevron, {
    name: 'launch',
    at: 0,
    dur: 0.2,
    pos: (u) => [xLaunch + 0.22 + (calm ? 0.12 : 0.45) * ease.outCubic(u), 0],
    size: [copySize * 1.42, copySize * 1.72],
    color: 'primary',
    color2: 'secondary',
    color3: hot('launch'),
    alpha: flat ? 1 : keys([0, 1], [0.42, 0.9], [1, 0]),
    glow: lightBg ? 0.2 : 0.9,
    p: {
      pos: ramp(-0.14, 0.2, ease.outCubic),
      sweep: 0.38 + 0.28 * lean,
      width: keys([0, launchW * 0.8], [0.16, launchW], [0.62, launchW * 0.42], [0.92, 0]),
      height: keys([0, 0.48], [0.25, 0.6], [1, 0.64]),
      bloom: soft && !lightBg ? 1 : 0,
    },
  });

  // ---- 3. Coloured ghost afterimages: spaced along the dash line, drifting apart, fading from nearest to farthest.
  // Lead (nearest, largest) ghost is registered first so a custom game picture on `ghosts` lands on the primary silhouette.
  const ghostQuadW = copySize * (1.1 + 0.2 * lean);
  const ghostQuadH = copySize * 1.22;
  const ghostHot = hot('ghosts');

  for (let i = 0; i < count; i += 1) {
    // i = 0 is nearest copy (frontmost, +x); i = count - 1 is farthest copy (rearmost, -x).
    const tNorm = count > 1 ? i / (count - 1) : 0;
    const baseX = lerp(halfSpan, -halfSpan, tNorm);
    const baseY = lerp(-0.03, 0.04, tNorm) * copySize;
    // Copies drift apart outward from the centre of the dash line.
    const driftDir = lerp(0.5, -0.5, tNorm);
    // Quick snap-in along the dash, then fade strictly from nearest copy (ends ~0.26s) to farthest copy (ends ~0.42s).
    const at = 0.012 + (1 - tNorm) * 0.026;
    const dur = lerp(0.22, 0.41, tNorm);

    // Cycle colour roles cleanly across copies so primary, secondary and accent each command a prominent visual share.
    let c0: Role;
    let c1: Role;
    let c2: Role;
    if (i === 0) {
      c0 = 'primary';
      c1 = 'secondary';
      c2 = ghostHot;
    } else if (i === count - 1) {
      c0 = 'accent';
      c1 = 'secondary';
      c2 = ghostHot;
    } else if (i % 2 === 1) {
      c0 = 'secondary';
      c1 = 'accent';
      c2 = 'primary';
    } else {
      c0 = 'primary';
      c1 = 'accent';
      c2 = ghostHot;
    }

    const depthScale = lerp(1, 0.88, tNorm);
    const peakAlpha = lightBg ? lerp(0.98, 0.88, tNorm) : lerp(0.96, 0.86, tNorm);

    // Flat themes keep alpha 1 and exit crisply by shrinking to 0 before the end (zero grey ghost or pixel checkerboard).
    const sizeCurve = flat
      ? keys([0, 0.78 * depthScale], [0.12, depthScale], [0.68, 0.94 * depthScale], [0.95, 0], [1, 0])
      : keys([0, 0.84 * depthScale], [0.12, depthScale], [0.76, 0.96 * depthScale], [1, 0.82 * depthScale]);

    const alphaCurve = flat
      ? 1
      : keys([0, 0], [0.1, peakAlpha], [0.64, peakAlpha * 0.9], [0.96, 0], [1, 0]);

    fx.shape(dashGhost, {
      name: 'ghosts',
      at,
      dur,
      pos: (u) => [baseX + driftDir * drift * ease.outCubic(u), baseY],
      size: [(u) => ghostQuadW * sizeCurve(u), (u) => ghostQuadH * sizeCurve(u)],
      color: c0,
      color2: c1,
      color3: c2,
      alpha: alphaCurve,
      glow: lightBg ? 0.1 : lerp(0.52, 0.36, tNorm),
      p: {
        lean: lean * lerp(1.06, 0.92, tNorm),
        rim: lerp(0.95, 0.75, tNorm),
        erode: flat ? keys([0, 0], [0.66, 0], [0.94, 0.96], [1, 1]) : keys([0, 0], [0.58, 0.04], [0.96, 0.76], [1, 1]),
        bloom: soft && !lightBg ? lerp(1, 0.72, tNorm) : 0,
        plume: lerp(0.86, 1.16, tNorm),
      },
    });
  }

  // ---- 4. Kicked foot dust: tactile puffs and grit kicked backward from the push-off foot, arcing under real gravity.
  const dustTotal = Math.round(fx.p.dustCount * k);
  if (dustTotal > 0) {
    const puffCount = Math.max(1, Math.round(dustTotal * 0.72));
    const gritCount = Math.max(1, dustTotal - puffCount);
    const footPos: readonly [number, number] = [xLaunch - 0.14, -0.6 * copySize];
    const dustSize = pix
      ? keys([0, 0.6], [0.22, 1], [0.72, 0.8], [0.92, 0], [1, 0])
      : keys([0, 0.45], [0.22, 1], [0.72, 0.86], [0.95, 0], [1, 0]);

    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: 0.008,
      emit: 0.045,
      count: puffCount,
      life: [0.2, 0.34],
      from: { shape: 'box', w: 0.4, h: 0.18, at: footPos },
      dir: Math.PI * 0.85,
      spread: 0.58,
      speed: calm ? [1.0, 2.0] : [2.4, 4.6],
      gravity: 5.2,
      drag: 3.1,
      size: [0.15 * Math.sqrt(copySize), 0.27 * Math.sqrt(copySize)],
      sizeOver: dustSize,
      alphaOver: flat ? undefined : fade(0.08, 0.4),
      rot: [-0.8, 0.8],
      spin: [-2.4, 2.4],
      color: ['secondary', 'primary'],
      glow: lightBg ? 0.05 : 0.16,
    });

    fx.sprites({
      name: 'dust',
      sprite: 'shard',
      at: 0.008,
      emit: 0.04,
      count: gritCount,
      life: [0.18, 0.32],
      from: { shape: 'box', w: 0.32, h: 0.14, at: footPos },
      dir: Math.PI * 0.76,
      spread: 0.62,
      speed: calm ? [1.2, 2.2] : [2.8, 5.0],
      gravity: 7.4,
      drag: 2.2,
      size: [0.06, 0.105],
      sizeOver: dustSize,
      alphaOver: flat ? undefined : fade(0.06, 0.35),
      rot: 'velocity',
      aspect: pix ? 1 : [1.3, 2.2],
      color: ['accent', 'secondary'],
      glow: lightBg ? 0.1 : 0.32,
    });
  }

  // ---- 5. Slipstream sparks: crisp kinetic streaks whipped organically across the wake corridor.
  const sparkTotal = Math.round(fx.p.sparkCount * fx.intensity);
  if (sparkTotal > 0) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.02,
      emit: 0.075,
      count: sparkTotal,
      life: [0.14, 0.28],
      from: { shape: 'box', w: halfSpan * 2 + 0.55, h: copySize * 1.12, at: [0.05, 0.02] },
      dir: Math.PI,
      spread: 0.44,
      speed: calm ? [0.9, 1.8] : [2.2, 5.2],
      gravity: 1.5,
      drag: 4.4,
      size: pix ? [0.048, 0.078] : [0.046, 0.086],
      aspect: pix ? 1 : [2.4, 4.4],
      sizeOver: pix ? keys([0, 0.65], [0.2, 1], [0.72, 0.75], [0.92, 0], [1, 0]) : keys([0, 0.55], [0.16, 1], [0.96, 0], [1, 0]),
      alphaOver: flat ? undefined : fade(0.06, 0.36),
      rot: 'velocity',
      color: [hot('sparks'), 'accent', 'primary'],
      glow: lightBg ? 0.2 : 1,
    });
  }

  // ---- 6. Dynamic light, sound, and camera feel.
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.28,
    pos: [0.1, 0.05],
    color: 'primary',
    intensity: keys([0, 0.55], [0.15, 1.55 * k], [1, 0]),
    radius: Math.max(2.6, halfSpan * 1.8 + 1.4),
  });

  fx.sound('whoosh', { volume: 0.85, pitch: 1.18 });
  fx.sound('sweep', { at: 0.035, volume: 0.45, pitch: 1.35 });
  if (!calm) {
    fx.feel({ shake: 0.08, zoom: 0.03 });
  }
}

export default defineEffect({
  id: 'buff.dash-afterimage-streak',
  title: 'Dash Afterimage Streak',
  category: 'buff',
  kind: 'echo',
  objects: [],
  use: 'A character dashes or evades rapidly: place it along their dash line pointing in the direction of travel to leave coloured ghost afterimages, air-wake ribbons and kicked foot dust.',
  find: {
    en: ['dash', 'afterimage', 'ghost trail', 'speed streak', 'blink dash', 'evade', 'dodge trail', 'sprint blur', 'wind wake'],
    zh: ['冲刺', '残影', '瞬移残影', '疾跑', '闪避拖尾', '速度线', '风痕'],
  },
  events: ['dash', 'hit.miss', 'teleport.out'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // At copyCount 6, copyGap 1.25, copySize 1.2, drift 0.9, lean 0.85:
  // outer ghost reaches 3.125 + 0.45 + 1.52 = ~5.1; foot dust and wake reach ~5.3.
  extentMax: 5.5,
  elemental: true,
  source: 'dash-afterimage-streak/heron-dash-ghost-pair',
  params: {
    copyCount: {
      default: 3,
      min: 2,
      max: 6,
      about: 'Number of ghost afterimage silhouettes left along the dash path; rounded to a whole number.',
    },
    copyGap: {
      default: 0.82,
      min: 0.38,
      max: 1.25,
      about: 'Spacing in units between each ghost afterimage along the dash line.',
    },
    copySize: {
      default: 0.82,
      min: 0.42,
      max: 1.2,
      about: 'Half-height in units of each ghost silhouette and the launch chevron.',
    },
    drift: {
      default: 0.42,
      min: 0,
      max: 0.9,
      about: 'Distance in units the ghost copies drift apart as they fade; 0 holds them pinned in place.',
    },
    lean: {
      default: 0.48,
      min: 0.1,
      max: 0.85,
      about: 'Forward lunge tilt of the ghost silhouettes and sweep angle of the launch chevron.',
    },
    wakeWidth: {
      default: 0.24,
      min: 0.08,
      max: 0.52,
      about: 'Thickness in units of the main air-wake slipstream ribbons.',
    },
    dustCount: {
      default: 14,
      min: 0,
      max: 30,
      about: 'Foot-dust puffs and grit kicked up at the launch point; 0 for none.',
    },
    sparkCount: {
      default: 16,
      min: 0,
      max: 34,
      about: 'Slipstream sparks whipped off the air wake; 0 for none.',
    },
  },
  variants: {
    heron: {
      about: 'A crisp two-ghost heron lunge: two pale sky-blue silhouettes spaced wide with clean slipstream ribbons and light foot dust.',
      colors: ['#7dd3fc', '#2563eb', '#e0f2fe'],
      params: { copyCount: 2, copyGap: 1.02, drift: 0.62, wakeWidth: 0.18, dustCount: 8, sparkCount: 8 },
    },
    crimsonBlitz: {
      about: 'An aggressive high-speed rush: five tightly packed crimson-and-gold afterimages leaning hard with a thick wake and heavy sparks.',
      colors: ['#ff3b30', '#991b1b', '#ffd60a'],
      speed: 1.32,
      params: { copyCount: 5, copyGap: 0.56, lean: 0.82, wakeWidth: 0.38, sparkCount: 30, dustCount: 18 },
    },
    phantomStep: {
      about: 'A silent spectral blink: slow, wide-drifting violet-and-mint afterimages with no kicked foot dust and no launch chevron.',
      colors: ['#a855f7', '#4c1d95', '#5eead4'],
      speed: 0.74,
      opacity: 0.9,
      params: { copyCount: 4, copyGap: 0.88, drift: 0.82, dustCount: 0, sparkCount: 12 },
      parts: { launch: { off: true } },
    },
    microHop: {
      about: 'A compact emerald sidestep evade: two crisp, upright ghost copies closely spaced for quick short-range dodges.',
      colors: ['#16a34a', '#14532d', '#84cc16'],
      scale: 0.88,
      speed: 1.28,
      params: { copyCount: 2, copyGap: 0.54, copySize: 0.64, lean: 0.16, wakeWidth: 0.16, dustCount: 10 },
    },
    nearMissOutline: {
      about: 'A fading hollow ring contour pinned at the spot where a strike just missed, with no wake, dust, sparks or launch burst.',
      colors: ['#7ef9e6', '#38bdf8', '#ffb020'],
      speed: 0.84,
      params: { copyCount: 2, copyGap: 0.38, copySize: 1.2, drift: 0, lean: 0.1, dustCount: 0, sparkCount: 0 },
      parts: {
        ghosts: { sprite: 'ring', opacity: 0.95, glow: 0.9 },
        launch: { off: true },
        wake: { off: true },
        dust: { off: true },
        sparks: { off: true },
      },
    },
    hoofEcho: {
      about: 'A ghostly white hoof-strike echo: crisp white afterimages and a burst of bright sparks trail through a pale slipstream wake.',
      colors: ['#ffffff', '#cfe8ff', '#e2e8f0'],
      speed: 1.08,
      intensity: 1.05,
      glow: 1,
      params: { copyCount: 3, copyGap: 1, copySize: 0.9, drift: 0.6, lean: 0.68, wakeWidth: 0.3, dustCount: 6, sparkCount: 34 },
      parts: {
        sparks: { size: 1.4, glow: 1.15 },
        dust: { density: 0.5, size: 0.9 },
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
