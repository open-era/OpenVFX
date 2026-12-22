import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { beamDust, firstPicture, projectorWall, secondPicture, slideGate } from '../../shapes/projector-dissolve.ts';

type Param = 'gate' | 'separation' | 'blend' | 'dissolve' | 'curve' | 'weave' | 'lamp';

// Clean margins at the exact start and end so the transition draws nothing before or after it, at any speed.
const START_PAD = 0.004;
const END_PAD = 0.012;
const SPAN = 1 - START_PAD - END_PAD;
const smooth = (t: number) => ease.smooth(clamp01(t));
/** Share of the slide light that shows over the wall while each picture is projected. */
const FILL = 0.86;

/**
 * Shared builder for full-motion and reduced-motion (`calm`) plays. The wall is lit, the first projected picture
 * comes up, the two projectors overlap and dissolve picture to picture through a noise mask, and the second
 * picture fades away. All layers share one envelope that is zero at the exact first and last moments.
 */
function buildProjector(calm: boolean): (fx: Fx<Param>) => void {
  return (fx) => {
    const { gate, separation, blend, dissolve, curve, weave, lamp } = fx.p as Record<Param, number>;
    const seed = fx.rand.next();
    const phase = fx.rand.range(0, Math.PI * 2);
    const move = calm ? 0 : weave;
    // The calm reduced-motion version is dimmer so the whole change stays gentle on the eyes.
    const dim = calm ? 0.35 : 1;

    // Timeline inside the clean active window: open (first slide comes up), dissolve, close (second slide leaves).
    const rest = 1 - blend;
    const openEnd = rest * 0.38;
    const blendEnd = openEnd + blend;
    const at = (u: number): number => clamp01((u - START_PAD) / SPAN);
    const time = (t: number): number => START_PAD + SPAN * t;

    // One layer envelope for every part: 0 at u=0, full across the dissolve, 0 at u=1.
    const on = (u: number): number => {
      if (u <= START_PAD || u >= 1 - END_PAD) return 0;
      const t = at(u);
      if (t < openEnd) return smooth(t / Math.max(1e-4, openEnd));
      if (t <= blendEnd) return 1;
      return smooth(1 - (t - blendEnd) / Math.max(1e-4, 1 - blendEnd));
    };

    // Dissolve progress 0..1, eased by `curve` (higher lingers on the old picture, then rushes the change).
    const c = Math.max(0.2, curve);
    const prog = (u: number): number => {
      const x = clamp01((at(u) - openEnd) / Math.max(1e-4, blend));
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      return x < 0.5 ? 0.5 * Math.pow(2 * x, c) : 1 - 0.5 * Math.pow(2 * (1 - x), c);
    };

    // Two projectors slightly out of register: opposite shifts and turns, plus their own hunt and flicker.
    const off = 0.10 * separation;
    const tilt = 0.07 * separation;
    const c1x = -off, c1y = 0.04 * separation, t1 = -tilt;
    const c2x = off, c2y = -0.04 * separation, t2 = tilt * 0.85;
    const j1x = (u: number): number => move * 0.020 * Math.sin(u * 43 + phase);
    const j1y = (u: number): number => move * 0.014 * Math.sin(u * 37 + phase * 1.7 + 1.2);
    const j2x = (u: number): number => -move * 0.018 * Math.sin(u * 39 + phase * 0.6 + 2.1);
    const j2y = (u: number): number => move * 0.013 * Math.sin(u * 31 + phase * 1.3 + 0.4);
    const flick = (u: number): number => 1 + 0.14 * move * Math.sin(u * 51 + phase) * Math.sin(u * 23 + phase * 0.7);
    const oldGlow = (u: number): number => 1 - prog(u);
    const newGlow = (u: number): number => prog(u);

    fx.post(projectorWall, {
      name: 'wall',
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: on,
      p: { gate, lamp, seed, dim, glowOld: oldGlow, glowNew: newGlow, c1x, c1y, t1, c2x, c2y, t2, flick },
    });
    fx.post(firstPicture, {
      name: 'firstSlide',
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: on,
      p: { gate, lamp, seed, dim, fill: FILL, cx: c1x, cy: c1y, tilt: t1, jx: j1x, jy: j1y, prog, grain: dissolve, flick },
    });
    fx.post(secondPicture, {
      name: 'secondSlide',
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: on,
      p: { gate, lamp, seed, dim, fill: FILL, cx: c2x, cy: c2y, tilt: t2, jx: j2x, jy: j2y, prog, grain: dissolve, flick },
    });
    fx.post(slideGate, {
      name: 'gate',
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: on,
      p: { gate, dim, c1x, c1y, t1, j1x, j1y, c2x, c2y, t2, j2x, j2y, prog },
    });
    fx.post(beamDust, {
      name: 'dust',
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: on,
      p: { gate, seed, lamp, dim },
    });

    // The new picture is half way in at the middle of the dissolve, the moment to swap scenes.
    fx.signal('covered', fx.duration * time(openEnd + blend * 0.5));

    fx.sound('click', { at: fx.duration * time(START_PAD * 0.5), volume: 0.36, pitch: 1.05 });
    fx.sound('sweep', { at: fx.duration * time(openEnd), volume: 0.32, pitch: 0.82 });
    fx.sound('tick', { at: fx.duration * time(openEnd + blend * 0.5), volume: 0.28, pitch: 1.0 });
  };
}

export default defineEffect({
  id: 'transition.projector-dissolve',
  title: 'Projector slide dissolve',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scenes with two projected pictures overlapping and dissolving into each other on a lit projection wall, swapping scenes on covered.',
  find: {
    en: ['projector slide dissolve', 'projected pictures dissolve together', 'slide projector crossfade', 'two projected images overlapping', 'lantern slide transition', 'double exposure dissolve', 'projector picture overlap'],
    zh: ['投影画面叠化', '幻灯机转场', '两张投影叠化', '投影画面交叉淡化', '放映机叠化'],
  },
  events: ['scene.change', 'level.start', 'level.complete'],
  timing: 'transition',
  duration: 1.6,
  extent: 4,
  params: {
    gate: { default: 0.72, min: 0.46, max: 0.8, about: 'Height of each projected slide as a share of the screen height; each is 1.42 times wider than tall.' },
    separation: { default: 0.5, min: 0, max: 1, about: 'How far the two projectors are out of register: 0 stacks both pictures exactly, 1 offsets and tilts them so both frames show their overlap.' },
    blend: { default: 0.56, min: 0.24, max: 0.8, about: 'Share of the transition spent dissolving between the pictures; larger holds both projected images overlapped longer.' },
    dissolve: { default: 0.5, min: 0, max: 1, about: 'Grain of the dissolve: 0 for a smooth even crossfade, 1 for a mottled dissolve that breaks the new picture through in patches.' },
    curve: { default: 1.6, min: 0.6, max: 2.6, about: 'Easing of the dissolve: 1 is even, higher lingers on the old picture then rushes the change.' },
    weave: { default: 0.5, min: 0, max: 1, about: 'How much the projected frames hunt and flicker like an old slide projector; 0 holds them steady.' },
    lamp: { default: 0.6, min: 0, max: 1, about: 'Strength of the projector lens hot spot and the light spilled onto the wall around the frames; 0 for flat even light.' },
  },
  variants: {
    snap: {
      about: 'A quick, even slide change with the two projectors almost in register and barely a flicker.',
      speed: 1.35,
      params: { blend: 0.3, separation: 0.15, dissolve: 0.05, curve: 1.1, weave: 0.1 },
    },
    twin: {
      about: 'Both pictures held far apart and melting together through heavy grain, for a showy double projection.',
      params: { separation: 1, dissolve: 0.92, blend: 0.72, gate: 0.62, curve: 1.9 },
    },
    lantern: {
      about: 'A slow, restless old-projector change with heavy flicker, a strong hot spot and a soft grain dissolve.',
      speed: 0.78,
      params: { weave: 1, lamp: 0.98, dissolve: 0.35, curve: 2.3, blend: 0.62 },
    },
    clean: {
      about: 'A plain, perfectly aligned cross-dissolve with flat even light and no grain.',
      params: { dissolve: 0, separation: 0, lamp: 0.15, weave: 0, curve: 1.4, blend: 0.5 },
    },
  },
  build: buildProjector(false),
  reduced: buildProjector(true),
});
