import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tickDial, tickFlare, tickHand, tickWave } from '../../shapes/clock-tick-waves.ts';

type Params = 'ticks' | 'radius' | 'reach' | 'width' | 'wake' | 'span' | 'echoGap' | 'sparks' | 'weight';

const FIRST = 0.12;
const WAVE_LIFE = 0.76;
const ECHO_LIFE = 0.5;
const SNAP = 0.1;
const FLASH_LIFE = 0.24;
const PULSE_LIFE = 0.22;

function clockTickWaves(calm: boolean) {
  return function build(fx: Fx) {
    const { ticks, radius, reach, width, wake, span, echoGap, sparks, weight } = fx.p as Record<Params, number>;
    const n = Math.max(1, Math.round(ticks));
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const gap = n > 1 ? span / (n - 1) : 0;
    const tickAt = (i: number) => FIRST + i * gap;
    const stepAngle = TAU / 12;
    const startAngle = fx.rand.angle();
    const hourAngle = fx.rand.angle();
    const seedPhase = fx.rand.range(0, TAU);
    const dialHalf = radius / 0.93;
    const waveHalf = radius + reach * 1.12;
    const echoReach = reach * 0.68;
    const echoHalf = radius + echoReach * 1.1;
    const widthMain = width / waveHalf;
    const widthEcho = (width * 0.55) / echoHalf;
    const travel = (u: number) => (calm ? 0.25 + 0.55 * ease.smooth(u) : ease.outCubic(u));
    const litAt = (t: number) => {
      let lit = 0;
      for (let i = 0; i < n; i += 1) {
        const age = t - tickAt(i);
        if (age >= 0 && age < PULSE_LIFE) lit = Math.max(lit, (1 - age / PULSE_LIFE) ** 2);
      }
      return lit;
    };
    const advance = (t: number) => {
      let total = 0;
      for (let i = 0; i < n; i += 1) {
        const w = clamp01((t - (tickAt(i) - SNAP)) / SNAP);
        total += calm ? ease.smooth(w) : ease.outBack(w);
      }
      return total;
    };
    const reveal = (u: number) => ease.outCubic(clamp01(u / 0.07)) * ease.smooth(clamp01((1 - u) / 0.08));
    const waveAlpha = keys([0, 0], [0.07, 1], [0.5, 1], [0.94, 0]);
    const echoAlpha = keys([0, 0], [0.1, 0.95], [0.45, 0.85], [0.92, 0]);
    const flashAlpha = keys([0, 0], [0.12, 1], [0.4, 0.9], [1, 0]);
    const sparkCount = Math.max(1, Math.round(sparks * fx.intensity));
    const dialSize = (u: number) => dialHalf * k * reveal(u);
    const handAngle = (u: number) => startAngle + stepAngle * advance(u * dur);
    const hourHand = (u: number) => hourAngle + (stepAngle / 12) * advance(u * dur);
    const dialLit = (u: number) => litAt(u * dur) * (calm ? 0.5 : 1);
    // The clock stands upright on the floor in space, its bezel resting on the ground while the light rings spread
    // flat across the floor around it. Ground-space z is height, so the 2D projection keeps the same centre.
    const rimOuter = 0.86 + 0.068 * weight * 1.16;
    const stand = (u: number) => rimOuter * dialSize(u);
    const centreHeight = rimOuter * dialHalf * k;

    for (let i = 0; i < n; i += 1) {
      const at = tickAt(i);
      const turn = seedPhase + i * 0.82;
      fx.shape(tickWave, {
        name: 'waves', space: 'ground', at, dur: WAVE_LIFE, size: waveHalf * k,
        color: 'primary', color2: 'secondary', color3: 'core', alpha: waveAlpha, glow: 0.7,
        p: {
          radius: u => (radius + reach * travel(u)) / waveHalf,
          width: widthMain, wake, rays: 12,
          turn: u => turn + (calm ? 0 : 0.35 * u),
        },
      });
      fx.shape(tickWave, {
        name: 'echoes', space: 'ground', at: at + echoGap, dur: ECHO_LIFE, size: echoHalf * k,
        color: 'accent', color2: 'secondary', color3: 'primary', alpha: echoAlpha, glow: 0.45,
        p: {
          radius: u => (radius + echoReach * travel(u)) / echoHalf,
          width: widthEcho, wake: wake * 0.7, rays: 12,
          turn: u => -turn * 0.7 - 0.3 * u,
        },
      });
      fx.shape(tickFlare, {
        name: 'flash', space: 'ground', pos: [0, 0, centreHeight] as const, facing: 'upright', at, dur: FLASH_LIFE,
        size: u => radius * k * (calm ? 0.58 : 1) * (0.72 + 0.3 * ease.outCubic(u)),
        color: 'accent', color2: 'primary', color3: 'core', alpha: flashAlpha, glow: 0.85,
        p: { radius: 0.86, spikes: calm ? 6 : 8, inner: 0.2, turn: i * 0.7 + seedPhase },
      });
      fx.sprites({
        name: 'sparks', at, sprite: 'mote', count: sparkCount,
        from: { shape: 'ring', r: radius * 0.94 * k },
        flight: { from3d: { shape: 'sphere', at: [0, centreHeight, 0] as const, r: radius * 0.94 * k } },
        speed: [reach * 0.75 * k, reach * 1.7 * k], drag: 1.9, gravity: 0.9 * k,
        life: [0.28, 0.54], size: [radius * 0.06 * k, radius * 0.12 * k],
        sizeOver: u => 1 - 0.65 * u,
        alphaOver: keys([0, 1], [0.15, 1], [0.9, 0]),
        color: ['core', 'accent', 'secondary'], glow: 0.8,
      });
      fx.sound('tick', { at, pitch: i % 2 ? 1.16 : 1.0, volume: 0.25 });
    }

    fx.shape(tickDial, {
      name: 'dial', space: 'ground', facing: 'upright', pos: (u: number) => [0, 0, stand(u)] as const, dur, size: dialSize,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.25,
      p: { weight, lit: dialLit },
    });
    fx.shape(tickHand, {
      name: 'hand', space: 'ground', facing: 'upright', pos: (u: number) => [0, 0, stand(u)] as const, dur, size: dialSize,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.3,
      p: { angle: handAngle, hour: hourHand, weight, beat: dialLit },
    });
  };
}

export default defineEffect({
  id: 'light.clock-tick-waves',
  title: 'Clock tick light waves',
  category: 'light',
  use: 'Centre on a clock or timer so its dial flashes on every tick and each tick launches a separate expanding wave of light.',
  find: {
    en: ['clock ticks sending light waves', 'ticking dial sends out light waves', 'clock tick expansion waves', 'pulsing clock light rings', 'time tick shockwave'],
    zh: ['时钟滴答发出光波', '钟表滴答光波扩散', '时钟敲响光波', '滴答光波'],
  },
  events: ['attack.warning', 'ui.ready'],
  timing: 'once',
  duration: 2.4,
  extent: 2.55,
  extentMax: 3.25,
  kind: 'rings',
  objects: ['dial', 'hand'],
  elemental: true,
  params: {
    ticks: { default: 4, min: 3, max: 5, about: 'Number of ticks and separate light waves launched.' },
    radius: { default: 1, min: 0.78, max: 1.22, about: 'Radius of the clock dial in units.' },
    reach: { default: 1.35, min: 0.88, max: 1.78, about: 'Distance each light wave expands beyond the dial.' },
    width: { default: 0.075, min: 0.048, max: 0.115, about: 'Thickness of the leading wave crest in units.' },
    wake: { default: 0.18, min: 0.06, max: 0.36, about: 'Length of the glowing wake behind a wave crest, as a share of its radius.' },
    span: { default: 1.3, min: 0.82, max: 1.5, about: 'Seconds from the first tick to the last.' },
    echoGap: { default: 0.13, min: 0.07, max: 0.22, about: 'Delay in seconds before the smaller echo wave follows each tick.' },
    sparks: { default: 6, min: 2, max: 11, about: 'Light motes thrown out from the rim on each tick.' },
    weight: { default: 1, min: 0.78, max: 1.35, about: 'Thickness of the bezel, hour marks and hands.' },
  },
  variants: {
    midnight: { about: 'A slow deep-blue clock swings broad waves far out through the dark.',
      colors: ['#7f9bff', '#2f3b8f', '#d7ecff'], speed: 0.78,
      params: { reach: 1.62, width: 0.1, wake: 0.28, span: 1.42, echoGap: 0.18 } },
    alarm: { about: 'A bright amber dial ticks rapidly, firing short sharp waves and dense sparks.',
      colors: ['#ffb23c', '#c9481d', '#fff2b8'], speed: 1.25,
      params: { ticks: 5, span: 1.05, width: 0.055, wake: 0.14, echoGap: 0.08, sparks: 10 } },
    pocket: { about: 'A compact cyan pocket watch sends short, fine waves from a small face.',
      colors: ['#a9e2ff', '#2f6f99', '#f0fbff'], scale: 0.72,
      params: { radius: 1.16, reach: 0.92, width: 0.052, wake: 0.1, echoGap: 0.1, sparks: 3, weight: 0.82 } },
    glint: { about: 'A bright silver-white glint flashes at its head in quick, closely spaced ticks with the expanding waves switched off.',
      colors: ['#f6fbff', '#8fc4ff', '#ffffff'], speed: 1.65,
      params: { ticks: 5, span: 0.82, echoGap: 0.07, radius: 0.9, reach: 1.02, width: 0.05, wake: 0.08, sparks: 5, weight: 0.86 },
      parts: { waves: { off: true }, echoes: { off: true }, flash: { size: 1.35, glow: 1.6 }, dial: { glow: 1.15 } } },
    redRush: { about: 'A red dial ticks faster and sends quick red waves with pale hot crests and deep red wakes.',
      colors: [{ at: 0, color: '#fff0c0' }, { at: 0.22, color: '#ff6a3a' }, { at: 0.5, color: '#f0221c' }, { at: 1, color: '#8a0a0a' }],
      speed: 1.5, glow: 1.08,
      params: { ticks: 5, span: 0.82, echoGap: 0.07, radius: 1.02, reach: 1.52, width: 0.09, wake: 0.24, sparks: 9 } },
    pausedGrey: { about: 'A grey match clock freezes almost solid, its dial drained to monochrome with no waves, flashes or sparks.',
      colors: ['#9aa2ac', '#5f6772', '#d5dbe1'], saturation: 0, speed: 0.1, glow: 0.55, brightness: 0.9,
      params: { ticks: 3, radius: 1.06, reach: 1.05, width: 0.06, wake: 0.06, span: 1.5, echoGap: 0.22, sparks: 2, weight: 1.24 },
      parts: { waves: { off: true }, echoes: { off: true }, flash: { off: true }, sparks: { off: true } } },
  },
  build: clockTickWaves(false),
  reduced: clockTickWaves(true),
});
