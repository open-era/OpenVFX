import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { packBeetle, packSaddle } from '../../shapes/beetle-saddle-straw.ts';

function build(fx: Fx) {
  const { girth, seat, rock, beat, count, length, toss, stride } = fx.p as
    Record<'girth' | 'seat' | 'rock' | 'beat' | 'count' | 'length' | 'toss' | 'stride', number>;
  const calm = fx.reduced ? 0.34 : 1;
  const phase = fx.rand.range(-0.22, 0.22);
  const reach = fx.rand.range(0.92, 1.08);
  const size = keys([0, 0], [0.07, 1], [0.81, 1], [0.9, 0.65], [0.975, 0]);
  const cycle = (u: number) => Math.PI * (fx.duration * u - 0.27) / beat;
  const swing = (u: number) => calm * rock * Math.cos(cycle(u)) * Math.min(1, (1-u)*3.4);
  const bob = (u: number) => calm * 0.055 * Math.sin(2*cycle(u) + phase);
  const pivot = 0.34 * girth;
  // Depth layout in the mount's own frame, z toward the viewer: the wing case stands on the mid-plane, the
  // saddle rides on its near flank, the legs splay to either side and the stirrups hang off the near side.
  const SADDLE_Z = 0.13;
  const LEG_Z = 0.30;
  // The mount turns its head a little toward the viewer so the upright shell stands at an angle in space.
  const FACE: Vec3 = [-0.09, 0, 1];
  const point = (u: number, x: number, y: number, z = 0): Vec3 => [size(u)*x, size(u)*(y+bob(u)), size(u)*z];
  const onSeat = (u: number, x: number, y: number, z = 0): Vec3 => {
    const a = swing(u);
    return point(u, -0.22 + x*Math.cos(a) - y*Math.sin(a), pivot + x*Math.sin(a) + y*Math.cos(a), z);
  };

  // Opposite tripods work in counterphase. The far feet show through the gaps between the near ones.
  for (const side of [-1, 1]) {
    if (side === 1) {
      fx.shape(packBeetle, {
        name: 'beetle', size: u => 1.45*size(u),
        pos: (u): Vec3 => point(u, 0, 0, 0.03 * calm * Math.sin(cycle(u) + phase + 0.8)),
        facing: FACE,
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { girth, gaze: u => 0.024 * calm * Math.sin(cycle(u)+phase) },
      });
    }
    for (const i of [-1, 0, 1]) {
      const legZ = side * (LEG_Z + 0.06 * i);
      const atZ = (s: number): number => legZ * (0.78 + 0.22 * s);
      const foot = (s: number, u: number): Vec3 => {
        const t = cycle(u) + (i === 0 ? Math.PI : 0) + phase;
        const dx = side * stride * calm * Math.sin(t);
        const lift = Math.max(0,side*Math.cos(t)) * stride * calm * 0.72;
        const x = 0.61*i - 0.07 + 0.135*side;
        const knee = x + i*0.32 + 0.36*dx;
        const tip = x + i*0.44 + dx;
        const h = -0.99 + lift - bob(u);
        if (s < 0.4) return point(u,x+(knee-x)*s/0.4,-0.46+0.13*s/0.4,atZ(s));
        if (s < 0.9) return point(u,knee+(tip-knee)*(s-0.4)*2,-0.33+(h+0.33)*(s-0.4)*2,atZ(s));
        return point(u,tip+(s-0.9)*(i < 0 ? -1.5 : 1.5),h,atZ(s));
      };
      fx.ribbon({ alpha: size, name: 'legs', path: foot, segments: 10, width: u => size(u)*(side < 0 ? 0.083 : 0.115),
        color: side < 0 ? 'secondary' : ['secondary','primary','secondary'], taper: s => 1.14-0.63*s });
    }
  }
  for (const i of [-1,1]) {
    fx.ribbon({ alpha: size, name: 'beetle', segments: 12, width: u => 0.056*size(u), taper: s => 0.62+1.35*s**8,
      color: ['secondary','primary','accent'], path: (s,u) => point(u,0.97+reach*s*(0.42+0.16*i),
        0.085 + s*(0.46-0.11*i)+0.12*Math.sin(s*Math.PI) + 0.065*s*calm*Math.sin(cycle(u)+i),
        0.05 + i*(0.05 + 0.18*s)) });
  }

  // A loose fringe is clamped beneath the saddle; each end sheds a tuft as it tips down.
  for (const side of [-1,1]) {
    for (let i = 0; i < 6; ++i) {
      const end = fx.rand.range(0.88,1.14);
      const pitch = fx.rand.range(-0.19,0.19);
      const fan = (i - 2.5) / 2.5;
      fx.ribbon({ alpha: size, name: 'padding', segments: 5, width: u => 0.078*size(u), taper: s => 1.06-0.54*s,
        color: i % 3 === 0 ? 'core' : 'gold', path: (s,u) => onSeat(u,side*(0.35 + s*(end-0.35)),
          0.035 + pitch*s + 0.05*Math.sin(3*s) - 0.035*s*s*calm*Math.cos(2*cycle(u)+i),
          SADDLE_Z + fan * 0.30 * (0.15 + 0.85*s)) });
    }
  }
  fx.shape(packSaddle, { name: 'saddle', pos: u => onSeat(u, 0, 0, SADDLE_Z + 0.02*calm*Math.sin(2*cycle(u)+phase)),
    facing: FACE, size: u => 0.94*size(u), rot: swing,
    color: 'accent', color2: 'secondary', color3: 'gold', p: { rise: seat } });
  const strap = (u: number) => -0.18*calm*Math.sin(cycle(u)-0.55);
  fx.ribbon({ alpha: size, name: 'stirrup', segments: 8, color: ['accent','secondary','accent'], width: u => size(u)*0.104,
    taper: () => 1, path: (s,u) => onSeat(u,0.08 + strap(u)*s,0.17 - s*0.56, SADDLE_Z + 0.13*s) });
  fx.ribbon({ alpha: size, name: 'stirrup', segments: 20, color: 'gold', width: u => size(u)*0.053, taper: () => 1,
    path: (s,u) => onSeat(u,0.08+strap(u)+0.137*Math.sin(2*Math.PI*s),-0.54+Math.max(-0.11,0.165*Math.cos(2*Math.PI*s)),
      SADDLE_Z + 0.13 + 0.03*Math.cos(2*Math.PI*s)) });

  const stem = 0.048 / Math.sqrt(Math.max(1,fx.look.chunk));
  for (let i = 0; i < 4; ++i) {
    const at = 0.27 + beat*i;
    const side = i%2 === 0 ? -1 : 1;
    const seat = onSeat(at/fx.duration,side*(side < 0 ? 0.92 : 1.03),0.12);
    const origin: Vec2 = [seat[0], seat[1]];
    const impulse = toss * (fx.reduced ? 0.54 : 1) * fx.rand.range(0.92,1.04) * (side < 0 ? 1 : 1.27);
    fx.sprites({ name: 'straw', at, emit: beat*0.34, count: count*fx.intensity,
      sprite: 'square', from: { shape: 'box', at: origin, w: 0.18, h: 0.11 },
      life: [0.56,0.79], dir: side < 0 ? Math.PI-0.56 : 0.74, spread: 0.85,
      speed: [impulse*0.51,impulse], drag: 0.95, gravity: 6.5, rot: [-0.65,0.65], spin: [-8*calm,8*calm],
      size: [0.71*stem,stem], aspect: [length*0.62,length], sizeOver: keys([0,0.72],[0.15,1],[0.69,1],[1,0]),
      depthOffset: (p) => SADDLE_Z + (side < 0 ? -0.04 : 0.05) + (p.r[3] - 0.5) * 0.62 * (0.25 + 0.75 * p.u),
      color: ['gold','gold','gold','accent'], glow: 0 });
    fx.sound('hit', { at, volume: 0.12, pitch: side < 0 ? 1.36 : 1.65 });
  }
}

export default defineEffect({
  id: 'nature.beetle-saddle-straw', title: 'Rocking beetle saddle', category: 'nature',
  use: 'Place at the shell centre when a beetle mount breaks into a trot and shakes straw out of its saddle.',
  find: {
    en: ['rocking beetle saddle shedding straw', 'beetle mount spilling hay', 'insect saddle wobble', 'pack beetle trot'],
    zh: ['甲虫坐骑鞍座摇晃掉落稻草', '甲虫驮鞍', '虫背草垫撒干草'],
  },
  events: ['jump'], timing: 'once', duration: 2.48, extent: 2.32, extentMax: 2.94,
  kind: 'figure', objects: ['beetle','legs','saddle','stirrup','padding'],
  params: {
    girth: { default: 1, min: 0.78, max: 1.18, about: 'Height of the domed wing case beneath the saddle.' },
    seat: { default: 0.31, min: 0.17, max: 0.47, about: 'How far the saddle tips rise above the seat.' },
    rock: { default: 0.32, min: 0.13, max: 0.48, about: 'Maximum tilt of the saddle in radians.' },
    beat: { default: 0.34, min: 0.26, max: 0.415, about: 'Seconds between alternate spills.' },
    count: { default: 9, min: 4, max: 17, about: 'Loose stems shaken out at each tilt.' },
    length: { default: 5.6, min: 3.2, max: 7.6, about: 'Length of a straw in stem widths.' },
    toss: { default: 2.2, min: 1.25, max: 3.1, about: 'Speed of the fastest stems leaving the pad.' },
    stride: { default: 0.18, min: 0.08, max: 0.3, about: 'Forward reach of the stepping feet.' },
  },
  variants: {
    harvest: { about: 'An overloaded green beetle spills long stems from a high leather saddle.',
      colors: ['#49b584','#173548','#c64b30','#fff7ca'], parts: { straw: { colors: '#ffce50' }, padding: { colors: '#f7b440' } },
      params: { count: 16, length: 7.3, seat: 0.45, girth: 1.14 } },
    scuttle: { about: 'A little blue runner bucks its tack rapidly and flings chaff wide.',
      scale: 0.76, colors: ['#65dbff','#353393','#fd629c'], params: { beat: 0.265, rock: 0.46, stride: 0.29, toss: 3 } },
    amble: { about: 'A heavy plum beetle takes short steps and loses just a few wisps.',
      colors: ['#c578db','#502263','#ffbb56'], params: { girth: 1.17, rock: 0.16, beat: 0.41, stride: 0.095, count: 4, toss: 1.4 } },
  },
  build, reduced: build,
});
