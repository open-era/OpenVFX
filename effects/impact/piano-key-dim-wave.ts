import { defineEffect, ease, keys, fall } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { pianoKeyWave } from '../../shapes/piano-key-dim-wave.ts';

const duration = 1.4;

type Control = 'keys' | 'width' | 'depth' | 'sharps' | 'strike' | 'hold' | 'wave' | 'fade' | 'flash' | 'sparks';

export default defineEffect({
  id: 'impact.piano-key-dim-wave',
  title: 'Piano keys dimming outward',
  category: 'impact',
  use: 'Place the struck key under a rhythm-game hit when the note should flash and then spill a dimming wave outward across the neighbouring keys.',
  find: {
    en: [
      'piano key dims outward',
      'piano keys dimming outward',
      'keyboard dimming wave from struck key',
      'piano key echo dimming',
      'keys fade outward after a hit',
      'piano key ripple dim',
    ],
    zh: ['琴键向外渐暗', '钢琴键向外变暗波纹', '琴键击打后向邻键渐暗', '键盘按键向外扩散渐隐'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 2.12, extentMax: 2.64,
  kind: 'lamprow', objects: ['keyboard'], elemental: true,
  params: {
    keys: { default: 7, min: 5, max: 11, about: 'White keys across the keyboard.' },
    width: { default: 2, min: 1.55, max: 2.1, about: 'Half-width of the keyboard in units.' },
    depth: { default: 0.66, min: 0.48, max: 0.84, about: 'Half-depth of the keyboard from back rail to front lip.' },
    sharps: { default: 0.58, min: 0.42, max: 0.68, about: 'Length of the raised black keys relative to the white keys.' },
    strike: { default: 0.5, min: 0.12, max: 0.88, about: 'Where along the keyboard the struck key sits, from the left end 0 to the right end 1.' },
    hold: { default: 0.11, min: 0.06, max: 0.16, about: 'Seconds the struck key holds at full brightness before it starts to dim.' },
    wave: { default: 0.52, min: 0.4, max: 0.64, about: 'Seconds the dimming wave takes to reach the farthest key.' },
    fade: { default: 0.3, min: 0.24, max: 0.36, about: 'Seconds each key takes to dim once the wave reaches it.' },
    flash: { default: 0.5, min: 0.22, max: 0.8, about: 'Reach of the starburst on the struck key.' },
    sparks: { default: 8, min: 0, max: 16, about: 'Sparks thrown up by the struck key, 0 for none.' },
  },
  variants: {
    softEcho: {
      about: 'A slow, lingering echo where each key dims gently and no sparks fly.',
      speed: 0.72, params: { hold: 0.16, wave: 0.64, fade: 0.36, flash: 0.34, sparks: 0 },
      colors: ['#8be9ff', '#1b2a4a', '#d6b4ff', '#f4fbff'],
    },
    wideLow: {
      about: 'A broad low keyboard struck near its right end flashes hard and dims across many keys.',
      speed: 1.18, params: { keys: 11, width: 2.1, depth: 0.82, sharps: 0.62, strike: 0.86, flash: 0.72, sparks: 15 },
      colors: ['#ffc14d', '#4a1f2e', '#ffe38a', '#fff7e6'],
    },
    quickTap: {
      about: 'A small five-key board answers a light tap with a quick, tight ripple and a few sparks.',
      speed: 1.45, params: { keys: 5, width: 1.62, depth: 0.54, sharps: 0.46, hold: 0.06, wave: 0.4, fade: 0.24, flash: 0.3, sparks: 4 },
      colors: ['#5dffc8', '#12333f', '#59d0ff', '#f2fffb'],
    },
  },
  build(fx) {
    const { keys: count, width, depth, sharps, strike, hold, wave, fade, flash, sparks } = fx.p as Record<Control, number>;
    const n = Math.max(4, Math.round(count));
    const idx = Math.min(n - 1, Math.max(0, Math.round(strike * (n - 1))));
    const far = Math.max(1, Math.max(idx, n - 1 - idx));
    const total = hold + wave + fade;
    const fit = Math.min(1, (duration - 0.3) / total);
    const holdT = hold * fit;
    const waveT = wave * fit;
    const fadeT = fade * fit;
    const k = Math.sqrt(fx.intensity);
    const gain = Math.min(1.6, k);
    const sx = width / 0.9;
    const sy = depth / 0.91;
    const kw = 1.8 / n;
    const uxStrike = -0.9 + (idx + 0.5) * kw;
    const xStrike = uxStrike * sx;
    const yStrike = 0.06 * sy;
    const sheen = fx.rand.range(-0.34, 0.34);
    const grain = fx.rand.next();
    const spin = fx.rand.angle();
    const closeStart = holdT + waveT + fadeT + 0.02;
    const closeSpan = 0.16;
    const close = (u: number) => 1 - ease.inOut(Math.max(0, Math.min(1, (u * duration - closeStart) / closeSpan)));
    const span: [(u: number) => number, (u: number) => number] = [(u) => sx * close(u), (u) => sy * close(u)];
    const cuts = {
      keys: n, strike: idx + 0.5, hold: holdT, wave: waveT, fade: fadeT, far, sharps, gain, sheen, grain,
    };
    fx.shape(pianoKeyWave, {
      name: 'keyboard', size: span, color: 'core', color2: 'secondary', color3: 'accent',
      p: { ...cuts, mode: 0 },
    });
    fx.shape(pianoKeyWave, {
      name: 'keyLights', size: span, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.7,
      p: { ...cuts, mode: 1 },
    });
    fx.shape(pianoKeyWave, {
      name: 'wave', size: span, color: 'accent', color2: 'core', color3: 'primary', glow: 0.85,
      p: { ...cuts, mode: 2 },
    });
    const flashSize = flash * k;
    fx.shape(burst, {
      name: 'flash', at: 0, dur: 0.26, pos: [xStrike, yStrike], rot: spin,
      size: keys([0, flashSize * 0.55], [0.16, flashSize], [1, 0]),
      color: 'primary', color2: 'core', p: { spikes: 5, sharp: 2.5, inner: 0.22, jitter: 0.14 }, glow: 0.85,
    });
    const pitch = 1.1 * 2 ** ((idx - (n - 1) / 2) / 7);
    fx.sprites({
      name: 'sparks', at: 0, from: { shape: 'point', at: [xStrike, yStrike] },
      count: Math.round(sparks * fx.intensity), sprite: 'spark',
      dir: Math.PI / 2, spread: 2.2, speed: [2.2, 4.4], drag: 3.8, gravity: 5.5,
      life: [0.24, 0.42], size: [0.045, 0.075], aspect: [2, 3.4], sizeOver: fall(0.35),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
    fx.sound('hit', { at: 0, pitch, volume: 0.32 });
  },
});
