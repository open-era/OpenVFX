import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { latchBolt, latchGlint, latchGrip, latchHardware, latchMainPlate, latchRightPlate } from '../../shapes/metal-latch-flash.ts';

export default defineEffect({
  id: 'ambient.metal-latch-flash',
  title: 'Metal latch flash',
  category: 'ambient',
  use: 'Place over a door or chest as its slide bolt catches, flashes once and dims.',
  find: {
    en: ['metal latch flash dim', 'brief bright metal latch flash', 'sliding door bolt glint', 'barrel latch clicks shut', 'steel catch gleam fades'],
    zh: ['金属门闩闪光后变暗', '插销闪亮', '门栓扣紧', '铁锁扣反光'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 0.82,
  extent: 1.85,
  extentMax: 2.35,
  kind: 'glints',
  objects: ['latch'],
  params: {
    span: { default: 1.44, min: 1.05, max: 1.72, about: 'Half span of the hardware and its reflections.' },
    plate: { default: 0.34, min: 0.29, max: 0.46, about: 'Height of the screw plates relative to the latch.' },
    barrel: { default: 0.095, min: 0.063, max: 0.135, about: 'Thickness of the sliding steel rod.' },
    grip: { default: 0.45, min: 0.31, max: 0.65, about: 'Drop of the ball grip below the bolt.' },
    band: { default: 0.24, min: 0.11, max: 0.52, about: 'Width of the bright strip sweeping across the metal.' },
    decay: { default: 0.34, min: 0.21, max: 0.49, about: 'Seconds for the flash to dim after contact.' },
    radius: { default: 0.46, min: 0.27, max: 0.64, about: 'Reach of the reflection on the receiving strap.' },
    flecks: { default: 6, min: 3, max: 11, about: 'Number of short metal sparks scattered by the catch.' },
  },
  variants: {
    brightSnap: {
      about: 'A brief bright silver flash marks a latch snapping home.',
      colors: ['#a8d5ed', '#435976', '#ffffff', '#fffbdc'], speed: 1.55,
      params: { radius: 0.63, band: 0.5, decay: 0.23, flecks: 9 },
    },
    brass: {
      about: 'A chunky brass latch shines slowly on an old chest.',
      colors: ['#ebac48', '#783720', '#ffea96', '#fffcd4'], speed: 0.8,
      params: { plate: 0.45, barrel: 0.13, grip: 0.58, decay: 0.47, flecks: 4 },
    },
    quiet: {
      about: 'A small blued catch gives a narrow glint without loose sparks.',
      colors: ['#7392b6', '#28324c', '#bdefff'], scale: 0.8,
      params: { grip: 0.32, radius: 0.28, barrel: 0.07, band: 0.13 }, parts: { sparks: { off: true } },
    },
    gateGlintTrail: {
      about: 'A long silver glint sweeps along a sliding gate bolt and fades over the catch.',
      colors: ['#6487a3', '#172637', '#edffff', '#f9ffff'], speed: 0.45,
      params: { span: 1.62, plate: 0.29, barrel: 0.133, band: 0.36, decay: 0.49 },
      parts: { flash: { off: true }, sparks: { off: true } },
    },
  },
  build(fx) {
    const p = fx.p;
    const span = p.span * Math.sqrt(fx.intensity);
    const contact = 0.115;
    const flash = keys([0, 0], [contact / 0.8, 1], [(contact + p.decay * 0.4) / 0.8, 0.37], [(contact + p.decay) / 0.8, 0], [1, 0]);
    const exit = (u: number) => Math.max(0, (u - 0.64) / 0.36);
    const size = (u: number) => span * (1 - exit(u) ** 2);
    const slide = (u: number) => 0.25 * (1 - Math.min(1, u * 0.8 / contact) ** 2);
    const sweep = (u: number) => -0.87 + 1.97 * ease.outCubic(Math.min(1, u * 0.8 / (contact + p.decay * 0.31)));
    const fade = fx.look.solid > 0 ? 1 : fall(0.58);
    // The hardware is a solid prop standing in space: mounting plates behind, the sliding bolt and its rolled
    // straps in front, and the hanging grip below. Flat hosts read the front silhouette of the solids, and the
    // original drawn hardware is kept as the Canvas 2D fallback so that view is unchanged.
    // The solids sit slightly deeper and lower along the flat view's 30-degree ray so their 2D silhouette keeps the
    // drawn hardware's exact place while the glint and sparks remain in front of them in space.
    const back = [0, 0.26, -0.26 / Math.sqrt(3)] as const;
    const plateMetal = {
      name: 'latch', dur: 0.8, alpha: fade, color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const,
      emissive: 0, rim: 0.65, variation: 0,
    };
    const slidingBolt = { ...plateMetal, color: 'accent' as const, color2: 'primary' as const, color3: 'core' as const };
    const steel = { ...plateMetal, color: 'primary' as const, color2: 'secondary' as const };
    // Each solid is authored in its reference unit and its parameter is carried as the layer's uniform scale.
    const plates = { ...plateMetal, size: (u: number) => size(u) * (p.plate / 0.34) };
    const bolt = { ...slidingBolt, size: (u: number) => size(u) * (p.barrel / 0.095) };
    const grip = { ...steel, size: (u: number) => size(u) * (p.grip / 0.45) };
    fx.mesh({
      ...plates, geometry: latchMainPlate(p.plate), pos: back,
      fallback: {
        shape: latchHardware,
        spec: {
          name: 'latch', dur: 0.8, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: fade,
          p: { height: p.plate, radius: p.barrel, grip: p.grip, band: p.band, slide, shine: flash, sweep },
        },
      },
    });
    fx.mesh({ ...plates, geometry: latchRightPlate(p.plate), pos: back, fallback: 'none' });
    fx.mesh({ ...bolt, geometry: latchBolt(p.barrel), pos: back, radius: (u: number) => -slide(u) * size(u), fallback: 'none' });
    fx.mesh({ ...grip, geometry: latchGrip(p.grip), pos: back, radius: (u: number) => (-0.08 - slide(u)) * size(u), fallback: 'none' });
    const peak = keys([0, 0], [0.16, 1], [0.47, 0.47], [1, 0]);
    const frame = 0.8 + p.radius;
    // Tight quads around the drawn glints: the same pixels as the wide quads, without a large empty margin.
    const flashSize = 1.35 * p.radius * span;
    fx.shape(latchGlint, {
      name: 'flash', at: contact * 0.5, dur: p.decay + contact * 0.5,
      size: flashSize, color: 'primary', color2: 'core', glow: 0.78,
      pos: [0.74 * span, 0.11 * span],
      p: { centerX: 0, centerY: 0, reach: (u: number) => peak(u) / 1.35,
        breadth: p.band, tilt: (u: number) => 0.06 + 0.28 * u,
        wiggle: 0.15 * (frame * span) / flashSize },
    });
    const count = Math.round(p.flecks * fx.intensity);
    const sparkSize = 0.26 * span;
    for (let i = 0; i < count; i++) {
      const angle = 0.65 + (i + 0.5) * 2.38 / count;
      const reach = i % 2 ? 0.31 : 0.54;
      const travel = (u: number) => reach * ease.outCubic(u);
      fx.shape(latchGlint, {
        name: 'sparks', at: contact + 0.012 * (i % 4), dur: 0.18 + 0.043 * (i % 4),
        size: sparkSize, color: 'accent', color2: 'core', glow: 0.65,
        pos: (u: number): [number, number] => [(0.74 + Math.cos(angle) * travel(u)) * span, (0.11 + Math.sin(angle) * travel(u)) * span],
        p: {
          centerX: 0, centerY: 0,
          reach: (u: number) => 0.092 * (1 - u * u) * 1.42 / 0.26, breadth: 0.36, tilt: angle * 0.16,
          wiggle: 0.15 * 1.42 / 0.26,
        },
      });
    }
    fx.sound('hit', { at: contact, pitch: 1.7, volume: 0.34 });
  },
});
