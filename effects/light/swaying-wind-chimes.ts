import { defineEffect, ease, keys, TAU, type Fx, type Vec2, type Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { windChimeTube } from '../../shapes/wind-chime-tube.ts';

type Param = 'tubes' | 'length' | 'spread' | 'bore' | 'hang' | 'swing' | 'beats' | 'glint' | 'motes';

const PERIOD = 4;
const RELEASE = 0.6;
const YAW = 0.42;
const TILT = 0.22;
const DEPTH_SCALE = 0.07;
const PAD_X = 1.24;
const PAD_Y = 1.12;

/** Shrinks standing layers cleanly to nothing inside the release, so flat themes leave no ghost. */
function closeShut(e: number): number {
  return e >= 0.72 ? 0 : 1 - ease.in(e / 0.72);
}

/** Turns a point hanging below the hook in the two swing planes. */
function rotate3(x: number, y: number, z: number, ax: number, az: number): Vec3 {
  const cx = Math.cos(ax), sx = Math.sin(ax);
  const x1 = x * cx - y * sx;
  const y1 = x * sx + y * cx;
  const cz = Math.cos(az), sz = Math.sin(az);
  return [x1, y1 * cz - z * sz, y1 * sz + z * cz];
}

/** Projects a 3D point onto the 2D view: the ring is turned by YAW and seen slightly from above. */
function project3(p: Vec3): Vec2 {
  const c = Math.cos(YAW), s = Math.sin(YAW);
  const depth = -p[0] * s + p[2] * c;
  return [p[0] * c + p[2] * s, p[1] - TILT * depth];
}

interface Glint {
  along: number;
  across: number;
  peak: number;
  spin: number;
  bias: number;
}

interface Tube {
  theta: number;
  radius: number;
  cord: number;
  len: number;
  lag: number;
  amp: number;
  glints: Glint[];
}

interface Burst {
  at: number;
  x: number;
  y: number;
  size: number;
  rot: number;
}

function chime(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { tubes, length, spread, bore, hang, swing, beats, glint, motes } = fx.p as Record<Param, number>;
    const count = Math.max(3, Math.round(tubes));
    const pace = Math.max(1, Math.round(beats));
    const k = Math.sqrt(fx.intensity);
    const motion = calm ? 0.16 : 1;
    const shut = { size: closeShut };
    const wire = { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.35, 1], [0.55, 0]) };

    // ---- The rig in space: a hook at the origin, a horizontal hoop at depth `hang`, and tubes on a 3D ring.
    const start = fx.rand.range(0, TAU);
    const tubeList: Tube[] = [];
    for (let i = 0; i < count; i++) {
      const theta = start + TAU * i / count + fx.rand.range(-0.13, 0.13);
      const radius = spread * fx.rand.range(0.93, 1.05);
      const cord = 0.16 + fx.rand.range(0, 0.12);
      const len = length * (0.5 + 0.5 * ((i + fx.rand.range(0.1, 0.9)) / count));
      const lag = fx.rand.range(-0.8, 0.8);
      const amp = fx.rand.range(0.78, 1.18);
      const glints: Glint[] = [];
      for (let j = 0; j < 3; j++) {
        glints.push({
          along: j === 0 ? fx.rand.range(0.14, 0.34) : j === 1 ? fx.rand.range(0.42, 0.62) : fx.rand.range(0.7, 0.92),
          across: fx.rand.range(-0.34, 0.34),
          peak: fx.rand.range(0.38, 1.62),
          spin: fx.rand.range(-0.5, 0.5),
          bias: fx.rand.range(0.72, 1),
        });
      }
      tubeList.push({ theta, radius, cord, len, lag, amp, glints });
    }

    const wave = (u: number): number => TAU * pace * u;
    const frameAx = (u: number): number => motion * swing * 0.55 * (Math.sin(wave(u)) + 0.15 * Math.sin(2 * wave(u) + 0.7));
    const frameAz = (u: number): number => motion * swing * 0.22 * Math.sin(wave(u) - 0.85);
    const framePoint = (x: number, z: number, u: number): Vec3 => rotate3(x, -hang, z, frameAx(u), frameAz(u));
    const frameCenter = (u: number): Vec3 => framePoint(0, 0, u);

    const axisFor = (t: Tube, u: number): Vec3 => {
      const ax = frameAx(u) + motion * swing * t.amp * Math.sin(wave(u) + t.lag);
      const az = frameAz(u) + motion * swing * 0.42 * t.amp * Math.sin(wave(u) + t.lag - 0.85);
      return rotate3(0, -1, 0, ax, az);
    };
    const tubePoints = (t: Tube, u: number): { anchor: Vec3; top: Vec3; bottom: Vec3 } => {
      const anchor = framePoint(t.radius * Math.sin(t.theta), t.radius * Math.cos(t.theta), u);
      const axis = axisFor(t, u);
      const top: Vec3 = [anchor[0] + axis[0] * t.cord, anchor[1] + axis[1] * t.cord, anchor[2] + axis[2] * t.cord];
      const bottom: Vec3 = [top[0] + axis[0] * t.len, top[1] + axis[1] * t.len, top[2] + axis[2] * t.len];
      return { anchor, top, bottom };
    };
    const tubeView = (t: Tube, u: number): { top: Vec2; bottom: Vec2; mid: Vec2; rot: number; scale: number; span: number } => {
      const { top, bottom } = tubePoints(t, u);
      const a = project3(top);
      const b = project3(bottom);
      const depth = 0.5 * ((-top[0] * Math.sin(YAW) + top[2] * Math.cos(YAW)) + (-bottom[0] * Math.sin(YAW) + bottom[2] * Math.cos(YAW)));
      const dx = a[0] - b[0], dy = a[1] - b[1];
      const span = Math.hypot(dx, dy);
      const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return { top: a, bottom: b, mid, rot: Math.atan2(-dx, dy), scale: 1 + DEPTH_SCALE * depth, span };
    };

    const clapAxis = (u: number): Vec3 => {
      const ax = frameAx(u) + motion * swing * 0.95 * Math.sin(wave(u) + 1.25);
      const az = frameAz(u) + motion * swing * 0.4 * Math.sin(wave(u) + 0.4);
      return rotate3(0, -1, 0, ax, az);
    };
    const clapAt = (u: number, dist: number): Vec3 => {
      const a = frameCenter(u);
      const ax = clapAxis(u);
      return [a[0] + ax[0] * dist, a[1] + ax[1] * dist, a[2] + ax[2] * dist];
    };
    const strikerDrop = 0.5 * length + 0.2;
    const sailDrop = strikerDrop + 0.32;
    const strikerR = Math.max(0.125, bore * 1.5);

    // ---- 1. All cords and the hoop first, as one consecutive ribbon batch behind the glass.
    fx.ribbon({
      name: 'hanger', dur: PERIOD, segments: 6, width: 0.056, taper: () => 1, close: wire,
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      path: (s, u) => { const c = project3(frameCenter(u)); return [c[0] * s, 0.02 + (c[1] - 0.02) * s]; },
    });
    fx.ribbon({
      name: 'hanger', dur: PERIOD, segments: 36, width: 0.065, taper: () => 1, close: wire,
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      path: (s, u) => project3(framePoint(spread * Math.sin(TAU * s), spread * Math.cos(TAU * s), u)),
    });
    fx.ribbon({
      name: 'clapper', dur: PERIOD, segments: 8, width: 0.032, taper: () => 1, close: wire,
      color: ['accent', 'secondary', 'primary', 'secondary'],
      path: (s, u) => project3(clapAt(u, s * (sailDrop + 0.08))),
    });
    for (const t of tubeList) {
      fx.ribbon({
        name: 'cords', dur: PERIOD, segments: 3, width: 0.03, taper: () => 1, close: wire,
        color: ['accent', 'secondary', 'primary', 'secondary'],
        path: (s, u) => {
          const { anchor, top } = tubePoints(t, u);
          const a = project3(anchor), b = project3(top);
          return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
        },
      });
    }

    // ---- 2. Hanger eyelet and hub, the clapper's striker and sail, then the glass tubes.
    fx.shape(ring, {
      name: 'hanger', dur: PERIOD, pos: [0, 0.02], size: 0.105, color: 'secondary', color2: 'accent',
      p: { radius: 0.72, width: 0.3, bloom: 0 }, glow: 0.15, close: shut,
    });
    fx.shape(disc, {
      name: 'hanger', dur: PERIOD, pos: u => project3(frameCenter(u)), size: 0.115, color: 'primary', color2: 'accent',
      p: { radius: 0.8, hole: -0.1, bloom: 0.2 }, glow: 0.15, close: shut,
    });
    fx.shape(disc, {
      name: 'clapper', dur: PERIOD, pos: u => project3(clapAt(u, strikerDrop)), size: strikerR,
      color: 'accent', color2: 'core', p: { radius: 0.82, hole: -0.1, bloom: 0.25 }, glow: 0.25, close: shut,
    });
    fx.shape(disc, {
      name: 'clapper', dur: PERIOD, pos: u => project3(clapAt(u, sailDrop)),
      size: [Math.max(0.095, bore * 1.15), Math.max(0.15, bore * 1.85)],
      color: 'secondary', color2: 'accent', p: { radius: 0.88, hole: -0.1, bloom: 0.2 }, glow: 0.15, close: shut,
    });
    for (const t of tubeList) {
      fx.shape(windChimeTube, {
        name: 'tubes', dur: PERIOD, close: shut,
        pos: u => tubeView(t, u).mid,
        rot: u => tubeView(t, u).rot,
        size: [u => bore * tubeView(t, u).scale * PAD_X, u => Math.max(0.02, tubeView(t, u).span * 0.5) * PAD_Y],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: {
          shine: u => 0.82 * Math.sin(wave(u) + t.lag + 1.4),
          flash: u => 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(wave(u) + t.lag + 0.9), 2),
          padX: PAD_X, padY: PAD_Y,
        },
      });
    }

    // ---- 3. Drifting light motes filling the air around the chimes (three.js depth from from3d).
    const midY = -(hang + 0.56 * length);
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: motes * fx.intensity * (calm ? 0.55 : 1),
      life: [0.5, 1],
      from3d: { shape: 'box', at: [0, midY, 0], w: spread * 2.05, h: length * 1.25, d: spread * 1.6 },
      dir: Math.PI / 2, spread: 2.6,
      speed: [0.02, 0.18 * motion],
      gravity: -0.18 * motion,
      drag: 0.85, dragZ: 0.95,
      flow: { strength: 0.16 * motion, scale: 0.62, scroll: 0.55, z: 0.12 },
      size: [0.04 * k, 0.085 * k],
      sizeOver: u => Math.sin(Math.PI * u),
      alphaOver: u => Math.pow(Math.sin(Math.PI * u), 1.2),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });

    // ---- 4. Glints catching the light on the tubes: a short flare at each tube's swing peak, one marks batch.
    const bursts: Burst[] = [];
    for (const t of tubeList) {
      for (const g of t.glints) {
        for (const peak of [g.peak, g.peak + PERIOD / 2]) {
          const v = tubeView(t, peak / PERIOD);
          const x = v.top[0] + (v.bottom[0] - v.top[0]) * g.along;
          const y = v.top[1] + (v.bottom[1] - v.top[1]) * g.along;
          const dx = v.bottom[0] - v.top[0], dy = v.bottom[1] - v.top[1];
          const span = Math.max(0.0001, Math.hypot(dx, dy));
          const off = g.across * bore * v.scale;
          bursts.push({
            at: peak - 0.15, x: x - (dy / span) * off, y: y + (dx / span) * off,
            size: glint * k * g.bias * 0.86, rot: g.spin,
          });
        }
      }
    }
    for (const b of bursts) {
      fx.sprites({
        name: 'glints', sprite: 'flare', at: b.at, count: Math.max(1, Math.round(fx.intensity)),
        life: 0.3, from: { shape: 'point', at: [b.x, b.y] },
        size: b.size, alphaOver: u => Math.pow(Math.sin(Math.PI * u), 0.7),
        rot: b.rot, color: ['core', 'accent'], glow: 0.9,
      });
    }

    // ---- 5. Glass chimes: one soft note as each of the nearest tubes catches the sun.
    const pitchOf = (t: Tube): number => 1.7 / (0.55 + 0.75 * t.len / length);
    for (const t of tubeList.slice(0, Math.min(3, tubeList.length))) {
      const note = t.glints[0] as Glint;
      const at = Math.min(PERIOD - 0.15, Math.max(0, note.peak - 0.05));
      fx.sound('chime', { at, pitch: pitchOf(t), volume: 0.16 });
    }
    fx.sound('wind', { loop: true, volume: 0.055 });
  };
}

export default defineEffect({
  id: 'light.swaying-wind-chimes', category: 'light', title: 'Wind chimes catching light',
  use: 'Hang in a doorway or garden where a breeze sways a ring of glass chimes while sunlight glints off their tubes.',
  find: {
    en: ['swaying wind chimes catching light', 'glinting glass wind chimes', 'sunlit wind bells swaying', 'hanging glass chimes shine', 'breeze through glass chimes'],
    zh: ['微风中摇曳的风铃', '玻璃风铃折射光线', '风中闪烁的风铃', '阳光下的玻璃风铃'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  center: [0, -1.05], extent: 1.75, extentMax: 2,
  kind: 'glints', objects: ['hanger', 'cords', 'tubes', 'clapper'],
  params: {
    tubes: { default: 5, min: 3, max: 7, about: 'Number of glass tubes hanging on the ring.' },
    length: { default: 1.15, min: 0.75, max: 1.55, about: 'Length of the longest hanging tube.' },
    spread: { default: 0.82, min: 0.5, max: 1.12, about: 'Radius of the hoop that carries the cords.' },
    bore: { default: 0.095, min: 0.065, max: 0.135, about: 'Outside radius of each hollow glass tube.' },
    hang: { default: 0.34, min: 0.18, max: 0.55, about: 'Length from the hook down to the hoop.' },
    swing: { default: 0.14, min: 0.04, max: 0.24, about: 'Swing angle of the chimes in radians.' },
    beats: { default: 2, min: 1, max: 3, about: 'Complete swings per four-second period.' },
    glint: { default: 0.38, min: 0.22, max: 0.6, about: 'Reach of each star glint catching the light.' },
    motes: { default: 26, min: 8, max: 64, about: 'Drifting light motes in the air around the chimes.' },
  },
  variants: {
    sunlit: { about: 'Warm golden sun makes every tube flash and fills the air with bright motes.',
      colors: ['#ffd27a', '#9e4c22', '#fff0b8', '#fffbe8'], params: { glint: 0.54, motes: 46, swing: 0.18 }, speed: 0.85 },
    gusty: { about: 'A brisk wind swings six long chimes quickly with sharp, frequent glints.',
      params: { tubes: 6, swing: 0.24, beats: 3, glint: 0.5, motes: 42 }, speed: 1.12 },
    misty: { about: 'Cool pale blue light gives four short chimes slow, sparse glints.',
      colors: ['#a8c8ea', '#35507c', '#d8eeff', '#f8fcff'], params: { tubes: 4, glint: 0.24, motes: 16, beats: 1 }, speed: 0.8 },
    willow: { about: 'Three long slender chimes rock slowly in a wide arc with broad glints.',
      params: { tubes: 3, length: 1.55, spread: 0.64, bore: 0.075, swing: 0.21, beats: 1, glint: 0.52, motes: 32 }, speed: 0.9 },
  },
  build: chime(false), reduced: chime(true),
});
