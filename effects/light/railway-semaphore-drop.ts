import { defineEffect, ease } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { semaphoreBlade, semaphoreGlass, semaphorePost } from '../../shapes/railway-semaphore-drop.ts';

const duration = 1.8;
const unit = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'light.railway-semaphore-drop',
  title: 'Railway semaphore drop',
  category: 'light',
  use: 'Place at the foot of a trackside signal when the line clears and the arm drops from horizontal to green.',
  find: {
    en: ['railway signal drops changing color', 'lower quadrant semaphore', 'train signal arm swings down', 'railroad stop light turns green'],
    zh: ['铁路信号臂落下变色', '臂板信号机', '火车信号灯由红变绿', '铁路放行信号'],
  },
  events: ['ui.ready', 'checkpoint'],
  timing: 'once', duration, center: [0.76, 1.63], extent: 2.05, extentMax: 2.55,
  kind: 'sweep', objects: ['base', 'mast', 'arm', 'weight'],
  params: {
    reach: { default: 2.42, min: 1.9, max: 2.95, about: 'Length from axle to the end of the blade.' },
    breadth: { default: .48, min: .32, max: .64, about: 'Full width of the enamel blade.' },
    drop: { default: 47, min: 32, max: 58, about: 'Downward angle in degrees at the clear detent.' },
    travel: { default: .47, min: .29, max: .68, about: 'Seconds between releasing the catch and reaching the stop.' },
    lens: { default: .43, min: .32, max: .55, about: 'Radius of the signal lamp and its bezel.' },
    rungs: { default: 6, min: 4, max: 9, about: 'Number of steps on the rear service ladder.' },
    spray: { default: 8, min: 3, max: 16, about: 'Flecks kicked off by the catch as it seats.' },
  },
  variants: {
    siding: { about: 'A short shunting arm clicks down quickly on a small post.', scale: .78, params: { reach: 1.93, travel: .31, breadth: .35, rungs: 4 } },
    mainLine: { about: 'A broad long-distance signal swings slowly to a steep clear angle.', params: { reach: 2.87, breadth: .61, travel: .65, drop: 55, rungs: 8 } },
    caution: { about: 'An amber distant signal gives a shallow warning indication.', colors: { good: '#ffbf24', primary: '#e99c31', secondary: '#424974', accent: '#edcb80' }, params: { drop: 33, lens: .54, spray: 4 } },
  },
  build(fx) {
    const { reach, breadth, drop, travel, lens, rungs, spray } = fx.p as Record<'reach' | 'breadth' | 'drop' | 'travel' | 'lens' | 'rungs' | 'spray', number>;
    const calm = fx.reduced;
    const stripe = fx.rand.range(.35, .56);
    const glint = fx.rand.range(.11, .32);
    const throwBack = fx.rand.range(.05, .093);
    // Longer steep throws need a taller post so the outer corner clears the ballast.
    const axle = Math.max(2.48, reach * Math.sin(drop*Math.PI/180) + breadth*.5*Math.cos(drop*Math.PI/180) + .21);
    const release = .37;
    const seat = release + travel;
    const open = (u: number) => ease.outCubic(unit(u / .12)) * ease.smooth(unit((.975 - u) / .22));
    const angle = (u: number) => {
      const t = u * duration - release;
      const f = unit(t / travel);
      const recoil = unit((t - travel) / .24);
      const turn = calm ? .68 * ease.smooth(f) : f * f * (1.8 - .8*f) - throwBack * Math.sin(Math.PI * recoil) * (1-recoil);
      return -turn * drop * Math.PI / 180;
    };
    // The near and far ends share one shaft. The short end carries the iron counterweight.
    const onArm = (distance: number, u: number): [number, number] => {
      const a = angle(u);
      const k = open(u);
      return [distance * Math.cos(a) * k, (axle + distance * Math.sin(a)) * k];
    };
    fx.shape(disc, { name: 'base', space: 'ground', size: [u => .68*open(u), u => .37*open(u)],
      color: 'secondary', color2: 'primary', p: { hole: -.1, bloom: 0 } });
    fx.mesh({ name: 'base', geometry: 'dome', size: u => .32*open(u), color: 'secondary', color2: 'primary', color3: 'accent', rim: .36, fallback: 'none' });
    const postHeight = axle / 2.48;
    fx.shape(semaphorePost, { name: 'mast', pos: u => [0, 1.61*postHeight*open(u)], size: [u => .57*open(u), u => 1.65*postHeight*open(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { rungs: Math.round(rungs) } });
    const tail = .73;
    fx.shape(semaphoreBlade, { name: 'arm', pos: u => onArm((reach-tail)/2, u), rot: angle,
      size: [u => (reach+tail)*.514*open(u), u => breadth*.6*open(u)],
      color: 'bad', color2: 'core', color3: 'secondary', p: { stripe } });
    fx.shape(disc, { name: 'weight', pos: u => onArm(-tail, u), size: u => (.21 + .29*breadth)*open(u),
      color: 'accent', color2: 'secondary', p: { hole: -.1, bloom: 0 } });
    // Change aspect at the detent, never on a separate free-running timer.
    for (const clear of [false, true]) {
      const at = clear ? seat : 0;
      const dur = clear ? duration - seat : seat;
      const role = clear ? 'good' : 'bad';
      const scale = (u: number) => open((at + u*dur) / duration);
      fx.shape(semaphoreGlass, { name: 'lamp', at, dur, pos: u => [0, axle*scale(u)], size: u => lens*scale(u),
        color: role, color2: 'secondary', color3: 'core', p: { shine: glint } });
      fx.light({ name: 'lamp', at, dur, pos: [0, axle], color: role, radius: 2.6*lens,
        intensity: u => scale(u)*fx.intensity*(clear ? .7 : .4) });
    }
    if (!calm) {
      fx.shape(ring, { name: 'gleam', pos: [0, axle], at: seat, dur: .23,
        size: u => lens*(1.18 + ease.outCubic(u)*1.05), color: 'good', color2: 'accent', glow: .6,
        p: { radius: .84, width: u => .105*(1-u)**2 } });
    }
    fx.sprites({ name: 'catch', at: seat, sprite: 'spark', count: Math.round(spray*fx.intensity),
      from: { shape: 'disc', at: [0, axle], r: lens*.44 }, flight: { from3d: { shape: 'sphere', at: [0, axle, .12], r: lens*.44 }, dragZ: 2 },
      speed: calm ? [.7, 1.4] : [2.6, 4.6], drag: 3, gravity: 4, life: [.21, .38], size: [.042, .073],
      sizeOver: u => 1-u*u, aspect: [1.3, 2.5], color: ['core', 'accent', 'primary'], glow: .55 });
    fx.sound('click', { at: release, volume: .33, pitch: .86 });
    fx.sound('tick', { at: seat, volume: .52, pitch: .78 });
    fx.signal('clear', seat);
  },
});
