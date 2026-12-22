import { defineEffect } from '../../core/index.ts';

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'text.receding-echo',
  title: 'Text echo fading into the distance',
  category: 'text', kind: 'echo', objects: [], needs: ['text'],
  use: 'Place at the speaker and pass a short shout or score as text to repeat it toward a vanishing point.',
  find: {
    en: ['echoing text fading in distance', 'receding word echoes', 'shrinking shout afterimages', 'vanishing point text trail'],
    zh: ['文字回声渐远', '逐渐缩小消失的字幕', '呼喊文字残影', '向远处淡出的文字'],
  },
  events: ['score.gain', 'checkpoint'],
  timing: 'once', duration: 2.2, center: [0, 1.25], extent: 3, extentMax: 4.2,
  params: {
    copies: { default: 4, min: 3, max: 6, about: 'Number of readings including the original call.' },
    height: { default: 1.12, min: 0.78, max: 1.38, about: 'Height of the first word before fitting a wide label.' },
    spacing: { default: 1.25, min: 1.08, max: 1.52, about: 'Distance between readings in local letter heights.' },
    perspective: { default: 0.69, min: 0.57, max: 0.77, about: 'Fraction of the previous word’s size kept by each echo.' },
    interval: { default: 0.18, min: 0.09, max: 0.25, about: 'Seconds between the call and each successive reply.' },
    drift: { default: 0.85, min: -2, max: 2, about: 'Sideways offset of the vanishing point in units.' },
    decay: { default: 0.78, min: 0.58, max: 0.93, about: 'Fraction of the preceding echo’s strength that returns.' },
    wave: { default: 0.31, min: 0.14, max: 0.39, about: 'Thickness of the sound arcs relative to the letters.' },
  },
  variants: {
    canyon: { about: 'A long amber call returns from high on the left wall of a canyon.', colors: ['#ffb04c', '#ff6750', '#ffe195'], params: { copies: 6, drift: -1.9, decay: 0.91, perspective: 0.75 } },
    whisper: { about: 'Three violet words trail off softly after a whispered aside.', colors: ['#c7a9ff', '#8770e0', '#98e8ff'], params: { copies: 3, height: 1.04, interval: 0.25, wave: 0.27, decay: 0.62, drift: -0.45 }, volume: 0.5 },
    rally: { about: 'A loud, tightly spaced shout repeats straight up for a combo bonus.', speed: 1.4, params: { drift: 0, height: 1.32, spacing: 1.1, interval: 0.1, wave: 0.21 } },
    chrome: { about: 'A polished silver call flashes bright chrome and fades through dark steel echoes.', colors: ['#f7fbff', '#4a6685', '#b8d6ee'], glow: 1, params: { copies: 6, height: 1.22, spacing: 1.12, perspective: 0.64, interval: 0.11, drift: 0.3, decay: 0.9, wave: 0.22 } },
    pages: { about: 'Pale parchment lines linger in a tight fan of printed afterimages behind a turning page.', colors: ['#f6ecd2', '#e0b45c', '#c9a878'], glow: 1.3, speed: 0.85, parts: { waves: { off: true } }, params: { copies: 6, height: 1.18, spacing: 1.08, perspective: 0.74, interval: 0.13, drift: 1.45, decay: 0.93 } },
  },
  build(fx) {
    const { copies, height, spacing, perspective, interval, drift, decay, wave } = fx.p as Record<
      'copies' | 'height' | 'spacing' | 'perspective' | 'interval' | 'drift' | 'decay' | 'wave', number>;
    const text = fx.label.trim() || 'ECHO';
    const units = Array.from(text).reduce((sum, ch) => sum + (/\d/.test(ch) ? 0.79 : /[A-Za-z]/.test(ch) ? 1 : 1.35), 0);
    const n = Math.round(copies);
    const cap = Math.min(height, 5.1 * (1 - perspective) / 1.13) * (0.82 + 0.18 * Math.sqrt(fx.intensity)) * Math.min(1, 4 / units);
    const horizon = Math.min(5.1, spacing * cap / (1 - perspective));
    const offset = drift + (fx.rand.next() - 0.5) * 0.44;
    const flat = fx.look.solid > 0;
    const lastReply = interval * (n - 1);
    const life = 2.06 - lastReply;
    const retreat = Math.max(0.82, lastReply + 0.08);

    // Project the letters and the gap between baselines by the same depth ratio.
    for (let i = n - 1; i >= 0; i--) {
      const at = interval * i;
      const scale = perspective ** i;
      const strength = decay ** i;
      const depth = (u: number) => {
        const t = at + life * u;
        return scale * (fx.reduced ? 1 : 1 - 0.1 * t - 0.6 * smooth((t - retreat) / (2.06 - retreat)));
      };
      const center = (u: number): [number, number, number] => [offset * (1 - depth(u)), horizon * (1 - depth(u)), -2.6 * (1 - depth(u))];
      const envelope = (u: number) => smooth(u / 0.1) * smooth((1 - u) / 0.56);
      const size = (u: number) => cap * depth(u) * (flat ? Math.sqrt(envelope(u) * strength) : 0.8 + 0.2 * envelope(u));
      fx.text({
        name: i === 0 ? 'call' : i === 1 ? 'reply' : 'echoes', text, at, dur: life,
        color: i === 0 ? 'primary' : i === 1 ? 'accent' : 'secondary',
        pos: center, facing: 'upright', size, alpha: u => flat ? smooth(6 * envelope(u)) : envelope(u) * strength,
      });
      for (const side of [-1, 1]) {
        for (const outer of [false, true]) {
          fx.ribbon({
            name: 'waves', at, dur: life, segments: 16,
            color: outer ? ['primary', 'accent', 'primary'] : 'secondary',
            width: u => wave * size(u) * envelope(u) * (outer ? 0.79 : 1) * (1 - smooth((u - 0.47) / 0.41)),
            taper: s => Math.sin(Math.PI * s) ** 0.55,
            path: (s, u) => {
              const [x, y, z] = center(u);
              const angle = (s - 0.5) * 1.8;
              const spread = fx.reduced ? 0.14 : 0.24 * smooth(u / 0.75);
              const radius = (outer ? 1.01 : 0.59) + spread;
              const bow = (outer ? 0.28 : 0.14) * size(u) * Math.sin(Math.PI * s);
              return [x + side * size(u) * (0.34 * units + radius * Math.cos(angle) - 0.13), y + size(u) * radius * Math.sin(angle), z + bow];
            },
          });
        }
      }
      fx.sound('pop', { at, pitch: 1.16 - i * 0.075, volume: 0.32 * strength });
    }
  },
});
