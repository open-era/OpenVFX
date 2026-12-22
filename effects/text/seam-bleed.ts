import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { paperSlab, seamBleed } from '../../shapes/seam-bleed.ts';

type Knob = 'spread' | 'wick' | 'ragged' | 'bleedTime' | 'hold' | 'beads' | 'beadSize' | 'letterSize' | 'scale';

// The collage is a small upright wall standing on the floor: x is right, y is up, z is toward the viewer.
// Its slabs are real extruded sheets with thickness in depth; the ink and lettering sit at different depths in front.
const SEAM_Y = 1.18;
const PAPER_W = 1.75;
const TOP = 2.46;
const BOT = 0.03;
const Z_UP = 0.085;
const Z_PATCH = 0.2;
const Z_SEEP = 0.105;
const Z_ECHO = 0.13;
const Z_LETTER = 0.155;
const PATCH_CX = -1.06;
const PATCH_CY = 2.02;

/** The torn seam line of the collage, shared by the paper edges and the ink shader. */
const seamY = (x: number): number => SEAM_Y + 0.085 * Math.sin(x * 1.25 + 0.35) + 0.035 * Math.sin(x * 3.1 + 1.4);

/** Bounding quads of the flat paper fallbacks, in effect units at scale 1, relative to each slab's centre. */
const SEAM_BASE_UP = SEAM_Y + 0.05;
const SEAM_BASE_LOW = SEAM_Y - 0.055;
const UP_LOW = SEAM_Y - 0.16;
const UP_HIGH = TOP + 0.03;
const UP_CY = (UP_LOW + UP_HIGH) / 2;
const UP_HH = (UP_HIGH - UP_LOW) / 2;
const LOW_LOW = BOT - 0.04;
const LOW_HIGH = SEAM_Y + 0.17;
const LOW_CY = (LOW_LOW + LOW_HIGH) / 2;
const LOW_HH = (LOW_HIGH - LOW_LOW) / 2;
// The GLSL in shapes/seam-bleed.ts uses sin(uv.x * 2.1875 + 0.35) and sin(uv.x * 5.425 + 1.4): the seam phases
// across a quad of half-width PAPER_W (1.25 * 1.75 and 3.1 * 1.75).
const UP_SEAM = { seamV: (SEAM_BASE_UP - UP_CY) / UP_HH, waveA: 0.085 / UP_HH, waveB: 0.035 / UP_HH };
const LOW_SEAM = { seamV: (SEAM_BASE_LOW - LOW_CY) / LOW_HH, waveA: 0.085 / LOW_HH, waveB: 0.035 / LOW_HH };

type Solid = { kind: 'custom'; positions: number[]; indices: number[] };
type Pt = [number, number];

/** Deterministic hash for the torn edge coordinates, so the geometry arrays are fixed module constants. */
function hash1(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A closed prism from a simple outline in right/height, thick along depth (away from the viewer). */
function prismSolid(outline: readonly Pt[], depth: number): Solid {
  const p = outline.map(([x, y]): Pt => [x, y]);
  let area = 0;
  for (let i = 0; i < p.length; i += 1) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  if (area < 0) p.reverse();
  // Ear clipping for the two caps.
  const cross = (a: Pt, b: Pt, c: Pt): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const tris: [number, number, number][] = [];
  const live = p.map((_, i) => i);
  const clipOnce = (): boolean => {
    let clipped = false;
    for (let i = 0; i < live.length && !clipped; i += 1) {
      const ia = live[(i + live.length - 1) % live.length]!;
      const ib = live[i]!;
      const ic = live[(i + 1) % live.length]!;
      const a = p[ia]!;
      const b = p[ib]!;
      const c = p[ic]!;
      if (cross(a, b, c) > 1e-9) {
        let inside = false;
        for (let j = 0; j < live.length && !inside; j += 1) {
          const q = live[j]!;
          if (q !== ia && q !== ib && q !== ic) {
            const m = p[q]!;
            if (cross(a, b, m) >= -1e-9 && cross(b, c, m) >= -1e-9 && cross(c, a, m) >= -1e-9) inside = true;
          }
        }
        if (!inside) {
          tris.push([ia, ib, ic]);
          live.splice(i, 1);
          clipped = true;
        }
      }
    }
    return clipped;
  };
  let guard = 0;
  let stuck = false;
  while (live.length > 3 && guard < 400 && !stuck) {
    guard += 1;
    if (!clipOnce()) stuck = true;
  }
  if (live.length === 3) tris.push([live[0]!, live[1]!, live[2]!]);
  const positions: number[] = [];
  const indices: number[] = [];
  const halfDepth = depth / 2;
  const push = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const front = p.map(([x, z]) => push(x, -halfDepth, z));
  const back = p.map(([x, z]) => push(x, halfDepth, z));
  for (const [a, b, c] of tris) {
    indices.push(front[a]!, front[b]!, front[c]!);
    indices.push(back[c]!, back[b]!, back[a]!);
  }
  const n = p.length;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(front[j]!, front[i]!, back[i]!);
    indices.push(front[j]!, back[i]!, back[j]!);
  }
  return { kind: 'custom', positions, indices };
}

/** Torn outline of the upper or lower collage sheet, in right/height. */
function sheetOutline(top: boolean): Pt[] {
  const W = PAPER_W;
  const ns = 15;
  const seamPts: Pt[] = [];
  for (let i = 0; i < ns; i += 1) {
    const x = -W + (2 * W * i) / (ns - 1);
    const rag = (hash1(i * 3.1 + 17.3) - 0.5) * 0.085 + (hash1(i * 5.7 + 3.1) - 0.5) * 0.045;
    seamPts.push([x * 0.995, seamY(x) + (top ? 0.05 : -0.055) + rag]);
  }
  const pts: Pt[] = [];
  const ne = 4;
  const nt = 5;
  const outer = top ? TOP : BOT;
  if (top) {
    for (const q of seamPts) pts.push(q);
    const yR = seamPts[ns - 1]![1];
    const yCutR = UP_CY + 0.62 * UP_HH;
    for (let i = 1; i < ne; i += 1) {
      const t = i / ne;
      pts.push([W + (hash1(i * 2.3 + 5) - 0.5) * 0.03, yR + (yCutR - yR) * t]);
    }
    // Torn-off top-right corner: a ragged diagonal cut from the right edge to the top edge.
    for (let i = 1; i <= 3; i += 1) {
      const t = i / 4;
      pts.push([W - 0.38 * W * t + (hash1(i * 5.3 + 2) - 0.5) * 0.05, yCutR + (outer - yCutR) * t]);
    }
    for (let i = 0; i <= nt; i += 1) {
      const t = i / nt;
      pts.push([0.62 * W - (0.62 * W + W) * t, outer + (hash1(i * 4.1 + 9) - 0.5) * 0.035]);
    }
    const yL = seamPts[0]![1];
    for (let i = 1; i < ne; i += 1) {
      const t = i / ne;
      pts.push([-W + (hash1(i * 6.7 + 1) - 0.5) * 0.03, outer - (outer - yL) * t]);
    }
  } else {
    const yCutL = LOW_CY - 0.62 * LOW_HH;
    // Torn-off bottom-left corner: a ragged diagonal cut from the bottom edge to the left edge.
    for (let i = 0; i < 3; i += 1) {
      const t = i / 4;
      pts.push([-0.62 * W - 0.38 * W * t + (hash1(i * 5.3 + 12) - 0.5) * 0.05, outer + (yCutL - outer) * t]);
    }
    for (let i = 1; i <= 2; i += 1) {
      const t = i / 3;
      pts.push([-W + (hash1(i * 6.7 + 1) - 0.5) * 0.03, yCutL - (yCutL - outer) * t]);
    }
    for (let i = 0; i <= nt; i += 1) {
      const t = i / nt;
      pts.push([-0.62 * W + 1.62 * W * t, outer + (hash1(i * 4.1 + 9) - 0.5) * 0.035]);
    }
    const yR = seamPts[ns - 1]![1];
    for (let i = 1; i < ne; i += 1) {
      const t = i / ne;
      pts.push([W + (hash1(i * 2.3 + 5) - 0.5) * 0.03, outer + (yR - outer) * t]);
    }
    for (let i = ns - 1; i >= 0; i -= 1) pts.push(seamPts[i]!);
    const yL = seamPts[0]![1];
    for (let i = 1; i < ne; i += 1) {
      const t = i / ne;
      pts.push([-W + (hash1(i * 6.7 + 1) - 0.5) * 0.03, yL - (yL - yCutL) * t]);
    }
  }
  return pts;
}

/** Torn outline of the small pasted scrap, centred on its own origin. */
function scrapOutline(): Pt[] {
  const hw = 0.44;
  const hh = 0.29;
  const pts: Pt[] = [];
  const nb = 5;
  for (let i = 0; i <= nb; i += 1) {
    const t = i / nb;
    pts.push([-hw + 2 * hw * t, -hh + (hash1(i * 3.3 + 21) - 0.5) * 0.055]);
  }
  for (let i = 1; i <= nb; i += 1) {
    const t = i / nb;
    pts.push([hw + (hash1(i * 4.7 + 13) - 0.5) * 0.055, -hh + 2 * hh * t]);
  }
  for (let i = 1; i <= nb; i += 1) {
    const t = i / nb;
    pts.push([hw - 2 * hw * t, hh + (hash1(i * 2.9 + 31) - 0.5) * 0.055]);
  }
  for (let i = 1; i < nb; i += 1) {
    const t = i / nb;
    pts.push([-hw + (hash1(i * 6.3 + 4) - 0.5) * 0.055, hh - 2 * hh * t]);
  }
  return pts;
}

const UPPER_SOLID = prismSolid(sheetOutline(true), 0.085);
const LOWER_SOLID = prismSolid(sheetOutline(false), 0.075);
const SCRAP_SOLID = prismSolid(scrapOutline(), 0.05);

/** Rough advance of one glyph in cap heights, so a label is fitted to the paper whatever font the theme uses. */
function charAdvance(c: string): number {
  if (c === ' ') return 0.28;
  if (/[^\x00-\x7f]/.test(c)) return 1.02;
  if (/[MW@%]/.test(c)) return 0.86;
  if (/[ilI.,'!|:;]/.test(c)) return 0.26;
  if (c === '+') return 0.52;
  if (/[0-9]/.test(c)) return 0.46;
  if (/[A-Z]/.test(c)) return 0.66;
  return 0.5;
}

// One builder for the plain and the reduced-motion (calm) versions, so the two cannot drift apart.
function bleed(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p as Record<Knob, number>;
  const D = fx.duration;
  const n = fx.intensity;
  const k = p.scale * Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.35 : 1;
  const salt = fx.rand.range(1, 40);
  const x0 = fx.rand.range(-0.3, 0.3);
  const tilt0 = fx.rand.range(-0.028, 0.028);
  const patchTilt = -0.15 + fx.rand.range(-0.04, 0.04);
  const patchYaw = 0.34 + fx.rand.range(-0.06, 0.06);

  const inkStart = 0.05;
  const bleedT = p.bleedTime;
  const emergeAt = inkStart + bleedT * 0.55;
  const growDur = 0.44;
  const holdEnd = emergeAt + growDur + p.hold;
  const dryStart = Math.min(holdEnd, D - 0.5);
  const dryDur = Math.max(0.24, D - 0.05 - dryStart);
  const T = (u: number): number => u * D;
  const along = (u: number): number => ease.smooth(clamp01((T(u) - inkStart) / bleedT));
  const fill = (u: number): number => ease.outCubic(clamp01((T(u) - inkStart) / (bleedT * 1.55)));
  const dry = (u: number): number => ease.smooth(clamp01((T(u) - dryStart) / dryDur));
  const grow = (u: number): number => ease.outCubic(clamp01((T(u) - emergeAt) / growDur));
  const reachBase = 1.285 - Math.abs(x0);
  const reach = (u: number): number => (0.35 + 0.65 * p.spread) * reachBase * ease.smooth(clamp01((T(u) - inkStart) / bleedT));
  const seepFade = (u: number): number => 1 - ease.in(clamp01((T(u) - (dryStart + dryDur * 0.55)) / (dryDur * 0.42)));
  const endAt = D - 0.55;
  const endFade = (u: number): number => 1 - ease.in(clamp01((T(u) - endAt) / (D - 0.06 - endAt)));

  // ---- 1. The collage sheets (object part): lower sheet behind, upper sheet in front, a pasted scrap turned forward.
  const settle = (u: number): number => 1 - ease.outCubic(clamp01(T(u) / 0.4));
  const patchRoll = (u: number): number => patchTilt - 0.2 * settle(u);
  const patchYawNow = (u: number): number => patchYaw + 0.16 * settle(u);
  const patchDepth = (u: number): number => Z_PATCH + 0.07 * settle(u);
  const patchPos = (u: number): [number, number, number] => [PATCH_CX * k, PATCH_CY * k, patchDepth(u) * k];
  const patchMeshPos = (u: number): [number, number, number] => [PATCH_CX * k, -patchDepth(u) * k, PATCH_CY * k];

  fx.mesh({
    name: 'collage', geometry: LOWER_SOLID, size: k, pos: [0, 0, 0], variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.16, alpha: endFade,
    fallback: {
      shape: paperSlab,
      spec: {
        pos: [0, LOW_CY * k], size: [PAPER_W * k, LOW_HH * k],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: endFade,
        p: { edge: 1, tear: 0.95, seed: salt + 13.7, seamV: LOW_SEAM.seamV, waveA: LOW_SEAM.waveA, waveB: LOW_SEAM.waveB, grain: 0.85 },
      },
    },
  });
  fx.mesh({
    name: 'collage', geometry: UPPER_SOLID, size: k, pos: [0, -Z_UP * k, 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.16, alpha: endFade,
    fallback: {
      shape: paperSlab,
      spec: {
        pos: [0, UP_CY * k], size: [PAPER_W * k, UP_HH * k],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0, alpha: endFade,
        p: { edge: 0, tear: 0.95, seed: salt, seamV: UP_SEAM.seamV, waveA: UP_SEAM.waveA, waveB: UP_SEAM.waveB, grain: 0.85 },
      },
    },
  });
  fx.mesh({
    name: 'collage', geometry: SCRAP_SOLID, size: k, pos: patchMeshPos, rot: patchYawNow, tilt: patchRoll, variation: 0,
    color: 'accent', color2: 'core', color3: 'primary', rim: 0.55, emissive: 0.2, alpha: endFade,
    fallback: {
      shape: paperSlab,
      spec: {
        pos: patchPos, rot: patchRoll, size: [0.46 * k, 0.3 * k],
        color: 'accent', color2: 'core', color3: 'primary', glow: 0, alpha: endFade,
        p: { edge: 2, tear: 0.95, seed: salt + 27.1, seamV: 0, waveA: 0, waveB: 0, grain: 0.8 },
      },
    },
  });

  // ---- 2. Ink bleeding through the torn seam: a wet line that runs along the tear, then soaks outward.
  fx.shape(seamBleed, {
    name: 'seep', facing: 'upright', pos: [0, SEAM_Y * k, Z_SEEP * k],
    size: [1.9 * k, 1.0 * k],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    alpha: seepFade,
    p: { halfW: 1.9, halfH: 1, seed: salt, x0, reach, along, fill, ragged: p.ragged, wick: p.wick, dry },
  });

  // ---- 3. Lettering rising out of the seam: a wet accent echo behind the main ink letters.
  const word = fx.label.trim() || 'BENEATH';
  const span = Math.max(0.5, Array.from(word).reduce((a, c) => a + charAdvance(c), 0));
  const room = 2 * PAPER_W * 0.88 * k;
  const em = Math.min(p.letterSize * k, room / span);
  const textY = (u: number): number => (SEAM_Y + 0.03 - 0.13 * (1 - grow(u))) * k;
  const textRot = (u: number): number => tilt0 * (1 - grow(u));
  const textSize = (u: number): number => flat
    ? em * grow(u) * Math.max(0, 1 - dry(u))
    : em * (0.62 + 0.38 * grow(u)) * (1 - 0.3 * dry(u));
  const textAlpha = (u: number): number => flat ? (dry(u) >= 0.985 ? 0 : 1) : grow(u) * (1 - dry(u));
  const echoSize = (u: number): number => flat
    ? em * 1.06 * grow(u) * Math.max(0, 1 - dry(u))
    : em * 1.06 * (0.55 + 0.45 * grow(u)) * (1 - 0.24 * dry(u));
  const echoAlpha = (u: number): number => flat
    ? (dry(u) >= 0.985 || grow(u) <= 0.02 ? 0 : 1)
    : 0.55 * grow(u) * (1 - dry(u));
  const echoY = (u: number): number => textY(u) - 0.045 * em * (0.3 + 0.7 * grow(u));

  fx.text({
    name: 'letters', text: word, color: 'accent', pos: u => [0, echoY(u), Z_ECHO * k],
    size: echoSize, alpha: echoAlpha, rot: textRot,
  });
  fx.text({
    name: 'letters', text: word, color: 'core', pos: u => [0, textY(u), Z_LETTER * k],
    size: textSize, alpha: textAlpha, rot: textRot,
  });

  // ---- 4. Ink beads that ooze off the seam and drip down the paper, spread through depth toward the viewer.
  if (p.beads >= 1) {
    const bc = Math.max(1, Math.round(p.beads * n));
    const bs = p.beadSize;
    fx.sprites({
      name: 'beads', sprite: 'drop',
      at: inkStart + bleedT * 0.28, emit: Math.min(1.05, bleedT * 1.25),
      count: bc, life: [0.4, 0.58],
      from: { shape: 'line', from: [-PAPER_W * 0.72 * k, SEAM_Y * k], to: [PAPER_W * 0.72 * k, SEAM_Y * k] },
      dir: -Math.PI / 2, spread: 0.55 * motion, speed: [0.05 * k * motion, 0.34 * k * motion],
      gravity: 5.6, drag: 0.3,
      size: [0.05 * k * bs, 0.105 * k * bs], aspect: [1.1, 1.7],
      sizeOver: keys([0, 0], [0.12, 1], [0.72, 0.82], [1, 0]),
      rot: [-0.6, 0.6], spin: [-1.2, 1.2],
      depthOffset: (pt) => (Z_SEEP - 0.02) * k + (pt.r[3] - 0.5) * 0.24 * k,
      color: ['core', 'accent'], glow: 0.22,
    });
  }

  // ---- 5. Fine ink mist flecked off the soaked seam, a thin box of three-dimensional particles around the tear.
  fx.field({
    name: 'flecks', sprite: 'mote',
    at: inkStart + bleedT * 0.18, emit: Math.min(1.0, bleedT * 1.35),
    count: Math.max(1, Math.round(130 * n)), life: [0.4, 0.85],
    from3d: { shape: 'box', at: [0, SEAM_Y * k, Z_SEEP * k], w: 2 * PAPER_W * 0.72 * k, h: 0.16 * k, d: 0.4 * k },
    dir: -Math.PI / 2, spread: 0.95, tilt: 0.35,
    speed: [0.06 * k * motion, 0.4 * k * motion],
    gravity: 0.9, gravityZ: -0.25, drag: 0.9, dragZ: 0.9,
    flow: { strength: 0.12 * motion, z: 0.18 * motion, scale: 0.55, scroll: 1.1 },
    size: [0.014 * k, 0.038 * k],
    sizeOver: keys([0, 0], [0.12, 1], [0.65, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'accent'], glow: 0.25,
  });

  // ---- 6. Ink pooling at the foot of the collage: small wet spots on the floor where the drips land.
  const spotXs = [-0.62, 0.06, 0.67];
  for (let i = 0; i < spotXs.length; i += 1) {
    const sx = (spotXs[i]! + fx.rand.range(-0.14, 0.14)) * k;
    const srot = fx.rand.range(-0.5, 0.5);
    const sd = fx.rand.range(0.12, 0.2) * k * p.beadSize;
    const sAt = inkStart + bleedT * 0.62 + 0.42 + i * 0.07;
    const sGrow = (u: number): number => ease.outCubic(clamp01((T(u) - sAt) / 0.2));
    fx.shape(disc, {
      name: 'spots', space: 'ground', pos: [sx, (-0.08 - 0.025 * i) * k],
      size: [(u: number) => sd * sGrow(u) * (flat ? Math.max(0, 1 - dry(u)) : 1 - 0.35 * dry(u)),
        (u: number) => sd * 0.55 * sGrow(u) * (flat ? Math.max(0, 1 - dry(u)) : 1 - 0.35 * dry(u))],
      rot: srot, color: 'accent', color2: 'core', glow: 0,
      alpha: (u: number) => flat ? 1 : 1 - dry(u),
      p: { radius: 0.82, hole: -0.1, bloom: 0.35 },
    });
  }

  fx.sound('hiss', { at: inkStart, volume: 0.2, pitch: 0.9 });
  fx.sound('pop', { at: emergeAt + 0.08, volume: 0.3, pitch: 1.15 });
  if (p.beads >= 1) fx.sound('drip', { at: inkStart + bleedT * 0.72 + 0.5, volume: 0.18, pitch: 0.85 });
}

export default defineEffect({
  id: 'text.seam-bleed',
  title: 'Seam bleed lettering',
  category: 'text',
  use: 'Play centred on a torn collage card to reveal a word bleeding through its seam; pass the word as text.',
  find: {
    en: ['text bleeding through collage seam', 'lettering bleeding through torn paper', 'ink letters seeping through a paper seam',
      'torn collage reveal word', 'hidden text behind a collage', 'words bleed through the seam', 'collage lettering reveal'],
    zh: ['文字从拼贴缝隙渗出', '拼接缝隙透出文字', '墨字渗出纸缝', '撕纸缝隙显字', '拼贴文字显现'],
  },
  events: ['ui.ready', 'ui.select'],
  timing: 'once',
  duration: 2.8,
  extent: 1.95,
  extentMax: 2.5,
  center: [0, 1.22],
  kind: 'glyph',
  objects: ['collage'],
  needs: ['text'],
  params: {
    spread: { default: 0.72, min: 0.35, max: 1, about: 'How far along the torn seam the ink runs from its seed point.' },
    wick: { default: 0.85, min: 0.35, max: 1.4, about: 'How wide the dark wet ink soaks out into the paper around the seam.' },
    ragged: { default: 0.65, min: 0.15, max: 1, about: 'Roughness of the ink edge and its capillary fingers; 0.15 is a smooth blot.' },
    bleedTime: { default: 0.62, min: 0.38, max: 0.92, about: 'Seconds the ink takes to run along the seam before the lettering rises.' },
    hold: { default: 0.85, min: 0.45, max: 1.15, about: 'Seconds the finished lettering holds before drying back into the seam.' },
    beads: { default: 18, min: 0, max: 36, about: 'Ink droplets oozing off the seam and dripping down the paper; 0 for none.' },
    beadSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the ink droplets and the spots they leave on the floor.' },
    letterSize: { default: 1.15, min: 0.75, max: 1.5, about: 'Cap height of the lettering in units before it is fitted to the paper width.' },
    scale: { default: 1, min: 0.6, max: 1.2, about: 'Overall size of the collage card and its lettering.' },
  },
  variants: {
    newsprint: {
      about: 'A grey newspaper clipping: ragged torn edges, a broad soaked stain and coarse bead drips.',
      colors: ['#d9d2c0', '#8b8474', '#3c3831', '#f4efe2'],
      params: { ragged: 0.95, wick: 1.15, spread: 0.9, beadSize: 1.2, hold: 0.95 },
    },
    crimsonInk: {
      about: 'Deep red ink bleeding hard through the seam with heavy ragged soak and many beads.',
      colors: ['#c2252b', '#5d0d13', '#ff8a6b', '#ffe3d4'],
      params: { spread: 0.95, wick: 1.3, ragged: 0.85, beads: 32, beadSize: 1.25, bleedTime: 0.8 },
    },
    neatLabel: {
      about: 'A clean narrow seam mark: crisp tight ink, no soaked fingers, droplets and mist switched off.',
      colors: ['#f2ead8', '#c9bfa8', '#2f6b5c', '#ffd98a'],
      params: { ragged: 0.15, wick: 0.4, spread: 0.78, bleedTime: 0.42, hold: 0.6, beads: 0 },
      parts: { flecks: { off: true }, spots: { off: true } },
    },
    slowReveal: {
      about: 'A slow wide blot that soaks far along the seam and holds large lettering for a long read.',
      params: { bleedTime: 0.9, hold: 1.15, letterSize: 1.5, spread: 0.95, wick: 1.3, beadSize: 1.35 },
      speed: 0.9,
    },
    mini: {
      about: 'A small quick card for a badge or a thumbnail, with a tight soak and few beads.',
      scale: 0.62, speed: 1.28, params: { beads: 9, wick: 0.7, spread: 0.68, hold: 0.6 },
    },
  },
  build(fx) {
    bleed(fx, false);
  },
  reduced(fx) {
    bleed(fx, true);
  },
});
