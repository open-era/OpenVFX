import { defineEffect } from '../../core/index.ts';
import { liftedWater, risingPool, surfaceWaves, vessel } from '../../shapes/rising-rings.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function draw(fx: Builder, calm: boolean) {
  const { radius, count, thickness, lift, fillHeight, wave, pace } = fx.p as Record<'radius' | 'count' | 'thickness' | 'lift' | 'fillHeight' | 'wave' | 'pace', number>;
  const scale = 2 * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, Math.PI * 2);
  const progress = (u: number) => {
    const t = Math.min(1, u / pace);
    return t * t * (3 - 2 * t);
  };
  const level = (u: number) => -0.55 + fillHeight * progress(u);
  const close = (u: number) => 1 - Math.pow(Math.max(0, Math.min(1, (u - 0.81) / 0.17)), 2);
  const size = (u: number) => scale * close(u) * (1 - Math.pow(1 - Math.min(1, u / 0.15), 3));
  const fit = Math.max(1, (fillHeight + lift + 0.58) / 1.86);
  const pool = { fit, radius, level, phase, wave: wave * (calm ? 0.3 : 1), cycles: calm ? 0.55 : 2.3 };
  fx.shape(risingPool, {
    name: 'liquid', dur: 2.4, pos: [0, 0, -0.02], facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.12, p: pool,
  });
  fx.shape(surfaceWaves, {
    name: 'ripples', dur: 2.4, pos: [0, 0, 0.02], facing: 'upright', size, color: 'core', color2: 'accent', color3: 'primary', glow: 0.55,
    p: pool,
  });
  fx.shape(vessel, {
    name: 'glass', dur: 2.4, pos: [0, 0, 0.05], facing: 'upright', size, color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0.15, p: { fit, radius, height: fillHeight },
  });
  // Draw the highest ring last. Its little pendant drops travel with the meniscus.
  const n = Math.round(count);
  for (let i = n - 1; i >= 0; i--) {
    const start = 0.045 + i * 0.29 / n;
    const span = 0.91 - start;
    const local = (u: number) => Math.min(1, Math.max(0, (u - start) / span));
    const offset = (u: number) => (1 - Math.pow(1 - local(u), 1.6)) * lift * (1 - i / n) * (calm ? 0.62 : 1);
    const swell = (u: number) => Math.min(1, local(u) * 6) * Math.min(1, (1 - local(u)) * 4);
    fx.shape(liftedWater, {
      name: 'rings', dur: 2.4, pos: [0, 0, (i % 2 === 0 ? 1 : -1) * 0.045], facing: 'upright', size, color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
      glow: 0.42, p: {
        fit, radius: u => radius * (0.54 + 0.36 * i / n + 0.11 * Math.sin(local(u) * Math.PI)) * Math.sqrt(swell(u)),
        level: u => level(u) + offset(u), thickness: u => thickness * swell(u),
        phase: phase + 2.4 * i, wave: wave * (calm ? 0.28 : 1), cycles: calm ? 0.24 : 1.3,
      },
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'liquid.rising-rings',
  title: 'Rising glowing liquid rings',
  category: 'liquid',
  use: 'Place at the centre of a magical spring or a filling vessel to lift luminous loops of water off the rippling surface.',
  find: {
    en: ['rising glowing liquid rings', 'floating water hoops', 'luminous ripples lifting off a pool', 'ascending rings of water'],
    zh: ['发光液体圆环上升', '水环升起', '悬浮水圈', '水面涟漪升腾'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration: 2.4, extent: 2, extentMax: 2,
  kind: 'rings', objects: ['glass'], elemental: true,
  params: {
    radius: { default: 0.67, min: 0.46, max: 0.78, about: 'Radius of the pool and the hoops that lift out of it.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of rings drawn out of the surface in succession.' },
    thickness: { default: 0.04, min: 0.023, max: 0.056, about: 'Thickness of each rounded liquid strand.' },
    lift: { default: 1.06, min: 0.12, max: 1.18, about: 'Distance the first hoop rises above the moving surface.' },
    fillHeight: { default: 0.16, min: 0.06, max: 1.08, about: 'Height of liquid added to the vessel as the rings rise.' },
    wave: { default: 0.032, min: 0.008, max: 0.052, about: 'Height of the travelling waves in the surface and hoops.' },
    pace: { default: 0.68, min: 0.36, max: 0.86, about: 'Fraction of the play spent raising the liquid level.' },
  },
  variants: {
    rippleFill: {
      about: 'A rising blue waterline with broad ripples for filling a tank or a pool.',
      colors: ['#20baf2', '#18459c', '#63f0d9', '#dbffff'],
      params: { fillHeight: 0.93, lift: 0.12, count: 1, radius: 0.74, wave: 0.045, pace: 0.8 },
      parts: { glass: { off: true }, rings: { off: true } },
    },
    goldenJar: {
      about: 'A tall glass jar fills with rippling liquid gold as a reward accumulates.',
      colors: ['#ffbb18', '#bb5107', '#ffdf46', '#fff4bf'],
      params: { radius: 0.46, fillHeight: 1.08, lift: 0.12, count: 1, pace: 0.74, wave: 0.018 },
      parts: { rings: { off: true }, glass: { colors: ['#8ac3ce', '#396278', '#ebffff'] } },
    },
    moonwell: {
      about: 'Five fine violet hoops climb in a slow cascade above a narrow moonlit spring.',
      colors: ['#9779ff', '#552593', '#f098fa', '#faf1ff'], speed: 0.75,
      params: { radius: 0.5, count: 5, thickness: 0.025, lift: 1.18, wave: 0.018 },
    },
    scannerSweep: {
      about: 'Pale green scanner hoops ripple quickly upward out of a shallow pool for a sweep or inspection.',
      colors: ['#b6ffd1', '#4a9c78', '#dcffe6', '#f8fffb'], speed: 1.25,
      params: { radius: 0.6, count: 4, thickness: 0.023, lift: 1.18, fillHeight: 0.1, wave: 0.013, pace: 0.5 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
