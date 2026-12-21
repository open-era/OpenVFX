import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { radialPalm } from '../../shapes/fading-palm-circle.ts';

export default defineEffect({
  id: 'light.fading-palm-circle',
  title: 'Circle of fading palm prints',
  category: 'light', kind: 'lamprow', objects: [], elemental: true,
  use: 'Play at the centre of a seal to reveal a circle of luminous handprints that fade away in turn.',
  find: {
    en: ['circle of fading palm prints', 'ring of vanishing handprints', 'ghost hands around a seal', 'circular hand print marks', 'fading palmprint wreath'],
    zh: ['一圈渐隐的掌印', '环形手印', '逐渐消失的手掌印', '幽灵掌印法阵'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.4, extent: 2.52, extentMax: 3.58,
  params: {
    radius: { default: 1.51, min: 1.06, max: 2.04, about: 'Distance from the centre of the seal to the palms.' },
    count: { default: 8, min: 5, max: 11, about: 'Number of impressions around the circle.' },
    size: { default: 0.53, min: 0.36, max: 0.62, about: 'Print half-size in circle radii before fitting the gap between neighbours.' },
    spread: { default: 1, min: 0.82, max: 1.2, about: 'How far the fingers and thumb fan apart.' },
    tilt: { default: 0.07, min: -0.46, max: 0.46, about: 'Turn of each palm away from the outward direction in radians.' },
    sweep: { default: 0.43, min: 0.1, max: 0.78, about: 'Seconds between the first and last impressions.' },
    hold: { default: 0.91, min: 0.57, max: 1.2, about: 'Seconds before the first print begins to fade.' },
    grain: { default: 1, min: 0.25, max: 1.8, about: 'Roughness of the edges left by the fingers.' },
    flecks: { default: 4, min: 1, max: 9, about: 'Loose specks of light released as each palm fades.' },
  },
  variants: {
    pact: { about: 'Five broad golden prints mark a compact seal almost at once.', colors: ['#ffac44', '#b4422c', '#fff0a1'], params: { count: 5, size: 0.62, spread: 1.18, radius: 1.19, sweep: 0.12 } },
    haunting: { about: 'A wide circle of small, cold handprints lingers at a haunted spot.', colors: ['#7af3dc', '#357dbc', '#cefaff'], speed: 0.76, params: { radius: 1.94, count: 11, size: 0.38, hold: 1.2, grain: 1.68 } },
    spiral: { about: 'Slanted hands stamp in quick succession and scatter violet sparks.', colors: ['#d097ff', '#7942ce', '#ff92bd'], speed: 1.33, params: { tilt: -0.46, count: 7, sweep: 0.77, hold: 0.72, flecks: 9 } },
    sunkenClock: { about: 'Glowing aqua marks ring a drowned clock face and dissolve into drifting bubbles.', colors: ['#39e8ff', '#1747bd', '#c6fff2'], speed: 0.68, glow: 1.8, wind: 1.2, params: { count: 11, size: 0.36, spread: 0.82, tilt: 0, radius: 1.62, sweep: 0.52, hold: 0.76, grain: 1.8, flecks: 9 }, parts: { flecks: { colors: ['#aefcff', '#3fe8ff', '#2683ff'], size: 3.2, glow: 2.4, density: 1.8 } } },
  },
  build(fx) {
    const { radius, count, size, spread, tilt, sweep, hold, grain, flecks } = fx.p as Record<
      'radius' | 'count' | 'size' | 'spread' | 'tilt' | 'sweep' | 'hold' | 'grain' | 'flecks', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.range(-0.22, 0.22);
    const half = r * size * Math.min(1, 8 / n) / (1 + 0.16 * Math.abs(tilt) + 0.24 * Math.max(0, spread - 1));
    const dust = [];
    for (let i = 0; i < n; i++) {
      const angle = phase - TAU * i / n;
      const rot = angle + tilt + fx.rand.range(-0.072, 0.072);
      const reach = r * fx.rand.range(0.98, 1.02);
      const x = -Math.sin(angle) * reach, y = Math.cos(angle) * reach;
      const k = half * fx.rand.range(0.95, 1.04);
      const t = i / (n - 1);
      const at = sweep * t;
      const fadeAt = Math.max(hold, sweep + 0.12) + 0.44 * t;
      const end = 1.74 + 0.55 * t;
      const dur = end - at;
      const wear = (u: number) => clamp01((at + u * dur - fadeAt) / (end - fadeAt));
      const left = i % 2 === 0;
      fx.shape(radialPalm, {
        name: left ? 'leftPrints' : 'rightPrints', space: 'ground', pos: [x, y], at, dur, rot,
        size: u => k * (1 - 0.33 * wear(u) ** 4),
        alpha: fx.look.solid > 0 ? 1 : u => 1 - ease.smooth(wear(u)),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
        p: { side: left ? -1 : 1, spread, grain, press: u => ease.out(clamp01(u * dur / 0.15)), wear },
      });
      dust.push({ x, y, k, at: fadeAt + 0.46 * (end - fadeAt) });
    }
    for (const { x, y, k, at } of dust) {
      fx.sprites({
        name: 'flecks', sprite: 'mote', space: 'ground', at, count: flecks * fx.intensity,
        from: { shape: 'disc', at: [x, y], r: 0.38 * k }, life: [0.23, 0.43],
        speed: [0.4 * k, 1.35 * k], drag: 2.6, size: [0.042 * k, 0.091 * k],
        sizeOver: u => (1 - u * u) * (0.65 + u), color: ['accent', 'primary', 'secondary'], glow: 0.58,
      });
    }
    fx.sound('chime', { volume: 0.32, pitch: 0.81 });
    fx.sound('chime', { at: sweep, volume: 0.18, pitch: 1.2 });
  },
});
