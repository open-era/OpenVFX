import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { chairGlassStack, chairLegGlow } from '../../shapes/chair-tower-leg-glow.ts';

type Param = 'tiers' | 'height' | 'spread' | 'glow' | 'travel' | 'stagger' | 'glints' | 'drift' | 'floorReach';

// The shared 3D view of the tower: a ground plane turned by YAW and viewed from 30 degrees above the horizon.
// A ground point (X right, Y away) at height Z projects to screen x = X cos - Y sin, y = 0.5 (X sin + Y cos) + 0.866 Z,
// exactly how a flat host projects the 3D leg columns.
const YAW = -0.28;
const COS = Math.cos(YAW);
const SIN = Math.sin(YAW);
const ABS_SIN = Math.abs(SIN);
const UP = 0.8660254;
const DURATION = 2;

function makeBuilder(calm: boolean) {
  return (fx: Fx<Param>) => {
    const p = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const n = Math.max(2, Math.round(p.tiers));
    const H = p.height * k;
    const s = p.spread * k;
    const th = H / n;
    const pX = s * 1.14;
    const pY = s * 0.78;
    const slab = 0.034 * k;
    const backH = 0.34 * th;
    const legR = 0.22 * th;
    const glowW = p.glow;

    // ---- Glass panes quad: geometry is normalised to its reference half-height, so the quad scales it cleanly.
    const xGlass = pX * COS + pY * ABS_SIN;
    const yTopGlass = 0.5 * (pX * ABS_SIN + pY * COS) + UP * (H + backH);
    const yBotGlass = UP * th - 0.5 * (pX * ABS_SIN + pY * COS);
    const gy0 = yBotGlass - 0.05;
    const gy1 = yTopGlass + 0.05;
    const gcy = 0.5 * (gy0 + gy1);
    const gRef = 0.5 * (gy1 - gy0);
    const gHalfW = xGlass + 0.06;

    // ---- Leg highlight quad.
    const rOuter = legR * (1.9 + 0.8 * glowW);
    const lTop = 0.5 * s * (COS + ABS_SIN) + UP * H + rOuter + 0.07;
    const lBot = -0.5 * s * (COS + ABS_SIN) - 0.11 * th - rOuter - 0.07;
    const lcy = 0.5 * (lTop + lBot);
    const lRef = 0.5 * (lTop - lBot);
    const lHalfW = s * (COS + ABS_SIN) + rOuter + 0.07;

    // ---- Timing shared between layers.
    const travel = calm ? 1.05 : p.travel;
    const stagger = calm ? 0 : p.stagger;
    const drift = p.drift * (calm ? 0.4 : 1);
    const fadeHold = keys([0, 0], [0.07, 1], [0.76, 1], [0.94, 0], [1, 0]);
    const stackSize = keys([0, 0.72], [0.09, 1], [0.76, 1], [0.94, 0], [1, 0]);
    const glowSize = keys([0, 0], [0.04, 1], [0.93, 1], [0.985, 0], [1, 0]);
    const haloCurve = keys([0, 0], [0.13, 1], [0.74, 1], [0.92, 0], [1, 0]);
    const floorCurve = keys([0, 0], [0.11, 1], [0.74, 1], [0.92, 0], [1, 0]);
    const ringGrow = (u: number) => ease.outCubic(Math.max(0, Math.min(1, u / 0.15)));
    const ringFade = (u: number) => 1 - ease.inOut(Math.max(0, Math.min(1, (u - 0.74) / 0.18)));
    const ringSize = (u: number) => ringGrow(u) * ringFade(u);
    const sheen = (u: number) => Math.max(0, Math.min(1, (u - 0.03) / 0.72));
    const legErode = (u: number) => ease.inOut(Math.max(0, Math.min(1, (u - 0.76) / 0.19)));
    const legSize = keys([0, 0], [0.07, 1], [1, 1]);

    // ---- 1. Soft halo behind the tower.
    const haloW = s * 1.85 + 0.34 * glowW + 0.12;
    const haloH = H * 0.62 + 0.14 * glowW + 0.1;
    if (flat) {
      fx.shape(disc, {
        name: 'halo', pos: [0, H * 0.48], dur: DURATION,
        size: [u => haloW * 0.58 * haloCurve(u), u => haloH * 0.58 * haloCurve(u)],
        color: 'accent', color2: 'secondary', alpha: 1, glow: 0,
        p: { radius: 0.9, hole: -0.1, bloom: 0.12 },
      });
    } else {
      fx.shape(glow, {
        name: 'halo', pos: [0, H * 0.5], dur: DURATION,
        size: [u => haloW * haloCurve(u), u => haloH * haloCurve(u)],
        color: 'accent', color2: 'primary', alpha: u => 0.42 * haloCurve(u), glow: soft ? 0.75 : 0.2,
        p: { radius: 0.94, power: 1.9 },
      });
    }

    // ---- 2. Floor pool of light under the stack.
    const reach = p.floorReach * k;
    if (flat) {
      fx.shape(disc, {
        name: 'floorGlow', space: 'ground', pos: [0, 0], dur: DURATION,
        size: [u => reach * 1.12 * floorCurve(u), u => reach * 0.5 * floorCurve(u)],
        color: 'primary', color2: 'secondary', alpha: 1, glow: 0,
        p: { radius: 0.9, hole: -0.1, bloom: 0.12 },
      });
    } else {
      fx.shape(glow, {
        name: 'floorGlow', space: 'ground', pos: [0, 0], dur: DURATION,
        size: [u => reach * 1.25 * floorCurve(u), u => reach * 0.55 * floorCurve(u)],
        color: 'primary', color2: 'secondary', alpha: u => 0.7 * floorCurve(u), glow: soft ? 0.55 : 0.15,
        p: { radius: 0.95, power: 1.7 },
      });
    }

    // ---- 3. Glowing ring lying flat on the floor around the stack: a 3D torus with a ring fallback.
    const ringR = reach * 0.62;
    fx.mesh({
      name: 'floorGlow', geometry: 'ring3', count: 1, pos: [0, 0, 0.03],
      size: u => ringR * ringSize(u),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.85, emissive: soft ? 0.34 : 0.18,
      alpha: u => (flat ? 1 : 0.9) * ringSize(u),
      fallback: {
        shape: ring,
        spec: {
          name: 'floorGlow', space: 'ground', pos: [0, 0], dur: DURATION,
          size: [u => ringR * 1.15 * ringSize(u), u => ringR * 0.52 * ringSize(u)],
          color: 'accent', color2: 'primary', alpha: u => (flat ? 1 : 0.85) * ringSize(u), glow: 0.65,
          p: { radius: 0.86, width: 0.055, bloom: 0.8 },
        },
      },
    });

    // ---- 4. The chair legs as real 3D columns, four per tier, eroding away as the glow dies.
    for (let i = 0; i < n; i++) {
      fx.mesh({
        name: 'stack', geometry: 'column', count: 4, variation: 0,
        radius: s * Math.SQRT2, rot: -Math.PI / 4 + YAW, pos: [0, 0, i * th],
        size: u => th * legSize(u),
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.7, emissive: soft ? 0.12 : 0.04,
        erode: legErode, fallback: 'none',
      });
    }

    // ---- 5. The glass panes of the stack, in the same 3D view.
    fx.shape(chairGlassStack, {
      name: 'stack', dur: DURATION, pos: [0, gcy],
      size: [u => gHalfW * stackSize(u), u => gRef * stackSize(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => fadeHold(u), glow: soft ? 0.2 : 0,
      p: {
        yaw: YAW, halfX: pX / gRef, halfY: pY / gRef, height: H / gRef, tiers: n,
        slab: slab / gRef, back: backH / gRef, baseY: -gcy / gRef,
        lit: 1, sheen, solid: flat ? 1 : 0,
      },
    });

    // ---- 6. Highlights sliding down every leg and dimming out.
    fx.shape(chairLegGlow, {
      name: 'legGlow', dur: DURATION, pos: [0, lcy],
      size: [u => lHalfW * glowSize(u), u => lRef * glowSize(u)],
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: u => glowSize(u), glow: soft ? 0.65 : 0,
      p: {
        yaw: YAW, spread: s / lRef, height: H / lRef, tiers: n, legR: legR / lRef,
        baseY: -lcy / lRef, start: 0.05, travel, stagger, glow: glowW, solid: flat ? 1 : 0,
      },
    });

    // ---- 7. Glints lifting off the glass from a 3D volume around the stack, buoyant and twinkling.
    const glintCount = Math.max(0, Math.round(p.glints * fx.intensity));
    fx.field({
      name: 'glints', sprite: 'mote', count: glintCount, emit: 1.05,
      from3d: { shape: 'box', at: [0, H * 0.52, 0], w: s * 2.7, h: H * 0.92, d: s * 2.3 },
      life: [0.42, 0.82], speed: [0.05, 0.26 * drift], gravity: -0.42 * drift, drag: 0.7, dragZ: 0.6,
      size: [0.032 * k, 0.062 * k], sizeOver: u => Math.sin(Math.PI * u),
      alphaOver: u => Math.sin(Math.PI * Math.pow(u, 0.85)),
      color: ['core', 'accent', 'primary'], glow: 0.85,
      flow: { strength: 0.14 * drift, scale: 0.8, scroll: 0.6, z: 0.16 },
    });

    // ---- 8. A scene light in the tower's body for hosts that have lighting.
    fx.light({
      name: 'legGlow', color: 'primary', pos: [0, H * 0.5],
      radius: (1.4 + 0.6 * glowW) * k,
      intensity: u => (0.55 + 0.35 * glowW) * haloCurve(u),
    });

    fx.sound('sparkle', { at: 0.03, volume: 0.3, pitch: 1.1 });
    fx.sound('shimmer', { at: 0.12, volume: 0.22, pitch: 0.92 });
  };
}

export default defineEffect({
  id: 'light.chair-tower-leg-glow',
  title: 'Chair tower leg glow',
  category: 'light',
  use: 'Place on the floor under a stack of chairs whose seats and backs are glass panes, to light their legs and let the highlights slide down and fade out.',
  find: {
    en: ['chair tower leg glow fading', 'highlights dim along stacked chair legs', 'glass chair stack glow fade', 'stacked chairs leg highlight dimming', 'glass panes chair tower sheen'],
    zh: ['椅子塔腿部光晕渐暗', '叠放椅子腿上的高光褪去', '玻璃椅叠层反光淡出', '椅子堆腿部光芒消退', '玻璃板椅塔微光'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.85],
  extent: 1.95,
  extentMax: 2.6,
  kind: 'rim',
  objects: ['stack'],
  params: {
    tiers: { default: 3, min: 2, max: 5, about: 'Number of stacked chair tiers in the tower.' },
    height: { default: 2, min: 1.5, max: 2.6, about: 'Height of the glass stack from the floor to its top pane in units.' },
    spread: { default: 0.62, min: 0.46, max: 0.8, about: 'Half-width of the leg spread and of the glass panes.' },
    glow: { default: 1, min: 0.5, max: 1.5, about: 'Size and brightness of the leg highlights and their bloom.' },
    travel: { default: 0.55, min: 0.34, max: 0.7, about: 'Seconds a highlight takes to slide from the top of a leg to its foot.' },
    stagger: { default: 0.16, min: 0.04, max: 0.24, about: 'Seconds between one tier lighting up and the tiers below it.' },
    glints: { default: 20, min: 6, max: 40, about: 'Number of glass glints lifting off the stack.' },
    drift: { default: 0.9, min: 0.3, max: 1.6, about: 'How fast the glints rise and drift off the glass.' },
    floorReach: { default: 1.1, min: 0.7, max: 1.6, about: 'Reach of the light pool and ring on the floor.' },
  },
  variants: {
    glassTower: {
      about: 'A tall cool blue glass stack with four tiers, brighter slow highlights and a wide pale halo.',
      colors: ['#bfe9ff', '#3f6fa8', '#e8fbff', '#ffffff'],
      params: { tiers: 4, height: 2.35, spread: 0.66, glow: 1.15, travel: 0.68, stagger: 0.19, glints: 30, floorReach: 1.25 },
    },
    amberStack: {
      about: 'A warm amber stack whose leg highlights flare hot, slide quickly and leave many orange glints.',
      colors: ['#ffb347', '#8a3b12', '#ffe08a', '#fff7e0'],
      params: { glow: 1.4, travel: 0.36, stagger: 0.22, glints: 36, drift: 1.35 },
    },
    bareGlow: {
      about: 'Only the fading leg highlights, glints and floor glow for a stacked-chair prop your game already draws.',
      objects: false,
      params: { travel: 0.42, stagger: 0.12, glints: 26, floorReach: 1.3 },
    },
    slowDim: {
      about: 'A low dim violet glow that lingers and fades slowly down short legs with only a few drifting glints.',
      colors: ['#d9c7ff', '#3b2d6e', '#f2e9ff', '#ffffff'],
      params: { height: 1.7, glow: 0.65, travel: 0.7, stagger: 0.24, glints: 10, drift: 0.45, floorReach: 0.85 },
    },
  },
  build(fx) { makeBuilder(false)(fx); },
  reduced(fx) { makeBuilder(true)(fx); },
});
