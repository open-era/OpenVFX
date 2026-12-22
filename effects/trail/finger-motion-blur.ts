import { defineEffect, keys, type Fx, type Vec3 } from '../../core/index.ts';
import { swipeFinger } from '../../shapes/swipe-finger.ts';

function swipe(fx: Fx, calm: boolean) {
  const { reach, arc, width, exposure, handSize, spread } = fx.p as Record<'reach' | 'arc' | 'width' | 'exposure' | 'handSize' | 'spread', number>;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  fx.sound('whoosh', { at: dur * 0.16 });
  const envelope = keys([0, 0], [0.12, 1], [0.62, 1], [0.83, 0.54], [1, 0]);
  const tilt = fx.rand.range(-0.14, 0.14);
  const distance = reach * (calm ? 0.55 : 1);
  // The hand sweeps through space: it bows toward the viewer in depth as the swipe crosses.
  const bow = (x: number): number => 0.72 * Math.sin(Math.PI * Math.max(0, Math.min(1, x)));
  function point(u: number, lag: number, offset: number): Vec3 {
    const shutter = Math.min(1, u / exposure, (1 - u) / 0.32);
    const t = Math.max(0, Math.min(1, (u - lag * shutter) / 0.72));
    const x = calm ? 0.54 - lag * 1.5 : t * t * (3 - 2 * t);
    return [(x - 0.5) * distance, 0.15 + arc * Math.sin(Math.PI * x) + tilt * (x - 0.5) + offset, bow(x)];
  }

  // Sample successively older positions of the same fingertip along the exposure.
  for (let i = -2; i <= 2; i++) {
    const rim = Math.abs(i);
    const lag = exposure * (rim === 0 ? 1 : fx.rand.range(0.6, 1.2));
    fx.ribbon({
      name: rim === 0 ? 'smear' : 'filaments', dur: dur * 0.9,
      path: (s, u) => {
        const fan = i * spread * (1 - s * s) * envelope(u);
        const [x, y, z] = point(u * 0.9, (1 - s) * lag, fan);
        return [x, y, z + fan * 1.15];
      },
      width: u => width * k * (rim === 0 ? 1 : rim === 1 ? 0.38 : 0.23) * envelope(u),
      taper: s => Math.sqrt(s) * Math.min(1, (1 - s) * 14),
      color: rim === 0 ? ['secondary', 'primary', 'core'] : i > 0 ? 'accent' : 'secondary',
      alpha: u => envelope(u) * (flat ? 1 : 0.78), glow: 0.42, segments: 36,
    });
  }

  const copies = calm ? 0 : flat ? 2 : 6;
  for (let i = copies; i >= 0; i--) {
    const age = i / Math.max(copies, 1);
    const size = (u: number) => handSize * (0.8 + 0.2 * k) * envelope(u) * (1 - 0.34 * age);
    fx.shape(swipeFinger, {
      name: i ? 'echoes' : 'finger', dur,
      facing: 'upright',
      pos: u => {
        const [x, y, z] = point(u, age * exposure, -0.68 * size(u));
        return [x + 0.24 * size(u), y, z - 0.16 * age];
      },
      size, color: i ? 'secondary' : 'primary', color2: i ? 'accent' : 'secondary', color3: 'core',
      alpha: i && !flat ? 0.42 - 0.32 * age : 1, glow: i ? 0.05 : 0.16,
    });
  }
}

export default defineEffect({
  id: 'trail.finger-motion-blur',
  title: 'Finger motion blur trails',
  category: 'trail',
  use: 'Place at the midpoint of a swipe prompt to show a pointing finger dragging a streak across a touch screen.',
  find: {
    en: ['finger motion blur trails', 'swipe gesture', 'touch trail', 'finger afterimages', 'motion blur'],
    zh: ['手指运动模糊', '滑动手势', '触控拖尾', '手指残影'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: 0.78,
  extent: 1.86,
  extentMax: 2.5,
  kind: 'sweep',
  objects: ['finger', 'echoes'],
  params: {
    reach: { default: 2.55, min: 1.5, max: 3.4, about: 'Distance covered by the moving finger.' },
    arc: { default: 0.24, min: -0.44, max: 0.64, about: 'Height of the bend in the swipe.' },
    width: { default: 0.26, min: 0.12, max: 0.54, about: 'Thickness of the motion blur.' },
    exposure: { default: 0.35, min: 0.16, max: 0.54, about: 'Fraction of the gesture retained in the smear.' },
    handSize: { default: 0.61, min: 0.32, max: 0.69, about: 'Size of the pointing hand and its echoes.' },
    spread: { default: 0.16, min: 0.075, max: 0.33, about: 'Spacing of streaks around the fingertip.' },
  },
  variants: {
    motionBlur: { about: 'A broad camera smear for a fast moving object.', objects: false, params: { arc: 0, width: 0.48, exposure: 0.51 } },
    flick: { about: 'Short quick upward flick with a tight trail.', speed: 1.5, params: { exposure: 0.2, arc: 0.57, spread: 0.09 } },
    drag: { about: 'A slow dip across a touch surface with one clear pointer.', speed: 0.7, parts: { echoes: { off: true } }, params: { arc: -0.39, handSize: 0.64 } },
  },
  build(fx) { swipe(fx, false); },
  reduced(fx) { swipe(fx, true); },
});
