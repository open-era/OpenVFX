import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'height' | 'spread' | 'rise' | 'delay' | 'hold' | 'strength' | 'drift' | 'smear' | 'weight';
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

function lettering(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { height, spread, rise, delay, hold, strength, drift, smear, weight } = fx.p as Record<Param, number>;
    const text = fx.label || 'ECHO';
    let units = 0;
    for (const ch of text) units += ch.charCodeAt(0) > 255 ? 1.12 : /[MW@%]/.test(ch) ? 1 : 0.79;
    const scale = height * Math.sqrt(fx.intensity);
    const cap = scale * Math.min(1, 4.6 / Math.max(1, units));
    const flat = fx.look.solid > 0;
    const lean = 0.9 + fx.rand.next() * 0.2;
    const bend = (fx.rand.next() - 0.5) * 0.18;
    const lift = (u: number) => calm ? 0 : drift * scale * ease.out(u);

    // One exposure slips up to the right; the other trails off the opposite edge.
    // Use the same clock for their baseline even though the exposures start apart.
    for (const side of [-1, 1]) {
      const leading = side > 0;
      const at = leading ? 0.025 : delay;
      const dur = (leading ? 1.14 : 1.33) - at;
      const separation = (u: number) => calm ? 0.65 : 0.18 + 0.82 * ease.outCubic(u);
      const opacity = (u: number) => smooth(u / 0.16) * smooth((1 - u) / (1 - hold * 0.65));
      const x = (u: number) => side * separation(u) * cap * (spread * lean + bend * Math.sin(Math.PI * u));
      const y = (u: number) => lift((at + dur * u) / 1.44) + side * separation(u) * cap * (rise + (flat ? 0.1 : 0));
      const color = leading ? 'accent' : 'secondary';
      // A broad print behind each copy carries its colour around the inked glyphs.
      const edge = Math.min(1.36, units * 0.28) * cap;
      fx.ribbon({
        name: leading ? 'upperWake' : 'lowerWake', at, dur, segments: 16,
        color: [color, color, 'primary'], glow: 0,
        taper: s => Math.min(1, 5 * s, 3.5 * (1 - s)),
        width: u => cap * (0.68 + 1.6 * weight) * opacity(u) * (flat ? 1 : 0.72),
        alpha: flat ? 1 : 0.52 * strength,
        path: (s, u) => [x(u) + side * ((2 * s - 1) * (edge + 0.36 * cap) + s * smear * scale * 0.45) * Math.sqrt(opacity(u)),
          y(u) + side * cap * (0.08 + 0.14 * s)],
      });
      for (let row = -1; row <= 1; row++) {
        const reach = smear * scale * (row === 0 ? 1 : 0.5 + 0.32 * fx.rand.next());
        fx.ribbon({
          name: leading ? 'upperWake' : 'lowerWake', at, dur, segments: 8,
          color: [color, color, 'primary'], glow: 0,
          taper: s => Math.sqrt(s) * (1 - 0.45 * s ** 6),
          width: u => cap * weight * (row === 0 ? 1 : 0.6) * opacity(u) * (0.55 + strength),
          path: (s, u) => [x(u) + side * (edge + (1 - s) * reach * (calm ? 0.6 : Math.sqrt(opacity(u)))),
            y(u) + cap * (row * 0.23 + side * 0.08 * (1 - s))],
        });
      }
      fx.text({
        name: leading ? 'upperGhost' : 'lowerGhost', text, at, dur, color,
        pos: u => [x(u), y(u)],
        size: u => cap * (flat ? (0.62 + 0.34 * strength) * Math.sqrt(opacity(u)) : 1),
        alpha: u => flat ? smooth(opacity(u) * 10) : strength * opacity(u),
      });
    }

    const fade = (u: number) => smooth(u / 0.075) * smooth((1 - u) / (1 - hold));
    fx.text({
      name: 'face', text, dur: 1.44, color: 'primary', pos: u => [0, lift(u)],
      size: u => cap * (flat ? Math.sqrt(fade(u)) : 1), alpha: u => flat ? smooth(fade(u) * 10) : fade(u),
    });
    fx.sound('pop', { pitch: 0.83, volume: 0.24 });
    fx.sound('pop', { at: delay, pitch: 0.68, volume: 0.11 });
  };
}

export default defineEffect({
  id: 'text.double-ghost-fade', title: 'Double ghosted text fade', category: 'text',
  use: 'Centre a short message on a vanishing target and let two offset afterimages fade away behind the letters.',
  find: {
    en: ['double ghosted text fading', 'fading text echoes', 'double vision label', 'two translucent word afterimages', 'ghost lettering fade out'],
    zh: ['文字双重残影淡出', '重影文字消散', '文字回声', '双层幻影字幕', '渐隐字影'],
  },
  events: ['ui.error'], timing: 'once', duration: 1.55, extent: 3.1, extentMax: 4.6,
  kind: 'echo', objects: [], needs: ['text'],
  params: {
    height: { default: 1.34, min: 0.85, max: 1.65, about: 'Letter height in units before fitting long labels.' },
    spread: { default: 0.65, min: 0.08, max: 0.88, about: 'Sideways separation of each ghost in letter heights.' },
    rise: { default: 0.49, min: 0.25, max: 1.16, about: 'Vertical separation on each side of the baseline in letter heights.' },
    delay: { default: 0.14, min: 0.05, max: 0.32, about: 'Seconds before the second exposure peels away.' },
    hold: { default: 0.39, min: 0.16, max: 0.64, about: 'Fraction of the label lifetime before its fade begins.' },
    strength: { default: 0.62, min: 0.32, max: 0.9, about: 'Ghost opacity, or relative print size in flat styles.' },
    smear: { default: 1, min: 0.4, max: 1.34, about: 'Length of the streaks beside each afterimage in letter heights.' },
    weight: { default: 0.19, min: 0.09, max: 0.23, about: 'Thickness of the middle streak relative to the fitted type.' },
    drift: { default: 0.23, min: 0, max: 0.68, about: 'Upward movement of the whole message in letter heights, 0 for a fixed baseline.' },
  },
  variants: {
    misprint: { about: 'A quick close split in cyan and rose for a signal error.', colors: ['#edffff', '#ff397e', '#14e5ff'], speed: 1.38, params: { spread: 0.25, rise: 0.33, drift: 0, delay: 0.05 } },
    mirage: { about: 'Two pale gold impressions lift apart slowly over a disappearing hint.', colors: ['#ffd881', '#e88344', '#fff0b0'], speed: 0.7, params: { spread: 0.09, rise: 1.15, drift: 0.59, hold: 0.52 } },
    parting: { about: 'Wide violet doubles slide sideways as a small status label clears.', colors: ['#ded8ff', '#9772ed', '#68baff'], params: { height: 1, spread: 0.87, rise: 0.46, strength: 0.81, delay: 0.26 } },
    brassFade: { about: 'White lettering fades into warm brass echoes like print on an aged metal plate.', colors: ['#ffffff', '#d8b04a', '#96702f'], speed: 0.86, params: { spread: 0.34, rise: 0.31, hold: 0.52, smear: 0.55, drift: 0.14, strength: 0.68 } },
  },
  build: lettering(false), reduced: lettering(true),
});
