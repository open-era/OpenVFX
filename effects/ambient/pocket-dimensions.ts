import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { satchelBagSolid, satchelFlap, satchelFlapSolid, satchelRim, satchelRingSolid, satchelShaft, SATCHEL_BAG_H } from '../../shapes/ambient-satchel.ts';

type Params =
  | 'mouth' | 'tilt' | 'levels' | 'rooms' | 'descent' | 'sway' | 'lit' | 'farLight' | 'lean' | 'rim' | 'motes' | 'dust';

// Three seconds: a whole number of drawings in the stepped themes (45 at 15 a second, 36 at 12), so the loop never stutters.
const PERIOD = 3;
// Seconds the opening takes: the flap swings up and back while the mouth swells open.
const OPEN = 0.6;
// Seconds the ending takes after stop(): the flap drops shut, then the whole satchel shrinks away.
const RELEASE = 0.9;
// The shaft's rooms repeat every four rings, so a descent of a multiple of four rings per period closes the loop.
const RINGS = 4;
// The mouth's half-width inside its quad, as the shapes draw it.
const MOUTH = 0.78;

/** The ending's size over the release (0 at the stop, 1 at its end): held while the flap drops, then shrunk shut. */
function shrink(e: number): number {
  if (e < 0.5) return 1;
  return 1 - ease.in(Math.min(1, (e - 0.5) / 0.45));
}

/** Both versions share one builder; `calm` is the reduced-motion one: the rooms hold still instead of descending. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.mouth;
  const tilt = fx.p.tilt;
  const H = R * tilt;
  const quad = R / MOUTH;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const shift = calm ? 0 : RINGS * Math.round(fx.p.descent);
  const far = 0.2 * fx.p.farLight;
  const rimWidth = 0.075 * fx.p.rim * Math.max(1, fx.look.chunk * 0.8);

  // The satchel stands on the floor at the origin. Its mouth centre is at height mouthY and depth mouthZ, in the
  // mouth plane whose normal n = [0, sb, cb] leans toward the viewer and up: cb is the mouth's openness toward
  // the viewer (the tilt parameter). The bag pouch hangs below and behind the mouth, the flap hinges above and
  // behind it.
  const cb = tilt;
  const sb = Math.sqrt(Math.max(0, 1 - tilt * tilt));
  const mouthY = SATCHEL_BAG_H * R * sb;
  const mouthZ = SATCHEL_BAG_H * R * cb;
  // The portal card lies in the mouth plane: its facing normal is the mouth normal n.
  const faceNormal: Vec3 = [0, sb, cb];
  const mouthPos: Vec3 = [0, mouthY + 0.004 * sb, mouthZ + 0.004 * cb];
  const lightPos: Vec3 = [0, mouthY + 0.018 * sb, mouthZ + 0.018 * cb];

  // The shaft and the rim share a quad; the flap has its own, taller one, centred where the whole flap's reach is.
  const theta = fx.p.lean;
  const hinge = H + rimWidth * quad * 0.35;
  const flapLen = 2.1 * H + 0.1 * R;
  const top = hinge - flapLen * Math.cos(theta) + 0.1;
  const bottom = hinge - flapLen - 0.05;
  const cy = 0.5 * (top + bottom);
  const S = Math.max(0.5 * (top - bottom), R * 1.15);
  const flap = {
    hinge: (hinge - cy) / S, length: flapLen / S, span: R * 1.03 / S, round: 0.12 * R / S, org: -cy / S,
  };
  // The 3D flap hangs from the back edge of the mouth; its hinge sits the same distance along the mouth plane
  // that the 2D drawing places it above the mouth's centre. Mesh local axes: x right, y away, z up.
  const hingeY = mouthY + hinge;
  const hingeZ = mouthZ - (hinge / Math.max(cb, 0.05)) * sb;

  const dropDown = (e: number): number => 1 - ease.inOut(Math.min(1, e / 0.5)) * 0.97;
  const flapShrink = (e: number): number => Math.max(0.001, shrink(e));

  const body = {
    radius: MOUTH, tilt, levels: fx.p.levels, rooms: Math.round(fx.p.rooms), shift, sway: calm ? 0 : fx.p.sway, lit: fx.p.lit, far,
  };
  const lip = { radius: MOUTH, tilt, width: rimWidth, stitches: 30 };
  const introSize = (u: number): number => quad * (0.1 + 0.9 * ease.outBack(u));
  const introK = (u: number): number => 0.1 + 0.9 * ease.outBack(u);
  // The opening copy's clock ends exactly at the loop's start (0), moving at the loop's pace.
  const introClock = (u: number): number => (u - 1) * (OPEN / PERIOD) - u;
  const gone = (e: number): number => (e < 0.9 ? 1 : 1 - (e - 0.9) / 0.1);

  // ---- The 2D fallback of the bag body: a leather backing disc behind the mouth when the host cannot draw solids.
  // 2D hosts project solids 0.866 high; this disc matches that projection of the 3D pouch.
  const bagYMin = mouthY - SATCHEL_BAG_H * sb * R;
  const bagYMax = mouthY + 0.98 * cb * R;
  const bagCY = 0.866 * 0.5 * (bagYMin + bagYMax);
  const bagHW = (1.06 * R) / 0.8;
  const bagHH = Math.max(0.12, (0.866 * 0.5 * (bagYMax - bagYMin)) / 0.8);
  const bagFace = {
    name: 'bag', color: 'secondary' as const, color2: 'primary' as const, color3: 'core' as const,
    glow: 0.12, p: { radius: 0.8, hole: -0.1, bloom: 0.3 },
  };
  const lipSize = R + rimWidth * quad;
  // The 3D bag: a turned leather pouch hanging behind and below the mouth, built in effect units.
  const bagSolid = {
    name: 'bag', geometry: satchelBagSolid(R, tilt, mouthY, mouthZ), variation: 0,
    color: 'secondary' as const, color2: 'primary' as const, color3: 'core' as const, rim: 0.55, emissive: 0.14,
  };
  // The lip: a rolled leather band around the mouth in the same plane.
  const lipRing = {
    name: 'rim', geometry: satchelRingSolid(tilt), pos: [0, -mouthZ, mouthY] as Vec3, variation: 0,
    color: 'secondary' as const, color2: 'primary' as const, color3: 'core' as const, rim: 0.6, emissive: 0.16,
  };
  // The 3D flap: a solid leather plate hinged at the back of the mouth, already leaning back at its open angle.
  const flapSolid = {
    name: 'flap', geometry: satchelFlapSolid(theta), pos: [0, -hingeZ, hingeY] as Vec3, variation: 0,
    color: 'secondary' as const, color2: 'primary' as const, color3: 'core' as const, rim: 0.55, emissive: 0.12,
  };
  const flapScale = flapLen * Math.max(0.2, Math.sin(theta));

  // ---- Opening: the mouth swells open and the flap swings up and back.
  fx.mesh({
    ...bagSolid, loop: false, dur: OPEN, size: (u: number) => introK(u),
    fallback: { shape: disc, spec: { ...bagFace, loop: false, dur: OPEN, pos: [0, bagCY], size: [(u: number): number => bagHW * introK(u), (u: number): number => bagHH * introK(u)] } },
  });
  fx.mesh({
    ...lipRing, loop: false, dur: OPEN, size: (u: number) => lipSize * introK(u),
    fallback: { shape: satchelRim, spec: { name: 'rim', loop: false, dur: OPEN, pos: [0, mouthY], size: introSize, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.2, p: lip } },
  });
  fx.shape(satchelShaft, {
    name: 'shaft', loop: false, dur: OPEN, pos: mouthPos, facing: faceNormal, size: introSize,
    color: 'accent', color2: 'primary', color3: 'accent', glow: 0.15,
    p: { ...body, t0: introClock },
  });
  fx.mesh({
    ...flapSolid, loop: false, dur: OPEN,
    size: (u: number) => flapScale * (0.12 + 0.88 * ease.out(Math.min(1, u * 1.3))),
    fallback: { shape: satchelFlap, spec: {
      name: 'flap', loop: false, dur: OPEN, pos: [0, cy + mouthY], size: S, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.2,
      p: { ...flap, theta: (u) => theta * ease.out(Math.min(1, u * 1.15)), k: (u) => 0.12 + 0.88 * ease.out(Math.min(1, u * 1.3)) },
    } },
  });
  fx.sprites({
    name: 'dust', loop: false, sprite: 'mote', count: 12 * k, emit: 0.3, life: [0.5, 0.9],
    from: { shape: 'box', w: 1.2 * R, h: 0.3 * H, at: [0, mouthY] },
    dir: Math.PI / 2, spread: 0.7, speed: [1.2, 2.4], drag: 2, size: [0.05, 0.09], sizeOver: bump(0.25),
    alphaOver: pix ? undefined : fade(0.1, 0.4), color: ['core', 'accent'], glow: 1,
    depthOffset: (p) => mouthZ + (p.r[3] - 0.5) * R * (0.5 + 0.8 * p.u),
  });

  // ---- Standing: the bag resting on the floor, the shaft descending, the lip, the far light, the flap leaning back,
  // motes falling in and dust rising out.
  fx.mesh({
    ...bagSolid, at: OPEN, size: 1, close: { size: shrink, alpha: gone },
    fallback: { shape: disc, spec: { ...bagFace, at: OPEN, pos: [0, bagCY], size: [bagHW, bagHH], close: { size: shrink, alpha: gone } } },
  });
  fx.mesh({
    ...lipRing, at: OPEN, size: lipSize, close: { size: shrink, alpha: gone },
    fallback: { shape: satchelRim, spec: { name: 'rim', at: OPEN, pos: [0, mouthY], size: quad, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.2, p: lip, close: { size: shrink, alpha: gone } } },
  });
  fx.shape(satchelShaft, {
    name: 'shaft', at: OPEN, pos: mouthPos, facing: faceNormal, size: quad,
    color: 'accent', color2: 'primary', color3: 'accent', glow: 0.15, p: body,
    close: { size: shrink, alpha: gone },
  });
  const lightR = far * quad * 0.9;
  if (soft) {
    fx.shape(glow, {
      name: 'farLight', at: OPEN, pos: lightPos, facing: faceNormal, size: lightR * 2.6, color: 'core', color2: 'accent', glow: 1,
      alpha: (u) => 0.4 + 0.08 * Math.sin(u * TAU), p: { power: 1.8 }, close: { size: shrink, alpha: gone },
    });
  }
  fx.shape(disc, {
    name: 'farLight', at: OPEN, pos: lightPos, facing: faceNormal, size: lightR, color: 'core', color2: 'accent', glow: 0.8,
    p: { radius: 0.8, hole: -1, bloom: 0.5 }, close: { size: shrink, alpha: gone },
  });
  fx.mesh({
    ...flapSolid, at: OPEN, size: flapScale, close: { size: shrink, alpha: gone },
    fallback: { shape: satchelFlap, spec: {
      name: 'flap', at: OPEN, pos: [0, cy + mouthY], size: S, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.2,
      p: { ...flap, theta }, close: { alpha: gone, p: { theta: dropDown, k: flapShrink } },
    } },
  });

  // Motes tumble in from above the mouth and shrink as they fall into it.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: fx.p.motes * fx.intensity, life: [0.8, 1.5],
    from: { shape: 'box', w: 1.6 * R, h: 0.5 * H, at: [0, mouthY + 1.5 * H + 0.2] }, speed: 0, gravity: 0.8,
    pull: { to: [0, mouthY - 0.1 * H], over: (u) => u ** 1.3 },
    size: [0.05, 0.1], sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.2], [0.15, 1], [1, 0]),
    alphaOver: pix ? undefined : fade(0.1, 0.2), color: ['core', 'accent', 'primary'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    depthOffset: (p) => mouthZ + (p.r[3] - 0.5) * R * 1.2 * (1 - 0.75 * p.u),
  });
  // Dust rises slowly out of the mouth, lit from below.
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: fx.p.dust * fx.intensity, life: [1.5, PERIOD],
    from: { shape: 'box', w: 1.2 * R, h: 0.4 * H, at: [0, mouthY] }, dir: Math.PI / 2, spread: 0.5, speed: [0.3, 0.7],
    gravity: -0.5, drag: 0.3,
    size: [0.04, 0.08], sizeOver: pix ? keys([0, 0.4], [0.15, 1], [0.8, 0.8], [1, 0]) : keys([0, 0.3], [0.15, 1], [1, 0.3]),
    alphaOver: pix ? undefined : fade(0.12, 0.4), wobble: { amp: 0.1, freq: 0.9 }, color: ['core', 'accent'], glow: 1,
    close: { size: keys([0, 1], [0.35, 0]) },
    depthOffset: (p) => mouthZ + (p.r[3] - 0.5) * R * 0.8 + p.u * R * 0.5,
  });
  fx.light({
    name: 'light', at: OPEN, color: 'accent', intensity: (u) => 0.7 + 0.15 * Math.sin(u * TAU), radius: 3 * R + 0.5,
    close: { alpha: ramp(1, 0, ease.in) },
  });
  fx.light({ name: 'light', loop: false, dur: OPEN, color: 'accent', intensity: ramp(0.2, 0.7), radius: 3 * R + 0.5 });

  fx.sound('portal', { loop: true, volume: 0.35 });
  fx.sound('rise', { volume: 0.4 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5 });
}

export default defineEffect({
  id: 'ambient.pocket-dimensions',
  title: 'Satchel without a floor',
  category: 'ambient',
  use: 'A bag, satchel or pack is open and its inside is far bigger than it looks: a shaft of lit rooms stacked downward. Play it on the bag and stop it when it shuts.',
  find: {
    en: ['bag of holding', 'satchel', 'bottomless bag', 'pocket dimension', 'inventory bag', 'bigger on the inside', 'backpack', 'hammerspace'],
    zh: ['无底包', '次元口袋', '百宝袋', '空间背包', '储物袋', '内有乾坤'],
  },
  events: ['portal.open'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2,
  center: [0, 1.35],
  extentMax: 4.2,
  kind: 'glow',
  objects: ['bag', 'rim', 'flap'],
  params: {
    mouth: { default: 0.9, min: 0.5, max: 1.4, about: 'Half-width of the satchel mouth in units; 0.9 is a bag a character carries.' },
    tilt: { default: 0.72, min: 0.5, max: 0.95, about: 'How open the mouth faces you: 0.5 is a slanted slit, 0.95 looks almost straight down.' },
    levels: { default: 5, min: 3, max: 8, about: 'How many rings of rooms show between the mouth and the far light.' },
    rooms: { default: 7, min: 4, max: 10, about: 'Rooms round each ring; rounded to a whole number.' },
    descent: {
      default: 1, min: -2, max: 3,
      about: 'How fast the rooms slide down the shaft, in sets of four rings per three seconds; negative climbs, 0 holds still. Rounded to a whole number so the loop has no jump.',
    },
    sway: { default: 0.5, min: 0, max: 1.2, about: 'How far each ring of rooms rocks to and fro as it turns, in radians; 0 holds them still.' },
    lit: { default: 0.65, min: 0.25, max: 1, about: 'Share of the rooms with their lights on.' },
    farLight: { default: 1, min: 0.5, max: 1.6, about: 'Size of the bright light at the very bottom of the shaft.' },
    lean: { default: 2.05, min: 1.7, max: 2.5, about: 'How far back the flap leans once lifted, in radians: 1.7 stands nearly upright, 2.5 lies back.' },
    rim: { default: 1, min: 0.6, max: 2, about: 'Width of the leather lip round the mouth: 0.6 a thin edge, 2 a thick roll.' },
    motes: { default: 10, min: 0, max: 30, about: 'Motes falling into the mouth per second; 0 for none.' },
    dust: { default: 5, min: 0, max: 18, about: 'Specks of lit dust rising out of the mouth per second; 0 for none.' },
  },
  variants: {
    deep: {
      about: 'A bottomless drop: eight rings of cold blue rooms falling away to a tiny far light.',
      colors: ['#7fb4ff', '#2b3a8c', '#0b1038', '#e4f1ff'], params: { levels: 8, farLight: 0.5, descent: 2, lit: 0.45 },
    },
    hoard: {
      about: 'A dragon hoard: crowded gold rooms, almost all lit, with a wide leather lip.',
      colors: ['#ffc83a', '#a55a14', '#3a1706', '#fff2b0'], params: { rooms: 10, lit: 1, rim: 1.6, levels: 6 },
    },
    void: {
      about: 'A haunted void: a few violet rooms rocking wildly, no falling motes, and a pulsing far light.',
      colors: ['#c58bff', '#5a1fa8', '#13062b', '#f4e2ff'], params: { lit: 0.3, sway: 1.2, farLight: 1.5, motes: 0, dust: 16 },
    },
    mini: {
      about: 'A small pouch: half the size with a few big rooms and hardly any dust.',
      params: { mouth: 0.55, rooms: 5, levels: 3, motes: 4, dust: 2 },
    },
    overhead: {
      about: 'Looking straight down: a round mouth over a still shaft, with the flap off.',
      params: { tilt: 0.95, mouth: 1.1, descent: 0, sway: 0.2 }, parts: { flap: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
