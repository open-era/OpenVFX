import { defineEffect, ease, keys } from '../../core/index.ts';
import { thickeningPool, thickeningRing } from '../../shapes/thickening-ring.ts';

const D = 2.2;

export default defineEffect({
  id: 'liquid.thickening-amber-ring',
  title: 'Thickening amber ring',
  category: 'liquid',
  use: 'Centre on a drop, puddle or rune of honey as its thin amber ring swells thick and ripens from amber to green.',
  find: {
    en: [
      'thickening amber circle turning green',
      'amber ring thickens and turns green',
      'widening amber stroke turns green',
      'viscous honey circle changes colour',
      'thick amber puddle circle',
      'amber circle ripens green',
    ],
    zh: ['加粗的琥珀圆环变绿', '琥珀色圆环加粗转绿', '变稠的琥珀圆环', '圆环加粗变色', '蜂蜜圆环变绿'],
  },
  events: ['pickup.item', 'spawn'],
  timing: 'once',
  duration: D,
  extent: 1.75,
  center: [0, -0.08],
  extentMax: 2.5,
  kind: 'liquid',
  objects: [],
  params: {
    radius: { default: 1.05, min: 0.72, max: 1.42, about: 'Radius of the circle in units.' },
    thickness: { default: 0.36, min: 0.16, max: 0.62, about: 'How thick the band grows, in units.' },
    greening: { default: 1, min: 0, max: 1, about: 'How far the amber turns green by the end; 0 leaves it all amber.' },
    turnTime: { default: 1.25, min: 0.45, max: 1.7, about: 'Seconds into the play when the amber has fully turned green.' },
    swell: { default: 0.16, min: 0, max: 0.35, about: 'How much the circle widens as it thickens; 0 keeps its first size.' },
    sag: { default: 0.45, min: 0, max: 1, about: 'How much the bottom of the ring sags and swells; 0 keeps it even.' },
    lumps: { default: 0.35, min: 0, max: 1, about: 'How uneven the ring edge and thickness are; 0 for a smooth circle.' },
    gloss: { default: 0.85, min: 0, max: 1.3, about: 'Strength of the wet highlight along the top; 0 for none.' },
    pool: { default: 0.95, min: 0.35, max: 1, about: 'How much of the inside the liquid fills at its thickest; 1 meets the ring centre.' },
    drops: { default: 7, min: 0, max: 16, about: 'Drips that fall from the bottom each second; 0 for none.' },
    dropSize: { default: 0.085, min: 0.045, max: 0.16, about: 'Half-size of each drip, in units.' },
  },
  variants: {
    honey: {
      about: 'Golden honey thickens slowly into a deep amber circle that never turns green, with heavy sagging drips.',
      colors: ['#f2a51e', '#8a4510', '#ffd67a', '#fff1c6'],
      speed: 0.78,
      params: {
        greening: 0, radius: 0.98, thickness: 0.52, swell: 0.22, sag: 0.8, lumps: 0.5, gloss: 1.15,
        pool: 0.96, drops: 11, dropSize: 0.11, turnTime: 1.6,
      },
    },
    toxic: {
      about: 'A sickly lime circle thickens fast and thin, throwing off many small bright green drips.',
      colors: ['#b9f02a', '#3f7a14', '#e6ff6a', '#f7ffe0'],
      speed: 1.25,
      params: {
        greening: 1, radius: 0.9, thickness: 0.28, swell: 0.28, sag: 0.2, lumps: 0.55, gloss: 1.1,
        pool: 0.55, drops: 15, dropSize: 0.055, turnTime: 0.45,
      },
    },
    giant: {
      about: 'A broad, heavy circle swells slowly and wide, turning only partway green with big fat drips.',
      speed: 0.85,
      params: {
        greening: 0.72, radius: 1.38, thickness: 0.6, swell: 0.33, sag: 0.95, lumps: 0.6, gloss: 0.9,
        pool: 1, drops: 12, dropSize: 0.15, turnTime: 1.65,
      },
    },
    mini: {
      about: 'A small quick circle thickens and turns green in a moment with only a few tiny drips.',
      speed: 1.45,
      params: {
        greening: 1, radius: 0.75, thickness: 0.18, swell: 0.1, sag: 0.3, lumps: 0.25, gloss: 0.6,
        pool: 0.55, drops: 3, dropSize: 0.05, turnTime: 0.6,
      },
    },
  },
  build(fx) {
    const { radius, thickness, greening, turnTime, swell, sag, lumps, gloss, pool, drops, dropSize } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const T = thickness * k;
    const phase = fx.rand.next() * 6.2831853;
    const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
    // The band swells from a thin stroke to its full thickness, holds, then closes shut before the end.
    const grow = (u: number): number => ease.outCubic(clamp01((u - 0.03) / 0.56));
    const shut = (u: number): number => 1 - ease.in(clamp01((u - 0.84) / 0.13));
    const turn = (u: number): number => greening * ease.smooth(clamp01((u * D) / turnTime));
    const ringR = (u: number): number => R * (1 - swell * (1 - grow(u)));
    const bandW = (u: number): number => T * (0.16 + 0.84 * grow(u)) * shut(u);
    // One square quad holds the widest the ring can grow, with room for its soft light.
    const wvMax = 1 + sag * (0.7 - 0.18) + lumps * (0.16 + 0.09);
    const rrMax = 1 + lumps * (0.05 + 0.028);
    const quad = R * rrMax + T * wvMax * 0.8 + 0.03;
    // The liquid inside swells as the band thickens, then closes shut with it. Drawn first so the ring covers its edge.
    const poolR = (u: number): number => Math.max(0, ringR(u) * pool * Math.min(1, 0.22 + 1.2 * grow(u)) * shut(u));
    // The pool and its band lie on the floor as a pool and a ring of liquid around it.
    fx.shape(thickeningPool, {
      name: 'pool', space: 'ground', dur: D, size: (u) => poolR(u) / 0.62,
      color: 'gold', color2: 'good', color3: 'secondary', glow: 0.35,
      p: { radius: 0.62, turn, shade: 0.95, lumps, phase },
    });
    fx.shape(thickeningRing, {
      name: 'ring', space: 'ground', dur: D, size: (u) => quad * shut(u),
      color: 'gold', color2: 'good', color3: 'accent', glow: 0.55,
      p: {
        radius: (u) => ringR(u) / quad,
        width: (u) => bandW(u) / quad,
        turn, sag, lumps, gloss, bloom: 1, phase,
      },
    });
    // Drips well up out of the bottom of the band and fall onto the floor with real gravity.
    const rimR = R * 0.99 + T * 0.25;
    const dripR = rimR * 0.6;
    const rate = drops * fx.intensity;
    fx.sprites({
      name: 'drips', sprite: 'mote', rate, at: 0.22, dur: 1.2,
      life: [0.42, 0.68],
      from: { shape: 'arc', r: rimR, a0: Math.PI * 1.12, a1: Math.PI * 1.88 },
      // In space the drops bead off the near rim just above the floor (0..dripR high) and fall down under gravity.
      flight: { from3d: { shape: 'sphere', at: [0, dripR, rimR * 0.8], r: dripR }, tilt: 0.18, dragZ: 1.1 },
      speed: [0.15, 0.55], gravity: 2.2, drag: 1.1,
      size: [dropSize * 0.75, dropSize * 1.25], aspect: [1.25, 1.8], rot: 'radial',
      sizeOver: keys([0, 0.25], [0.2, 1], [0.82, 0.9], [1, 0]),
      color: ['gold', 'good', 'secondary'], glow: 0.55,
    });
    fx.sound('bubble', { at: 0.2, volume: 0.32, pitch: 0.68 });
    fx.sound('drip', { at: 0.62, volume: 0.26, pitch: 0.8 });
  },
});
