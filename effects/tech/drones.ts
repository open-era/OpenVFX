import { bump, defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { dustRidge, dustWave } from '../../shapes/tech-dust-ring.ts';

const UP = Math.PI / 2;
/** One push of the downdraft. 1 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 1;
const RELEASE = 0.5;
const ATTACK = 0.25;
/** The wave's quad is this much wider than the ring's reach, so its bloom is never cut into flat sides. */
const ROOM = 1.2;
/** The ridges' quad, likewise: the three lines sit just outside the ring's reach. */
const ROOM_RIDGE = 1.4;

export default defineEffect({
  id: 'tech.drones',
  title: 'Drone rotor wash',
  category: 'tech',
  kind: 'rings',
  objects: [],
  use: 'A drone or quadcopter hovers over dry ground and its downdraft pushes a ring of dust outward. Play it on the ground point under the drone and stop it when the drone leaves.',
  find: {
    en: ['drone', 'rotor wash', 'downdraft', 'dust ring', 'hover dust', 'quadcopter', 'helicopter dust', 'propeller wash', 'landing dust'],
    zh: ['无人机', '旋翼下洗', '悬停扬尘', '尘土环', '四轴飞行器', '螺旋桨气流'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 3.1,
  center: [0, -0.1],
  extentMax: 6.4,
  params: {
    ringRadius: { default: 2.2, min: 1, max: 3.5, about: 'How far the dust ring spreads over the ground, in units; 2.2 is a wide ring under a small drone.' },
    hoverHeight: { default: 2, min: 0.8, max: 4, about: 'Height of the rotors above the ground, in units; the downdraft streaks reach down from there.' },
    dustLift: { default: 1, min: 0, max: 2, about: 'How high grit is thrown off the ring before it falls back; 0 for none, 2 a spray of flying grit.' },
    amount: { default: 1, min: 0.3, max: 2.5, about: 'How much dust the wash raises: puffs and flying grit per second, as a share of the usual.' },
    gaps: { default: 0.55, min: 0, max: 1, about: 'How much the ring thins where the grass lies flat; 0 leaves an even ring, 1 breaks it into patches.' },
    ridges: { default: 1, min: 0, max: 2, about: 'How strongly dust gathers in broken ridges along the uncut edge; 0 for none.' },
    band: { default: 1, min: 0.5, max: 2, about: 'Thickness of the moving ring of dust: 0.5 a fine line, 2 a broad band.' },
    grain: { default: 1, min: 0.6, max: 2, about: 'Size of the dust puffs and grit; 2 is coarse, 0.6 fine powder.' },
  },
  variants: {
    desert: {
      about: 'Dry sand: a wide, thick tan wash with plenty of dust and strong ridges.',
      colors: ['#d9a85a', '#a8743a', '#f2d49b', '#fff0cc'], params: { ringRadius: 2.8, amount: 1.8, band: 1.4, ridges: 1.5 },
    },
    snow: {
      about: 'Powder snow: pale fine flakes thrown high off an even white ring.',
      colors: ['#eaf6ff', '#a8d0f0', '#ffffff'], params: { dustLift: 1.8, amount: 2, gaps: 0.15, grain: 0.7 }, parts: { ridges: { off: true } },
    },
    mini: {
      about: 'A small delivery drone low over the step: a tight ring with fine, thin dust.',
      params: { ringRadius: 1.2, hoverHeight: 1.1, amount: 0.6, grain: 0.7, band: 0.7, dustLift: 0.6 },
    },
    storm: {
      about: 'A heavy lifter at full throttle: a huge ring, broken into patches, with flying grit everywhere.',
      colors: ['#ff8a3c', '#7a2f12', '#ffd08a'], params: { ringRadius: 3.4, hoverHeight: 3.2, amount: 2.3, dustLift: 2, gaps: 0.9, band: 1.8 },
      speed: 1.2,
    },
    cleanroomDoor: {
      about: 'Twin jets of filtered air sweep down the sides of a cleanroom doorway and scatter a thin mist across the threshold.',
      colors: ['#b3ddec', '#75a6be', '#86cede', '#e4f8ff'], density: 3, intensity: 3, glow: 0.55, speed: 1.5,
      params: { hoverHeight: 2.75, ringRadius: 1.35, amount: 0.3, grain: 1.25, dustLift: 0 },
      parts: { rotor: { off: true }, downdraft: { size: 1.25 }, wave: { off: true }, ridges: { off: true }, grit: { off: true } },
    },
    hidden: {
      about: 'Only the dust: the drone itself is out of frame, so no rotors or downdraft streaks are drawn.',
      parts: { rotor: { off: true }, downdraft: { off: true } },
    },
    fleetRing: {
      about: 'A shared ring of engine dust around a whole formation: the craft are out of frame, leaving one wide, even, coarse wash.',
      colors: ['#b3a48e', '#7a6e5c', '#d9cdb8', '#f2e8d5'],
      params: { ringRadius: 3.5, amount: 2.5, gaps: 0.25, band: 1.5, grain: 1.8, dustLift: 1.3, ridges: 0.35 },
      parts: { rotor: { off: true }, downdraft: { off: true } },
    },
  },
  build(fx) {
    const R = fx.p.ringRadius;
    const H = fx.p.hoverHeight;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const Q = R * ROOM;
    const QR = R * ROOM_RIDGE;
    const grain = fx.p.grain;
    // Bright leading edge: over a dark background `core`, over a light one the main colour itself.
    const hot: Role = fx.look.backdrop === 'light' ? 'primary' : 'core';

    // ---- The downdraft: two rotor discs on the drone and streaks of air running down from them to the ground.
    const arm = 0.8 + 0.12 * Math.sqrt(R);
    const blade = 0.6;
    for (const side of [-1, 1]) {
      if (flat) {
        fx.shape(solidRing, {
          name: 'rotor', pos: [side * arm, H], size: [blade, blade * 0.2], color: 'accent', color2: hot, glow: 0,
          p: { radius: 0.8, width: 0.16 * Math.sqrt(chunk) }, close: { size: keys([0, 1], [0.6, 0]) },
        });
      } else {
        fx.shape(ring, {
          name: 'rotor', pos: [side * arm, H], size: [blade * 1.2, blade * 0.26], color: 'accent', color2: hot, glow: 0.8,
          alpha: (u) => 0.7 + 0.2 * pulse(3)(u), p: { radius: 0.66, width: 0.12, bloom: 0.5 }, close: { size: keys([0, 1], [0.6, 0]) },
        });
        fx.shape(glow, {
          name: 'rotor', pos: [side * arm, H], size: [blade * 1.1, blade * 0.22], color: 'accent', color2: hot, glow: 1,
          alpha: 0.28, p: { power: 1.4 }, close: { size: keys([0, 1], [0.6, 0]) },
        });
      }
    }
    // The drone's body: a hub between the rotors.
    fx.shape(disc, {
      name: 'rotor', pos: [0, H], size: [0.2, 0.13], color: 'core', color2: 'primary', glow: 0.5, p: { radius: 0.6, bloom: 0.5 }, close: { size: keys([0, 1], [0.6, 0]) },
    });
    for (const side of [-1, 1]) {
      // Streaks of air from the rotors to the ground: they reach it as the dust ring starts.
      fx.sprites({
        name: 'downdraft', sprite: 'spark', rate: 7 * n * (flat ? 0.7 : 1), life: [0.24, 1 / 3],
        from: { shape: 'line', from: [side * arm - blade * 0.7, H - 0.05], to: [side * arm + blade * 0.7, H - 0.05] },
        dir: -UP, spread: 0.18, speed: [H * 2.7, H * 3.6], aspect: [4, 7], size: [0.03, 0.05],
        sizeOver: fade(0.1, 0.5), alphaOver: pix ? undefined : fade(0.1, 0.5), color: ['core', 'accent'], glow: 0.8,
        close: { size: keys([0, 1], [0.35, 0]) },
      });
    }

    // ---- The wash on the ground: three phases of the expanding ring, then puffs riding it and ridges at its edge.
    const bandW = (flat ? 0.34 * Math.sqrt(chunk) : 0.36) * fx.p.band;
    const shape = keys([0, 0.3], [0.2, 1], [0.7, 0.85], [1, 0]);
    const radius = (u: number): number => (0.16 + 0.88 * ease.outCubic(u)) / ROOM;
    for (let k = 0; k < 3; k++) {
      fx.shape(dustWave, {
        name: 'wave', at: (k * PERIOD) / 3, space: 'ground', size: Q, color: 'primary', color2: hot, color3: 'accent', glow: 0.4,
        alpha: flat ? 1 : keys([0, 0], [0.12, 0.85], [0.65, 0.7], [1, 0]),
        p: {
          radius, width: (u) => Math.min(bandW / Q, 0.24) * shape(u), gaps: fx.p.gaps, grain: flat ? 0.12 + 0.1 * grain : 0.5 + 0.3 * grain, bloom: 1,
        },
        close: { size: keys([0, 1], [0.55, 0]), p: { width: keys([0, 1], [0.5, 0]) } },
      });
    }
    // The ridge lines hold at the edge of the wash, breathing once a period as the front reaches them.
    const ridgeW = Math.min(1, fx.p.ridges);
    fx.shape(dustRidge, {
      name: 'ridges', space: 'ground', size: QR, color: 'accent', color2: hot, color3: 'secondary', glow: 0.3,
      alpha: flat ? 1 : (u) => 0.55 + 0.3 * pulse(1)(u),
      p: {
        radius: R / QR, width: (u) => ((0.1 * chunk * ridgeW) / QR) * (0.85 + 0.15 * pulse(1)(u)) * (fx.p.ridges > 0 ? 1 : 0), spacing: (0.07 * R) / QR,
        cover: Math.min(0.9, 0.25 + 0.3 * fx.p.ridges),
      },
      close: { size: keys([0, 1], [0.55, 0]), p: { width: keys([0, 1], [0.5, 0]) } },
    });

    // Puffs of dust pushed outward along the ground: a stream that repeats every longest life (one period).
    const puffSize = keys([0, 0.45], [0.3, 1], [0.85, 0.8], [1, pix ? 0 : 0.5]);
    fx.sprites({
      name: 'dust', sprite: 'puff', rate: 30 * fx.p.amount * n * (flat ? 0.55 : 1), life: [0.5, 1], space: 'ground',
      from: { shape: 'disc', r: 0.18 * R }, speed: [1.5 * R, 2.5 * R], drag: 2, size: [0.16 * grain, 0.28 * grain], sizeOver: puffSize,
      rot: [0, 6.28], spin: [-0.8, 0.8], alphaOver: pix ? undefined : fade(0.12, 0.5), alpha: soft ? 0.8 : 1,
      color: ['primary', 'secondary', 'accent'], glow: 0.2, close: { size: keys([0, 1], [0.35, 0]) },
    });
    // Grit thrown up off the ring and falling back: a real gravity, so a game's gravity and wind reach it.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'grit', sprite: 'mote', rate: 9 * fx.p.amount * fx.p.dustLift * n * (flat ? 0.6 : 1), life: [0.4, 0.9],
        from: { shape: 'line', from: [side * 0.3 * R, 0], to: [side * 1.05 * R, 0] },
        dir: UP - side * 0.55, spread: 0.9, speed: [1.2 * fx.p.dustLift, 2.6 * fx.p.dustLift + 0.01], gravity: 6, drag: 0.6,
        size: [0.04 * grain, 0.08 * grain], sizeOver: pix ? keys([0, 1], [0.7, 0.9], [1, 0]) : bump(0.35),
        alphaOver: pix ? undefined : fade(0.1, 0.4), color: ['core', 'accent', 'secondary'], glow: 0.5, close: { size: keys([0, 1], [0.35, 0]) },
      });
    }

    fx.sound('whoosh', { loop: true, volume: 0.5 });
  },
});
