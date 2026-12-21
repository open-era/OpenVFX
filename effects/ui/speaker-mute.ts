import { defineEffect, ease, keys } from '../../core/index.ts';
import { muteStroke, speakerHorn, speakerWave } from '../../shapes/speaker-mute.ts';

export default defineEffect({
  id: 'ui.speaker-mute',
  title: 'Glowing slash across speaker icon',
  category: 'ui',
  use: 'Play over the volume control when a player switches the sound off.',
  find: {
    en: ['glowing slash across speaker icon', 'mute speaker', 'sound off button', 'crossed out loudspeaker', 'disable audio', 'volume mute indicator'],
    zh: ['发光斜线划过扬声器图标', '静音按钮', '关闭声音', '喇叭静音', '禁用音频'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1, extent: 1.58, extentMax: 2.01,
  kind: 'glyph', objects: ['speaker', 'waves'],
  params: {
    radius: { default: 1.3, min: 0.85, max: 1.65, about: 'Size of the speaker and its crossing stroke.' },
    mouth: { default: 0.59, min: 0.46, max: 0.72, about: 'How wide the speaker cone opens.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of sound waves before the cut.' },
    spread: { default: 0.85, min: 0.59, max: 1.02, about: 'Half angle of each wave in radians.' },
    width: { default: 0.061, min: 0.04, max: 0.085, about: 'Thickness of the luminous stroke.' },
    tilt: { default: 0.78, min: 0.61, max: 0.98, about: 'Downward angle of the slash in radians.' },
    sweep: { default: 0.21, min: 0.13, max: 0.36, about: 'Seconds for the slash to cross the speaker.' },
  },
  variants: {
    quick: { about: 'A small, fast single-wave cue for a toolbar.', scale: 0.74, speed: 1.5, params: { count: 1, sweep: 0.13, width: 0.05 } },
    warning: { about: 'A thick red cut stamps out three waves when audio is blocked.', colors: ['#ffa154', '#a33654', '#ff294d', '#fffabe'], params: { width: 0.083, count: 3, tilt: 0.65 } },
    unmute: { about: 'The line unwinds and the sound waves return as audio resumes.', reverse: true, colors: ['#3be1be', '#2371ac', '#baff6b'] },
  },
  build(fx) {
    const { radius, mouth, count, spread, width, tilt, sweep } = fx.p as Record<
      'radius' | 'mouth' | 'count' | 'spread' | 'width' | 'tilt' | 'sweep', number>;
    const calm = fx.reduced;
    const angle = tilt + (fx.rand.next() - 0.5) * 0.07;
    const r = radius * Math.sqrt(fx.intensity);
    const start = 0.12;
    const exit = keys([0.69, 1], [0.77, 0.96], [0.91, 0.18], [0.96, 0]);
    const size = (u: number) => r * exit(u) * (calm ? 1 : ease.outBack(Math.min(1, u / 0.18)));
    const progress = (u: number) => Math.max(0, Math.min(1, (u - start) / sweep));
    fx.shape(speakerHorn, {
      name: 'speaker', size, dur: 1, color: 'primary', color2: 'secondary', color3: 'core', p: { mouth },
    });
    const n = Math.round(count);
    const damp = (u: number) => calm ? 0 : ease.smooth(Math.max(0, Math.min(1, progress(u) * 1.8 - 0.6)));
    for (let i = 0; i < n; ++i) {
      const waveRadius = n === 1 ? 0.55 : 0.37 + i * 0.37 / (n - 1);
      fx.shape(speakerWave, {
        name: 'waves', size, dur: 1, color: i === 0 ? 'primary' : 'secondary',
        p: { radius: u => waveRadius + 0.04 * (1 - damp(u)), angle: u => spread * (1 - 0.29 * damp(u)),
          weight: u => (n === 3 ? 0.053 : 0.064) * (1 - 0.28 * damp(u)) },
      });
    }
    const flare = keys([0, 0], [0.23, 1], [0.82, 1], [1, 0]);
    const clock = (u: number) => start + (1 - start) * u;
    fx.shape(muteStroke, {
      name: 'slash', at: start, dur: 1 - start, size: u => 1.16 * size(clock(u)),
      color: 'core', color2: 'accent', color3: 'ink', glow: 0.24,
      p: { angle, weight: width, head: u => calm ? 1 : 0.1 + 0.9 * ease.smooth(progress(clock(u))),
        flare: u => calm ? 0 : flare(progress(clock(u))) },
    });
    fx.sound('hit', { at: start + sweep * 0.5, volume: 0.18, pitch: 1.7 });
  },
});
