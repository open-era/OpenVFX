import { clamp01, defineEffect } from '../../core/index.ts';
import { marketBell, stallLamp, stallLight, stallValance } from '../../shapes/stall-bell-ripple.ts';

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'light.stall-bell-ripple', category: 'light', title: 'Bell ripple dims stall lights',
  use: 'Play at the bell under a market awning when its chime makes the hanging lights dim in sequence and recover.',
  find: {
    en: ['bell ripple dims stall lights', 'market lanterns fading outward from a chime', 'sound wave snuffs shop lights', 'closing bell at a night market'],
    zh: ['铃声波纹让摊灯依次变暗', '夜市收摊钟声', '声波掠过摊位灯笼', '店铺吊灯逐个暗下又亮起'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 2.8, extent: 3.6, extentMax: 4.5,
  kind: 'lamprow', objects: ['awning', 'bell', 'lanterns'], elemental: true,
  params: {
    pairs: { default: 3, min: 2, max: 4, about: 'Number of lanterns on each side of the bell.' },
    span: { default: 2.75, min: 2.2, max: 3.45, about: 'Distance from the bell to each outer lamp.' },
    glass: { default: 0.43, min: 0.32, max: 0.53, about: 'Half-height of each lantern frame.' },
    drop: { default: 1.06, min: 0.85, max: 1.42, about: 'How far the lamps hang below the awning.' },
    crossing: { default: 0.44, min: 0.29, max: 0.53, about: 'Fraction of the play for the chime to reach the last lamp.' },
    dimming: { default: 0.97, min: 0.45, max: 1, about: 'Share of the lamp light lost to the passing chime.' },
    resonance: { default: 0.145, min: 0.085, max: 0.22, about: 'Thickness of the curved sound fronts.' },
    swing: { default: 0.44, min: 0.12, max: 0.67, about: 'Initial bell swing in radians.' },
  },
  variants: {
    closingTime: { about: 'A slow low toll darkens a wide stall with eight small lamps.', speed: 0.8, params: { pairs: 4, glass: 0.35, span: 3.4, crossing: 0.52, dimming: 1 }, pitch: 0.72 },
    festival: { about: 'Large amber lanterns dip briefly under a bright double arc.', colors: ['#ffab32', '#963044', '#ffd978', '#fffadc'], params: { glass: 0.52, dimming: 0.58, resonance: 0.14, crossing: 0.32 } },
    kiosk: { about: 'A quick chink under a short canopy with four close lamps.', params: { pairs: 2, span: 2.2, drop: 0.86, swing: 0.22 }, speed: 1.32 },
  },
  build(fx) {
    const { pairs, span, glass, drop, crossing, dimming, resonance, swing } = fx.p as Record<
      'pairs' | 'span' | 'glass' | 'drop' | 'crossing' | 'dimming' | 'resonance' | 'swing', number>;
    const n = Math.round(pairs);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const spacing = span / n;
    const frame = Math.min(glass, spacing * 0.57);
    const bell = Math.min(0.66, spacing * 0.74);
    const env = (u: number) => smooth(u / 0.11) * smooth((0.975 - u) / 0.16);
    const strike = 0.16;
    const tilt = (u: number) => {
      const age = u - strike;
      return calm ? 0 : swing * Math.sin(age * 35) * Math.exp(-Math.max(0, age) * 8) * smooth(u / strike);
    };
    const height = drop + 0.31;
    fx.shape(stallValance, { name: 'awning', pos: u => [0, height * env(u), 0], facing: 'upright',
      size: [u => (span + 0.6) * env(u), u => 0.46 * env(u)], color: 'secondary', color2: 'primary', color3: 'accent',
      p: { panels: 2*n + 3 }, glow: 0 });
    fx.ribbon({ name: 'bell', segments: 4, path: (s,u) => [0, (height-0.23 + (bell*0.75-height+0.23)*s)*env(u), 0.04],
      width: u => 0.095*env(u), alpha: env, taper: () => 1, color: 'secondary', glow: 0 });
    fx.shape(marketBell, { name: 'bell', size: u => bell * env(u), rot: tilt, facing: 'upright',
      pos: u => [0.7*bell*Math.sin(tilt(u))*env(u), 0.7*bell*(1-Math.cos(tilt(u)))*env(u), 0.06],
      color: 'accent', color2: 'secondary', color3: 'core', p: { strike: u => -0.39*tilt(u) }, glow: 0.12 });

    const row = { spacing, pairs: n, glass: frame, drop, phase: fx.rand.next()*6.28, crossing,
      dimming: dimming*(calm ? 0.69 : 1), strength: k };
    const rowWidth = (u: number) => (span+1.06)*env(u);
    const rowHeight = (u: number) => 2*env(u);
    fx.shape(stallLamp, { name: 'lanterns', pos: [0, 0, 0.03], facing: 'upright', size: [rowWidth,rowHeight], color: 'secondary', color2: 'primary',
      color3: 'accent', p: row, glow: 0 });
    fx.shape(stallLight, { name: 'light', pos: [0, 0, 0.075], facing: 'upright', size: [rowWidth,rowHeight], color: 'core', color2: 'primary',
      p: row, glow: flat ? 0 : 0.8 });
    for (const side of [-1, 1]) {
      // Both wings share the travel clock of the glass and bow outward in Z as sound arcs.
      for (let echo = 0; echo < 2; echo++) {
        const travel = (u: number) => (u-strike-echo*0.068)/crossing;
        const weight = (u: number) => smooth(travel(u)/0.15)*smooth((1.21-travel(u))/0.23);
        fx.ribbon({ name: 'ripples', segments: 32, path: (s,u) => {
          const r = span*(calm ? 0.35+0.14*echo : clamp01(travel(u)/1.21)*1.21);
          const angle = (2*s-1)*Math.min(1.22,1.16/(r+0.01));
          const bowZ = 0.09 + (echo ? 0.16 : 0.32) * Math.cos(angle) * Math.min(1, r / Math.max(0.5, span));
          return [side*r*Math.cos(angle), r*Math.sin(angle), bowZ];
        }, alpha: weight, width: u => resonance*k*weight(u)*(echo ? 0.67 : 1), taper: s => Math.sin(Math.PI*s)**0.44,
        color: echo ? ['secondary','accent','secondary'] : ['accent','core','accent'], glow: 0.38 });
      }
    }
    fx.sound('coin', { at: strike*fx.duration, pitch: 0.72, volume: 0.62 });
    fx.sound('sparkle', { at: (strike+0.068)*fx.duration, pitch: 0.85, volume: 0.23 });
  },
});
