import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { closedFlowerBud, budHairlineSplits } from '../../shapes/bud-hairline-cracks.ts';

type Params = 'crackCount' | 'reach' | 'crackWidth' | 'jag' | 'splitTime' | 'budSize' | 'moteCount' | 'sway';

const smooth = (x: number) => ease.smooth(clamp01(x));

function make(fx: Fx<Params>, calm: boolean): void {
  const { crackCount, reach, crackWidth, jag, splitTime, budSize, moteCount, sway } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const lean = fx.rand.range(-0.09, 0.09);
  const phase = fx.rand.range(0, TAU);
  const S0 = 1.0 * budSize * k;
  const pos: Vec2 = [0, 0.02];
  // The bud swells into view, holds while the splits spread, then shrinks away shut.
  const fade = (u: number) => smooth(u / 0.07) * smooth((0.97 - u) / 0.18);
  const size = (u: number) => S0 * fade(u);
  const rot = (u: number) => (calm ? lean * 0.5 : lean + sway * Math.sin(TAU * 0.85 * u + phase) * smooth(u / 0.15));

  // The closed flower bud: the prop the cracks happen to.
  fx.shape(closedFlowerBud, {
    name: 'bud', pos, size, rot,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.06,
    p: { girth: 1, crease: 1, glint: 1 },
  });

  // Hairline splits spreading up from the base of the bud.
  const start = 0.14;
  const grow = (u: number) => ease.outCubic(clamp01((u * dur - start) / splitTime));
  fx.shape(budHairlineSplits, {
    name: 'cracks', pos, size, rot,
    color: 'core', color2: 'accent', color3: 'secondary',
    glow: 0.55,
    p: {
      grow,
      cracks: Math.round(crackCount),
      reach,
      width: crackWidth,
      jag,
      branch: 1,
      fan: 1.45,
      root: 0,
      bloom: 1,
    },
  });

  // Pollen motes lifting from the fresh splits; they finish well before the bud shrinks away.
  const emitAt = start + splitTime * 0.25;
  const emitDur = Math.max(0.15, Math.min(splitTime * 0.55, dur - 0.42 - emitAt - 0.95));
  const motes = Math.max(1, Math.round(moteCount * fx.intensity));
  fx.sprites({
    name: 'motes', sprite: 'mote', at: emitAt, emit: emitDur,
    count: motes, life: [0.55, 0.95],
    from: { shape: 'disc', at: [0, 0.26], r: 0.32 * k },
    dir: Math.PI / 2, spread: 1.7, speed: [0.3 * k, 0.85 * k],
    gravity: -0.55 * k, drag: 1.6,
    size: [0.03 * k, 0.06 * k], sizeOver: (u) => 1 - u * u,
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // Fine powder shaken loose from the cracks, settling downward.
  const dust = Math.max(2, Math.round(moteCount * 0.45 * fx.intensity));
  fx.sprites({
    name: 'dust', sprite: 'shard', at: emitAt, emit: emitDur * 1.15,
    count: dust, life: [0.5, 0.85],
    from: { shape: 'disc', at: [0, 0.0], r: 0.34 * k },
    dir: -Math.PI / 2, spread: 2.2, speed: [0.15 * k, 0.5 * k],
    gravity: 2.4 * k, drag: 1.8, spin: [-6, 6],
    size: [0.03 * k, 0.055 * k], aspect: [1.1, 1.7],
    sizeOver: (u) => 1 - u * u,
    color: ['secondary', 'accent', 'primary'], glow: 0.25,
  });

  fx.sound('tick', { at: start + 0.05, pitch: 1.6, volume: 0.16 });
  fx.sound('sparkle', { at: start + splitTime * 0.55, pitch: 1.35, volume: 0.1 });
}

export default defineEffect<Params>({
  id: 'nature.bud-hairline-cracks',
  title: 'Hairline cracks on flower bud',
  category: 'nature',
  use: 'Place on a closed flower bud when fine hairline splits creep across its petals before it opens or bursts, for a nature awaken, charge-up or transformation.',
  find: {
    en: ['hairline cracks on flower bud', 'fine cracks spreading over a closed bud', 'bud cracking before bloom', 'flower bud splitting', 'hairline splits across petals'],
    zh: ['花苞上的细裂纹', '闭合花苞出现裂纹', '花蕾裂开细缝', '花苞表面细裂', '花苞裂开'],
  },
  events: ['spawn', 'spell.cast', 'hit.light'],
  timing: 'once', duration: 2.4,
  extent: 1.3, extentMax: 1.7,
  kind: 'branch', objects: ['bud'], elemental: true,
  params: {
    crackCount: { default: 5, min: 2, max: 8, about: 'Number of hairline splits that spread up the bud.' },
    reach: { default: 0.92, min: 0.5, max: 1, about: 'Share of the bud height the longest splits climb.' },
    crackWidth: { default: 0.02, min: 0.012, max: 0.034, about: 'Thickness of the hairline splits.' },
    jag: { default: 1, min: 0.35, max: 1.7, about: 'Crookedness of the splits.' },
    splitTime: { default: 1.05, min: 0.55, max: 1.5, about: 'Seconds the splits take to spread across the bud.' },
    budSize: { default: 1, min: 0.72, max: 1.28, about: 'Size of the closed bud, its sepals and stem.' },
    moteCount: { default: 12, min: 3, max: 24, about: 'Pollen motes and powder grains shaken loose by the splits.' },
    sway: { default: 0.06, min: 0, max: 0.16, about: 'Gentle sway of the bud in radians; 0 holds it still.' },
  },
  variants: {
    pale: {
      about: 'A small pale bud takes only a few fine splits with little pollen.',
      colors: ['#ffd3e0', '#b34a78', '#fff3f7', '#ffffff'],
      params: { crackCount: 2, reach: 0.55, crackWidth: 0.014, budSize: 0.76, moteCount: 4, splitTime: 0.7, sway: 0.03 },
    },
    ember: {
      about: 'A large charred bud splits wide with glowing hot seams and many drifting sparks.',
      colors: ['#ff8a2a', '#5a1d12', '#ffe066', '#fff8dc'],
      params: { crackCount: 8, reach: 1, crackWidth: 0.032, jag: 1.5, budSize: 1.22, moteCount: 22, splitTime: 0.75 },
    },
    slowCreak: {
      about: 'A big bud cracks slowly with three wide splits while a cloud of pollen drifts up.',
      speed: 0.82,
      params: { crackCount: 3, reach: 0.96, crackWidth: 0.026, budSize: 1.18, moteCount: 20, splitTime: 1.45, sway: 0.14 },
    },
    swiftSnap: {
      about: 'A tight little bud snaps full of splits in under a second and flings a burst of powder.',
      colors: ['#9be8ff', '#3a5bd0', '#f6a4ff', '#ffffff'],
      params: { crackCount: 6, reach: 1, crackWidth: 0.019, budSize: 0.86, moteCount: 24, splitTime: 0.55, sway: 0.02 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
