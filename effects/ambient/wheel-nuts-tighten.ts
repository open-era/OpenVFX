import { defineEffect, type Fx } from '../../core/index.ts';
import { wheelCasting, wheelFastener } from '../../shapes/wheel-nuts-tighten.ts';

const duration = 3.2;
const tau = Math.PI * 2;
type Controls = 'radius' | 'count' | 'pitch' | 'nutSize' | 'turns' | 'pace' | 'yaw' | 'rim' | 'flecks';

function smooth(t: number) {
  const q = Math.min(1, Math.max(0, t));
  return q*q*(3-2*q);
}

function tightening(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, count, pitch, nutSize, turns, pace, yaw, rim, flecks } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const order = n === 4 ? [0, 2, 1, 3] : n === 5 ? [0, 2, 4, 1, 3] : [0, 3, 1, 4, 2, 5];
    const scale = radius * Math.sqrt(fx.intensity);
    const phase = Math.PI/2 + fx.rand.range(-0.23, 0.23);
    const radiusAt = (u: number) => scale * smooth(u/0.076) * smooth((0.96-u)/0.15);
    const casting = { yaw, phase, spokes: n, bore: pitch, rim };
    fx.shape(wheelCasting, { name: 'tire', size: radiusAt, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', p: { ...casting, rubber: 1 } });
    fx.shape(wheelCasting, { name: 'wheel', size: radiusAt, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', p: casting });

    // Opposite studs alternate to balance the clamping load. The wheel stays still.
    const step = pace/n;
    for (let i = 0; i < n; i++) {
      const azimuth = phase - tau*order[i]!/n;
      const x = pitch * Math.cos(azimuth);
      const y = pitch * Math.sin(azimuth);
      const start = 0.084 + step*i;
      const span = step*0.91;
      const lock = duration*(start+span);
      const initial = fx.rand.angle();
      const nut = nutSize * Math.min(1, 5/n);
      const progress = (u: number) => smooth((u-start)/span);
      const seat = (u: number) => smooth(((u-start)/span-0.67)/0.33);
      const depth = (u: number) => 0.19 + (calm ? 0.15 : 0.57)*(1-progress(u));
      const angle = (u: number) => initial - tau*turns*(calm ? 0.085 : 1)*progress(u);
      const torque = (u: number) => smooth(u/0.1)*smooth((1-u)/0.12);
      const pos = (u: number) => [x*Math.cos(yaw)*radiusAt(u), y*radiusAt(u)] as const;
      const size = (u: number) => radiusAt(u)*nut;
      fx.shape(wheelFastener, { name: 'lugNuts', size, pos, glow: 0,
        color: 'core', color2: 'secondary', color3: 'accent', p: { yaw, depth, angle, seat } });
      fx.shape(wheelFastener, { name: 'turnArrow', at: start*duration, dur: span*duration, size: scale*nut,
        pos: u => [(x*Math.cos(yaw) + nut*depth(start+span*u)*Math.sin(yaw))*scale, y*scale],
        glow: 0.18, color: 'accent', color2: 'core', p: { yaw, depth: 0, angle: u => angle(start+span*u), torque, cue: 1 } });

      // The front face is 0.19 nut units proud of the plate when the stud seats.
      const z = nut*0.19;
      fx.field({ name: 'chips', at: lock, count: Math.round(flecks*fx.intensity),
        from3d: { shape: 'sphere', at: [scale*(x*Math.cos(yaw)+z*Math.sin(yaw)), scale*y,
          scale*(z*Math.cos(yaw)-x*Math.sin(yaw))], r: scale*nut*0.37 },
        sprite: 'spark', size: [0.016*scale,0.028*scale], aspect: [1.5,2.8], life: [0.11,0.21],
        speed: calm ? 0.24*scale : [0.72*scale,1.8*scale], drag: 5, gravity: 2.2*scale,
        sizeOver: u => 1-u*u, color: ['core','accent','primary'], glow: 0.55 });
      fx.sound('hit', { at: lock, pitch: 1.42 + 0.08*i, volume: 0.32 });
    }
  };
}

export default defineEffect({
  id: 'ambient.wheel-nuts-tighten', category: 'ambient', title: 'Wheel nuts tighten in sequence',
  use: 'Center on the axle during a wheel change to show each lug nut twisting down in a cross pattern.',
  find: {
    en: ['wheel nuts tighten in sequence', 'lug nuts seating one by one', 'tighten wheel bolts in a star pattern', 'pit stop tire change'],
    zh: ['车轮螺母依次拧紧', '轮毂螺栓交叉紧固', '逐个拧紧轮胎螺帽', '进站换胎'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 2.6, extentMax: 3.3,
  kind: 'orbit', objects: ['tire', 'wheel'],
  params: {
    radius: { default: 2.5, min: 1.7, max: 3.2, about: 'Overall wheel scale in effect units.' },
    count: { default: 5, min: 4, max: 6, about: 'Number of lugs and matching wheel spokes.' },
    pitch: { default: 0.35, min: 0.32, max: 0.395, about: 'Bolt circle radius as a share of wheel scale.' },
    nutSize: { default: 0.248, min: 0.19, max: 0.28, about: 'Size of the hex nuts and their seats relative to the wheel.' },
    turns: { default: 0.83, min: 0.32, max: 1.38, about: 'Clockwise revolutions before each nut locks.' },
    pace: { default: 0.65, min: 0.44, max: 0.71, about: 'Fraction of play time spent tightening the full set.' },
    yaw: { default: 0.4, min: 0.18, max: 0.56, about: 'Axle angle from the viewer in radians.' },
    rim: { default: 0.733, min: 0.685, max: 0.785, about: 'Alloy rim radius inside the tire as a share of wheel scale.' },
    flecks: { default: 8, min: 0, max: 16, about: 'Metal flecks at each stop, 0 for none.' },
  },
  variants: {
    pitStop: { about: 'A quick four-lug change with a low profile tire and orange fasteners.',
      params: { count: 4, rim: 0.785, turns: 0.55, pace: 0.5 }, speed: 1.22, colors: ['#a6b9cf','#304366','#ff8018'] },
    hauler: { about: 'A deep six-lug truck wheel takes a long turn on each stud.',
      params: { count: 6, pitch: 0.39, yaw: 0.55, rim: 0.69, turns: 1.2 }, speed: 0.8, colors: ['#d8934a','#49333a','#b5f7ed'] },
    serviceManual: { about: 'A nearly face-on demonstration with large heads and no flying chips.',
      params: { yaw: 0.18, nutSize: 0.28, pitch: 0.39, flecks: 0, turns: 0.42 }, colors: ['#639bd1','#242e4d','#83ec74'] },
  },
  build: tightening(false), reduced: tightening(true),
});
