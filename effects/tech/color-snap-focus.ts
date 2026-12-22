import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { registerCorners, registerPrint, registerScene } from '../../shapes/color-snap-focus.ts';

type Param = 'size' | 'split' | 'tilt' | 'lock' | 'weight' | 'arms' | 'summit';

function exposure(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { size, split, tilt, lock, weight, arms, summit } = fx.p as Record<Param, number>;
    const radius = size * Math.sqrt(fx.intensity);
    const sun = 0.365 + 0.095 * Math.sin(fx.rand.angle());
    const angle = tilt + 0.065 * Math.sin(fx.rand.angle());
    const dx = Math.cos(angle) * split;
    const dy = Math.sin(angle) * split;
    // The plates creep, then close most of the remaining distance in the last few frames.
    const drift = (u: number) => calm ? 0.3 * (1 - ease.inOut(u)) : (1 - 0.22 * u) * (1 - u ** 4);
    const art = { weight, sun, rise: summit };
    if (!calm) {
      fx.post(registerScene, {
        name: 'focus', dur: lock, fallback: 'none',
        p: { x: u => dx * 0.045 * drift(u), y: u => dy * 0.045 * drift(u) },
      });
    }
    for (const side of [-1, 1]) {
      fx.shape(registerPrint, {
        name: side < 0 ? 'leftPrint' : 'rightPrint', dur: lock,
        pos: u => [side * radius * dx * drift(u), side * radius * dy * drift(u), side * radius * 0.48 * drift(u)],
        facing: 'upright',
        size: radius, color: side < 0 ? 'primary' : 'accent', glow: 0.18, p: art,
      });
    }
    const close = (u: number) => 1 - ease.inOut(Math.max(0, (u - 0.52) / 0.48));
    fx.shape(registerPrint, {
      name: 'picture', at: lock, dur: 0.91 - lock, pos: [0, 0, 0], facing: 'upright', size: u => radius * close(u),
      color: 'primary', color2: 'secondary', color3: 'accent', p: { ...art, develop: 1 },
    });
    // Keep the guides outside both plates, even when the split is diagonal.
    const guide = (offset: number, span: number) => (u: number) => {
      const t = u * 0.91;
      if (t < lock) return radius * (1.2 + Math.abs(offset) * drift(t / lock) / span);
      const progress = (t - lock) / (0.91 - lock);
      return radius * close(progress) * (1.2 + (calm ? 0 : 0.065 * Math.sin(Math.min(1, progress * 3) * Math.PI)));
    };
    const guideZ = (u: number) => {
      const t = u * 0.91;
      if (t < lock) return radius * 0.28;
      return radius * 0.2 * close((t - lock) / (0.91 - lock));
    };
    fx.shape(registerCorners, {
      name: 'focus', dur: 0.91, pos: u => [0, 0, guideZ(u)], facing: 'upright', size: [guide(dx, 0.9), guide(dy, 0.62)], color: 'secondary',
      p: { arm: arms, weight: weight * 0.47 },
    });
    fx.signal('focused', lock);
    fx.sound('hit', { at: lock, pitch: 1.8, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'tech.color-snap-focus',
  title: 'Two colors snap into focus',
  category: 'tech',
  use: 'Center on a photo or scan as its two color exposures snap into register; hide the prints to focus the game scene alone.',
  find: {
    en: ['two color images snapping clear', 'double image snap into focus', 'color registration', 'chromatic split recovery', 'anaglyph alignment', 'camera focus lock'],
    zh: ['双色重影瞬间清晰', '色彩套准', '双影合一', '镜头对焦', '色差复原'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once', duration: 0.96, extent: 2.1, extentMax: 3.22,
  kind: 'echo', objects: ['leftPrint', 'rightPrint', 'picture'], needs: ['scene-image'],
  params: {
    size: { default: 1.24, min: 0.88, max: 1.55, about: 'Half-size of the image plate in effect units.' },
    split: { default: 0.45, min: 0.19, max: 0.68, about: 'Initial separation of the exposures as a fraction of the image width.' },
    tilt: { default: 0.15, min: -0.68, max: 0.85, about: 'Angle of separation in radians from horizontal.' },
    lock: { default: 0.43, min: 0.29, max: 0.55, about: 'Seconds until the colors register and the focused cue fires.' },
    weight: { default: 0.051, min: 0.033, max: 0.073, about: 'Stroke thickness of the exposures and registration corners.' },
    arms: { default: 0.25, min: 0.15, max: 0.43, about: 'Length of the four viewfinder corner marks.' },
    summit: { default: 0.33, min: 0.18, max: 0.41, about: 'Height of the mountain peak in both images.' },
  },
  variants: {
    anaglyph: { about: 'Wide red and cyan plates snap together horizontally like a stereo print.', colors: ['#ff405c', '#3548ac', '#16e5ed'], params: { split: 0.64, tilt: 0, weight: 0.06 } },
    instant: { about: 'A small quick confirmation with narrow split and no viewfinder.', speed: 1.32, params: { size: 0.96, split: 0.24, lock: 0.31 }, parts: { focus: { off: true } } },
    survey: { about: 'A slow diagonal exposure with long amber corner guides for a terrain scan.', colors: ['#ffb332', '#9355d8', '#fff5a3'], params: { tilt: 0.78, arms: 0.41, lock: 0.54, summit: 0.4 }, speed: 0.82 },
  },
  build: exposure(false), reduced: exposure(true),
});
