import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chimeTube } from '../../shapes/swinging-chime-tubes.ts';

type Control = 'count' | 'span' | 'length' | 'radius' | 'swing' | 'cycles' | 'glint' | 'cord';
const close = { size: keys([0, 1], [0.65, 0], [1, 0]) };
const dim = { size: keys([0, 1], [0.26, 0], [1, 0]), alpha: keys([0, 1], [0.26, 0], [1, 0]) };
const taut = { head: 1, tail: 0, taper: () => 1, segments: 3, close: { ...close, alpha: close.size } };

function build(fx: Fx<Control>) {
  const { count, span, length, radius, swing, cycles, glint, cord } = fx.p as Record<Control, number>;
  const n = Math.round(count);
  const calm = fx.reduced;
  const turns = calm ? 1 : Math.round(cycles);
  const phase = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const travel = swing * (calm ? 0.13 : 1) * Math.min(k, 1.25);
  const clock = (u: number) => TAU * turns * u + phase;
  const crossbar = -0.69;
  const width = Math.min(radius, 0.79 * span / (n-1));

  // The two bridles meet at the hook. The crossbar bows away from the viewer at its centre.
  const bodies: (() => void)[] = [];
  const highlights: (() => void)[] = [];
  fx.ribbon({ ...taut, name: 'hanger', segments: 24, width: 0.042, color: ['secondary','accent','primary','secondary'],
    path: s => [0.09*Math.sin(TAU*s), -0.115+0.09*Math.cos(TAU*s)] });
  for (const side of [-1, 1]) {
    fx.ribbon({ ...taut, name: 'cords', path: s => [side * span * s * 0.91, -0.17 + s * (crossbar + 0.17)],
      width: 0.058, color: ['secondary', 'primary'] });
  }
  fx.ribbon({ ...taut, name: 'hanger', segments: 16, path: s => [(2*s-1)*(span+0.15), crossbar + 0.08*Math.sin(Math.PI*s)],
    width: 0.14, color: ['secondary', 'accent', 'primary', 'accent', 'secondary'] });
  fx.ribbon({ ...taut, name: 'hanger', segments: 12, path: (s,u) => {
    const along = 0.5 + (calm ? 0.04 : 0.31)*Math.sin(clock(u)) + 0.32*(s-0.5);
    return [(2*along-1)*(span+0.15), crossbar + 0.08*Math.sin(Math.PI*along) + 0.035];
  }, taper: s => Math.sin(Math.PI*s), width: 0.055, color: ['accent', 'core', 'accent'] });

  for (let i = 0; i < n; i++) {
    const t = i/(n-1);
    const x = span * (2*t-1);
    const z = 0.36 * Math.sin(Math.PI*t);
    const y = crossbar + 0.22*z;
    const offset = (t-0.5)*1.12 + fx.rand.next()*0.17;
    const tube = length * (0.64 + 0.32*Math.sin(Math.PI*t) + 0.065*fx.rand.next());
    const drop = cord * (0.93 + 0.11*Math.cos(t*TAU));
    // A compound pendulum: first tip out of the picture plane, then swing sideways.
    // Project the unit shaft onto the view pitched up by the same angle as the bowed rail.
    const twist = (u: number) => travel * 0.82 * Math.cos(clock(u)+offset*2.4);
    const yaw = (u: number) => travel * (Math.sin(clock(u)+offset) + 0.13*Math.sin(clock(u)*2-offset));
    const dx = (u: number) => Math.cos(twist(u))*Math.sin(yaw(u));
    const dy = (u: number) => -0.975*Math.cos(twist(u))*Math.cos(yaw(u)) + 0.22*Math.sin(twist(u));
    const point = (u: number, d: number): [number, number] => [x + d*dx(u), y + d*dy(u)];
    const rot = (u: number) => Math.atan2(dx(u), -dy(u));
    const gleam = (u: number) => clock(u) + offset*3.8;
    const catchLight = (u: number) => calm ? 0.38 : (0.5+0.5*Math.cos(gleam(u)))**10;
    const stripe = (u: number) => -0.29 + 0.31*Math.sin(gleam(u))*(calm ? 0.16 : 1);
    fx.ribbon({ ...taut, name: 'cords', path: (s,u) => point(u,s*(drop+0.05)), width: 0.059,
      color: ['secondary', 'primary', 'secondary'] });
    bodies.push(() => fx.shape(chimeTube, { name: 'tubes', pos: u => point(u,drop+0.5*tube), rot,
      size: [width*1.15*1.18, u => 0.55*1.18*tube*Math.hypot(dx(u),dy(u))],
      close: { p: { hang: close.size }, size: keys([0,1], [0.65,1], [0.7,0], [1,0]) },
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { slope: u => 0.045 + 0.1*Math.sin(twist(u)), stripe, shine: catchLight } }));
    const highlight = (u: number, s: number): [number, number] => {
      const at = drop + tube*(0.49 + 0.31*Math.sin(gleam(u))*(calm ? 0.15 : 1) + s);
      const [px, py] = point(u,at);
      return [px + width*stripe(u)*Math.cos(rot(u)), py + width*stripe(u)*Math.sin(rot(u))];
    };
    highlights.push(() => {
      fx.ribbon({ ...taut, name: 'reflections', path: (s,u) => highlight(u, (s-0.5)*0.32),
        width: u => width*(0.18+0.37*catchLight(u)), taper: s => Math.sin(Math.PI*s), segments: 8,
        color: ['accent','core','accent'], glow: 0.68, close: dim });
      const ray = (u: number) => glint*k*(0.07+catchLight(u));
      for (const axis of [0, Math.PI/2]) {
        fx.ribbon({ ...taut, name: 'glints', segments: 12, close: dim,
          path: (s,u) => {
            const [px,py] = highlight(u,0);
            const a = rot(u) + 0.12 + axis;
            const r = (2*s-1)*ray(u)*0.87;
            return [px+Math.cos(a)*r,py+Math.sin(a)*r];
          },
          width: u => ray(u)*0.48, taper: s => (1-Math.abs(2*s-1))**2,
          color: ['accent','core','core','accent'], glow: 0.84 });
      }
    });
  }
  // Keep the rig behind every pipe and the reflected light in a single foreground pass.
  for (const draw of bodies) draw();
  for (const draw of highlights) draw();
  fx.field({ name: 'dust', sprite: 'mote', from3d: { shape: 'box', w: span*2.24, h: length, d: 0.86,
    at: [0, crossbar-cord-length*0.44, 0] }, rate: 15*fx.intensity, life: 1,
    size: [0.019, 0.047], speed: calm ? 0.03 : 0.22, drag: 1.3, sizeOver: u => Math.sin(Math.PI*u),
    color: ['primary','core','accent'], glow: 0.6, close: dim });
  fx.sound('sparkle', { volume: 0.28, pitch: 1.16 });
  fx.sound('sparkle', { at: 0.32, volume: 0.16, pitch: 1.48 });
}

export default defineEffect({
  id: 'light.swinging-chime-tubes', title: 'Swinging wind chimes', category: 'light',
  use: 'Place the hook under a doorway or branch to show a breeze turning polished wind chimes in the sun.',
  find: {
    en: ['swinging chime tubes catching light', 'wind chimes in a breeze', 'sun glint on hanging metal pipes', 'swaying tubular bells'],
    zh: ['风铃管摇曳反光', '金属风铃', '微风吹动的管钟', '阳光下闪烁的风铃'],
  },
  events: ['weather.storm'], kind: 'glow', objects: ['hanger','cords','tubes'], elemental: true,
  timing: 'loop', duration: 3, attack: 0, release: 0.45, center: [0,-1.68], extent: 1.92, extentMax: 2.65,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of tuned metal tubes on the bar.' },
    span: { default: 1.1, min: 0.82, max: 1.42, about: 'Distance from the centre to either outside cord.' },
    length: { default: 2.23, min: 1.43, max: 2.8, about: 'Length of the deepest sounding pipe.' },
    radius: { default: 0.146, min: 0.09, max: 0.19, about: 'Tube radius, limited by the space between hooks.' },
    swing: { default: 0.22, min: 0.065, max: 0.34, about: 'Sideways pendulum arc in radians.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole swings in one three-second loop.' },
    glint: { default: 0.38, min: 0.17, max: 0.55, about: 'Reach of each star of reflected sunlight.' },
    cord: { default: 0.42, min: 0.24, max: 0.64, about: 'Free length of the hanging strings above the pipes.' },
  },
  variants: {
    brass: { about: 'Three broad brass pipes rock slowly in warm evening light.', colors: ['#e8ad45','#82411c','#ffe498'], params: { count: 3, radius: 0.19, cycles: 1, swing: 0.14 } },
    frost: { about: 'A dense row of long silver bells catches cold blue light.', colors: ['#8fd8ff','#4162ad','#e4fbff'], params: { count: 7, length: 2.65, span: 1.36, radius: 0.11, glint: 0.49 } },
    gust: { about: 'Short chimes on long strings dance quickly in a gust.', params: { length: 1.48, cord: 0.63, swing: 0.33, cycles: 3, glint: 0.46 } },
  },
  build, reduced: build,
});
