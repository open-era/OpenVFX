import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { whiffArc } from '../../shapes/whiff.ts';

type Params = 'slide' | 'size' | 'duck' | 'tilt' | 'streak' | 'slip' | 'wisps' | 'puffs';

const DUR = 0.6;
const LEFT = Math.PI;

/** Shared builder for normal and reduced-motion plays. `calm` shortens the skid and removes the dip and tip. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const slide = fx.p.slide * (calm ? 0.32 : 1);
  const size = fx.p.size;
  const duck = calm ? 0 : fx.p.duck;
  const tilt = calm ? 0 : fx.p.tilt;
  const streak = fx.p.streak;
  const slip = fx.p.slip;

  // Small per-play variation so repeated misses never stack identically.
  const yBias = (fx.rand.next() - 0.5) * 0.14;
  const tiltJitter = calm ? 0 : (fx.rand.next() - 0.5) * 0.05;
  const x0 = calm ? 0.15 : 0.42;
  const y0 = 0.08 + yBias;

  // Skid progress along -x: snaps sideways immediately, then coasts gently to a stop.
  const skid = (u: number): number => 0.42 * ease.outExpo(u) + 0.58 * ease.outCubic(u);
  const wordX = (u: number): number => x0 - slide * skid(u);
  const wordY = (u: number): number => y0 - duck * Math.sin(Math.min(1, u * 1.12) * Math.PI * 0.85);

  // Word colour: muted light role by default so it reads as airy and non-damaging; takes the game's colour when recoloured.
  const wordColor: Role = fx.recoloured('word') ? 'primary' : 'light';

  // ---- 1. Aerodynamic glancing slip arcs where the attack passed empty air ----
  if (slip > 0) {
    const arcSize = (0.78 + 0.18 * size) * slip * k;
    const w0 = flat ? 0.24 : 0.19;
    fx.shape(whiffArc, {
      name: 'slip', dur: 0.34,
      pos: (u) => [x0 + 0.44 - (calm ? 0.1 : 0.34) * ease.outCubic(u), y0 - duck * 0.2 * ease.out(u)],
      size: [arcSize * (calm ? 0.85 : 1), arcSize * 0.68],
      color: 'secondary', color2: 'accent', color3: 'primary',
      alpha: flat ? 1 : fade(0.05, 0.45),
      glow: flat ? 0 : 0.75,
      p: {
        radius: ramp(0.46, 0.86, ease.outCubic),
        // On flat themes cut cleanly before the arc thins into spindly ink hairlines.
        width: flat ? keys([0, w0], [0.46, w0 * 0.84], [0.76, w0 * 0.5], [0.761, 0]) : ramp(w0, 0.02, ease.out),
        span: ramp(0.96, 0.7, ease.out),
        shift: 0.24,
        echo: 1,
      },
    });
  }

  // ---- 2. Crisp horizontal whoosh streaks trailing behind the word along -x ----
  const streakLen = Math.max(0.78, slide * 1.04 + 0.4);
  const streakHead = ramp(0, 1, ease.outExpo);
  const streakTail = keys([0, 0], [0.2, 0], [0.9, 1]);
  const mainW = (flat ? 0.21 : 0.18) * streak * Math.sqrt(size);
  const echoW = (flat ? 0.16 : 0.135) * streak * Math.sqrt(size);
  const accentW = (flat ? 0.14 : 0.12) * streak * Math.sqrt(size);
  const mainWidth = keys([0, mainW * 0.75], [0.22, mainW], [0.64, mainW * 0.68], [0.9, 0]);
  const echoWidth = keys([0, echoW * 0.75], [0.24, echoW], [0.64, echoW * 0.62], [0.9, 0]);
  const accentWidth = keys([0, accentW * 0.72], [0.26, accentW], [0.64, accentW * 0.6], [0.9, 0]);

  fx.ribbon({
    name: 'whoosh', dur: 0.42,
    path: (s, u) => {
      const px = x0 + 0.52 - s * streakLen - 0.14 * ease.out(u);
      const py = y0 + 0.21 * size - duck * 0.72 * Math.sin(s * Math.PI * 0.8);
      return [px, py];
    },
    head: streakHead, tail: streakTail, width: mainWidth,
    taper: (s) => 0.18 + 0.82 * Math.sin(s * Math.PI),
    color: soft ? ['secondary', 'primary', 'core'] : 'primary',
    alpha: flat ? 1 : fall(0.58, ease.out),
    glow: flat ? 0 : 0.75,
    segments: 20,
  });

  fx.ribbon({
    name: 'whoosh', at: 0.02, dur: 0.38,
    path: (s, u) => {
      const px = x0 + 0.44 - s * (streakLen * 0.88) - 0.12 * ease.out(u);
      const py = y0 - 0.22 * size - duck * 0.82 * Math.sin(s * Math.PI * 0.75);
      return [px, py];
    },
    head: streakHead, tail: keys([0, 0], [0.22, 0], [0.9, 1]), width: echoWidth,
    taper: (s) => 0.18 + 0.82 * Math.sin(s * Math.PI),
    color: 'secondary',
    alpha: flat ? 1 : fall(0.55, ease.out),
    glow: flat ? 0 : 0.65,
    segments: 18,
  });

  fx.ribbon({
    name: 'whoosh', at: 0.03, dur: 0.36,
    path: (s, u) => {
      const px = x0 + 0.58 - s * (streakLen * 0.76) - 0.14 * ease.out(u);
      const py = y0 + 0.02 * size - duck * 0.65 * Math.sin(s * Math.PI * 0.7);
      return [px, py];
    },
    head: streakHead, tail: keys([0, 0], [0.24, 0], [0.9, 1]), width: accentWidth,
    taper: (s) => 0.2 + 0.8 * Math.sin(s * Math.PI),
    color: 'accent',
    alpha: flat ? 1 : fall(0.55, ease.out),
    glow: flat ? 0 : 0.7,
    segments: 16,
  });

  // ---- 3. Air wisps flicked sideways along the skid (buoyant negative gravity) ----
  if (fx.p.wisps >= 1) {
    const stretch = pixel ? 1 : flat ? 1.8 : 3.5;
    const wispSize = flat
      ? keys([0, 0.55], [0.2, 1], [0.68, 0.55], [0.681, 0])
      : keys([0, 0.4], [0.16, 1], [1, 0]);
    fx.sprites({
      name: 'wisps', sprite: 'spark',
      count: fx.p.wisps * fx.intensity, emit: 0.08,
      life: flat ? [0.18, 0.28] : [0.2, 0.34],
      from: { shape: 'line', from: [x0 + 0.38, y0 + 0.14], to: [x0 - slide * 0.35, y0 - duck * 0.35] },
      dir: LEFT, spread: calm ? 0.24 : 0.5,
      speed: calm ? [0.6, 1.3] : [1.8 + slide * 0.4, 3.3 + slide * 0.55],
      drag: 5.2, gravity: -1.8,
      size: pixel ? [0.055, 0.08] : [0.06, 0.095],
      aspect: [stretch * 0.8, stretch * 1.2],
      sizeOver: wispSize,
      alphaOver: flat ? fade(0, 0) : fall(0.35),
      color: ['accent', 'secondary'],
      glow: flat ? 0 : 0.85,
    });
  }

  // ---- 4. Light skid specks settling off as the word slows (positive gravity) ----
  if (fx.p.puffs >= 1) {
    const puffSize = flat
      ? keys([0, 0.5], [0.2, 1], [0.7, 0.52], [0.701, 0])
      : keys([0, 0.35], [0.2, 1], [0.72, 0.75], [1, 0]);
    fx.sprites({
      name: 'puffs', sprite: 'mote', at: 0.04,
      count: fx.p.puffs * fx.intensity, emit: flat ? 0.08 : 0.12,
      life: flat ? [0.18, 0.26] : [0.22, 0.34],
      from: { shape: 'box', w: Math.max(0.45, slide * 0.5), h: 0.32, at: [x0 - slide * 0.48, y0 - duck * 0.45] },
      dir: LEFT - 0.16, spread: 0.72,
      speed: calm ? [0.4, 0.9] : [0.9, 2.0],
      drag: 4, gravity: 2.2,
      size: pixel ? [0.06, 0.085] : [0.07, 0.11],
      sizeOver: puffSize,
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.42),
      color: ['primary', 'accent'],
      glow: flat ? 0 : 0.65,
    });
  }

  // ---- 5. The word itself: appears beside target, skids along -x, slows, tips slightly and fades by 0.6 s ----
  const baseH = 0.56 * size * Math.pow(fx.intensity, 0.2);
  const pop = keys([0, 0.74], [0.12, 1.05], [0.24, 1], [1, 0.94]);
  const shrink = (u: number): number => Math.max(0, 1 - Math.max(0, u - 0.66) / 0.3);
  const least = pixel ? 0.32 : 0.21;
  const textSize = (u: number): number => {
    const s = baseH * pop(u);
    if (!flat) return s;
    const shrunk = s * shrink(u);
    return shrunk < s && shrunk < Math.max(least, 0.55 * s) ? 0 : shrunk;
  };

  fx.text({
    name: 'word', dur: 0.58,
    text: fx.label || 'MISS',
    pos: (u) => [wordX(u), wordY(u)],
    size: textSize,
    rot: (u) => (tilt + tiltJitter) * ease.outCubic(u),
    color: wordColor,
    alpha: flat ? 1 : fade(0.06, 0.36),
  });

  // Gentle breath of light at the miss point; no camera shake since nothing landed.
  fx.light({
    name: 'light', dur: 0.24, pos: [x0 - slide * 0.25, y0], color: 'primary',
    intensity: fall(0, ease.out), radius: 2.2,
  });

  fx.sound('whoosh', { pitch: 1.35, volume: 0.55 });
}

export default defineEffect({
  id: 'text.miss-word',
  title: 'Miss',
  category: 'text',
  kind: 'glyph',
  objects: [],
  use: 'An attack misses, whiffs or is dodged: play it beside the target and pass MISS, DODGE or IMMUNE as text.',
  find: {
    en: ['miss', 'dodge', 'evade', 'immune', 'whiff', 'miss text', 'combat text', 'floating text', 'glancing'],
    zh: ['未命中', '闪避', '免疫', '落空', '战斗飘字', 'MISS提示'],
  },
  events: ['hit.miss'],
  timing: 'once',
  duration: DUR,
  extent: 1.55,
  center: [-0.25, 0],
  // At slide 2.8, size 1.8, slip 1.5, streak 2 together: the skidding word and wisps reach about 2.5 units from center.
  extentMax: 3,
  needs: ['text'],
  params: {
    slide: { default: 1.45, min: 0.45, max: 2.8, about: 'How far the word skids sideways along -x, in units.' },
    size: { default: 1, min: 0.55, max: 1.8, about: 'Size of the word; 1 is small and light, 1.8 is bold and prominent.' },
    duck: { default: 0.2, min: 0, max: 0.55, about: 'How far the word dips downward as it ducks sideways, in units; 0 slides straight across.' },
    tilt: { default: 0.16, min: -0.35, max: 0.45, about: 'Angle in radians the word tips to as it slows at the end of the skid; negative tips the other way.' },
    streak: { default: 1, min: 0.4, max: 2, about: 'Thickness of the horizontal whoosh streaks trailing behind the word.' },
    slip: { default: 0.85, min: 0, max: 1.5, about: 'Size of the glancing air arcs where the attack missed; 0 for none.' },
    wisps: { default: 8, min: 0, max: 20, about: 'How many short air wisps flick sideways along the skid; 0 for none.' },
    puffs: { default: 6, min: 0, max: 16, about: 'How many light skid specks settle off as the word slows; 0 for none.' },
  },
  variants: {
    dodge: {
      about: 'A nimble sidestep dodge: longer sideways slide, deeper duck, cool cyan-blue streaks and extra air wisps.',
      colors: ['#4be8ff', '#2a7bff', '#b8f7ff'],
      params: { slide: 2.1, duck: 0.36, tilt: 0.24, wisps: 14, slip: 1.15 },
    },
    immune: {
      about: 'A flat shrug-off for immune targets: short, upright golden-violet glance with wide air arcs and no skid specks.',
      colors: ['#ffe066', '#b87cff', '#ffffff'],
      speed: 0.85,
      params: { slide: 0.65, duck: 0.04, tilt: 0.02, size: 1.25, slip: 1.4, puffs: 0 },
    },
    grazed: {
      about: 'A razor-close graze: fast, tight horizontal snap with sharp warm streaks and a brisk wind flick.',
      colors: ['#ff9f43', '#ff5e7e', '#ffe6b3'],
      speed: 1.35,
      params: { slide: 1.85, duck: 0.08, tilt: -0.22, streak: 1.6, wisps: 12 },
    },
    faint: {
      about: 'A quiet, understated mist-slate miss for rapid multi-hit attacks: compact skid, soft streaks and no air arcs or specks.',
      colors: ['#9fb8d4', '#6d87a8', '#cde0f5'],
      speed: 1.15,
      volume: 0.5,
      params: { slide: 0.8, size: 0.86, streak: 0.82, slip: 0, wisps: 5, puffs: 0 },
    },
    evade: {
      about: 'A stylish shadowy evade: violet skid specks, sweeping air arcs and a slow-motion sideways drift.',
      colors: ['#b084ff', '#5b38c9', '#7ef2ff'],
      speed: 0.75,
      params: { slide: 2.2, duck: 0.32, streak: 1.4, puffs: 14, wisps: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
