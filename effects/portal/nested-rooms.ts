import { defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { nestedRooms, roomDoor } from '../../shapes/nested-rooms.ts';

type Param =
  | 'rooms'
  | 'reach'
  | 'depth'
  | 'stagger'
  | 'pace'
  | 'tiles'
  | 'wideness'
  | 'doorway'
  | 'motes';

/**
 * Nested rooms expanding outward. `calm` is the reduced-motion version: three rooms drift out
 * steadily and slowly instead of rushing out one after another.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = p.reach * k;
  const scale = S / 4.2;
  const soft = fx.look.edge > 0.2;

  const rooms = calm ? 3 : Math.max(3, Math.round(p.rooms));
  const depth = p.depth;
  const stagger = calm ? 0.12 : p.stagger;
  const pace = calm ? 1.8 : p.pace;
  const tiles = p.tiles;
  const aspect = p.wideness;
  const door = p.doorway;
  const motes = Math.max(0, Math.round(p.motes));
  const dur = fx.duration;
  // The reduced-motion version holds the nested rooms in a calm, barely moving view, then lets the
  // whole picture shrink slowly inward and away instead of rushing rooms across the frame.
  const calmClock = (u: number): number => 0.46 + 0.02 * u;
  const calmShrink = (u: number): number => (u < 0.35 ? 1 : 1 - ease.smooth((u - 0.35) / 0.65));
  const shrink = calm ? calmShrink : () => 1;

  // 1. The lit doorway glimpsed through every room opening, behind the rooms.
  const doorCurve = keys([0, 0], [0.06, 1], [0.88, 1], [0.985, 0]);
  fx.shape(roomDoor, {
    name: 'doorway', dur, size: (u) => 1.38 * scale * shrink(u), pos: [0, -0.16 * scale],
    color: 'core', color2: 'accent', alpha: calm ? 1 : doorCurve,
    glow: soft ? 0.45 : 0,
    p: { spill: soft ? (calm ? 0.6 : 1) : 0 },
  });

  // 2. Dust motes drifting out from the light behind the rooms.
  if (motes > 0) {
    fx.sprites({
      name: 'dust', sprite: 'mote', count: motes * fx.intensity, emit: 0.66,
      from: { shape: 'disc', r: 0.14 * scale },
      speed: [0.9 * scale, 3.6 * scale], drag: 1.5, life: [0.32, 0.68],
      size: [0.028 * scale, 0.06 * scale], sizeOver: fade(0.12, 0.4),
      color: ['core', 'primary', 'accent'], glow: 0.8,
    });
  }

  // 3. The nested rooms themselves, expanding outward one after another.
  const roomAlpha = keys([0, 1], [0.94, 1], [0.985, 0]);
  fx.shape(nestedRooms, {
    name: 'rooms', dur, size: (u) => S * shrink(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: calm ? 1 : roomAlpha,
    glow: soft ? 0.45 : 0,
    p: {
      rooms, depth, stagger, pace, tiles, aspect, door,
      bloom: soft ? (calm ? 0.5 : 0.85) : 0,
      clock: calm ? calmClock : -1,
      wire: calm ? 1 : 0,
    },
  });

  // 4. Small bright glints streaking out through the doorways.
  if (motes > 0) {
    fx.sprites({
      name: 'glints', sprite: 'spark', count: Math.max(1, Math.round(motes * 0.4 * fx.intensity)),
      emit: 0.66,
      from: { shape: 'disc', r: 0.1 * scale },
      speed: [1.6 * scale, 4.2 * scale], drag: 1.1, life: [0.24, 0.5],
      size: [0.03 * scale, 0.055 * scale], aspect: [1.8, 3.4], rot: 'velocity',
      sizeOver: fade(0.1, 0.45), color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.feel({ shake: 0.06 });
  fx.sound('portal', { volume: 0.5, pitch: 0.95 });
  fx.sound('whoosh', { volume: 0.32, pitch: 0.8 });
}

export default defineEffect({
  id: 'portal.nested-rooms',
  title: 'Nested rooms expanding outward',
  category: 'portal',
  kind: 'rings',
  objects: [],
  use: 'Play at the centre of a doorway or vanishing point when nested rooms open outward one after another into a bright doorway.',
  find: {
    en: ['nested rooms expanding outward', 'nested rooms', 'expanding rooms', 'infinite rooms', 'corridor of rooms', 'doorway zoom'],
    zh: ['嵌套房间向外扩张', '层层房间', '无限走廊', '房间扩张', '门洞透视'],
  },
  events: ['teleport.in', 'spell.cast'],
  timing: 'once',
  duration: 1.6,
  extent: 4.2,
  extentMax: 5.2,
  params: {
    rooms: { default: 4, min: 3, max: 5, about: 'Number of nested rooms that expand outward one after another.' },
    reach: { default: 4.2, min: 3.2, max: 5.2, about: 'Half-size of the room frame in effect units.' },
    depth: { default: 0.42, min: 0.26, max: 0.58, about: 'How deep each room is: the share of the opening its back wall fills.' },
    stagger: { default: 0.1, min: 0.04, max: 0.14, about: 'How long after one room the next room starts to expand, as a share of the play.' },
    pace: { default: 1.8, min: 1.1, max: 2.8, about: 'How late rooms rush outward instead of drifting from the centre.' },
    tiles: { default: 5, min: 2, max: 9, about: 'Number of floor tiles across a room.' },
    wideness: { default: 1.26, min: 1.0, max: 1.6, about: 'Width of each room over its height.' },
    doorway: { default: 0.42, min: 0.3, max: 0.52, about: 'Width of the door opening in each back wall as a share of that wall.' },
    motes: { default: 28, min: 0, max: 64, about: 'Number of dust motes and glints drifting outward, or 0 for none.' },
  },
  variants: {
    liminal: {
      about: 'A stark violet chain of five empty rooms with no dust or doorway light.',
      colors: ['#b59cff', '#5c3fa8', '#e6dcff', '#ffffff'],
      speed: 0.9,
      parts: { doorway: { off: true }, dust: { off: true }, glints: { off: true } },
      params: { rooms: 5, depth: 0.34, stagger: 0.12 },
    },
    rush: {
      about: 'A fast warm chain of shallow golden rooms that surges past the viewer.',
      colors: ['#ffcf7a', '#b05f2a', '#fff0c2', '#fffdf2'],
      speed: 1.35,
      params: { rooms: 5, pace: 2.4, stagger: 0.08, depth: 0.52, motes: 52 },
    },
    quiet: {
      about: 'A small slow teal set of three deep rooms with a faint doorway and few motes.',
      colors: ['#7ff3e2', '#1d6f78', '#d8fff8', '#ffffff'],
      speed: 0.72,
      scale: 0.8,
      params: { rooms: 3, depth: 0.3, pace: 1.25, stagger: 0.14, motes: 10, doorway: 0.32 },
    },
    rewind: {
      about: 'The rooms and their lit doorway close back inward to the centre in reverse.',
      reverse: true,
      colors: ['#9ff6ff', '#27608f', '#e2fbff', '#ffffff'],
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
