import { defineEffect, keys, fall } from '../../core/index.ts';
import { chargingBull } from '../../shapes/charging-beast-sparks.ts';

export default defineEffect({
  id: 'dash.charging-beast-sparks',
  title: 'Charging beast spark wake',
  category: 'dash',
  use: 'Place at the start of a charge to send a horned bull forward with sparks kicking back from its hooves.',
  find: {
    en: ['charging beast sparks wake', 'bull rush', 'galloping horned beast', 'stampede spark trail', 'sparks flying from hooves'],
    zh: ['猛兽冲锋火花尾迹', '公牛冲撞', '奔牛蹄下火星', '兽群奔袭'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.05,
  extent: 3.55, extentMax: 4.55, center: [1.12, 0.64],
  elemental: true, kind: 'spray', objects: ['bull'],
  params: {
    size: { default: 1.48, min: 1, max: 1.8, about: 'Scale of the bull and height of its trailing streaks.' },
    distance: { default: 3.3, min: 1.8, max: 4.1, about: 'Distance covered by the charge in game units.' },
    stride: { default: 1, min: 0.52, max: 1.32, about: 'How far the legs reach on each bound.' },
    horn: { default: 1, min: 0.62, max: 1.35, about: 'Length of both curved horns.' },
    count: { default: 9, min: 4, max: 17, about: 'Sparks scattered by each hoof strike.' },
    speed: { default: 5.4, min: 3, max: 7.4, about: 'Speed of the sparks thrown behind the bull.' },
    spread: { default: 0.76, min: 0.35, max: 1.2, about: 'Opening angle of the spray above the ground.' },
    wake: { default: 1.55, min: 0.8, max: 2.15, about: 'Length of the tapered streaks behind the flank.' },
  },
  variants: {
    inferno: { about: 'A long-horned red bull showers the ground with hot orange sparks.', colors: ['#ef4628', '#771643', '#ffcb37', '#fff8b5'], params: { horn: 1.32, count: 16, spread: 1.15 } },
    iceRush: { about: 'A small blue spirit sprints ahead with long icy slipstreams.', colors: ['#5aefff', '#2251c9', '#ddfffd'], speed: 1.3, params: { size: 1.15, wake: 2.14, distance: 4, stride: 1.28 } },
    heavyweight: { about: 'A massive slow bull makes a short rush with a low, tight spray.', speed: 0.8, params: { size: 1.8, distance: 2, stride: 0.64, speed: 3.3, spread: 0.4, wake: 0.92 } },
    whiteEmber: {
      about: 'A white bull charges through a wide, bright fan of orange sparks.',
      colors: ['#ffffff', '#ffe2c0', '#ff9a2e'], glow: 1.35, intensity: 1.15,
      params: { size: 1.56, horn: 1.2, count: 16, speed: 7, spread: 1.15, wake: 1.35 },
      parts: {
        sparks: { size: 1.35, colors: ['#ffe09a', '#ff6400', '#ff9a00'] },
        cinders: { size: 1.25, colors: ['#ffe09a', '#ff6400', '#ff9a00'] },
      },
    },
  },
  build(fx) { charge(fx, false); },
  reduced(fx) { charge(fx, true); },
});

function charge(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
    const { size, distance, stride, horn, count, speed, spread, wake } = fx.p as Record<'size' | 'distance' | 'stride' | 'horn' | 'count' | 'speed' | 'spread' | 'wake', number>;
    const run = 0.84;
    const scale = keys([0, 0], [0.12, 1], [0.74, 1], [0.88, 0.8], [1, 0]);
    const x = (u: number) => distance * (calm ? 0.22 + 0.25*u : u*(0.52 + 0.48*u));
    const phase = (u: number) => u * Math.PI * (calm ? 2 : 6);
    const height = (u: number) => size * (0.52 + 0.07*Math.sin(phase(u)) ** 2) * scale(u);

    for (let i = 0; i < 3; i++) {
      const length = wake * (1 - i*0.19);
      fx.ribbon({
        name: 'slipstream', dur: run,
        path: (s, u) => [x(u) - (length*(1-s) + 0.3*size)*scale(u),
          height(u) + size*scale(u)*(0.23 - i*0.15 + 0.04*Math.sin(s*4 + phase(u)))],
        width: u => (0.086 - 0.015*i)*scale(u), taper: s => s,
        color: ['secondary', 'accent', 'primary'], glow: 0.45,
      });
    }
    // A quick spray at takeoff gives way to short, straight jets at each strike.
    // The jets trace the scrape; loose embers can blow away independently.
    fx.sprites({
      name: 'cinders', at: run/6, sprite: 'mote', count: count*1.6*fx.intensity,
      life: [0.2, 0.36], dir: Math.PI - 0.8, spread, speed: [speed*0.36, speed*0.88], gravity: 9,
      size: [0.057, 0.115], sizeOver: fall(0), color: ['accent', 'primary', 'secondary'], glow: 0.65,
    });
    for (let i = 1; i <= 5; i++) {
      const u = i/6;
      const heel = x(u) - size*(0.38 + 0.267*stride*Math.cos(phase(u)))*scale(u);
      for (let j = 0; j < Math.round(count*fx.intensity); j++) {
        const angle = 0.04 + spread*fx.rand.range(0, 1);
        const length = speed*fx.rand.range(0.12, 0.29)*(calm ? 0.55 : 1);
        const thick = fx.rand.range(0.068, 0.13);
        fx.ribbon({
          name: 'sparks', segments: 4, at: run*u + 0.032*fx.rand.range(0, 1), dur: 0.16 + 0.125*fx.rand.range(0, 1),
          path: s => [heel - length*s*Math.cos(angle), 0.06 + length*s*Math.sin(angle)],
          head: t => 1 - (1-t)**2, tail: t => t*t,
          width: t => thick*(1-t*t), taper: s => 0.3 + 0.7*s,
          color: ['secondary', 'accent', 'primary'], glow: 0.36,
        });
      }
    }
    fx.shape(chargingBull, {
      name: 'bull', dur: run, pos: u => [x(u), height(u)], size: u => size*scale(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { stride: phase, reach: stride, horn },
    });
    fx.sound('whoosh');
    fx.sound('hit', { at: run/6 });
    fx.feel({ shake: 0.1 });
}
