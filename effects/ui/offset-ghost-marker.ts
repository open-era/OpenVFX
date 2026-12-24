import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Particle, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type ParamKey =
  | 'size'
  | 'copies'
  | 'spacing'
  | 'sidestep'
  | 'rise'
  | 'twist'
  | 'sway'
  | 'pulse'
  | 'fade'
  | 'ringSize'
  | 'motes';

type Geometry = Exclude<MeshSpec['geometry'], string>;

// One 2 s loop: a whole number of drawings at every stepped theme's rate, and one breathing pulse of the ghost line.
const DURATION = 2;
const RELEASE = 0.48;
// The marker stands on the floor through its pivot, so a copy can shrink around its middle cleanly in any theme.
const PIVOT = 0.68;
// The post is turned on a lathe around the pivot: a flared foot, a slim shaft and a collar under the head.
const POST: Geometry = {
  kind: 'lathe',
  profile: [
    [0.34, -0.68], [0.34, -0.625], [0.17, -0.565], [0.105, -0.51], [0.085, -0.1],
    [0.15, -0.05], [0.15, 0.02], [0.085, 0.07], [0.07, 0.14], [0, 0.18],
  ],
  segments: 10,
};
// The diamond head is cut flat and extruded with a small bevel, so its broad face reads at rest and its thickness
// shows as the camera or the marker turns.
const HEAD: Geometry = {
  kind: 'extrude',
  outline: [[0, -0.02], [0.36, 0.34], [0, 0.7], [-0.36, 0.34]],
  depth: 0.16,
  bevel: 0.02,
};
// How far the outer floor pulse reaches, relative to the steady contact ring's radius.
const PULSE_REACH = 1.35;
// Share of a ring quad's half-size the visible ring line uses, leaving room for its glow.
const RING_FIT = 0.68;
// Fraction of the loop over which the floor pulse expands; the rest of the loop it rests at zero width.
const PULSE_SPAN = 0.72;
// Each ghost copy further behind is weaker by this factor.
const ECHO_STEP = 0.72;
// Standing parts shrink to a point before the release ends, cleanly in every theme with no alpha ghost.
const CLOSE = keys([0, 1], [0.32, 1.06], [0.78, 0], [1, 0]);

function make(fx: Fx<ParamKey>, calm: boolean): void {
  const P = fx.p;
  const copies = Math.max(1, Math.round(P.copies));
  const spacing = P.spacing;
  const sidestep = P.sidestep;
  const rise = P.rise;
  const twist = P.twist;
  const sway = calm ? 0 : P.sway;
  const pulse = calm ? 0 : P.pulse;
  const ringSize = P.ringSize;
  const k = Math.sqrt(fx.intensity);
  const scale = P.size * k;
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid;
  const chunk = fx.look.chunk;
  // Seed the misregistration: the marker's resting yaw and where each ghost copy is in its breathing cycle.
  const yaw0 = fx.rand.range(-0.12, 0.12);
  const phase = fx.rand.range(0, TAU);
  const bobYaw = calm ? 0 : 0.055;

  // Flat themes turn a constant alpha below 1 into a smaller solid (see mesh layer draw), so the head's pivot
  // height must follow the same factor or the parts of one marker would part ways there.
  const flatShrink = (alpha: number): number =>
    solid > 0 && alpha > 0.003 && alpha < 1 ? alpha ** (solid * 0.5) : 1;

  // ---- Floor contact: a steady ring around the marker's foot and a pulse that travels outward once per loop.
  // Both lie on the floor (space: 'ground') and are drawn first, under the marker and its ghost copies.
  const ringQuad = ringSize / RING_FIT;
  const pulseQuad = (ringSize * PULSE_REACH) / RING_FIT;
  fx.shape(ring, {
    name: 'groundRing', space: 'ground', size: pulseQuad,
    color: 'primary', color2: 'accent', glow: soft ? 0.8 : 0,
    p: {
      radius: (u: number): number => {
        const t = Math.min(1, u / PULSE_SPAN);
        return (ringSize * (0.3 + (PULSE_REACH - 0.3) * ease.outCubic(t))) / pulseQuad;
      },
      width: (u: number): number => {
        if (u >= PULSE_SPAN) return 0;
        const riseIn = Math.min(1, u / 0.08);
        const thinOut = 1 - ease.in(Math.min(1, u / PULSE_SPAN));
        return (0.085 * Math.sqrt(chunk) * riseIn * thinOut) / pulseQuad;
      },
      bloom: 0.85,
    },
    close: { size: CLOSE },
  });
  fx.shape(ring, {
    name: 'groundRing', space: 'ground', size: ringQuad,
    color: 'accent', color2: 'primary', glow: soft ? 0.75 : 0,
    p: {
      radius: (u: number): number => RING_FIT * (1 + 0.016 * Math.sin(TAU * u + phase)),
      width: (0.065 * Math.sqrt(chunk)) / RING_FIT,
      bloom: 0.8,
    },
    close: { size: CLOSE },
  });

  // ---- The ghost copies: the same marker, stepped back along the ground (away) and to the side (right), hovering
  // higher with each copy, turned a little further and fainter. Drawn far to near so the nearer copy covers the
  // further one, before the real marker is drawn on top.
  for (let i = copies; i >= 1; i -= 1) {
    const ph = phase + i * 1.15;
    // Soft themes fade the copies by alpha. Flat themes have no see-through paint, so there a copy stays solid and
    // steps down in size a little instead; `fade` still drives how small the far copies get.
    const alpha = soft
      ? P.fade * ECHO_STEP ** (i - 1)
      : Math.min(1, P.fade + 0.35) * 0.88 ** (i - 1);
    const shrink = flatShrink(alpha);
    const grow = 1 + 0.05 * i;
    const ghostScale = (u: number): number => scale * grow * (1 + 0.4 * pulse * Math.sin(TAU * u + ph));
    const ghostPos = (u: number): Vec3 => {
      const wave = Math.sin(TAU * u + ph);
      const cross = Math.cos(TAU * u + ph);
      const along = 1 + 0.5 * pulse * wave;
      return [
        spacing * i * sidestep * along + sway * (0.35 + 0.18 * i) * cross,
        spacing * i * along + sway * (0.3 + 0.12 * i) * wave,
        rise * i * along + PIVOT * ghostScale(u) * shrink,
      ];
    };
    const ghostRot = (u: number): number => yaw0 + twist * i + bobYaw * 0.7 * Math.sin(TAU * u + ph + 0.9);
    // Flat views keep a cutout solid upright in yaw and take `tilt` as a roll in the picture; the fan uses both so
    // the copies turn away in space and lean apart in the flat view alike.
    const ghostTilt = (u: number): number => twist * i * 0.45 + (calm ? 0 : 0.025 * Math.sin(TAU * u + ph + 0.4));
    const echo = {
      name: 'echoes', size: ghostScale, pos: ghostPos, rot: ghostRot, tilt: ghostTilt, variation: 0, alpha,
      color: 'secondary' as const, color2: 'accent' as const, color3: 'primary' as const,
      fallback: 'none' as const, close: { size: CLOSE },
    };
    fx.mesh({ ...echo, geometry: POST, rim: 0.5, emissive: 0.34 });
    fx.mesh({ ...echo, geometry: HEAD, rim: 0.62, emissive: 0.42 });
  }

  // ---- The marker itself: solid post and diamond head, planted on its contact ring. It breathes a little with
  // the pulse parameter and sways gently in yaw, both periodic over the loop.
  const markerScale = (u: number): number => scale * (1 + 0.15 * pulse * Math.sin(TAU * u + phase * 1.7));
  const markerPos = (u: number): Vec3 => [0, 0, PIVOT * markerScale(u)];
  const markerRot = (u: number): number => yaw0 + bobYaw * Math.sin(TAU * u + phase);
  const mark = {
    name: 'marker', size: markerScale, pos: markerPos, rot: markerRot, variation: 0,
    color: 'primary' as const, color2: 'secondary' as const, color3: 'core' as const,
    fallback: 'none' as const, close: { size: CLOSE },
  };
  fx.mesh({ ...mark, geometry: POST, rim: 0.7, emissive: 0.18 });
  fx.mesh({ ...mark, geometry: HEAD, rim: 0.85, emissive: 0.24 });

  // ---- Small glints that peel off along the ghost line, drift upward and further behind in depth, and fade.
  if (P.motes > 0) {
    const x1 = Math.min(2.6, copies * spacing * sidestep);
    const y1 = 0.5 * copies * spacing + 0.866 * (copies * rise + 0.95 * scale * (1 + 0.05 * copies));
    const start: [number, number] = [0.06, Math.max(0.45, 0.95 * scale)];
    const end: [number, number] = [Math.max(0.25, x1), Math.max(0.9, y1)];
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: P.motes * fx.intensity, life: [0.55, 1.05],
      from: { shape: 'line', from: start, to: end },
      dir: 1.15, spread: 0.7, speed: [0.08 * scale, 0.25 * scale], gravity: -0.35 * scale, drag: 0.3,
      wobble: calm ? undefined : { amp: 0.045, freq: 1.2 },
      size: [0.05, 0.09],
      sizeOver: keys([0, 0.2], [0.15, 1], [0.72, 0.8], [1, 0]),
      alphaOver: soft ? fade(0.1, 0.42) : undefined,
      color: soft ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'accent'],
      glow: soft ? 0.9 : 0,
      depthOffset: (p: Readonly<Particle>): number => -spacing * copies * (0.15 + 0.85 * p.r[3]),
      close: { size: keys([0, 1], [0.25, 0.3], [0.6, 0], [1, 0]) },
    });
  }

  fx.sound('sparkle', { at: 0, volume: 0.4, pitch: 1.05 });
  fx.sound('pop', { when: 'stop', volume: 0.35, pitch: 0.9 });
}

export default defineEffect({
  id: 'ui.offset-ghost-marker',
  title: 'Offset ghost marker',
  category: 'ui',
  use: 'Marks a place in the world with a solid standing marker whose translucent ghost copies trail off behind it; place it on the ground at the spot a player should notice.',
  find: {
    en: ['offset ghost image', 'ghost marker', 'double image marker', 'offset duplicate marker', 'echo marker', 'waypoint ghost', 'afterimage marker'],
    zh: ['重影标记', '偏移幽灵图像', '标记重影', '残影路标', '双重标记'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  // A standing marker is already there when the play starts; the pulse ring and breathing copies give it life.
  attack: 0,
  extent: 2,
  center: [0, 0.8],
  extentMax: 4.3,
  kind: 'echo',
  objects: ['marker'],
  params: {
    size: { default: 1, min: 0.7, max: 1.25, about: 'Scale of the marker and every ghost copy in units.' },
    copies: { default: 3, min: 1, max: 4, about: 'Ghost copies offset behind the marker. Rounded to a whole number.' },
    spacing: { default: 0.6, min: 0.3, max: 0.72, about: 'Distance each ghost copy sits further behind the one before it, in units.' },
    sidestep: { default: 0.36, min: 0.14, max: 0.56, about: 'Sideways lean of the ghost line to the right, as a fraction of the spacing.' },
    rise: { default: 0.13, min: 0, max: 0.25, about: 'How much higher each ghost copy hovers than the one before, in units; 0 keeps them at ground level.' },
    twist: { default: 0.14, min: 0, max: 0.24, about: 'How far each ghost copy turns away from the marker, in radians.' },
    sway: { default: 0.06, min: 0, max: 0.13, about: 'Sideways drift of the ghost copies over each loop, in units; 0 keeps them steady.' },
    pulse: { default: 0.05, min: 0, max: 0.11, about: 'Breathing in size and spacing of the marker and its ghosts over the loop; 0 holds them still.' },
    fade: { default: 0.58, min: 0.25, max: 0.85, about: 'Strength of the nearest ghost copy; each one behind it is fainter.' },
    ringSize: { default: 0.72, min: 0.55, max: 1.05, about: 'Radius of the steady contact ring on the floor, in units.' },
    motes: { default: 9, min: 0, max: 22, about: 'Glints peeling off the ghost line per second; 0 for none.' },
  },
  variants: {
    longEcho: {
      about: 'A cool cyan marker with many widely spaced ghost copies trailing far behind it.',
      colors: ['#7df9ff', '#2f6fe0', '#b9fbff', '#e8fdff'],
      params: { copies: 4, spacing: 0.68, fade: 0.68, twist: 0.2, rise: 0.18, motes: 14 },
    },
    twin: {
      about: 'A bold amber marker with a close, bright pair of ghost copies hugging it.',
      colors: ['#ffd166', '#c96a1e', '#fff0b8', '#fff8e0'],
      params: { copies: 2, spacing: 0.3, sidestep: 0.26, fade: 0.82, pulse: 0.03, motes: 5 },
    },
    fan: {
      about: 'A magenta marker whose ghost copies fan sharply to the side and turn away behind it.',
      colors: ['#ff6bd6', '#7a2bd0', '#ffc7f2', '#ffe3fb'],
      params: { copies: 4, sidestep: 0.54, twist: 0.24, spacing: 0.46, rise: 0.22, ringSize: 1 },
    },
    quiet: {
      about: 'A calm marker with two faint still ghosts, a small floor ring and no glints.',
      colors: ['#a8c7ff', '#4a5c9a', '#dbe6ff', '#f4f8ff'],
      params: { copies: 2, fade: 0.3, sway: 0.02, pulse: 0.02, motes: 0, ringSize: 0.62 },
      speed: 0.85,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
