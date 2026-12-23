import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { creepingMoss } from '../../shapes/creeping-moss.ts';

type Params = 'radius' | 'lobes' | 'density' | 'runners' | 'tufts' | 'spores' | 'spreadTime' | 'startCover';

const UP = Math.PI / 2;
const DURATION = 2.4;
const END = 2.24;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Shared builder for normal and reduced-motion plays; `calm` keeps the gentle creep steady without wobble or shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const startCover = fx.p.startCover;
  const spreadTime = fx.p.spreadTime;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();
  const quad = R / 0.86;
  const scaleR = Math.sqrt(R / 2.6);

  // Timeline: startCover 0 creeps steadily from tiny spore colonies then holds and erodes; startCover 1 starts overgrown and fades away.
  const growDur = Math.max(0.08, spreadTime * (1 - 0.88 * startCover));
  const holdDur = 0.28 * (1 - 0.72 * startCover);
  const fadeStart = Math.min(END - 0.62, Math.max(0.16, growDur + holdDur));

  const spreadAt = (t: number): number => {
    const base = startCover * 0.94;
    if (t >= growDur) return 1;
    const x = clamp01(t / growDur);
    // Steady organic creep so the moss visibly advances across the whole spread window.
    const g = 0.56 * x + 0.44 * ease.out(x);
    return base + (1 - base) * g;
  };
  const witherAt = (t: number): number => {
    if (t <= fadeStart) return 0;
    const x = clamp01((t - fadeStart) / Math.max(0.22, END - fadeStart));
    return 0.42 * x + 0.58 * ease.inOut(x);
  };
  const spreadCurve = (u: number): number => spreadAt(u * END);
  const witherCurve = (u: number): number => witherAt(u * END);
  const matSize = (u: number): number => (u >= 0.99 ? 0 : quad);

  // ---- 1. Sprawling velvety multi-colony moss mat with scalloped growth rim and organic patchy erosion.
  fx.shape(creepingMoss, {
    name: 'mossMat',
    space: 'ground',
    at: 0,
    dur: END,
    size: matSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.30 : 0,
    alpha: 1,
    p: {
      mode: 0,
      spread: spreadCurve,
      wither: witherCurve,
      lobes: fx.p.lobes,
      density: fx.p.density,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Raised pillowy moss hummocks and pale scalloped lichen patches blooming across the mat.
  fx.shape(creepingMoss, {
    name: 'lichenCap',
    space: 'ground',
    at: 0,
    dur: END,
    size: matSize,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? 0.40 : 0,
    alpha: 1,
    p: {
      mode: 1,
      spread: spreadCurve,
      wither: witherCurve,
      lobes: fx.p.lobes,
      density: fx.p.density,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Creeping mossy rhizoid runners snaking organically from the cushions, retracting before the mat vanishes.
  if (fx.p.runners > 0) {
    const runnerCount = Math.max(1, Math.round(fx.p.runners * k));
    const runnerColor: readonly Role[] = ['secondary', 'primary', 'primary', 'accent'];
    const fadingMode = startCover > 0.65;
    for (let i = 0; i < runnerCount; i += 1) {
      const ang = (i + fx.rand.range(-0.36, 0.36)) * (TAU / runnerCount) + phase * TAU;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const pxA = -sinA;
      const pyA = cosA;
      const r0 = R * fx.rand.range(0.22, 0.42);
      const r1 = R * fx.rand.range(0.76, 0.94);
      const wigAmp = R * fx.rand.range(0.05, 0.10) * (0.65 + 0.35 * fx.p.lobes);
      const wigFreq = fx.rand.range(0.95, 1.55) * Math.PI;
      const wigSign = fx.rand.next() < 0.5 ? -1 : 1;
      const baseW = (0.11 + 0.055 * fx.p.density) * scaleR * Math.sqrt(chunk) * fx.rand.range(0.82, 1.2);

      const born = fadingMode ? 0 : 0.06 + growDur * fx.rand.range(0.1, 0.48);
      // Retract earlier than the final moss crumbs so tendrils never float alone in empty space.
      const gone = fadeStart + (END - fadeStart) * fx.rand.range(0.32, 0.62);
      const dur = Math.max(0.26, gone - born);

      const reach = (u: number): number => {
        if (fadingMode) {
          const intro = Math.min(1, u / 0.08);
          const shrivel = clamp01((u - 0.12) / 0.84);
          return (0.88 + 0.12 * ease.out(intro)) * (1 - ease.in(shrivel));
        }
        const creep = 0.5 * clamp01(u / 0.56) + 0.5 * ease.out(clamp01(u / 0.56));
        const shrivel = ease.in(clamp01((u - 0.64) / 0.34));
        return creep * (1 - shrivel);
      };

      fx.ribbon({
        name: 'runners',
        space: 'ground',
        at: born,
        dur,
        segments: 12,
        path: (s, u) => {
          const ext = reach(u);
          const dist = r0 + (r1 - r0) * s * ext;
          const bend = (Math.sin(s * wigFreq) + 0.25 * Math.sin(s * wigFreq * 2.0 + 0.9)) * wigAmp * s * ext * wigSign;
          return [cosA * dist + pxA * bend, sinA * dist + pyA * bend];
        },
        width: (u) => {
          const ext = reach(u);
          return ext < 0.07 ? 0 : baseW * (0.4 + 0.6 * ext);
        },
        taper: keys([0, 1], [0.35, 0.78], [0.76, 0.42], [1, 0]),
        color: runnerColor,
        alpha: (u) => (u <= 0 || u >= 0.98 ? 0 : 1),
        glow: soft ? 0.18 : 0,
      });
    }
  }

  // ---- 4. Short plump velvety upright moss tufts sprouting across the colonized cushions.
  if (fx.p.tufts > 0) {
    const tuftCount = Math.max(1, Math.round(fx.p.tufts * n));
    const tScale = scaleR * Math.sqrt(chunk) * (0.78 + 0.32 * fx.p.density);
    const tuftColor: readonly Role[] = ['secondary', 'primary', 'primary', 'accent'];
    const fadingMode = startCover > 0.65;
    for (let i = 0; i < tuftCount; i += 1) {
      const ang = fx.rand.angle();
      const dist = Math.sqrt(fx.rand.next()) * R * 0.66;
      const x = Math.cos(ang) * dist;
      const y = Math.sin(ang) * dist;
      const lean = fx.rand.range(-0.48, 0.48);
      const h = tScale * fx.rand.range(0.14, 0.26);
      const w = tScale * fx.rand.range(0.18, 0.30);
      const frac = dist / (R * 0.76);
      const born = fadingMode ? 0 : 0.08 + growDur * frac * 0.78;
      const gone = fadeStart + (END - fadeStart) * Math.max(0.32, 0.82 - frac * 0.44);
      const dur = Math.max(0.24, gone - born);

      const swell = (u: number): number => {
        if (fadingMode) {
          const settle = Math.min(1, u / 0.1);
          const wilt = clamp01((u - 0.14) / 0.82);
          return (0.9 + 0.1 * ease.out(settle)) * (1 - ease.in(wilt));
        }
        const rise = clamp01((u * dur) / 0.2);
        const wilt = clamp01(1 - ((1 - u) * dur) / 0.34);
        return (calm ? ease.out(rise) : ease.outBack(rise)) * (1 - ease.in(wilt));
      };

      fx.ribbon({
        name: 'tufts',
        space: 'ground',
        at: born,
        dur,
        segments: 4,
        path: (s, u) => {
          const cur = h * s * swell(u);
          return [x + cur * lean, y + cur];
        },
        width: (u) => {
          const cur = swell(u);
          return cur < 0.07 ? 0 : w * cur;
        },
        taper: keys([0, 0.85], [0.4, 1], [0.82, 0.72], [1, 0]),
        color: tuftColor,
        alpha: (u) => (u <= 0 || u >= 0.98 ? 0 : 1),
        glow: soft ? 0.18 : 0,
      });
    }
  }

  // ---- 5. Buoyant dusty moss spores and soft spore haze drifting gently upward off the creeping patch.
  if (fx.p.spores > 0) {
    const sporeCount = fx.p.spores;
    const emitAt = startCover > 0.5 ? 0.04 : Math.min(0.28, growDur * 0.24);
    const emitDur = startCover > 0.5 ? Math.min(1.42, END - emitAt - 0.78) : Math.max(0.45, Math.min(1.22, END - emitAt - 0.82));
    const sporeColor: readonly Role[] = ['accent', 'primary', 'secondary'];

    if (soft) {
      fx.sprites({
        name: 'spores',
        space: 'ground',
        at: emitAt + 0.04,
        sprite: 'puff',
        count: sporeCount * 0.45 * n,
        emit: emitDur * 0.9,
        life: [0.48, 0.78],
        from: { shape: 'disc', r: R * 0.72 },
        dir: UP,
        spread: 1.5,
        speed: [0.1, 0.3],
        gravity: -0.4,
        drag: 1.4,
        size: [0.38 * scaleR, 0.66 * scaleR],
        sizeOver: keys([0, 0.35], [0.28, 1], [0.78, 1.1], [1, 0.12]),
        rot: [0, TAU],
        spin: calm ? 0 : [-0.3, 0.3],
        wobble: calm ? undefined : { amp: 0.09, freq: 1.1 },
        color: ['primary', 'secondary', 'accent'],
        alpha: 0.24,
        alphaOver: fade(0.2, 0.45),
        glow: 0.32,
      });
    }

    fx.sprites({
      name: 'spores',
      space: 'ground',
      at: emitAt,
      sprite: 'mote',
      count: sporeCount * n,
      emit: emitDur,
      life: [0.46, 0.78],
      from: { shape: 'disc', r: R * 0.78 },
      dir: UP,
      spread: 1.35,
      speed: [0.14, 0.38],
      gravity: -0.58,
      drag: 1.2,
      size: [0.072 * scaleR, 0.124 * scaleR],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.76, 0.82], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.42),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
      color: sporeColor,
      glow: soft ? 0.68 : 0.15,
    });
  }

  // ---- 6. Soft low ground light, gentle earthy feel and organic moss creep/fade sounds.
  fx.light({
    name: 'light',
    at: 0,
    dur: END,
    color: 'primary',
    intensity: (u) => (0.28 + 0.68 * spreadCurve(u)) * (1 - witherCurve(u)),
    radius: R * 1.65 + 0.8,
  });

  if (!calm) fx.feel({ at: 0.03, shake: 0.03 });
  fx.sound('whoosh', { at: 0.02, pitch: 0.68, volume: 0.36 });
  fx.sound('sparkle', { at: startCover > 0.5 ? 0.12 : Math.min(0.95, growDur * 0.55), pitch: 0.82, volume: 0.28 });
  fx.sound('whoosh', { at: Math.min(END - 0.45, fadeStart + 0.08), pitch: 0.58, volume: 0.24 });
}

export default defineEffect({
  id: 'nature.creeping-moss',
  title: 'Creeping moss',
  category: 'nature',
  kind: 'creep',
  objects: [],
  use: 'Velvety scalloped moss and lichen colonies creep outward across stone or ground with snaking rhizoid runners, soft tufts and drifting spores, then erode into shrinking islands and fade away. Place it on the ground.',
  find: {
    en: ['creeping moss', 'grey moss', 'moss growth', 'creeping grey moss', 'lichen spread', 'moss fading away', 'overgrowth patch', 'moss colony'],
    zh: ['蔓延青苔', '灰苔生长', '苔藓扩散', '地衣蔓延', '苔藓消退', '石苔生长'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  // At radius 4.2, lobes 1.8, density 1.75, runners 16, spores 40: quad is 4.88 and runners/spores stay inside 4.8.
  extentMax: 5.0,
  elemental: true,
  params: {
    radius: {
      default: 2.6, min: 1.2, max: 4.2,
      about: 'Outer ground radius the moss colony creeps out to, in units; 2.6 is a broad mossy patch.',
    },
    lobes: {
      default: 1.0, min: 0.3, max: 1.8,
      about: 'Scalloped edge irregularity and puffy lobe roughness around the creeping moss cushions.',
    },
    density: {
      default: 1.0, min: 0.35, max: 1.75,
      about: 'Plushness and cushion coverage of the velvety moss mat, lichen cushions and tufts.',
    },
    runners: {
      default: 9, min: 0, max: 16,
      about: 'Number of creeping mossy rhizoid runners snaking outward ahead of the mat, 0 for none.',
    },
    tufts: {
      default: 14, min: 0, max: 28,
      about: 'Number of short velvety upright moss tufts sprouting from the colonized cushions, 0 for none.',
    },
    spores: {
      default: 18, min: 0, max: 40,
      about: 'Amount of buoyant dusty moss spores drifting gently upward off the patch, 0 for none.',
    },
    spreadTime: {
      default: 1.2, min: 0.35, max: 1.45,
      about: 'Seconds the creeping moss takes to spread outward before holding and fading away.',
    },
    startCover: {
      default: 0, min: 0, max: 1,
      about: 'Initial moss coverage already on the ground at start, from 0 (grows from spore seeds) to 1 (starts overgrown and fades away).',
    },
  },
  variants: {
    greyLichen: {
      about: 'Silvery-grey stone moss and ash-velvet lichen creeping slowly across weathered rock with dense cushions and drifting dusty spores.',
      colors: ['#96a19a', '#48504c', '#dde5e0'],
      params: { lobes: 1.35, density: 1.35, runners: 12, tufts: 18, spores: 24, spreadTime: 1.3 },
    },
    fadingAway: {
      about: 'Overgrown creeping grey-sage moss crumbling into shrinking islands, retracting its runners and shedding dry spores as it fades away.',
      colors: ['#8b968a', '#444c47', '#cfd8ce'],
      params: { startCover: 1, lobes: 1.4, density: 0.95, runners: 7, tufts: 10, spores: 30 },
    },
    woodlandEmerald: {
      about: 'Lush forest-green pillow moss creeping briskly over damp ground with tall velvety tufts and bright chartreuse growing rims.',
      colors: ['#3ea654', '#1b4f2b', '#b8f078'],
      params: { radius: 3.1, density: 1.5, runners: 12, tufts: 24, spreadTime: 0.75 },
    },
    blightMould: {
      about: 'Fast-creeping pale-lime cave mildew with long snaking runners, thick rising spore haze and no upright tufts.',
      colors: ['#9ed64b', '#384c27', '#eaf7a6'],
      params: { lobes: 1.65, runners: 15, tufts: 0, spores: 38, spreadTime: 0.5 },
      parts: { tufts: { off: true } },
      pitch: 0.85,
    },
    stonePatch: {
      about: 'Compact patch of pale slate-grey wall moss creeping gently in a small cluster with short cushions and no runners.',
      colors: ['#879fa8', '#40525c', '#d6e7ed'],
      params: { radius: 1.5, density: 1.15, runners: 0, tufts: 10, spores: 8 },
      parts: { runners: { off: true } },
      volume: 0.7,
    },
    coralTips: {
      about: 'Low spreading sage-green moss groundcover with vivid coral-pink upright tips budding out along its growing edge.',
      colors: ['#3a7550', '#143327', '#ffc2a8'],
      params: { radius: 4.0, lobes: 1.6, density: 1.35, runners: 12, tufts: 28, spores: 14, spreadTime: 1.4 },
      parts: {
        lichenCap: { colors: ['#ff7a5e', '#9e3533', '#ff9e7e'], glow: 1.3 },
        tufts: { colors: ['#ff4a3d', '#ff7a52', '#fff4e8'], size: 1.9, glow: 1.7 },
        runners: { colors: ['#ff6a52', '#ff8a6b', '#ffe0cc'], size: 1.6, glow: 1.2 },
      },
    },
    duneScrub: {
      about: 'Dry sun-bleached scrub patches creeping in loose clumps across bare pale sand, with tall wiry olive tufts, woody trailing runners and drifting dust.',
      colors: ['#c2b26b', '#7a6936', '#f6e9bd'],
      params: { radius: 3.6, lobes: 1.75, density: 0.65, runners: 8, tufts: 28, spores: 16, spreadTime: 1.4 },
      parts: {
        lichenCap: { colors: ['#e8d8a8', '#b09a60', '#fbf2d8'], glow: 0.6 },
        tufts: { colors: ['#6f7a34', '#3d3c1c', '#f0dd8a'], size: 2.5, glow: 0.4 },
        runners: { colors: ['#a88a52', '#6f532b', '#ead49a'], size: 1.2, glow: 0.4 },
      },
    },
    darkBiofilm: {
      about: 'Thin dark teal-black microbial biofilm creeping flat across sand in irregular lobed patches with sparse drifting motes and no upright tufts or runners.',
      colors: ['#103029', '#030c0a', '#357a6c'],
      params: { radius: 3.3, lobes: 1.8, density: 0.35, runners: 0, tufts: 0, spores: 10, spreadTime: 1.45 },
      parts: {
        lichenCap: { off: true },
        runners: { off: true },
        tufts: { off: true },
        spores: { colors: ['#24574b', '#3f7d6e', '#69a896'], size: 0.6, glow: 0.3 },
      },
      glow: 0.35,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
