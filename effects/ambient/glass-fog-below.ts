import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { lensFog, lensFrame, lensGlint } from '../../shapes/glass-fog-below.ts';

type Controls =
  | 'radius' | 'curve' | 'rim' | 'buildup' | 'coverage'
  | 'grain' | 'puffs' | 'draft' | 'drops';

function fogFromBelow(fx: Fx<Controls>, calm: boolean) {
  const { radius, curve, rim, buildup, coverage, grain, puffs, draft, drops } = fx.p;
  const salt = fx.rand.next();
  const span = radius * Math.sqrt(fx.intensity);
  const life = fx.duration;
  const yc = 0.14 * span;
  const q = 0.556 * span;
  const lx = 0.47 * span;
  const yBridge = yc + 0.11 * q;
  // The spectacles scale in, hold, then thin away at the very end; everything else clears before.
  const shapeLife = (u: number) => ease.outCubic(clamp01(u / 0.10)) * ease.smooth(clamp01((0.98 - u) / 0.10));
  // Fog front climbs the glass from below its lower rim, then evaporates back down near the end.
  const open = (u: number) => ease.smooth(clamp01((u - 0.10) / Math.max(0.05, buildup * 0.86)));
  const clear = (u: number) => ease.smooth(clamp01((u - 0.80) / 0.14));
  const front = (u: number) => -0.92 + 1.64 * coverage * open(u) * (1 - clear(u));
  const wobble = calm ? 0.3 : 1;
  const shine = (u: number) => -0.08 + 0.14 * u;

  // Warm steam rises from below in two cones, wrapping the lenses in depth.
  for (const side of [-1, 1]) {
    fx.field({
      name: 'steam', sprite: 'puff', count: Math.max(1, Math.round(puffs * fx.intensity * 0.5)),
      at: life * 0.04, emit: life * (calm ? 0.5 : 0.46),
      from3d: { shape: 'cone', at: [side * 0.36 * span, -0.80 * span, 0], r: 0.34 * span, h: 0.32 * span },
      dir: Math.PI / 2 - side * 0.26, tilt: calm ? 0.06 : 0.22, spread: 0.6,
      life: [life * 0.32, life * 0.46], speed: [0.26 * span * draft, 0.54 * span * draft],
      gravity: -0.95 * span * draft, drag: 0.7, dragZ: 0.9,
      flow: { strength: (calm ? 0.04 : 0.08) * span, scale: 2.2, scroll: 1.4, z: (calm ? 0.03 : 0.09) * span * draft },
      size: [0.14 * span, 0.25 * span], sizeOver: u => 0.45 + 1.0 * u,
      alphaOver: u => (calm ? 0.4 : 0.46 - 0.12 * fx.look.solid) * Math.sin(Math.PI * u),
      color: ['secondary', 'primary', 'accent', 'core'], material: 'steam', glow: 0.08,
    });
  }

  // Condensation film and glass reflections, one tilted plane per lens so the two wrap in 3D.
  for (const side of [-1, 1]) {
    const normal: [number, number, number] = [side * 0.38, 0, 1];
    const place = (u: number): [number, number, number] => {
      const k = shapeLife(u);
      return [side * lx * k, yc * k, 0];
    };
    fx.shape(lensFog, {
      name: 'fog', dur: life, facing: normal, pos: place, size: u => q * shapeLife(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { curve, rim, front, salt, wobble, grain },
    });
    fx.shape(lensGlint, {
      name: 'glint', dur: life, facing: normal, pos: place, size: u => q * shapeLife(u),
      color: 'core', color2: 'primary', glow: 0.25,
      p: { curve, rim, front, salt, wobble, shine },
    });
    fx.shape(lensFrame, {
      name: 'frames', dur: life, facing: normal, pos: place, size: u => q * shapeLife(u),
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { curve, rim, side },
    });
  }

  // Arched bridge between the inner edges and two temples running back in depth.
  fx.ribbon({
    name: 'frames', dur: life, segments: 4,
    path: (s, u) => {
      const t = s * 2 - 1;
      const k = shapeLife(u);
      return [
        t * 0.075 * span * k,
        (yBridge + 0.045 * span * (1 - t * t)) * k,
        (0.145 * span + 0.04 * span * (1 - t * t)) * k,
      ];
    },
    width: u => 0.05 * span * shapeLife(u),
    alpha: u => shapeLife(u),
    color: ['secondary', 'primary', 'secondary'], glow: 0,
  });
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'frames', dur: life, segments: 3,
      path: (s, u) => {
        const k = shapeLife(u);
        return [
          side * (0.90 - 0.03 * s) * span * k,
          (yBridge - (0.01 + 0.045 * s * s) * span) * k,
          (-0.145 - 0.42 * s) * span * k,
        ];
      },
      width: u => 0.048 * span * shapeLife(u),
      alpha: u => shapeLife(u),
      color: ['secondary', 'primary', 'secondary'], glow: 0,
    });
  }

  // Beads gather on the lower rims and fall off as real droplets.
  if (drops > 0) {
    for (const side of [-1, 1]) {
      fx.field({
        name: 'drips', sprite: 'mote', count: Math.max(1, Math.round(drops * fx.intensity * 0.5)),
        at: life * (calm ? 0.46 : 0.40), emit: life * 0.34,
        from3d: { shape: 'box', at: [side * lx, yc - 0.31 * span, 0], w: 0.62 * span, h: 0.015 * span, d: 0.16 * span },
        dir: -Math.PI / 2, spread: 0.14, tilt: 0,
        speed: [0.04 * span, 0.16 * span], gravity: 1.9 * span, drag: 0.2,
        life: [life * 0.16, life * 0.24], size: [0.028 * span, 0.055 * span], sizeOver: u => 1.0 - 0.35 * u,
        alphaOver: u => Math.sin(Math.PI * Math.min(1, u * 1.12)) * 0.92,
        color: ['core', 'accent', 'primary'], glow: 0.35,
      });
    }
  }

  fx.sound('hiss', { at: 0.12, pitch: 1.08, volume: 0.22 });
  fx.sound('drip', { at: life * 0.65, pitch: 1.16, volume: 0.17 });
}

export default defineEffect({
  id: 'ambient.glass-fog-below',
  title: 'Glass fogging from below',
  category: 'ambient',
  use: 'Place on a pair of spectacles when warm steam rises from below and mist creeps up both lenses from their lower rims.',
  find: {
    en: ['glass fogging from below', 'steam rises onto spectacles', 'fog creeping up spectacle lenses', 'warm breath clouding glasses from the bottom', 'lenses misting from below'],
    zh: ['眼镜从下往上起雾', '蒸汽从下方蒙住镜片', '镜片下部开始起雾', '热气从下方凝结在眼镜上'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: 3.4,
  extent: 2.2,
  extentMax: 2.55,
  kind: 'vapour',
  objects: ['frames'],
  params: {
    radius: { default: 2.0, min: 1.55, max: 2.45, about: 'Half span of the spectacles and the effect.' },
    curve: { default: 2.55, min: 1.9, max: 4.0, about: 'Lens profile from round to softly squared.' },
    rim: { default: 0.045, min: 0.03, max: 0.065, about: 'Eyewire and hinge thickness on each lens.' },
    buildup: { default: 0.42, min: 0.3, max: 0.62, about: 'Share of the play spent fogging the lenses from below.' },
    coverage: { default: 0.97, min: 0.66, max: 1.1, about: 'How high the condensation front climbs toward the brow.' },
    grain: { default: 10, min: 6, max: 16, about: 'Spacing of the condensation beads, finer at high values.' },
    puffs: { default: 240, min: 70, max: 360, about: 'Puffs of warm steam rising from below the lenses.' },
    draft: { default: 1.0, min: 0.75, max: 1.3, about: 'Speed of the rising steam, from a slow curl to a fast jet.' },
    drops: { default: 16, min: 0, max: 30, about: 'Beads running off the lower rims, or 0 for none.' },
  },
  variants: {
    hotBowl: {
      about: 'A fast storm of steam from a hot bowl below smears thick film over big squared lenses.',
      colors: ['#ffd8a8', '#b05a3c', '#fff4dc', '#ffffff'],
      params: { radius: 2.3, curve: 2.15, rim: 0.058, buildup: 0.32, coverage: 1.08, grain: 15, puffs: 290, draft: 1.28, drops: 10 },
    },
    readingSpecs: {
      about: 'Small narrow reading glasses fog slowly with fine beads and cool mist.',
      colors: ['#bfe6f2', '#4d7896', '#e8fbff', '#ffffff'],
      params: { radius: 1.62, curve: 3.8, rim: 0.034, buildup: 0.6, coverage: 0.72, grain: 15, puffs: 70, draft: 0.8, drops: 6 },
    },
    coldRims: {
      about: 'Icy heavy condensation climbs slowly over frosted frames with very few drops.',
      colors: ['#9ddcf0', '#2e5a86', '#d8f6ff', '#f4fbff'],
      parts: { glint: { opacity: 0.7 } },
      params: { radius: 1.9, curve: 2.35, rim: 0.05, buildup: 0.58, coverage: 1.02, grain: 14, puffs: 110, draft: 0.82, drops: 4 },
    },
    drippingRims: {
      about: 'A warm round pair sheds many running beads and drips as the steam clears.',
      colors: ['#ffe0c0', '#a85a3e', '#fff3e2', '#ffffff'],
      params: { radius: 2.15, curve: 2.0, rim: 0.038, buildup: 0.48, coverage: 0.9, grain: 7, puffs: 170, draft: 1.05, drops: 30 },
    },
  },
  build(fx) { fogFromBelow(fx, false); },
  reduced(fx) { fogFromBelow(fx, true); },
});
