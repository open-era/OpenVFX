import { defineEffect } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { ruleCuts, ruleGlint, ruleLeaf, ruleLeafSolid, rulePin, rulePinSolid } from '../../shapes/engraved-folding-scale.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

type Controls = 'length' | 'breadth' | 'divisions' | 'depth' | 'opening' | 'tilt' | 'pinSize';

function mechanism(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { length, breadth, divisions, depth, opening, tilt, pinSize } = fx.p;
    const dur = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const angle = tilt + fx.rand.range(-0.04, 0.04);
    const spindle = fx.rand.range(-1.2, 1.2);
    const scale = (u: number) => k * smooth(u / 0.105) * smooth((0.965 - u) / 0.14);
    // Consecutive leaves turn in opposite directions. The delay runs backwards
    // on return, so the free end tucks in before the heel closes.
    const foldedAngle = calm ? 0.17 : Math.acos(Math.min(0.41, 1.27 * breadth / length));
    const bend = (i: number, u: number) => {
      const open = smooth((u - 0.04 - i * 0.047) / opening);
      const fold = smooth((u - 0.61 - (3 - i) * 0.037) / 0.185);
      return (1 - open + fold) * foldedAngle * (i % 2 ? -1 : 1);
    };
    // Centre the chain between its endpoints, then rotate it as a unit.
    const joint = (index: number, u: number): Vec2 => {
      let x = 0, y = 0;
      for (let j = 0; j < 4; j++) {
        const a = angle + bend(j, u);
        const offset = (j < index ? 0.5 : -0.5) * length;
        x += Math.cos(a) * offset;
        y += Math.sin(a) * offset;
      }
      const s = scale(u);
      return [x * s, y * s];
    };
    const LEAF_DEPTH = 0.056;
    const LEAF_STEP = 0.064;
    const leafZ = (i: number) => (i - 1.5) * LEAF_STEP;
    const leafSolid = ruleLeafSolid(length, breadth, LEAF_DEPTH);
    const pinSolid = rulePinSolid(0.86 * breadth * pinSize, LEAF_STEP + LEAF_DEPTH + 0.034);
    for (let i = 0; i < 4; i++) {
      const z0 = leafZ(i);
      const rot = (u: number) => angle + bend(i, u);
      const pos = (u: number): Vec2 => {
        const a = joint(i, u), b = joint(i + 1, u);
        return [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
      };
      const posMesh = (u: number): Vec3 => {
        const p = pos(u);
        return [p[0], p[1], z0 * scale(u)];
      };
      const posFront = (dz: number) => (u: number): Vec3 => {
        const p = pos(u);
        return [p[0], p[1], (z0 + LEAF_DEPTH * 0.5 + dz) * scale(u)];
      };
      const size = [(u: number) => (length * 0.5 + breadth) * scale(u), (u: number) => breadth * scale(u)] as const;
      const leaf = { pos, rot, size, dur, glow: 0 };
      fx.mesh({
        name: 'leaves', dur, space: 'view', geometry: leafSolid, size: scale, pos: posMesh,
        rot,
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0,
        fallback: {
          shape: ruleLeaf,
          spec: {
            ...leaf, color: 'primary', color2: 'secondary', color3: 'accent',
            p: { shade: u => 0.23 * Math.abs(bend(i, u)) + 0.04 * (i % 2) },
          },
        },
      });
      fx.shape(ruleCuts, {
        ...leaf, pos: posFront(0.004), facing: 'upright', name: 'graduations', color: 'secondary', color2: 'primary', color3: 'core',
        p: { divisions: Math.round(divisions), depth },
      });
      fx.shape(ruleGlint, {
        ...leaf, pos: posFront(0.01), facing: 'upright', name: 'polish', color: 'accent', color2: 'core',
        p: { travel: u => ((u - opening - 0.11) / 0.078 - i - 0.5) * length / (length * 0.5 + breadth) },
      });
    }
    for (let i = 1; i < 4; i++) {
      const zMid = (leafZ(i - 1) + leafZ(i)) * 0.5;
      const pinRot = (u: number) => spindle + i * 1.17 + bend(i, u);
      const pinSpec = {
        dur, pos: (u: number) => joint(i, u), size: (u: number) => 1.42 * breadth * pinSize * scale(u),
        rot: pinRot, glow: 0,
        color: 'secondary', color2: 'accent', color3: 'core',
      } as const;
      fx.mesh({
        name: 'pivots', dur, space: 'view', geometry: pinSolid, size: scale,
        pos: (u: number): Vec3 => {
          const j = joint(i, u);
          return [j[0], j[1], zMid * scale(u)];
        },
        rot: pinRot,
        color: 'secondary', color2: 'accent', color3: 'core', rim: 0.5, emissive: 0,
        fallback: { shape: rulePin, spec: pinSpec },
      });
    }
    fx.sound('whoosh', { at: dur * 0.06, pitch: 1.4, volume: 0.23 });
    fx.sound('pop', { at: dur * (opening + 0.181), pitch: 1.7, volume: 0.38 });
    fx.sound('pop', { at: dur * 0.87, pitch: 0.85, volume: 0.32 });
  };
}

export default defineEffect({
  id: 'ambient.engraved-folding-scale',
  title: 'Engraved folding scale',
  category: 'ambient',
  use: 'Centre this hinged ruler on a crafting selection as it unrolls to show a measurement and folds away.',
  find: {
    en: ['engraved scale unrolls and folds', 'folding ruler', 'graduated measuring stick', 'jointed rule', 'unfold measuring tool'],
    zh: ['刻度折尺展开收拢', '带刻度的量尺', '折叠尺', '铰接测量尺'],
  },
  events: ['ui.select', 'ui.confirm'], timing: 'once', duration: 2.4,
  extent: 3.05, extentMax: 3.75, kind: 'sweep', objects: ['leaves', 'graduations', 'pivots'],
  params: {
    length: { default: 1.35, min: 1.12, max: 1.65, about: 'Distance between consecutive hinges.' },
    breadth: { default: 0.26, min: 0.19, max: 0.31, about: 'Half width of the engraved stock before bevelling.' },
    divisions: { default: 8, min: 4, max: 12, about: 'Number of graduation intervals on each leaf.' },
    depth: { default: 1, min: 0.65, max: 1.23, about: 'How far the cuts extend in from the rim.' },
    opening: { default: 0.26, min: 0.18, max: 0.34, about: 'Fraction of the play each hinge takes to open.' },
    tilt: { default: 0.15, min: -0.45, max: 0.52, about: 'Angle in radians of the straight measuring edge.' },
    pinSize: { default: 0.68, min: 0.44, max: 0.86, about: 'Diameter of each pivot relative to the width of a leaf.' },
  },
  variants: {
    pocket: { about: 'A short, quick rule with sparse marks for inspecting small items.', scale: 0.78, speed: 1.35, params: { length: 1.13, divisions: 4, tilt: -0.28 } },
    surveyor: { about: 'A long slender scale with fine graduations for sighting a distance.', params: { length: 1.65, breadth: 0.2, divisions: 12, tilt: 0.41, opening: 0.33 }, colors: ['#b3ede4', '#19596a', '#ff8946'] },
    brass: { about: 'Wide brass leaves and large rivets for a heavy workshop tool.', colors: ['#f0b84d', '#633423', '#fff2b1'], params: { breadth: 0.31, pinSize: 0.85, depth: 1.2, tilt: 0 }, speed: 0.84 },
  },
  build: mechanism(false), reduced: mechanism(true),
});
