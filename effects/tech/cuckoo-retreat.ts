import { defineEffect, ease } from '../../core/index.ts';
import { carvedBird, chalet, clockFace, hingedPanels } from '../../shapes/cuckoo-retreat.ts';

const duration = 2.4;
const phase = (u: number, start: number, end: number) =>
  ease.smooth(Math.max(0, Math.min(1, (u - start) / (end - start))));

export default defineEffect({
  id: 'tech.cuckoo-retreat', category: 'tech', title: 'Wooden bird retreats into a cuckoo clock',
  use: 'Center on a timer at the last chime as the carved bird backs through the hatch and the clock doors click shut.',
  find: {
    en: ['wooden bird retreating into clock', 'cuckoo clock doors close', 'carved bird slides back inside', 'clockwork cuckoo retracts'],
    zh: ['木鸟缩回时钟', '布谷鸟钟关门', '咕咕钟小鸟收回', '木雕报时鸟退回钟里'],
  },
  events: ['level.complete'], timing: 'once', duration, kind: 'figure',
  objects: ['casework', 'dial', 'shutters', 'perch'], extent: 2.4, extentMax: 3,
  params: {
    radius: { default: 2.4, min: 1.65, max: 3, about: 'Half height of the clock including its pendulum.' },
    reach: { default: 0.98, min: 0.69, max: 1.04, about: 'Distance the bird projects out of the hatch on its slide.' },
    birdSize: { default: 0.435, min: 0.32, max: 0.48, about: 'Size of the carved bird relative to the clock.' },
    retreat: { default: 0.36, min: 0.23, max: 0.45, about: 'Fraction of the play spent drawing in the perch.' },
    swing: { default: 0.56, min: 0.12, max: 0.88, about: 'Pendulum travel to either side in radians.' },
    pitch: { default: 0.66, min: 0.46, max: 0.8, about: 'Slope of the two cut roof beams.' },
    dialSize: { default: 0.316, min: 0.244, max: 0.336, about: 'Radius of the dial as a share of the case size.' },
    dust: { default: 12, min: 4, max: 26, about: 'Number of sawdust flecks shaken loose at the latch.' },
  },
  variants: {
    walnut: { about: 'A steep walnut case houses a large ivory cuckoo with a leisurely slide.',
      colors: ['#d9863e', '#572821', '#ffc351', '#fff2ce'], speed: 0.83, params: { pitch: 0.78, birdSize: 0.47, retreat: 0.44 } },
    pocket: { about: 'A small blue clock snaps shut with a short stroke and little dust.',
      colors: ['#55b4cf', '#233665', '#fbaa54', '#eafaff'], scale: 0.74, speed: 1.32, params: { reach: 0.7, retreat: 0.24, dust: 4, swing: 0.24 } },
    midnight: { about: 'A low silver roof and broad pendulum swing frame the midnight return.',
      colors: ['#a1a8f5', '#302560', '#55dbda', '#fff9e0'], params: { swing: 0.85, pitch: 0.47, dialSize: 0.332, dust: 22 } },
  },
  build(fx) {
    const { radius, reach, birdSize, retreat, swing, pitch, dialSize, dust } = fx.p as Record<
      'radius' | 'reach' | 'birdSize' | 'retreat' | 'swing' | 'pitch' | 'dialSize' | 'dust', number>;
    const calm = fx.reduced;
    const grain = fx.rand.angle();
    const startHour = fx.rand.range(0.62, 1.36);
    const offset = fx.rand.range(-0.31, 0.31);
    const r = radius * Math.sqrt(fx.intensity);
    const scale = (u: number) => r * (1 - phase(u, 0.78, 0.973));
    const home = 0.18 + retreat;
    const shut = home + 0.124;
    const retract = (u: number) => phase(u, 0.18, home);
    const call = (u: number) => (calm ? 0 : phase(u, 0.01, 0.096) - phase(u, 0.12, 0.235));
    // The rail points out towards the observer, slightly right. Project its tip and
    // the bird through the same perspective so its feet keep contact while receding.
    const slide = (u: number) => reach * (calm ? 0.72 : 1) * (1 - retract(u));
    const depth = (u: number) => slide(u) * 0.88 - 0.21 * phase(u, home - 0.07, home + 0.09);
    const perspective = (u: number) => 1 / (1.95 - depth(u));
    const tip = (u: number) => -0.12 + 0.565 * slide(u) * perspective(u);
    const lift = (u: number) => 0.132 - 0.023 * slide(u) * perspective(u);
    const carving = (u: number) => birdSize * perspective(u) * (1 - phase(u, home + 0.077, shut));
    fx.shape(chalet, {
      name: 'casework', dur: duration, size: scale, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { grain, pitch, swing: u => swing * Math.sin(4 * Math.PI * u + offset) * (calm ? 0.13 : 1) },
    });
    fx.shape(clockFace, {
      name: 'dial', dur: duration, pos: u => [-0.12 * scale(u), -0.233 * scale(u)], size: u => dialSize * scale(u),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { hour: startHour, minute: u => -1.15 + 0.49 * phase(u, home, shut) },
    });
    const doors = (front: boolean) => {
      fx.shape(hingedPanels, {
        name: 'shutters', dur: duration, pos: u => [-0.12 * scale(u), 0.336 * scale(u)],
        size: u => (u >= home) === front ? 0.512 * scale(u) : 0,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { angle: u => 2.16 * (1 - phase(u, home, shut)) },
      });
    };
    doors(false);
    fx.ribbon({
      name: 'perch', dur: duration * home, width: t => 0.052 * r * (1 - phase(t * home, home - 0.07, home)),
      path: (s,t) => {
        const u = t * home;
        return [r * (-0.12 + s * (tip(u) + 0.12 + 0.18 * perspective(u))),
          r * (0.106 + s * (lift(u) - 0.106))];
      },
      taper: s => 0.62 + s * 0.5, segments: 5, color: ['secondary', 'primary', 'accent'], glow: 0,
    });
    fx.shape(carvedBird, {
      name: 'bird', dur: duration, size: u => carving(u) * scale(u),
      pos: u => [tip(u) * scale(u), (lift(u) + 0.485 * carving(u)) * scale(u)],
      rot: u => 0.13 * call(u), color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { grain, call: u => call(u) * 0.54, fold: u => 0.42 * call(u) - 0.28 * retract(u) },
    });
    doors(true);
    fx.field({
      name: 'sawdust', at: shut * duration, count: dust * fx.intensity, sprite: 'shard',
      from3d: { shape: 'box', at: [-0.12*r, 0.31*r, 0.025*r], w: 0.07*r, h: 0.21*r, d: 0.058*r },
      speed: [0.41*r, 1.32*r], gravity: 2.4*r, drag: 2.1, spin: [-6, 6], life: [0.19, 0.41],
      size: [0.016*r, 0.039*r], sizeOver: u => 1-u*u, color: ['core','accent','primary'], glow: 0.15,
    });
    fx.signal('closed', shut * duration);
    fx.sound('hit', { at: shut * duration, volume: 0.26, pitch: 1.55 });
  },
});
