import { defineEffect, ease } from '../../core/index.ts';
import type { MeshSpec, Vec2 } from '../../core/index.ts';
import { changelingProfile, lookingGlass } from '../../shapes/delayed-snout-reflection.ts';

const duration = 3.2;
const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

// The looking glass is a solid oval slab standing in space, its painted face laid over the front of the solid.
// The slab's oval sits inside the glass's painted oval (half-axes [frame, 1.24 frame] at radius 0.96 of the quad)
// so flat 2D hosts, which draw the silhouette face-on and squash its height by cos 30 degrees, hide it behind the
// opaque glass. Its real thickness shows only above the flat views, when the camera turns.
const MIRROR_X = 0.57; // where the mirror centre sits within the hovering frame, in quad units
const MIRROR_RX = 0.82;
const MIRROR_RY = 1.04;
const MIRROR_DEPTH = 0.32;
const MIRROR_BEVEL = 0.08;
const MIRROR_FACE_Z = MIRROR_DEPTH / 2 + 0.03; // the painted glass floats just off the slab's front face
const MIRROR_EDGE = 44; // outline points of the oval slab
// The solid mirror makes the play a grounded one: hosts with a floor stand its origin on the floor. The whole
// stage lifts by LIFT so the mirror and portraits hover above the floor, and the declared centre rises by the
// same amount so flat previews keep the picture exactly where it was.
const LIFT = 2.2;
// Flat hosts tilt the floor 30 degrees and draw a solid's height at cos 30, while a lifting shape keeps full
// height. The slab carries this away offset so its flat silhouette lines up under the painted glass; the painted
// card, the reflection and the visitor take the negative of it in z so all of them sit at the solid in space.
const FLAT_DROP = 2 - Math.sqrt(3);
const SLAB_AWAY = FLAT_DROP * LIFT;
const DEPTH_BASE = -SLAB_AWAY;
// The reflection lies just in front of the glass, while the visitor stands nearer the viewer, in front of the mirror.
const REFLECTION_Z = MIRROR_FACE_Z + 0.045;
const VISITOR_Z = 0.85;

/** The oval slab's outline in the mirror's [right, up] plane, scaled with the glass as it grows and fades. */
function mirrorOutline(): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < MIRROR_EDGE; i += 1) {
    const a = (i / MIRROR_EDGE) * Math.PI * 2;
    const x = MIRROR_X + MIRROR_RX * Math.cos(a);
    const y = MIRROR_RY * Math.sin(a);
    pts.push([Number(x.toFixed(5)), Number(y.toFixed(5))]);
  }
  return pts;
}

const MIRROR_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: mirrorOutline(), depth: MIRROR_DEPTH, bevel: MIRROR_BEVEL };

export default defineEffect({
  id: 'shadow.delayed-snout-reflection', title: 'Delayed reflection grows a snout', category: 'shadow',
  use: 'Place between a visitor and a haunted mirror when their reflection mimics a nod too late and turns feral.',
  find: {
    en: ['delayed reflection grows a snout', 'lagging mirror double', 'mirror face turns into a wolf', 'reflection sprouts a muzzle', 'haunted looking glass'],
    zh: ['镜中倒影慢半拍长出兽吻', '镜像延迟', '镜中人变狼', '倒影长出长鼻子', '诡异的镜子'],
  },
  events: ['spell.cast'], timing: 'once', duration, kind: 'echo', objects: ['mirror', 'visitor'],
  center: [0, LIFT], extent: 2.75, extentMax: 3.3,
  params: {
    size: { default: 1.52, min: 1.18, max: 1.8, about: 'Scale of both portraits and their looking glass in world units.' },
    lag: { default: 0.45, min: 0.22, max: 0.69, about: 'Seconds before the double copies the nod and blink.' },
    nod: { default: 0.29, min: 0.12, max: 0.42, about: 'Pitch of the curious forward nod in radians.' },
    reach: { default: 0.4, min: 0.24, max: 0.46, about: 'Extra length of the snout relative to the portrait scale.' },
    depth: { default: 0.145, min: 0.104, max: 0.19, about: 'Half thickness of the muzzle relative to the portrait scale.' },
    change: { default: 0.73, min: 0.38, max: 1.08, about: 'Seconds for the reflected nose and jaw to grow.' },
    bevel: { default: 0.073, min: 0.036, max: 0.13, about: 'Width of the faceted border in mirror radii.' },
    flutes: { default: 18, min: 8, max: 32, about: 'Number of scalloped highlights cut into the rim.' },
  },
  variants: {
    wolf: { about: 'A long silver muzzle lunges from a blue glass with a thin rim.',
      colors: ['#86ccfb', '#475fa6', '#edfcff'], params: { reach: 0.46, depth: 0.122, change: 0.39, bevel: 0.04, nod: 0.39 } },
    boar: { about: 'A heavy blunt snout emerges slowly in a thick bronze mirror.',
      colors: ['#faab56', '#983c50', '#ffe9a3'], params: { reach: 0.245, depth: 0.19, change: 1, bevel: 0.127, flutes: 9 } },
    lateEcho: { about: 'A small violet hand mirror answers a deep nod after a long pause.',
      colors: ['#dca8ff', '#674bb7', '#ffb3c6'], params: { size: 1.19, lag: 0.68, nod: 0.42, flutes: 30 }, speed: 0.83 },
    paneShadow: { about: 'A cold slate window pane mirrors a pale shadow that lags a beat behind and slowly grows a snout.',
      colors: { primary: '#c2d4ea', secondary: '#33445f', accent: '#7188b4', core: '#eef5ff' },
      params: { size: 1.74, lag: 0.69, reach: 0.45, depth: 0.118, change: 0.98, bevel: 0.04, flutes: 8, nod: 0.33 }, speed: 0.82 },
  },
  build(fx) {
    const { size, lag, nod, reach, depth, change, bevel, flutes } = fx.p as Record<
      'size' | 'lag' | 'nod' | 'reach' | 'depth' | 'change' | 'bevel' | 'flutes', number>;
    const scale = size * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const forelock = fx.rand.range(0.015, 0.145);
    const shift = fx.rand.range(-0.06, 0.06);
    const start = 0.86 + lag;
    const frame = (u: number) => scale * smooth(u / 0.14) * smooth((0.975 - u) / 0.19);
    const portrait = (u: number) => scale * smooth((u - 0.035) / 0.13) * smooth((0.95 - u) / 0.16);
    // The slab follows the mirror as it grows, but waits until the glass is more than a sub-pixel dot so its
    // flat silhouette never pops out from behind the painted glass on the first and last frames.
    const slabSize = (u: number) => frame(u) * smooth((frame(u) / scale - 0.02) / 0.06);
    const bend = (t: number) => smooth((t - 0.48) / 0.38) - smooth((t - 0.93) / 0.44)
      - 0.53 * smooth((t - 1.55) / 0.27) + 0.53 * smooth((t - 2.03) / 0.44);
    // The solid slab gives the mirror its real thickness in depth. Its away position carries the flat-view
    // compensation (see SLAB_AWAY), so the flat silhouette stays aligned under the painted glass.
    fx.mesh({
      name: 'mirror', dur: duration, size: slabSize, variation: 0, geometry: MIRROR_SOLID, pos: [0, SLAB_AWAY, LIFT],
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.08, fallback: 'none',
    });
    fx.shape(lookingGlass, {
      name: 'mirror', dur: duration, pos: u => [MIRROR_X * frame(u), LIFT, DEPTH_BASE + MIRROR_FACE_Z * frame(u)],
      facing: 'upright', size: [frame, u => 1.24 * frame(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { bevel, flutes: Math.round(flutes), shine: u => shift + (calm ? -0.53 : 1.26 - 2.52 * smooth((u - 0.08) / 0.7)) },
    });
    for (const side of [1, -1]) {
      const reflected = side < 0;
      const time = (u: number) => u * duration - (reflected ? lag : 0);
      const lean = (u: number) => (calm ? 0.22 : 1) * nod * bend(time(u));
      // The two portraits stand upright in space at different distances: the reflection sits on the glass face
      // (scaled with the mirror so it stays on the glass as both grow) and the visitor stands out toward the viewer.
      const portraitZ = (u: number) => DEPTH_BASE + (reflected ? REFLECTION_Z * frame(u) : VISITOR_Z * portrait(u));
      fx.shape(changelingProfile, {
        name: reflected ? 'reflection' : 'visitor', dur: duration, size: portrait,
        pos: u => [side * ((reflected ? -0.71 : -1.015) + 0.27 * lean(u)) * portrait(u), LIFT - 0.31 * lean(u) * portrait(u), portraitZ(u)],
        facing: 'upright',
        rot: u => -side * lean(u), color: reflected ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { side, reach, depth, forelock,
          lid: u => 0.12 + 0.88 * smooth(Math.abs(time(u) - 0.91) / 0.134),
          grow: u => reflected ? smooth((duration * u - start) / change) : 0 },
      });
    }
    fx.sound('hit', { at: start + change * 0.63, volume: 0.38, pitch: 0.65 });
  },
});
