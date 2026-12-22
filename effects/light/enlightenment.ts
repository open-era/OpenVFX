import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { drawerFronts, drawerLabels, drawerTrays, slab } from '../../shapes/light-slab.ts';

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const LIFT = 1.38;

function roundedRect(hw: number, hh: number, r: number): readonly (readonly [number, number])[] {
  const c = Math.min(r, hw * 0.35, hh * 0.35);
  return [
    [-hw + c, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c],
    [hw - c, hh], [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c],
  ];
}

export default defineEffect({
  id: 'light.enlightenment',
  title: 'Cabinet drawers opening',
  category: 'light',
  kind: 'lightcast',
  objects: ['cabinet', 'trays', 'drawers', 'labels'],
  use: 'A collector\'s cabinet shows its contents: drawers slide open one after another, each tray lit and its brass label glinting. Play it at the middle of the cabinet, for a chest opening, a collection page or a loot reveal.',
  find: {
    en: ['cabinet of curiosity', 'drawers open', 'drawer slide', 'brass label glint', 'collection reveal', 'museum cabinet', 'chest open', 'wunderkammer'],
    zh: ['抽屉', '珍奇柜', '抽屉滑开', '黄铜标签', '收藏展示', '博物柜'],
  },
  events: ['chest.open'],
  timing: 'once',
  duration: 2.6,
  extent: 2.4,
  center: [0, LIFT],
  // Six tall drawers 1.6 times the usual height stand 3.1 units high; wide ones slid fully out reach about 3.1 across.
  extentMax: 5.2,
  source: 'enlightenment/drawer-slides-open',
  params: {
    drawerCount: { default: 4, min: 2, max: 6, about: 'How many drawers the cabinet has, opened top to bottom. Rounded to a whole number.' },
    slideSpeed: { default: 1.3, min: 1, max: 2.5, about: 'How fast the drawers slide and hand over to the next: 1 unhurried, 2.5 a quick run down the cabinet.' },
    labelGlow: { default: 1, min: 0, max: 2, about: 'Size and brightness of the glint on each brass label; 0 for no glint.' },
    width: { default: 1, min: 0.6, max: 1.3, about: 'Width of the drawers, as a share of the usual two and a bit units.' },
    height: { default: 1, min: 0.6, max: 1.3, about: 'Height of each drawer, as a share of the usual half a unit.' },
    notch: { default: 0.8, min: 0.4, max: 1, about: 'How far each drawer slides out, as a share of its own half-width.' },
    lamp: { default: 1, min: 0, max: 2, about: 'Strength of the light falling on the open trays from above; 0 for a dark cabinet.' },
    hold: { default: 0.15, min: 0, max: 0.3, about: 'Seconds the open cabinet stays whole before it thins away; 0 starts the moment the last label glints.' },
  },
  variants: {
    grand: {
      about: 'A grand museum cabinet: six wide drawers opening in a slow, steady run.',
      params: { drawerCount: 6, width: 1.3, slideSpeed: 1, notch: 1 },
    },
    drawerPair: {
      about: 'Just two big drawers, long and slow, each with a large bright label glint.',
      params: { drawerCount: 2, height: 1.3, labelGlow: 2, slideSpeed: 1.1 },
    },
    emerald: {
      about: 'A green velvet and silver cabinet that cuts quickly down its drawers under a strong lamp.',
      colors: ['#7ad9a0', '#2d6a4f', '#d8f3dc', '#ffffff'], params: { slideSpeed: 2.2, lamp: 2, labelGlow: 1.5 },
    },
    dim: {
      about: 'A dim cellar cabinet: no lamp and no glint, only the dark drawers sliding.',
      params: { lamp: 0, labelGlow: 0, notch: 0.5 }, parts: { lamp: { off: true } },
    },
    paperLabels: {
      about: 'Cream paper labels slide into place and glow in turn from top to bottom.',
      colors: ['#dec299', '#775038', '#ffc663', '#fff6ce'], glow: 1.5,
      params: { drawerCount: 4, width: 1.2, height: 1.05, notch: 0.4, slideSpeed: 1, labelGlow: 1.25, lamp: 0, hold: 0.25 },
      parts: { cabinet: { off: true }, trays: { off: true }, drawers: { size: 1.2 } },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const N = Math.max(2, Math.round(fx.p.drawerCount));
    const soft = fx.look.edge > 0.2;
    const chunk = Math.sqrt(fx.look.chunk);

    const hw = 1.1 * fx.p.width * k;
    const hh = 0.27 * fx.p.height * k;
    const pitch = 2 * hh + 0.1 * k;
    const cabW = hw + 0.18 * k;
    const cabH = (N * pitch) / 2 + 0.1 * k;
    const shift = fx.p.notch * hw;

    // Drawers open one after another through `seq` seconds, one unit of `prog` each: a slide, then the label's glint,
    // then the next drawer.
    const t0 = 0.1;
    const seq = 1.5 / fx.p.slideSpeed;
    const lastGlint = t0 + seq + 0.1;
    const fadeAt = lastGlint + fx.p.hold;
    const fadeLen = 0.35;
    const endAt = fadeAt + fadeLen;
    const prog = (u: number): number => N * clamp01((u * endAt - t0) / seq);
    // 1 while the cabinet stands, then 0: parts shrink to nothing so flat themes leave no ghost.
    const stand = (t: number): number => 1 - ease.in(clamp01((t - fadeAt) / fadeLen));
    const pop = (t: number): number => 0.7 + 0.3 * ease.outCubic(clamp01(t / 0.15));
    const scaleAt = (u: number): number => pop(u * endAt) * stand(u * endAt);
    const shimmer = fx.rand.range(0.96, 1.04);

    // Lift so the cabinet stands solidly on y = 0 in grounded 3D views (center shifts identically).
    const cy = LIFT * k;
    const back = cy * (2 - Math.sqrt(3));
    const cabDepth = 0.72 * k;
    const drwDepth = 0.52 * k;
    const frontFaceZ = -back + cabDepth * 0.5 + 0.02 * k;
    const cabSolid = {
      kind: 'extrude' as const,
      depth: cabDepth,
      bevel: 0.036 * k,
      outline: roundedRect(cabW * 0.94, cabH * 0.94, 0.1 * Math.min(cabW, cabH)),
    };
    const drwSolid = {
      kind: 'extrude' as const,
      depth: drwDepth,
      bevel: 0.018 * k,
      outline: roundedRect(hw * 0.9, hh * 0.8, 0.24 * Math.min(hw, hh)),
    };
    const meshBase = { variation: 0, spin: 0, lift: 0, drag: 0, gravity: 0, fallback: 'none' as const };

    // Solid 3D bevelled cabinet carcass standing upright on y = 0 behind its painted front face.
    fx.mesh({
      ...meshBase, name: 'cabinet', dur: endAt, pos: [0, back, cy], geometry: cabSolid,
      size: scaleAt, speed: 0,
      alpha: soft ? (u) => clamp01((u * endAt) / 0.08) : 1,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.28, emissive: 0.02,
    });
    fx.shape(slab, {
      name: 'cabinet', dur: endAt, facing: 'upright', pos: [0, cy, frontFaceZ],
      size: [(u) => (cabW / 0.88) * scaleAt(u), (u) => (cabH / 0.88) * scaleAt(u)],
      color: 'secondary', color2: 'primary', glow: 0.12, alpha: (u) => clamp01((u * endAt) / 0.08), p: { round: 0.12, lit: 0.35 },
    });

    // The lamp: light falling from above on the open drawers. Soft themes only: flat ones have no see-through paint.
    if (soft && fx.p.lamp > 0) {
      fx.shape(glow, {
        name: 'lamp', at: t0, dur: endAt - t0, facing: 'camera', pos: [0, cy + cabH * 0.55, frontFaceZ + 0.14 * k],
        size: [cabW * 1.3, cabH * 1.5], color: 'accent', color2: 'core', glow: 1,
        alpha: (u) => 0.5 * fx.p.lamp * shimmer * clamp01((u * (endAt - t0)) / 0.3) * stand(t0 + u * (endAt - t0)), p: { power: 1.6 },
      });
    }

    // The three drawer shapes share one set of numbers, layered into depth so trays rest inside the cabinet behind sliding drawers.
    const quad: [number, number] = [hw + shift / 2 + 0.2 * k, cabH + 0.1 * k];
    const atTray: Vec3 = [shift / 2, cy, frontFaceZ + 0.03 * k];
    const atFront: Vec3 = [shift / 2, cy, frontFaceZ + 0.09 * k];
    const atLabel: Vec3 = [shift / 2, cy, frontFaceZ + 0.11 * k];
    fx.shape(drawerTrays, {
      name: 'trays', facing: 'upright', pos: atTray, dur: endAt, size: quad, color: 'accent', color2: 'core', glow: 0.12,
      p: {
        n: () => N, hw: () => hw, hh: () => hh, pitch: () => pitch, shift: () => shift, cx: () => shift / 2, round: 0.3,
        prog: (u) => prog(u), k: (u) => scaleAt(u), lit: 0.25 + 0.3 * Math.min(1.5, fx.p.lamp),
      },
    });

    // N solid 3D sliding drawer boxes matched to each drawer's ease.outCubic slide window.
    const drwAway = back - 0.06 * k;
    const drwBase = {
      ...meshBase, name: 'drawers', geometry: drwSolid,
      color: 'primary' as const, color2: 'core' as const, color3: 'accent' as const, rim: 0.32, emissive: 0.04,
    };
    const phaseScale = (tA: number, tB: number) => (pu: number) => scaleAt((tA + pu * (tB - tA)) / endAt);
    for (let i = 0; i < N; i += 1) {
      const y = cy + ((N - 1) * 0.5 - i) * pitch;
      const tStart = t0 + (i / N) * seq;
      const slideDur = (0.65 / N) * seq;
      const tMid = tStart + slideDur * 0.42;
      const tOpen = tStart + slideDur;
      const xMid = shift * (1 - Math.pow(1 - 0.42, 3));
      fx.mesh({ ...drwBase, loop: false, at: 0, dur: tStart, pos: [0, drwAway, y], speed: 0, size: phaseScale(0, tStart) });
      fx.mesh({ ...drwBase, loop: false, at: tStart, dur: tMid - tStart, pos: [0, drwAway, y], speed: xMid / (tMid - tStart), size: phaseScale(tStart, tMid) });
      fx.mesh({ ...drwBase, loop: false, at: tMid, dur: tOpen - tMid, pos: [xMid, drwAway, y], speed: (shift - xMid) / (tOpen - tMid), size: phaseScale(tMid, tOpen) });
      fx.mesh({ ...drwBase, loop: false, at: tOpen, dur: endAt - tOpen, pos: [shift, drwAway, y], speed: 0, size: phaseScale(tOpen, endAt) });
    }

    fx.shape(drawerFronts, {
      name: 'drawers', facing: 'upright', pos: atFront, dur: endAt, size: quad, color: 'primary', color2: 'core', glow: 0.12,
      p: {
        n: () => N, hw: () => hw, hh: () => hh, pitch: () => pitch, shift: () => shift, cx: () => shift / 2, round: 0.3,
        prog: (u) => prog(u), k: (u) => scaleAt(u), lit: 0.45,
      },
    });
    fx.shape(drawerLabels, {
      name: 'labels', facing: 'upright', pos: atLabel, dur: endAt, size: quad, color: 'core', color2: 'primary', color3: 'core', glow: 0.5,
      p: {
        n: () => N, hw: () => hw, hh: () => hh, pitch: () => pitch, shift: () => shift, cx: () => shift / 2, round: 0.3,
        prog: (u) => prog(u), k: (u) => scaleAt(u), lit: 0.6, glint: fx.p.labelGlow * shimmer * k * Math.max(1, 0.5 * chunk),
      },
    });

    for (let i = 0; i < N; i += 1) {
      const a = t0 + (i / N) * seq;
      fx.sound('whoosh', { at: a, volume: 0.3, pitch: 0.9 + 0.05 * i });
      if (fx.p.labelGlow > 0) fx.sound('sparkle', { at: a + (0.65 / N) * seq, volume: 0.25, pitch: 1 + 0.06 * i });
    }

    fx.light({ name: 'light', at: t0, dur: endAt - t0, pos: [0, cy + cabH * 0.5], color: 'accent', radius: 2.5 + cabH, intensity: keys([0, 0], [0.2, 0.9 * fx.p.lamp], [0.8, 0.6 * fx.p.lamp], [1, 0]) });
  },
});
