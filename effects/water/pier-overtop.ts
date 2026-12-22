import { defineEffect, ease, keys } from '../../core/index.ts';
import { pierPaving, pierWash } from '../../shapes/pier-overtop.ts';

const duration = 1.9;
const unit = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'water.pier-overtop',
  title: 'Wave splashing over a stone pier',
  category: 'water',
  use: 'Place at the seaward edge of a pier as a breaker rises on the left and spills across the paving to the right.',
  find: {
    en: ['wave splashing over stone pier', 'surf overtopping a seawall', 'breaker washing across a jetty', 'foam rushing onto a quay deck'],
    zh: ['海浪越过石码头', '浪花冲上堤岸', '海浪漫过防波堤', '泡沫冲刷码头石板'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.42, extentMax: 2.85,
  kind: 'liquid', objects: ['pier'], elemental: true,
  params: {
    breadth: { default: 1.05, min: .72, max: 1.33, about: 'Half width of the breaking wave along the stone edge.' },
    rise: { default: 1.1, min: .56, max: 1.55, about: 'Height of the arcing sheet above the coping.' },
    run: { default: 1.8, min: 1.12, max: 2.04, about: 'How far the foamy leading edge washes onto the deck.' },
    arrival: { default: .34, min: .21, max: .5, about: 'Seconds until the incoming swell strikes the pier.' },
    foam: { default: .09, min: .04, max: .17, about: 'Thickness of the broken whitewater on the rushing sheet.' },
    count: { default: 96, min: 26, max: 185, about: 'Number of loose drops thrown across the crest.' },
    spray: { default: 1, min: .62, max: 1.24, about: 'Launch speed multiplier of the fine spray.' },
  },
  variants: {
    stormSurge: { about: 'A high, broad green sea drenches the entire landing in spindrift.',
      params: { breadth: 1.31, rise: 1.5, run: 2.04, count: 171, foam: .15, arrival: .22 },
      colors: ['#229c99', '#163352', '#8bd9cc', '#ecfffd'] },
    lowSwell: { about: 'A small lazy swell sends a narrow tongue of water over the edge.',
      params: { rise: .58, breadth: .76, count: 28, spray: .69, run: 1.17, arrival: .47 }, speed: .84 },
    reefBreak: { about: 'A quick turquoise curl with a thick fringe of sunlit foam clears the coping.',
      params: { foam: .17, run: 1.64, rise: 1.28, breadth: .85, spray: 1.14 }, speed: 1.27,
      colors: ['#18c8db', '#086699', '#9befe6', '#fffbdb'], parts: { pier: { colors: ['#796355', '#cabea3', '#f8dec4'] } } },
    pebbleBreaker: { about: 'A dark storm breaker flings a barrage of rounded pebbles and grey shingle over the wet masonry.',
      params: { breadth: 1.22, rise: 1.42, run: 1.8, arrival: .3, foam: .07, count: 64, spray: 1.06 },
      speed: 1.05, glow: .85,
      parts: {
        wash: { colors: ['#234a66', '#12283b', '#9fb5c0'] },
        pier: { colors: ['#474540', '#79766c', '#c5bda9'] },
        breaker: { size: 1.46, density: 1.05, colors: ['#525b64', '#2b3238', '#8a949c', '#c0c8ce'] },
        whitewater: { size: .58, density: .65, brightness: .78, colors: ['#4a4f53', '#868d92', '#aab1b6'] },
        spray: { size: .4, density: .38, glow: .4, colors: ['#6f767c', '#8a9298', '#b2b9be'] },
      } },
  },
  build(fx) {
    const { breadth, rise, run, arrival, foam, count, spray } = fx.p as Record<
      'breadth' | 'rise' | 'run' | 'arrival' | 'foam' | 'count' | 'spray', number>;
    const phase = fx.rand.range(1, 16);
    const lift = rise * (fx.reduced ? .6 : 1);
    const span = breadth * 1.17;
    const envelope = (u: number) => ease.smooth(unit(Math.min(.56 + 5*u, (1-u)*4.8)));
    fx.shape(pierPaving, {
      name: 'pier', space: 'ground', dur: duration, pos: u => [1.05*envelope(u), 0],
      size: [u => 1.17*envelope(u), u => 1.39*envelope(u)],
      color: 'secondary', color2: 'accent', color3: 'core', p: { grain: phase }, glow: 0,
    });

    // A single lobed front: the green water runs in, stalls at the coping, then fans across the slabs.
    const hit = arrival / duration;
    const surge = (u: number) => ease.out(unit((u-hit-.1)/.37));
    const drain = (u: number) => ease.smooth(unit((u-.61)/.29));
    fx.shape(pierWash, {
      name: 'wash', space: 'ground', dur: duration, glow: 0,
      size: [u => 2.35*(1-drain(u)), u => 1.57*(1-drain(u))],
      pos: u => [run*.74*drain(u), 0],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        phase, froth: foam, width: u => span/1.57 * (.83+.17*surge(u))*(1-.53*drain(u)),
        front: u => -.56*(1-unit(u/(hit-.035))) + .112 + (run/2.35-.112)*surge(u) - .13*drain(u),
        back: u => -.89 + .75*ease.smooth(unit((u-hit)/.53)) + 1.19*drain(u),
      },
    });

    // Successive transverse slices of the breaker. A high centre overtakes the shoulders;
    // the lip reaches forward while the denser base folds under it.
    for (let i = -2; i <= 2; i++) {
      const z = i * .36 * breadth;
      const arch = (1-.102*Math.abs(i)) * fx.rand.range(.92, 1.05);
      const flight = .78 * Math.sqrt(lift*arch);
      const vx = (run*.78+.26) / flight;
      const vy = 4*lift*arch / flight;
      const at = arrival-.1 + Math.abs(i)*.036 + fx.rand.range(-.018, .018);
      fx.field({
        name: 'breaker', at, count: 122*fx.intensity, emit: .37, sprite: 'disc',
        from3d: { shape: 'box', at: [-.37,.045,z], w: .58, h: .14, d: breadth*.53 },
        dir: Math.atan2(vy,vx), spread: .24, speed: [Math.hypot(vx,vy)*.82, Math.hypot(vx,vy)],
        gravity: 2*vy/flight, life: flight*.83, tilt: .018*i,
        size: [.088, .146], sizeOver: keys([0,.72],[.14,1],[.59,.79],[.81,.63],[1,0]),
        color: ['secondary','primary','primary','accent','core'], glow: 0,
      });
      fx.field({
        name: 'whitewater', at: at+.012, count: 29*fx.intensity, emit: .15, sprite: 'disc',
        from3d: { shape: 'box', at: [-.25,.09,z], w: .23, h: .1, d: breadth*.4 },
        dir: Math.atan2(vy,vx), spread: .18, speed: [Math.hypot(vx,vy),Math.hypot(vx,vy)*1.09],
        gravity: 2*vy/flight, life: flight, tilt: .026*i, size: [.035, .055+foam*.42],
        sizeOver: keys([0,.42],[.23,1],[.73,.78],[1,0]), color: ['accent','core','core','primary'], glow: .06,
      });
    }
    const launch = spray * (fx.reduced ? .62 : 1);
    fx.field({
      name: 'spray', at: arrival+.03, sprite: 'mote', count: count*fx.intensity, emit: .21,
      from3d: { shape: 'box', at: [-.12,.36*lift,0], w: .35, h: .26, d: 1.8*breadth },
      speed: [3.7*launch,6.55*launch], dir: 1.31, spread: .97, gravity: 14.5, drag: .75,
      life: [.35,.73], size: [.027,.066], sizeOver: keys([0,.6],[.16,1],[.6,.77],[1,0]),
      flow: { strength: .16, z: .45, scale: .47 }, color: ['core','accent','primary'], glow: .16,
    });
    fx.feel({ at: arrival, shake: .075*rise });
    fx.sound('splash', { at: arrival, pitch: .88, volume: .84 });
  },
});
