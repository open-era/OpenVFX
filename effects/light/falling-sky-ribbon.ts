import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Param = 'strands' | 'length' | 'width' | 'sway' | 'folds' | 'drift' | 'drop' | 'sparkles';

function smooth(t: number): number {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

function makeBuild(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { strands, length, width, sway, folds, drift, drop, sparkles } = fx.p;
    const { gravity, wind, solid } = fx.look;
    const k = Math.sqrt(fx.intensity);
    const count = Math.round(strands);
    const travel = calm ? 0.24 : 1;
    const phase = fx.rand.range(-0.48, 0.48);
    const side = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const duration = fx.duration * 0.93;
    const open = (u: number) => smooth(u / 0.14) * smooth((1 - u) / 0.2);
    const bend = (s: number, u: number, tilt: number) => {
      const wave = TAU * (s * 1.12 - 0.47 * u * travel) + tilt;
      return sway * (Math.sin(wave) + 0.17 * Math.sin(2 * wave + 0.7));
    };
    const swayZ = (s: number, u: number, tilt: number) => {
      const wave = TAU * (s * 1.12 - 0.47 * u * travel) + tilt;
      return sway * 1.05 * (Math.cos(wave) + 0.17 * Math.cos(2 * wave + 0.7));
    };
    const descent = (u: number) => u * (0.44 + 0.56 * u);
    const driftAt = (u: number) => side * drift * (u - 0.5) * travel + 0.055 * wind * descent(u);

    // Each turn is a half twist of the fabric. The bright selvage changes sides
    // where the ribbon presents its edge, without breaking the thread of light.
    for (let i = count - 1; i >= 0; i--) {
      const lane = i === 0 ? 0 : (i % 2 ? -1 : 1) * Math.ceil(i / 2);
      const weight = i === 0 ? 1 : 0.52 + 0.08 * (i % 2);
      const at = i * fx.duration * 0.031;
      const span = length * (i === 0 ? 1 : 0.8);
      const breadth = width * weight * k;
      const tilt = phase + lane * 0.98;
      const twist = (s: number) => Math.PI * folds * s + tilt + 0.54;
      const hem = (s: number) => Math.sin(twist(s));
      const tip = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.46);
      const taper = (s: number) => tip(s) * (0.23 + 0.77 * Math.abs(hem(s)));
      const path = (s: number, u: number, edge = 0): Vec3 => {
        const x = driftAt(u) + side * (lane * (0.86 + 0.42 * width) + bend(s, u, tilt) * (i ? 0.68 : 1));
        const y = span * (0.5 - s) + drop * (0.5 - descent(u) * gravity) * travel;
        const z = lane * (0.68 + 0.32 * width) + swayZ(s, u, tilt) * (i ? 0.68 : 1) + edge * breadth * tip(s) * Math.cos(twist(s)) * open(u);
        return [x + edge * breadth * tip(s) * hem(s) * open(u), y, z];
      };
      const sweep = {
        at, dur: duration, segments: i === 0 ? 40 : 30,
        head: (u: number) => calm ? 1 : smooth(u / 0.46),
        tail: (u: number) => calm ? 0 : smooth((u - 0.51) / 0.49),
      };
      if (!solid) {
        fx.ribbon({
          ...sweep, name: 'silk', path, taper,
          width: u => 1.85 * breadth * open(u),
          color: ['secondary', 'primary', 'accent'], alpha: 0.2, glow: 1,
        });
      }
      fx.ribbon({
        ...sweep, name: 'silk', path, taper, width: u => breadth * open(u),
        color: ['secondary', 'primary', 'accent', 'secondary', 'primary'], glow: 0.35,
      });
      fx.ribbon({
        ...sweep, name: 'folds', path: (s, u) => path(s, u, -0.22), taper,
        width: u => 0.42 * breadth * open(u),
        color: ['accent', 'secondary', 'primary', 'accent', 'secondary'], glow: 0.24,
      });
      fx.ribbon({
        ...sweep, name: 'selvage', path: (s, u) => path(s, u, 0.38),
        taper: s => tip(s) * (0.82 + 0.18 * Math.abs(hem(s))),
        width: u => 0.18 * breadth * open(u),
        color: ['primary', 'core', 'accent', 'core'], glow: 0.9,
      });
    }

    // Shed small stars in successive pockets along the path, then let the wind take them.
    for (let j = 0; j < 5; j++) {
      const s = (j + 0.5) / 5;
      const u = 0.16 + s * 0.57;
      const x = driftAt(u) + side * bend(s, u, phase);
      const y = length * (0.5 - s) + drop * (0.5 - descent(u) * gravity) * travel;
      const z = swayZ(s, u, phase);
      fx.sprites({
        name: 'stardust', sprite: j % 2 ? 'mote' : 'flare', at: u * duration,
        depthOffset: (p) => z + (p.r[3] - 0.5) * width * 1.6 * (0.3 + 0.7 * p.u),
        count: Math.ceil(sparkles * fx.intensity / 5), emit: 0.14, life: [0.32, 0.69],
        from: { shape: 'disc', at: [x, y], r: width * 0.88 }, speed: [0.18 * travel, 1.1 * travel],
        gravity: drop * 0.63 * travel, drag: 1.5, size: [0.035 * k, 0.095 * k],
        sizeOver: keys([0, 0], [0.25, 1], [0.72, 0.48], [1, 0]), alphaOver: fade(0.1, 0.5),
        color: ['core', 'accent', 'primary'], glow: 0.86,
      });
    }
    fx.sound('sweep', { volume: 0.34, pitch: 0.84 });
    fx.sound('sparkle', { at: duration * 0.42, volume: 0.28 });
  };
}

export default defineEffect({
  id: 'light.falling-sky-ribbon',
  title: 'Falling sky light ribbon',
  category: 'light',
  use: 'Place midway down a magical descent to unfurl a twisting ribbon of sky light that sheds stars as it falls.',
  find: {
    en: ['falling sky light ribbon', 'descending luminous streamer', 'twisting aurora silk', 'starlit ribbon falling from above'],
    zh: ['天降光带', '飘落的极光丝带', '星光绸带', '天空垂落的光带'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.8, extent: 3.2, extentMax: 4.15,
  kind: 'trail', objects: [], elemental: true,
  params: {
    strands: { default: 1, min: 1, max: 3, about: 'Number of ribbons falling in succession.' },
    length: { default: 3.6, min: 2.7, max: 4.4, about: 'Length of the unfolded ribbon.' },
    width: { default: 0.56, min: 0.32, max: 0.84, about: 'Width of the fabric when it faces the viewer.' },
    sway: { default: 0.66, min: 0.25, max: 0.98, about: 'Sideways reach of the curling wave.' },
    folds: { default: 2.65, min: 1.4, max: 4.6, about: 'Half turns along the luminous fabric.' },
    drift: { default: 0.62, min: 0.1, max: 2.4, about: 'Sideways travel during the descent.' },
    drop: { default: 2.5, min: 0.6, max: 3.5, about: 'Distance the ribbon falls while unfurling.' },
    sparkles: { default: 35, min: 10, max: 75, about: 'Stars shaken from the creases during the fall.' },
  },
  variants: {
    driftingFolds: {
      about: 'Three folded sky ribbons drift slowly together in a crosswind.',
      params: { strands: 3, drift: 2.3, drop: 0.75, folds: 3.8, width: 0.68, sway: 0.52 },
      colors: ['#58e6cb', '#5551bf', '#ffabc6'], speed: 0.65,
    },
    sunThread: {
      about: 'A slender golden filament drops quickly in a shower of bright sparks.',
      params: { width: 0.48, length: 4, sway: 0.36, drop: 3.3, sparkles: 70, folds: 1.6 },
      colors: ['#f89521', '#a73c20', '#ffcf52'], speed: 1.32,
    },
    moonVeil: {
      about: 'A broad pair of pale violet veils sweeps down without loose stars.',
      params: { width: 0.83, strands: 2, folds: 1.5, sway: 0.9, length: 4.15 },
      colors: ['#cbb8ff', '#6242c7', '#71d6ff'], parts: { stardust: { off: true } },
    },
    fadingEchoes: {
      about: 'Three pale sky ribbons fall in a row as fading echoes that dwindle away.',
      params: { strands: 3, length: 3.9, drop: 3.5, drift: 0.15, sway: 0.36, width: 0.62, folds: 2, sparkles: 10 },
      colors: ['#aebcf2', '#4b4590', '#cbbbe8'], speed: 0.66, glow: 0.66,
      parts: { stardust: { off: true } },
    },
    seedingRows: {
      about: 'Three broad pale ribbons fall in parallel seeding rows, shaking a long wake of frost crystals.',
      params: { strands: 3, width: 0.82, length: 4.3, folds: 1.75, sway: 0.62, drift: 0.28, drop: 2.9, sparkles: 62 },
      colors: ['#bfe6ff', '#2f7bc4', '#ffffff'], speed: 1.02, glow: 0.95,
    },
    doughTwists: {
      about: 'Three thick yellow dough strands twist slowly down together, matte and without sparks.',
      params: { strands: 3, width: 0.84, length: 3.9, folds: 4.4, sway: 0.45, drift: 0.32, drop: 3.15, sparkles: 12 },
      colors: ['#ffd52e', '#a86a17', '#fff0a0'], speed: 0.82, glow: 0.3,
      parts: { stardust: { off: true } },
    },
  },
  build: makeBuild(false), reduced: makeBuild(true),
});
