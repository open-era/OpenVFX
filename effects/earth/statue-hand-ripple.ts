import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { statueHand, stoneRipple } from '../../shapes/earth-statue-hand-ripple.ts';

export default defineEffect({
  id: 'earth.statue-hand-ripple',
  title: 'Statue hand twitch and ripple',
  category: 'earth',
  use: 'Play at the waterline when a dormant statue stirs and its index finger taps the surface.',
  find: {
    en: ['statue hand twitch and ripple', 'marble fingers stirring', 'stone hand touches water', 'awakening statue', 'fingertip ripples'],
    zh: ['雕像手指微动泛起涟漪', '石像苏醒', '指尖点水', '大理石手轻颤'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 1.55,
  extent: 1.95, extentMax: 2.55, center: [0, 0.32],
  kind: 'rings', objects: ['hand'],
  params: {
    handSize: { default: 1.14, min: 0.82, max: 1.34, about: 'Scale of the carved hand about the fingertip.' },
    twitch: { default: 0.17, min: 0.08, max: 0.29, about: 'Distance the index finger moves to touch the water.' },
    delay: { default: 0.32, min: 0.22, max: 0.46, about: 'Seconds of stillness and flex before contact.' },
    grain: { default: 1, min: 0.25, max: 2, about: 'Contrast of the mineral veins and chisel marks.' },
    radius: { default: 1.48, min: 1.02, max: 2.04, about: 'Reach of the leading water crest in units.' },
    width: { default: 0.048, min: 0.025, max: 0.075, about: 'Half-width of the leading crest in units.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of spreading crests in the wave train.' },
    spacing: { default: 0.124, min: 0.08, max: 0.16, about: 'Seconds between adjacent crests.' },
    beads: { default: 7, min: 3, max: 14, about: 'Water beads lifted by the finger.' },
  },
  variants: {
    marble: { about: 'A pale marble hand barely brushes the reflecting pool.', colors: ['#a2afbf','#495166','#eaf7ff'], params: { grain: 1.7, twitch: 0.09, width: 0.031, count: 2, radius: 1.22 }, speed: 0.83 },
    oracle: { about: 'A gilded oracle plucks four broad waves from a sacred spring.', colors: ['#d8a255','#644338','#fff5bc'], params: { count: 4, radius: 2, width: 0.067, handSize: 1.26, spacing: 0.1 } },
    jade: { about: 'A small jade carving makes a quick double ripple with a spray of droplets.', colors: ['#63bc9b','#18505a','#ceffda'], params: { handSize: 0.88, count: 2, beads: 13, delay: 0.24, twitch: 0.25 }, speed: 1.18 },
  },
  build(fx) {
    const { handSize, twitch, delay, grain, radius, width, count, spacing, beads } = fx.p as Record<
      'handSize' | 'twitch' | 'delay' | 'grain' | 'radius' | 'width' | 'count' | 'spacing' | 'beads', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const hand = handSize * k;
    const reach = radius * k * (calm ? 0.72 : 1);
    const flex = twitch * (calm ? 0.38 : 1);
    const hold = 1.32;
    const t = delay / hold;
    const lift = keys([0, flex], [t-0.12, flex], [t-0.065, flex*1.16], [t, 0],
      [t+0.04, 0], [t+0.12, flex*0.81], [t+0.2, flex*0.67], [1, flex*0.67]);

    // A travelling crest breaks into reflections as it thins, rather than shrinking back to the finger.
    for (let i = 0; i < Math.round(count); i++) {
      const at = delay + spacing*i;
      const span = reach*(1-0.17*i);
      const box = span*1.14;
      const w = width*k*(1-0.12*i)/box;
      fx.shape(stoneRipple, {
        name: i === 0 ? 'ripple' : 'echo', space: 'ground', at, dur: Math.min(1.42-at, 1.03-0.13*i),
        size: box, color: i === 0 ? 'accent' : i === 1 ? 'secondary' : 'primary',
        color2: i === 1 ? 'primary' : 'secondary', color3: 'core', glow: 0.18,
        p: { phase: phase+i*0.82, radius: ramp(0.065, 1/1.14, ease.out),
          width: keys([0, w*0.5], [0.15, w], [0.69, w*0.67], [1, w*0.17]),
          erode: keys([0, 0], [0.52, 0], [0.98, 1]) },
        alpha: fx.look.solid > 0 ? 1 : keys([0, 0.82], [0.32, 1], [0.97, 0]),
      });
    }
    const withdraw = keys([0, 0], [0.61, 0], [0.96, 1]);
    const retreat = (u: number) => ease.smooth(withdraw(u));
    fx.shape(statueHand, {
      name: 'hand', dur: hold, size: u => hand*(1-retreat(u)),
      pos: u => [(-0.32-0.33*retreat(u))*hand, (0.83+0.42*retreat(u))*hand],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { lift, curl: u => 0.036+lift(u)*0.38, grain, vein: phase,
        gleam: keys([0, 0], [t-0.03, 0], [t+0.018, 1], [t+0.19, 0]) },
    });
    fx.field({
      name: 'beads', at: delay, count: Math.round(beads*fx.intensity), emit: 0.052,
      from3d: { shape: 'cone', at: [0, 0.02, 0], h: 0.065*k, r: 0.16*k },
      sprite: 'mote', life: [0.21, 0.38], speed: calm ? [0.55, 0.97] : [1.25, 2.24], drag: 1.6,
      gravity: 6.2, size: [0.032*k, 0.063*k], sizeOver: ramp(1, 0, ease.in),
      color: ['core','accent','primary'], glow: 0.28,
    });
    fx.sound('hit', { at: delay, volume: 0.23, pitch: 0.72 });
  },
});
