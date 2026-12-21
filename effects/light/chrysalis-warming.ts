import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { silkChrysalis, warmingPalm } from '../../shapes/chrysalis-warming.ts';

export default defineEffect({
  id: 'light.chrysalis-warming',
  title: 'Hands warming a chrysalis',
  category: 'light',
  use: 'Place at the centre of a suspended pupa as two open palms warm it before it hatches.',
  find: {
    en: ['hands radiating heat toward chrysalis', 'warm a cocoon with both palms', 'heat waves from hands', 'incubate a butterfly pupa'],
    zh: ['双手向虫蛹传递热量', '掌心热浪温暖茧', '双手孵化蝶蛹'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.4, extent: 2.6, extentMax: 3.05,
  elemental: true, kind: 'glow', objects: ['hands', 'chrysalis'],
  params: {
    reach: { default: 1.72, min: 1.54, max: 2.12, about: 'Distance from each palm to the centre line.' },
    handSize: { default: 0.81, min: 0.65, max: 0.92, about: 'Size of each cupped hand and its palm light.' },
    radius: { default: 1.03, min: 0.78, max: 1.21, about: 'Size of the suspended chrysalis and its inner glow.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of heat fronts sent by each hand.' },
    travel: { default: 0.61, min: 0.46, max: 0.82, about: 'Time in seconds for a heat front to reach the shell.' },
    spread: { default: 0.34, min: 0.22, max: 0.47, about: 'Half height of each bowed heat front.' },
    warmth: { default: 0.095, min: 0.06, max: 0.14, about: 'Thickness of the radiant bands and size of their embers.' },
  },
  variants: {
    incubation: { about: 'Slow, close palms shelter a large golden pupa.', speed: 0.76, colors: ['#ffb531','#ad4527','#ffe892'], params: { reach: 1.56, radius: 1.2, count: 3, travel: 0.81 } },
    fever: { about: 'Broad, rapid waves of red heat hurry the hatch.', speed: 1.24, colors: ['#ff6037','#921438','#ffcd62'], params: { count: 7, warmth: 0.134, spread: 0.45, reach: 2.06 } },
    moonSilk: { about: 'Fine blue ripples pass through a small silver cocoon without flying embers.', colors: ['#70d6ff','#5137ac','#d7fff4'], params: { radius: 0.8, handSize: 0.67, spread: 0.25, warmth: 0.067 }, parts: { embers: { off: true } } },
  },
  build(fx) {
    const { reach, handSize, radius, count, travel, spread, warmth } = fx.p as Record<'reach' | 'handSize' | 'radius' | 'count' | 'travel' | 'spread' | 'warmth', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 2 * Math.PI);
    const strength = Math.sqrt(fx.intensity);
    const fronts = calm ? 2 : Math.round(count);
    const flight = calm ? 0.96 : travel;
    const arrive = 0.22 + flight;
    const open = keys([0,0], [0.11,1], [0.76,1], [0.88,0]);
    const strand = fade(0.12, 0.2);
    const heat = keys([0,0], [0.14,1], [0.70,0.85], [0.87,0]);
    const response = keys([0,0], [arrive / fx.duration - 0.08,0], [arrive / fx.duration,0.76], [0.76,1], [0.96,0]);
    const shell = keys([0,0], [0.09,1], [0.81,1], [0.97,0]);
    const breathe = (u: number) => 1 + response(u) * (calm ? 0.035 : 0.076 + 0.034 * Math.cos(16*u + phase));
    const soft = fx.look.edge > 0.2;
    const y = -0.44;
    for (const side of [-1, 1]) {
      const turn = fx.rand.range(0.17, 0.26);
      const palmX = side * reach;
      const start = reach - 0.17 * handSize;
      const end = radius * 0.31;
      const distance = start - end;
      fx.shape(warmingPalm, {
        name: 'hands', pos: [palmX, y + 0.1 * handSize], size: u => handSize * ease.smooth(open(u)),
        rot: u => side * (turn + (calm ? 0 : 0.10 * heat(u))), p: { side: -side, heat },
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
      });
      fx.shape(disc, {
        name: 'palms', pos: [side * start, y], size: u => handSize * 0.39 * strength * heat(u),
        color: 'accent', color2: 'core', glow: 0.8, p: { radius: 0.79, hole: -0.1 },
      });
      // Cones point inwards and back from the near palms towards the shell plane.
      const depth = 0.28 * distance;
      const tilt = -Math.atan2(depth, Math.hypot(distance, -y));
      const velocity = Math.hypot(distance, y, depth) / flight;
      fx.field({
        name: 'embers', sprite: 'mote', at: 0.24, count: (8 + fronts * 3) * fx.intensity, emit: 1.65 - flight,
        life: [flight * 0.62, flight], from3d: { shape: 'cone', at: [side * start, y, depth], h: 0.19, r: spread * 0.22 },
        dir: Math.atan2(-y, -side * distance), tilt, spread: 0.23, speed: [velocity * 0.82, velocity],
        gravity: -0.49, dragZ: 0.2, flow: { strength: 0.13, z: 0.17, scale: 0.4 },
        size: [warmth * 0.45, warmth * 0.86], sizeOver: fade(0.17,0.36), color: ['accent','core','primary'], glow: 0.87,
      });
      // A thin convection strand traces the full journey, even between successive crests.
      fx.ribbon({
        name: 'heat', at: 0.22, dur: 1.76, segments: 32,
        path: (s, u) => {
          const bow = Math.sin(Math.PI * s);
          const ripple = Math.sin(11 * s + phase + side - (calm ? 1 : 15) * u);
          return [side * (start - distance * s), y * (1 - s) + bow * spread * (0.21 * ripple + 0.09)];
        },
        width: u => 0.89 * warmth * strength * strand(u),
        head: u => Math.min(1, 1.76 * u / flight), tail: u => ease.smooth(Math.max(0, (u - 0.78) / 0.22)),
        taper: s => 0.55 + 0.45 * Math.sin(Math.PI*s), color: ['core','accent','primary','accent'], glow: 0.54,
      });
      for (let i = 0; i < fronts; i++) {
        const at = 0.22 + i * (1.67 - flight) / (fronts - 1);
        const curl = fx.rand.range(0.11, 0.19);
        const angle = phase + i * 1.6 + side;
        fx.ribbon({
          name: 'heat', at, dur: flight, segments: 22,
          path: (s, u) => {
            const t = calm ? 0.26 + 0.48 * u : u;
            const v = 2 * s - 1;
            const arch = Math.sin(Math.PI * t);
            const dx = curl * (1 - 1.8 * v * v) + 0.04 * Math.sin(angle + 6 * v - 4 * t);
            return [side * (start - distance * t - arch * dx), y * (1 - t) + spread * (0.45 + 0.65 * arch) * v + 0.07 * arch];
          },
          width: u => 1.58 * warmth * strength * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s) ** 0.45,
          color: ['primary','accent','core','accent','primary'], glow: 0.74,
        });
      }
    }
    if (soft) fx.shape(disc, {
      name: 'warmth', size: u => 0.91 * radius * response(u), color: 'primary', color2: 'accent',
      alpha: 0.34, glow: 0.86, p: { radius: 0.66, hole: -0.1 },
    });
    fx.shape(silkChrysalis, {
      name: 'chrysalis', size: u => radius * breathe(u) * ease.smooth(shell(u)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1, p: { heat: response },
    });
    fx.shape(disc, {
      name: 'warmth', pos: u => [0, -0.14 * radius * ease.smooth(shell(u))],
      size: [u => 0.23 * radius * response(u), u => 0.42 * radius * response(u)],
      color: 'accent', color2: 'core', glow: 0.72, p: { radius: 0.76, hole: -0.1 },
    });
    fx.sound('sweep', { at: 0.19, volume: 0.34, pitch: 0.73 });
    fx.sound('chime', { at: arrive, volume: 0.36, pitch: 1.1 });
  },
});
