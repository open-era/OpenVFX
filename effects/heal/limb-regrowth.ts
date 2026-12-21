import { defineEffect, fall } from '../../core/index.ts';
import { budPulse, sproutingArm } from '../../shapes/limb-regrowth.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t*t*(3-2*t);
}

export default defineEffect({
  id: 'heal.limb-regrowth',
  title: 'Regrowing limb with a glowing pulse',
  category: 'heal',
  use: 'Center on a missing forearm to show tissue knitting from left to right and five fingers unfolding in a healing pulse.',
  find: {
    en: ['regrowing limb glowing pulse', 'organic arm regeneration', 'hand growing back', 'restore severed limb', 'healing pulse through veins', 'fingers reform'],
    zh: ['断肢再生', '手臂再生光脉冲', '手指重新长出', '肢体修复', '血管发光', '治愈脉冲'],
  },
  events: ['respawn'],
  timing: 'once',
  duration: 2,
  extent: 1.75,
  extentMax: 2.22,
  kind: 'figure',
  objects: ['limb'],
  elemental: true,
  params: {
    reach: { default: 1.5, min: 1, max: 1.9, about: 'Half the span of the restored arm and hand.' },
    girth: { default: 1, min: 0.74, max: 1.23, about: 'Thickness of the forearm at the root and wrist.' },
    fan: { default: 1, min: 0.55, max: 1.6, about: 'How far the four fingers spread apart as they open.' },
    growth: { default: 0.64, min: 0.45, max: 0.74, about: 'Fraction of the play spent growing from stump to fingertip.' },
    radius: { default: 0.34, min: 0.24, max: 0.5, about: 'Radius of the pulsing ring relative to arm length.' },
    count: { default: 18, min: 6, max: 40, about: 'Total number of motes shed by the three growth surges.' },
    band: { default: 0.028, min: 0.014, max: 0.046, about: 'Thickness of the bright moving rim.' },
  },
  variants: {
    quickMend: { about: 'A short green restoration for a minor wound.', speed: 1.38, colors: ['#77efa8', '#187467', '#d9ff82'], params: { growth: 0.48, count: 7, reach: 1.15 } },
    giant: { about: 'A broad amber forearm reforms slowly with widely splayed fingers.', colors: ['#ffc54b', '#b73836', '#fffca1'], params: { reach: 1.85, girth: 1.22, fan: 1.52, growth: 0.73, radius: 0.46 } },
    spectral: { about: 'A slender violet hand returns with a shower of cold sparks.', colors: ['#a17aff', '#5341a1', '#72ffff'], params: { girth: 0.78, count: 36, band: 0.016, fan: 0.65 }, speed: 0.85 },
  },
  build(fx) {
    const { reach, girth, fan, growth, radius, count, band } = fx.p as Record<'reach' | 'girth' | 'fan' | 'growth' | 'radius' | 'count' | 'band', number>;
    const size = reach * Math.sqrt(fx.intensity);
    const bend = fx.rand.range(-0.085, 0.12);
    const front = (u: number) => -0.64 + 1.67 * smooth(u / growth);
    const beat = (u: number) => (0.5 - 0.5 * Math.cos(6 * Math.PI * u / growth)) ** 2;
    // Build in 3D first: the regrowing arm is an upright plate standing in the scene, turned toward
    // the raised floor camera and yawed so its elbow starts back in depth and its hand reaches
    // toward the viewer. It sweeps forward in depth as it grows, the pulse ring rides the same
    // plane at the growing edge one thickness in front, and the motes fan out around that edge.
    // Flat hosts ignore z and facing, so the 2D sheet is drawn exactly as before.
    const yaw = -0.34;
    const pitch = 0.38;
    const cp = Math.cos(pitch);
    const face: [number, number, number] = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
    const slopeX = -Math.tan(yaw);
    const slopeY = -Math.tan(pitch) / Math.cos(yaw);
    const armSize = (u: number) => size * (1 - smooth((u - 0.76) / 0.21));
    // Depth of the whole card: the stump sits behind the floor plane and the arm reaches forward.
    const armZ = (u: number) => (-0.18 + 0.36 * smooth(u / growth)) * armSize(u);
    const proud = 0.04 * size;
    fx.shape(sproutingArm, {
      name: 'limb', size: armSize, dur: 2,
      pos: (u): [number, number, number] => [0, 0, armZ(u)],
      facing: face,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.17,
      p: { girth, fan, front, bend, beat },
      alpha: u => smooth(u / 0.065) * (1 - smooth((u - 0.8) / 0.18)),
    });
    fx.shape(budPulse, {
      name: 'pulse', dur: 2 * growth, size: 1.25 * size, color: 'core', color2: 'accent', glow: 0.85,
      pos: (u): [number, number, number] => [0, 0, armZ(u * growth) + proud],
      facing: face,
      p: { radius: radius / 1.25, band, bend, front: u => front(u * growth) / 1.25, beat: u => beat(u * growth) },
      alpha: u => smooth(u / 0.09) * (1 - smooth((u - 0.8) / 0.2)),
    });
    for (let i = 0; i < 3; i++) {
      const t = growth * (i + 0.5) / 3;
      const x = front(t);
      const y = bend*(x+0.7)+0.046*Math.sin(3.6*x);
      // Each surge is shed at the growing edge's depth on the arm plane, then fans through depth.
      const baseZ = armZ(t) + proud + slopeX * x * size * 0.88 + slopeY * y * size;
      fx.sprites({
        name: 'cells', sprite: 'mote', at: 2 * t, count: count * fx.intensity / 3, emit: 0.11,
        from: { shape: 'ring', r: radius * size * 0.42, at: [x * size * 0.88, y * size] },
        depthOffset: (p) => baseZ + (p.r[3] - 0.5) * 0.34 * size * (0.35 + 0.65 * p.u) + 0.10 * size * p.u,
        life: [0.24, 0.46], speed: [0.45, 1.15], drag: 2.9, gravity: -1.65,
        size: [0.045, 0.09], sizeOver: fall(0.23), color: ['core', 'accent', 'primary'], glow: 0.8,
      });
    }
    fx.sound('hit', { at: growth, volume: 0.22, pitch: 1.4 });
  },
});
