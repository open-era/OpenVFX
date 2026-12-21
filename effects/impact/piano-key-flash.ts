import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { pianoKeys } from '../../shapes/piano-key-flash.ts';

const duration = 1.25;

export default defineEffect({
  id: 'impact.piano-key-flash',
  title: 'Piano keys flashing on impact',
  category: 'impact',
  use: 'Place the centre key under a rhythm-game hit to light up a short run of piano keys in time with the beat.',
  find: {
    en: ['piano keys flashing on impact', 'piano key flash', 'light up piano keyboard', 'piano note hit', 'rhythm game key press'],
    zh: ['钢琴按键击中闪光', '琴键依次亮起', '钢琴键盘发光', '音游按键特效'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 2.15, extentMax: 2.85, center: [0, 0.44],
  kind: 'lamprow', objects: ['keyboard'], elemental: true,
  params: {
    keyWidth: { default: 0.54, min: 0.4, max: 0.72, about: 'Spacing between adjacent natural keys in units.' },
    depth: { default: 0.98, min: 0.72, max: 1.24, about: 'Half the depth of the keyboard from rail to front.' },
    sharps: { default: 0.56, min: 0.42, max: 0.66, about: 'Length of the raised black keys relative to the white keys.' },
    interval: { default: 0.14, min: 0.06, max: 0.17, about: 'Seconds between successive strikes.' },
    decay: { default: 0.31, min: 0.17, max: 0.52, about: 'Seconds a key stays lit after being struck.' },
    glint: { default: 0.39, min: 0.21, max: 0.58, about: 'Radius of each star at the point of contact.' },
    sparks: { default: 5, min: 0, max: 10, about: 'Sparks ejected by each key, 0 for none.' },
  },
  variants: {
    slowFade: {
      about: 'Keys retain a soft glow that fades slowly into the next notes without throwing sparks.',
      speed: 0.5, params: { decay: 0.52, interval: 0.115, glint: 0.23, sparks: 0 },
      colors: ['#25dcd2', '#292776', '#ca79ff', '#fff6e8'],
    },
    staccato: {
      about: 'A compact keyboard answers a fast run with sharp, short flashes.',
      scale: 0.82, speed: 1.28, params: { keyWidth: 0.43, depth: 0.81, decay: 0.17, interval: 0.105, sparks: 3 },
    },
    grandChord: {
      about: 'A broad keyboard lights up in a rolling gold chord with large starbursts.',
      colors: ['#ff9729', '#64234c', '#ffe567', '#fff6df'],
      params: { interval: 0.06, decay: 0.5, glint: 0.56, sparks: 8, keyWidth: 0.69 },
    },
    rainbowGlitter: {
      about: 'Keys flash in rainbow colors and each note leaves a lingering trail of glittering rainbow sparkles.',
      colors: [
        { at: 0, color: '#ff4fa3' },
        { at: 0.125, color: '#ff6a3d' },
        { at: 0.25, color: '#ffb02e' },
        { at: 0.375, color: '#ffe85a' },
        { at: 0.5, color: '#5dff8d' },
        { at: 0.625, color: '#3de0ff' },
        { at: 0.75, color: '#4a9dff' },
        { at: 0.875, color: '#6b7dff' },
        { at: 1, color: '#3d6bff' },
      ],
      speed: 0.78, intensity: 1.15, glow: 1.3, particleSize: 1.35, gravity: 0.55,
      parts: { sparks: { size: 1.35, glow: 1.55, speed: 0.5 } },
      params: { interval: 0.13, decay: 0.52, glint: 0.52, sparks: 10 },
    },
  },
  build(fx) {
    const { keyWidth, depth, sharps, interval, decay, glint, sparks } = fx.p as Record<
      'keyWidth' | 'depth' | 'sharps' | 'interval' | 'decay' | 'glint' | 'sparks', number>;
    const strength = Math.sqrt(fx.intensity);
    const sheen = Math.sin(fx.rand.angle()) * 0.48;
    const close = (u: number) => 1 - ease.inOut(Math.max(0, Math.min(1, (u - 0.76) / 0.19)));
    const span = (u: number) => keyWidth * 4.12 * close(u);
    const height = (u: number) => depth * 1.12 * close(u);
    const center = (u: number): [number, number] => [0, 0.47 * depth * close(u)];
    const strike = (index: number) => (u: number) => {
      const t = (u * duration - interval * index) / decay;
      return t < 0 || t >= 1 ? 0 : 1 - ease.smooth(t);
    };
    const cuts = { sharps, sheen, a: strike(0), b: strike(1), c: strike(2), d: strike(3), e: strike(4) };
    fx.shape(pianoKeys, {
      name: 'keyboard', size: [span, height], pos: center, color: 'core', color2: 'secondary', color3: 'accent',
      glow: 0, p: cuts,
    });
    fx.shape(pianoKeys, {
      name: 'keyLights', size: [span, height], pos: center, color: 'primary', color2: 'accent', color3: 'core',
      glow: 0.08, p: { ...cuts, lights: 1 },
    });

    const notes = [0, -2, 2, -1, 1];
    for (let i = 0; i < notes.length; i++) {
      const note = notes[i]!;
      const x = note * keyWidth;
      const at = i * interval;
      const radius = glint * strength * (0.94 + 0.12 * Math.cos(fx.rand.angle()));
      fx.shape(burst, {
        name: 'contacts', at, dur: 0.21, pos: [x, 0], rot: fx.rand.angle(),
        size: keys([0, radius * 0.65], [0.16, radius], [1, 0]), color: 'primary', color2: 'core',
        p: { spikes: 4, sharp: 2.7, inner: 0.23, jitter: 0.12 }, glow: 0.85,
      });
      fx.sprites({
        name: 'sparks', at, from: { shape: 'point', at: [x, 0] }, count: sparks * fx.intensity,
        sprite: 'spark', dir: -Math.PI * 0.5, spread: 1.64, speed: [3.4, 6.2], drag: 3.6, gravity: 4,
        life: [0.24, 0.35], size: [0.055, 0.085], aspect: [2.2, 3.8], sizeOver: fall(0.38),
        color: ['core', 'accent', 'primary'], glow: 0.86,
      });
      fx.sound('hit', { at, pitch: 1.2 * 2 ** (note / 6), volume: i === 0 ? 0.36 : 0.22 });
    }
  },
});
