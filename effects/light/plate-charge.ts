import { defineEffect, ease } from '../../core/index.ts';
import { buildCollectorPlateMesh, buildPolarityPairMesh, collectorPlate, polarityPair } from '../../shapes/plate-charge.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'light.plate-charge',
  title: 'Glowing charges building between plates',
  category: 'light',
  use: 'Centre this on the gap of a parallel-plate capacitor as it stores energy before firing.',
  find: {
    en: ['glowing charges building between plates', 'parallel plate capacitor charging', 'positive and negative charge buildup', 'electric field between electrodes', 'charge separation'],
    zh: ['极板间发光电荷逐渐积聚', '平行板电容器充电', '正负电荷分离', '电极之间的电场'],
  },
  events: ['pickup.powerup'],
  timing: 'once', duration: 2.4, extent: 2.1, extentMax: 2.65,
  kind: 'lamprow', objects: ['plates'], elemental: true,
  params: {
    span: { default: 1.9, min: 1.5, max: 2.45, about: 'Half length of each electrode.' },
    gap: { default: 0.97, min: 0.7, max: 1.48, about: 'Distance from the centre to each collecting face.' },
    thickness: { default: 0.31, min: 0.2, max: 0.48, about: 'Depth of the metal plates and their contacts.' },
    pairs: { default: 5, min: 3, max: 7, about: 'Number of opposing charge pairs at full power.' },
    radius: { default: 0.2, min: 0.105, max: 0.25, about: 'Radius of a stored charge, limited by the spacing between neighbours.' },
    buildup: { default: 0.55, min: 0.28, max: 0.62, about: 'Fraction of the play spent adding new charge pairs.' },
    field: { default: 0.052, min: 0.028, max: 0.09, about: 'Thickness of the field lines connecting the charges.' },
  },
  variants: {
    pocket: { about: 'Three large pairs fill a small capacitor in a quick beat.', scale: 0.75, speed: 1.5, params: { pairs: 3, span: 1.5, radius: 0.23, gap: 0.75 } },
    highVoltage: { about: 'Widely spaced plates hold a dense bank of bright field lines.', colors: ['#47cfff', '#35259b', '#ff658a'], params: { gap: 1.46, pairs: 7, field: 0.056, span: 2.38 } },
    slowTrickle: { about: 'Small charges collect slowly on thin plates with barely visible field lines.', speed: 0.65, params: { thickness: 0.2, radius: 0.11, field: 0.028, buildup: 0.62, pairs: 5 } },
  },
  build(fx) {
    const { span, gap, thickness, pairs, radius, buildup, field } = fx.p as Record<
      'span' | 'gap' | 'thickness' | 'pairs' | 'radius' | 'buildup' | 'field', number>;
    const count = Math.round(pairs);
    const step = 1.72 * span / count;
    const power = Math.sqrt(fx.intensity);
    const r = Math.min(radius * power, step * 0.41, gap * 0.33);
    const lineWidth = field * power * (fx.look.theme.pixel > 0 ? 1.65 : 1);
    const seat = gap - 1.18 * r;
    const calm = fx.reduced;
    const stored = (u: number) => smooth((u - 0.05) / (buildup + 0.12));
    const release = (u: number) => 1 - smooth((u - 0.78) / 0.125);
    const open = (u: number) => smooth(u / 0.11) * (1 - smooth((u - 0.86) / 0.12));

    for (const side of [1, -1]) {
      fx.mesh({
        name: 'plates', pos: [0, 0, side * (gap + 0.43 * thickness)],
        size: open, variation: 0,
        geometry: buildCollectorPlateMesh(span, thickness, side),
        color: 'secondary', color2: side > 0 ? 'accent' : 'primary', color3: 'core',
        emissive: 0.16, rim: 0.36,
        fallback: {
          shape: collectorPlate,
          spec: {
            name: 'plates', pos: [0, side * (gap + 0.43 * thickness)],
            size: [u => span * open(u), u => thickness * open(u)],
            color: 'secondary', color2: side > 0 ? 'accent' : 'primary', color3: 'core',
            p: { side, energy: u => stored(u) * release(u), reach: u => 0.9 * stored(u) },
          },
        },
      });
    }

    // Charge sites fill from the middle out, alternating left and right. Each pair stays
    // at its site after separating; the two rows reach full capacity together.
    const hand = fx.rand.next() < 0.5 ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const slot = (i % 2 === 0 ? 1 : -1) * (Math.floor(i / 2) + (count % 2 ? i % 2 : 0.5));
      const x = hand * slot * step;
      const start = 0.035 + buildup * (i + fx.rand.next() * 0.23) / count;
      const drift = (fx.rand.next() - 0.5) * step * 0.7;
      const size = r * (0.91 + 0.09 * fx.rand.next());
      const zLane = (i % 2 === 0 ? 1 : -1) * (0.06 + 0.04 * (i / Math.max(1, count)));
      const travel = (u: number) => smooth((u - start) / 0.155);
      const fill = (u: number) => smooth((u - start) / 0.085) * release(u);
      const y = (u: number) => seat * (calm ? 1 : 0.08 + 0.92 * travel(u));
      const centre = (u: number) => x + (calm ? 0 : drift * (1 - travel(u)));
      fx.ribbon({
        name: 'fieldLines', dur: fx.duration, head: u => 0.5 + 0.5 * fill(u), tail: u => 0.5 - 0.5 * fill(u), segments: 12,
        color: ['primary', 'secondary', 'accent'], glow: 0.45,
        path: (s, u) => [
          centre(u) + 0.12 * (x / span) ** 3 * Math.sin(Math.PI * s),
          (2 * s - 1) * y(u),
          zLane + 0.09 * Math.sin(Math.PI * s) * (i % 2 === 0 ? 1 : -1),
        ],
        width: u => lineWidth * fill(u) * travel(u) * (0.58 + 0.42 * stored(u)),
        taper: s => 1 - 0.25 * Math.sin(Math.PI * s),
      });
      const half = (u: number) => size / 0.54 * fill(u) * (0.72 + 0.28 * stored(u));
      fx.mesh({
        name: 'charges', variation: 0,
        pos: u => [centre(u), -zLane, 0],
        size: u => fill(u) > 0 ? (y(u) / Math.max(0.01, seat)) * (0.78 + 0.22 * stored(u)) : 0,
        geometry: buildPolarityPairMesh(seat, size * 0.96),
        color: i % 2 === 0 ? 'accent' : 'primary', color2: i % 2 === 0 ? 'primary' : 'accent', color3: 'core',
        emissive: 0.68, rim: 0.42,
        fallback: {
          shape: polarityPair,
          spec: {
            name: 'charges', pos: u => [centre(u), 0],
            size: [half, u => half(u) > 0 ? y(u) + half(u) : 0],
            color: 'primary', color2: 'accent', color3: 'core', glow: 0.38,
            p: { separation: u => y(u) / Math.max(0.0001, half(u)), energy: u => 0.42 + 0.58 * stored(u) },
          },
        },
      });
    }
    fx.sound('shield', { volume: 0.48, pitch: 0.86 });
    fx.sound('pop', { at: fx.duration * (0.19 + buildup * (count - 1) / count), volume: 0.32, pitch: 1.4 });
  },
});
