import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { mudPit } from '../../shapes/earth-mud-crack-stops-at-pit.ts';

type Param = 'length' | 'pitRadius' | 'width' | 'jagged' | 'forks' | 'travel' | 'rim' | 'crumbs' | 'dust';

const UP = Math.PI / 2;
const DURATION = 1.8;
const CRACK_AT = 0.03;
const RETRACT_START = 1.08;
const RETRACT_END = 1.55;
const PIT_DUR = 1.6;
const SEGMENTS = 11;
const MOUTH = 0.5;

/** Full and reduced-motion builds share one builder; `calm` slows the debris and stills the rim. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { length, pitRadius, width, jagged, forks, travel, rim, crumbs, dust } = fx.p;

  const pitR = pitRadius * k;
  const quadR = pitR / MOUTH;
  const tipR = pitR * 1.08;
  const startX = -(tipR + length * k);
  const hitTime = CRACK_AT + travel;

  // The mud pit sits at the origin; the raised bank catches light and jolts when the seam arrives.
  const pitSize = keys([0, 1], [0.68, 1], [0.86, 0.62], [1, 0]);
  const wobAt = hitTime / PIT_DUR;
  fx.shape(mudPit, {
    name: 'pit', space: 'ground', at: 0, dur: PIT_DUR,
    size: (u) => quadR * pitSize(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      mouth: MOUTH,
      rim,
      gnarl: 0.8 + 0.3 * jagged,
      wob: calm ? 0 : keys([0, 0], [wobAt - 0.015, 0], [wobAt + 0.05, 1], [wobAt + 0.24, 0], [1, 0]),
    },
  });

  // Jagged main seam: irregular angular kinks from its start toward the pit lip, ending on the rim.
  const amp = 0.12 * length * k * jagged;
  const lean = fx.rand.sign();
  const tx: number[] = [0];
  {
    const raw: number[] = [];
    let total = 0;
    for (let i = 1; i < SEGMENTS; i++) {
      const w = fx.rand.range(0.4, 1.7);
      raw.push(w);
      total += w;
    }
    let acc = 0;
    for (const w of raw) {
      acc += w;
      tx.push(acc / total);
    }
    tx.push(1);
  }
  const knots: Vec2[] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = tx[i]!;
    const x = startX + length * k * t;
    let y = 0;
    if (i > 0 && i < SEGMENTS) {
      const env = Math.pow(Math.sin(Math.PI * t), 0.38);
      const alt = (i % 2 === 0 ? 1 : -1) * lean;
      y = alt * env * amp * fx.rand.range(0.25, 1.05);
    }
    knots.push([x, y]);
  }

  const mainPath = (t: number): Vec2 => {
    const u = clamp01(t) * SEGMENTS;
    const i = Math.max(0, Math.min(SEGMENTS - 1, Math.floor(u)));
    const a = knots[i]!;
    const b = knots[i + 1]!;
    const f = u - i;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };

  const addSplit = (points: readonly Vec2[], at: number, grow: number, weight: number): void => {
    const n = points.length - 1;
    const dur = RETRACT_END - at;
    const uHit = clamp01(grow / dur);
    const uRet = clamp01((RETRACT_START - at) / dur);
    const path = (s: number, _u: number): Vec2 => {
      const i = Math.max(0, Math.min(n - 1, Math.floor(s * n)));
      const a = points[i]!;
      const b = points[i + 1]!;
      const f = s * n - i;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };
    const head = (u: number) => clamp01(u / Math.max(0.02, uHit));
    const tail = keys([0, 0], [uRet, 0], [1, 1]);
    const open = (u: number) => width * k * weight * ease.outCubic(clamp01(u / Math.max(0.03, uHit * 0.55)));
    const profile = (s: number): number => {
      const q = clamp01(s);
      const base = Math.pow(1 - q, weight < 1 ? 0.5 : 0.45) * Math.min(1, q * 7);
      const rise = weight < 1 ? 1 : 0.86 + 0.14 * Math.min(1, q * 4);
      return base * rise * (0.84 + 0.26 * Math.sin(17 * q + 1) * Math.sin(7 * q + 2));
    };
    const line = { path, head, tail, taper: profile, segments: n * 3, glow: 0, space: 'ground' as const };
    fx.ribbon({ ...line, name: 'crack', at, dur, width: (u) => 2.35 * open(u), color: 'accent' });
    fx.ribbon({ ...line, name: 'crack', at, dur, width: (u) => 1.75 * open(u), color: 'primary' });
    fx.ribbon({ ...line, name: 'crack', at, dur, width: (u) => 1.05 * open(u), color: 'secondary' });
  };

  addSplit(knots, CRACK_AT, travel, 1);

  // Side branches split off the seam as the tip passes; any that reach the pit stop dead at its rim.
  const count = Math.round(forks);
  for (let i = 0; i < count; i++) {
    const j = Math.round(2 + ((i + 0.5) * (SEGMENTS - 5)) / count);
    const [bx, by] = knots[j]!;
    const side = (i % 2 === 0 ? 1 : -1) * lean * fx.rand.sign();
    const heading = side * fx.rand.range(0.72, 1.25);
    const flen = length * k * fx.rand.range(0.2, 0.34) * (1.05 - 0.35 * (j / SEGMENTS));
    const dx = Math.cos(heading);
    const dy = Math.sin(heading);
    const pts: Vec2[] = [];
    const steps = 4;
    let stopped = false;
    let last: Vec2 = [bx, by];
    for (let h = 0; h <= steps; h++) {
      if (!stopped) {
        const t = h / steps;
        let px = bx + dx * flen * t;
        let py = by + dy * flen * t;
        if (h > 0 && h < steps) {
          const kink = (h % 2 === 0 ? 1 : -1) * fx.rand.range(0.05, 0.12) * flen;
          px += -dy * kink;
          py += dx * kink;
        }
        const dist = Math.hypot(px, py);
        if (dist < tipR) {
          const scale = tipR / Math.max(dist, 1e-4);
          last = [px * scale, py * scale];
          stopped = true;
        } else {
          last = [px, py];
        }
      }
      pts.push(last);
    }
    const at = CRACK_AT + travel * (j / SEGMENTS);
    addSplit(pts, at, 0.26, 0.68);
  }

  // Dust puffs peel off the tearing seam as the tip passes, then a puff bursts at the rim on the halt.
  if (dust > 0) {
    const total = Math.max(1, Math.round(dust));
    const steps = Math.min(6, total);
    for (let i = 0; i < steps; i++) {
      const a = mainPath(0.04 + (0.9 * i) / steps);
      const b = mainPath(0.04 + (0.9 * (i + 1)) / steps);
      const cx = (a[0] + b[0]) * 0.5;
      const cy = (a[1] + b[1]) * 0.5;
      const segW = Math.max(0.08, Math.abs(b[0] - a[0]));
      const n = (Math.round((total * (i + 1)) / steps) - Math.round((total * i) / steps)) * fx.intensity;
      fx.sprites({
        name: 'dust', sprite: 'puff', at: CRACK_AT + (travel * i) / steps, emit: travel / steps,
        count: Math.max(1, Math.round(n)), life: [0.5, 0.86],
        from: { shape: 'box', w: segW, h: 0.12, at: [cx, cy] },
        dir: UP, spread: 1.7, speed: calm ? [0.35, 0.85] : [0.7, 1.5], gravity: -0.9, drag: 1.7,
        size: [0.085 * k, 0.175 * k], sizeOver: keys([0, 0.2], [0.18, 1], [0.72, 1.12], [0.95, 0], [1, 0]),
        alphaOver: fall(0.1), rot: [-3.14, 3.14], spin: calm ? [-0.4, 0.4] : [-1.4, 1.4],
        color: ['primary', 'secondary'], glow: 0.04,
      });
    }
    fx.sprites({
      name: 'dust', sprite: 'puff', at: hitTime, count: Math.max(1, Math.round(dust * 0.35 * fx.intensity)),
      life: [0.42, 0.68], from: { shape: 'disc', r: pitR * 0.24, at: [-tipR - pitR * 0.18, 0] },
      dir: UP, spread: 2.1, speed: calm ? [0.4, 0.9] : [0.8, 1.9], gravity: -0.7, drag: 1.8,
      size: [0.1 * k, 0.2 * k], sizeOver: keys([0, 0.22], [0.18, 1], [0.72, 1.12], [0.95, 0], [1, 0]),
      alphaOver: fall(0.08), rot: [-3.14, 3.14], spin: calm ? [-0.4, 0.4] : [-1.6, 1.6],
      color: ['primary', 'secondary'], glow: 0.04,
    });
  }

  // Mud clods kicked up from the lip the moment the crack stops at the pit.
  if (crumbs > 0) {
    fx.sprites({
      name: 'crumbs', sprite: 'shard', at: hitTime, count: Math.max(1, Math.round(crumbs * fx.intensity)),
      life: [0.32, 0.58], from: { shape: 'disc', r: pitR * 0.14, at: [-tipR, 0] },
      speed: [1.1 * k, 2.7 * k], gravity: calm ? 4.5 : 6.5, drag: 0.5,
      size: [0.065 * k, 0.125 * k], aspect: [1.05, 1.45], rot: [-3.14, 3.14], spin: calm ? [-2, 2] : [-8, 8],
      sizeOver: fall(0.4), alphaOver: fall(0.05), color: ['core', 'primary', 'secondary'], glow: 0.08,
    });
  }

  fx.feel({ at: hitTime, shake: 0.24, hitstop: 24, zoom: 0.02 });
  fx.sound('hit', { at: CRACK_AT, volume: 0.32, pitch: 0.72 });
  fx.sound('heavy', { at: hitTime, volume: 0.6, pitch: 0.6 });
  fx.sound('splash', { at: hitTime + 0.03, volume: 0.24, pitch: 0.78 });
}

export default defineEffect({
  id: 'earth.mud-crack-stops-at-pit',
  title: 'Mud crack stops at pit',
  category: 'earth',
  use: 'Place at a mud pit where a heavy blow or earth spell sends a cracking seam racing across the dry ground until it halts at the pit lip.',
  find: {
    en: ['mud crack stops at pit', 'ground crack halts at pit', 'fissure reaching a sinkhole', 'crack stopping at hole rim', 'dry mud splitting to a pit', 'earth split hitting a hole'],
    zh: ['泥裂纹停在坑边', '地裂止于泥坑', '裂缝到坑口停住', '泥坑旁的地裂', '裂纹在坑沿停住'],
  },
  events: ['spell.cast', 'attack.heavy', 'break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  extentMax: 2.75,
  center: [-0.85, 0],
  elemental: true,
  kind: 'branch',
  objects: ['pit'],
  params: {
    length: { default: 1.9, min: 1.2, max: 2.5, about: 'How far the crack runs from its start to the lip of the pit, in units.' },
    pitRadius: { default: 0.5, min: 0.34, max: 0.72, about: 'Radius of the open mud pit, in units.' },
    width: { default: 0.115, min: 0.07, max: 0.18, about: 'Width of the crack opening at its widest point, in units.' },
    jagged: { default: 1, min: 0.3, max: 1.6, about: 'How sharply the seam zigzags and how uneven the pit rim is.' },
    forks: { default: 3, min: 0, max: 5, about: 'Side branches splitting off the seam, 0 for none.' },
    travel: { default: 0.55, min: 0.28, max: 0.85, about: 'Seconds the crack takes to race from its start to the pit lip.' },
    rim: { default: 0.24, min: 0.12, max: 0.3, about: 'Width of the raised mud bank around the pit, relative to the pit radius.' },
    crumbs: { default: 12, min: 0, max: 24, about: 'Mud clods kicked up when the crack hits the rim, 0 for none.' },
    dust: { default: 10, min: 0, max: 20, about: 'Dust puffs rising along the seam and at the rim, 0 for none.' },
  },
  variants: {
    deepMire: {
      about: 'A wide slow pit swallows the end of a thick heavy crack with a clod-laden halt.',
      colors: ['#9c7044', '#3d2616', '#d8b076', '#fff0c8'],
      params: { pitRadius: 0.7, length: 1.45, width: 0.15, travel: 0.82, crumbs: 20, dust: 16, forks: 2, jagged: 0.8, rim: 0.3 },
    },
    hairline: {
      about: 'A thin pale crack races fast into a small tight pit with many fine forks and few clods.',
      colors: ['#c9a878', '#5b4027', '#ffe6b8', '#fff8e8'],
      params: { pitRadius: 0.36, length: 2.2, width: 0.073, travel: 0.3, forks: 5, jagged: 1.45, crumbs: 4, dust: 6, rim: 0.14 },
    },
    blackTar: {
      about: 'Black glossy tar fills a slow dark pit while a thick seam creeps across and stops at its edge.',
      colors: ['#4a4558', '#17131f', '#8d86a8', '#e8e2f5'],
      params: { width: 0.14, travel: 0.68, pitRadius: 0.58, jagged: 0.65, forks: 3, crumbs: 5, dust: 4, rim: 0.2, length: 1.65 },
    },
    wideSplit: {
      about: 'A broad chasm-like crack tears quickly through ochre clay and throws a big spray of clods at the rim.',
      colors: ['#d19a4f', '#5a3418', '#ffd98a', '#fff4d6'],
      params: { width: 0.17, jagged: 1.55, forks: 4, travel: 0.4, pitRadius: 0.62, rim: 0.29, crumbs: 24, dust: 18, length: 2.0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
