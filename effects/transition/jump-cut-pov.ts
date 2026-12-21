import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { jumpHands, jumpPov, jumpRoom, jumpSight, jumpSnap } from '../../shapes/jump-cut-pov.ts';

type Param = 'cutAt' | 'roomWidth' | 'corridor' | 'hands' | 'focus' | 'bars' | 'vignette' | 'snap';

const EXTENT = 4;
/** Half-height of the preview square in effect units, so UNIT x UNITS is 1 at the default framing. */
const UNITS = EXTENT * 1.08;
/** Share of the transition the cutting mark stays on screen after the cut. */
const SNAP_SPAN = 0.18;

/**
 * Shared builder for the full and reduced-motion plays. The room view covers the screen, then snaps
 * hard to the first-person view at `cutAt`; the game swaps scenes on the 'covered' signal at that
 * instant, while the first-person cover is already fully opaque. The reduced-motion version keeps
 * the same two views in the dark, low-contrast palette and drops the cutting mark and sway.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { cutAt, roomWidth, corridor, hands, focus, bars, vignette, snap } = fx.p;
  const D = fx.duration;
  const cut = D * cutAt;
  const rest = Math.max(0.05, D - cut);
  const units = UNITS;
  const flat = fx.look.solid > 0 ? 1 : 0;
  const cal = calm ? 1 : 0;
  const recol = (part: string): number => (fx.recoloured(part) ? 1 : 0);

  // The wide establishing room view, fading in quickly and held opaque until the cut.
  fx.post(jumpRoom, {
    name: 'room',
    color: 'primary', color2: 'secondary', color3: 'accent',
    dur: cut,
    alpha: keys([0, 0], [0.06, 1], [1, 1]),
    p: { width: roomWidth, bars, units, recol: recol('room'), flat, calm: cal },
  });

  // First person: the corridor, the hands and the reticle all start together on the cut frame.
  fx.post(jumpPov, {
    name: 'pov',
    at: cut, dur: rest,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [0.88, 1], [0.96, 0]),
    p: { corridor, units, recol: recol('pov'), flat, calm: cal },
  });
  fx.post(jumpHands, {
    name: 'hands',
    at: cut, dur: rest,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [0.86, 1], [0.95, 0]),
    p: { reach: hands, units, recol: recol('hands'), flat, calm: cal },
  });
  fx.post(jumpSight, {
    name: 'sight',
    at: cut, dur: rest,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [0.88, 1], [0.96, 0]),
    p: { focus, vignette, units, recol: recol('sight'), flat, calm: cal },
  });

  // The cutting mark flashes for a moment at the exact cut.
  if (!calm) {
    fx.post(jumpSnap, {
      name: 'cut',
      at: cut, dur: Math.min(D * SNAP_SPAN, D - cut),
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: keys([0, 0], [0.12, 1], [0.55, 1], [1, 0]),
      p: { snap, units, recol: recol('cut'), flat },
    });
  }

  fx.signal('covered', cut);
  fx.sound('whoosh', { volume: 0.3, pitch: 0.7 });
  fx.sound('hit', { at: cut, volume: 0.5, pitch: 1.15 });
  fx.sound('whoosh', { at: cut, volume: 0.42, pitch: 1.35 });
}

export default defineEffect({
  id: 'transition.jump-cut-pov',
  title: 'Jump cut to first person',
  category: 'transition',
  kind: 'transition',
  objects: ['room', 'hands'],
  use: 'Change scene with a camera cut: a widescreen room view snaps hard into a first-person corridor with reaching hands and a reticle, firing "covered" at the cut.',
  find: {
    en: ['room jump cuts to pov', 'jump cut to first person', 'abrupt cut to first person', 'room view to pov transition', 'hard cut into first person view', 'first-person jump cut', 'camera cut to pov', 'scene cut to first person'],
    zh: ['房间跳切到第一人称', '跳切转场第一视角', '房间镜头硬切第一人称', '第一人称视角切换', '硬切转场', '镜头跳切'],
  },
  events: ['scene.change', 'level.start', 'level.complete'],
  timing: 'transition',
  duration: 1.2,
  extent: EXTENT,
  params: {
    cutAt: {
      default: 0.45, min: 0.3, max: 0.65,
      about: 'Share of the transition the room view is held before it snaps hard to first person: low cuts early, high lingers on the room.',
    },
    roomWidth: {
      default: 1, min: 0.65, max: 1.45,
      about: 'Width of the room back wall as a share of the frame: low narrows the room and its door and window, high opens it wide.',
    },
    corridor: {
      default: 1, min: 0.55, max: 1.5,
      about: 'Width of the far doorway in the first-person view: low pinches the corridor, high opens it out.',
    },
    hands: {
      default: 0.55, min: 0.15, max: 0.9,
      about: 'How far the two first-person hands rise into the frame: low sinks them near the bottom edge, high reaches them toward the middle.',
    },
    focus: {
      default: 0.085, min: 0.05, max: 0.15,
      about: 'Radius of the ring reticle at the centre of the first-person view, in effect units at the default framing.',
    },
    bars: {
      default: 0.15, min: 0.06, max: 0.24,
      about: 'Thickness of each widescreen letterbox bar on the room view in effect units: low is a slim bar, high a deep cinematic band.',
    },
    vignette: {
      default: 0.55, min: 0.25, max: 0.85,
      about: 'Strength of the dark eye-mask shade closing in around the first-person view: low is light, high narrows the sight.',
    },
    snap: {
      default: 0.035, min: 0.015, max: 0.07,
      about: 'Thickness of the bright cutting mark that flashes across the frame at the exact cut.',
    },
  },
  variants: {
    quickSnap: {
      about: 'A brisk cut that drops into first person early with slim bars, a small reticle and a bold cutting mark.',
      speed: 1.6,
      params: { cutAt: 0.34, snap: 0.055, bars: 0.09, focus: 0.07 },
    },
    lingering: {
      about: 'A slow establishing room view that lingers before settling into a close, hooded first-person frame.',
      speed: 0.75,
      params: { cutAt: 0.58, hands: 0.78, vignette: 0.72, corridor: 1.15 },
    },
    noir: {
      about: 'A high-contrast noir cut with deep letterbox bars, heavy eye-mask darkness and a thin amber cutting line.',
      colors: ['#d8d8e8', '#3a3f58', '#ffbe4a'],
      params: { bars: 0.22, vignette: 0.8, snap: 0.02 },
    },
    pulp: {
      about: 'A bold comic cut with a wide room, a narrow first-person doorway and a large bright reticle.',
      colors: ['#ff7a3d', '#2a1a52', '#3fd8ff'],
      params: { roomWidth: 1.25, corridor: 0.7, hands: 0.72, focus: 0.12, snap: 0.05 },
    },
    bare: {
      about: 'A bare cut with no hands and no cutting mark, just the room snapping straight into the corridor view.',
      params: { vignette: 0.35, bars: 0.09 },
      parts: { hands: { off: true }, cut: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
