import { defineEffect, ease } from '../../core/index.ts';
import { shirtCollar } from '../../shapes/shirt-collar-spring.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ambient.shirt-collar-spring', category: 'ambient', title: 'Shirt collar springs open',
  use: 'Place at the top shirt button when a sudden tug releases the collar and both points snap outwards.',
  find: {
    en: ['shirt collar springs open', 'shirt collar snaps apart', 'top button pops open', 'collar points flick out', 'unbutton shirt neck'],
    zh: ['衬衫领口弹开', '衣领突然张开', '领扣松开', '衬衣翻领向外弹起'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.15, kind: 'peel', objects: ['shirt'],
  extent: 1.55, extentMax: 1.94,
  params: {
    size: { default: 1.45, min: 1, max: 1.8, about: 'Half size of the shirt pattern in scene units.' },
    neck: { default: 0.32, min: 0.27, max: 0.39, about: 'Width of the neckband between the shoulder folds.' },
    reach: { default: 0.42, min: 0.29, max: 0.48, about: 'How far each point swings away from the button line.' },
    drop: { default: 0.32, min: 0.25, max: 0.42, about: 'Length of the points when the collar is closed.' },
    release: { default: 0.21, min: 0.13, max: 0.37, about: 'Seconds of tension before the top fastening gives way.' },
    bounce: { default: 0.2, min: 0.07, max: 0.29, about: 'Elastic overshoot before the collar tips fall back.' },
    hem: { default: 0.042, min: 0.025, max: 0.065, about: 'Inset and weight of the piping on the collar edges.' },
    buttons: { default: 2, min: 1, max: 3, about: 'Number of buttons left on the shirt placket.' },
  },
  variants: {
    starched: { about: 'A stiff dress collar flicks up fast and wide with bold piping.', params: { reach: 0.48, bounce: 0.29, release: 0.14, hem: 0.065 }, speed: 1.18 },
    rumpled: { about: 'Long soft points ease off a narrow neck after a slow pull.', params: { neck: 0.27, reach: 0.3, release: 0.36, drop: 0.42, bounce: 0.08 }, speed: 0.82 },
    cropped: { about: 'Just the opening collar and its neckband for layering on a costume.', parts: { shirt: { off: true } }, params: { drop: 0.26, neck: 0.38 } },
  },
  build(fx) {
    const { size, neck, reach, drop, release, bounce, hem, buttons } = fx.p as Record<
      'size' | 'neck' | 'reach' | 'drop' | 'release' | 'bounce' | 'hem' | 'buttons', number>;
    const calm = fx.reduced;
    const bias = fx.rand.range(-0.19, 0.19);
    const span = size * Math.sqrt(fx.intensity);
    const clock = (u: number) => u * fx.duration - release;
    const open = (u: number) => smooth(clock(u) / (calm ? 0.38 : 0.145));
    function kick(u: number) {
      const t = clock(u);
      if (calm) return 0;
      if (t < 0) return -0.038 * smooth(1 + t / 0.11);
      return -0.038 * (1 - smooth(t / 0.08)) + bounce * smooth(t / 0.16) * Math.cos(26 * (t - 0.16)) * Math.exp(-7 * Math.max(0, t - 0.16));
    }
    const cut = (u: number) => span * (0.94 + 0.06 * ease.outCubic(Math.min(1, u * 8))) * (1 - smooth((u - 0.69) / 0.28));
    const pattern = { open, kick, reach, drop, neck, buttons: Math.round(buttons), hem, bias };
    fx.shape(shirtCollar, { name: 'shirt', size: cut, color: 'secondary', color2: 'primary', color3: 'core',
      glow: 0, p: { ...pattern, panel: 0 } });
    fx.shape(shirtCollar, { name: 'neckband', size: cut, color: 'secondary', color2: 'accent', color3: 'core',
      glow: 0, p: { ...pattern, panel: 1 } });
    fx.shape(shirtCollar, { name: 'points', size: cut, color: 'primary', color2: 'accent', color3: 'core',
      glow: 0, p: { ...pattern, panel: 2 } });

    if (!calm) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const tilt = 0.45 * (i - 1) + bias * side;
          const length = fx.rand.range(0.21, 0.27);
          fx.ribbon({ name: 'snap', at: release + 0.06 + i * 0.018, dur: 0.27, segments: 10,
            path: (s, u) => {
              const d = length * s + 0.24 * ease.outCubic(u);
              return [span * side * (0.32 + 0.48 * reach + d * Math.cos(tilt)),
                span * (0.22 + d * Math.sin(tilt) + 0.08 * s * s)];
            },
            head: u => ease.outCubic(Math.min(1, u * 2.4)), tail: u => smooth((u - 0.25) / 0.7),
            width: u => span * (i === 1 ? 0.088 : 0.062) * (1 - u * u), taper: s => Math.sin(Math.PI * s),
            color: ['accent', 'core'], glow: 0.24 });
        }
      }
    }
    fx.sound('hit', { at: release, volume: 0.24, pitch: 1.7 });
  },
});
