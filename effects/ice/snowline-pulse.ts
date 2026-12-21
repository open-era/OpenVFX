import { defineEffect, keys } from '../../core/index.ts';
import { iceRosette, powderBank } from '../../shapes/snowline-pulse.ts';

export default defineEffect({
  id: 'ice.snowline-pulse',
  title: 'Pulsing snow line light',
  category: 'ice',
  use: 'Mark a route or objective by playing a luminous pulse along a ridge of snow centred on the marker.',
  find: {
    en: ['pulsing snow line light', 'glowing snow boundary', 'frost trail pulse', 'snowbank beacon'],
    zh: ['雪线脉冲光', '发光雪线', '冰雪路径提示', '雪地光带'],
  },
  events: ['achievement'],
  timing: 'once', duration: 2.4,
  extent: 2.95, extentMax: 3.95,
  kind: 'pathpulse', objects: ['snowbank'],
  params: {
    span: { default: 2.55, min: 1.5, max: 3.5, about: 'Distance from the middle of the line to either end.' },
    depth: { default: 0.62, min: 0.38, max: 0.95, about: 'Depth of the snow shelf beneath the light.' },
    roughness: { default: 1, min: 0.25, max: 1.45, about: 'Height of the scallops on the snowy crest.' },
    width: { default: 0.12, min: 0.065, max: 0.19, about: 'Thickness of the illuminated seam.' },
    beats: { default: 3, min: 1, max: 4, about: 'Number of light pulses during the cue.' },
    wave: { default: 0.036, min: 0, max: 0.46, about: 'Wave amplitude above the snow, 0 for a straight line.' },
    crystals: { default: 5, min: 2, max: 8, about: 'Number of branching ice crystals catching the pulse.' },
    radius: { default: 0.31, min: 0.18, max: 0.39, about: 'Radius of a lit snow crystal.' },
    thaw: { default: 0, min: 0, max: 1, about: 'Depth of the melt channel behind the moving light, 0 for intact snow.' },
  },
  variants: {
    soundWaves: { about: 'Two crossing sound waves ripple over snow for an audio cue.',
      params: { wave: 0.4, width: 0.082, beats: 4, crystals: 3, depth: 0.48 },
      colors: ['#59d6ff', '#3353ad', '#e095ff', '#efffff'] },
    meltLine: { about: 'A narrow warm light melts a wet groove from left to right through the snow.',
      params: { thaw: 1, width: 0.08, depth: 0.85, wave: 0, beats: 1, crystals: 4 },
      parts: { seam: { colors: ['#ff994b', '#ffecad'] }, echo: { off: true }, radiance: { off: true } }, speed: 0.8 },
    frozenSawdust: { about: 'A blue-white pulse runs through a bed of frozen sawdust as fine golden grains catch the light.',
      params: { span: 2.35, depth: 0.85, roughness: 1.3, width: 0.13, beats: 1, wave: 0, thaw: 0.88, crystals: 7, radius: 0.19 },
      colors: ['#c4813f', '#61402a', '#e9ac61', '#fff1d9'], density: 2,
      parts: { crystals: { colors: ['#daffff', '#78cdff'], size: 1.12 }, radiance: { off: true },
        echo: { colors: ['#237aca', '#39c6ff'] }, seam: { colors: ['#42c4ff', '#efffff'] }, powder: { size: 1.65 } } },
    moonlitSnow: { about: 'A band of silver moonlight sweeps across wet snow, leaving a dark glossy groove.',
      params: { span: 2.85, depth: 0.88, roughness: 0.62, width: 0.14, beats: 1, wave: 0.015, thaw: 0.74 },
      colors: ['#879bb9', '#304668', '#b8cbe3', '#d5e2f3'], speed: 0.7, glow: 0.42,
      parts: { crystals: { off: true }, radiance: { off: true }, powder: { off: true },
        echo: { size: 1.45, colors: ['#546a8c', '#b3c8e1', '#546a8c'] },
        seam: { size: 0.55, colors: ['#8da3c3', '#f1f7ff', '#8da3c3'] } } },
    frostSignal: { about: 'A short, thick signal pulses once between two large crystals.',
      params: { span: 1.5, width: 0.18, depth: 0.44, beats: 1, crystals: 2, radius: 0.31 }, speed: 1.45 },
    buriedBlueGlow: { about: 'A deep snow mound glows blue from a light buried inside it, swelling in one slow pulse.',
      params: { span: 2.55, depth: 0.95, roughness: 1.2, width: 0.19, beats: 1, wave: 0, crystals: 3, radius: 0.22, thaw: 0 },
      colors: ['#2b86ff', '#1452c4', '#78c8ff', '#b8e4ff'],
      glow: 1.35, density: 0.85, speed: 0.8,
      parts: { radiance: { off: true }, seam: { size: 2.2, opacity: 0.5, colors: ['#1a63d8', '#a8dcff'] },
        echo: { size: 2.8, opacity: 0.65, colors: ['#0f3f96', '#5db2ff'] },
        crystals: { size: 1, opacity: 0.85, colors: ['#6fc0ff', '#d6f2ff'] },
        powder: { size: 1.25, colors: ['#2b86ff', '#9fdcff', '#d6f2ff'] } } },
  },
  build(fx) {
    const { span, depth, roughness, width, beats, wave, crystals, radius, thaw } = fx.p as
      Record<'span' | 'depth' | 'roughness' | 'width' | 'beats' | 'wave' | 'crystals' | 'radius' | 'thaw', number>;
    const phase = fx.rand.range(0, 1);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const tau = 2 * Math.PI;
    const open = keys([0, 0], [0.075, 1], [0.79, 1], [0.94, 0]);
    const front = keys([0, -1.1], [0.1, -1], [0.76, 1.14]);
    const pulse = (u: number) => calm ? 0.52 : (0.5 - 0.5 * Math.cos(tau * beats * u)) ** 2;
    const swell = (u: number) => open(u) * (0.42 + 1.6 * pulse(u));
    const crest = (s: number, u: number) => wave * Math.sin(Math.PI * s) *
      (1.38 + Math.sin(tau * (3.5 * s - (calm ? 0 : 2 * u) + phase)));
    // The lip lights up from within on the ground; the pulse never displaces the bank itself.
    fx.shape(powderBank, {
      name: 'snowbank', space: 'ground', pos: [0, 0, 0.04], size: [1.12 * span, u => 1.18 * depth * open(u)],
      color: 'core', color2: 'primary', color3: 'secondary',
      p: { phase, roughness, thaw, front, light: pulse },
    });
    const ribbonTime = 0.94;
    const taper = (s: number) => Math.sin(Math.PI * s) ** 0.38;
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'radiance', space: 'ground', segments: 48, dur: ribbonTime * fx.duration,
        path: (s, u) => [
          (s * 2 - 1) * span,
          crest(s, u * ribbonTime) + side * depth * (0.27 + 0.83 * pulse(u * ribbonTime)) * taper(s),
          0.08 + 0.16 * pulse(u * ribbonTime) * taper(s),
        ],
        width: u => width * k * open(u * ribbonTime) * (0.23 + 0.6 * pulse(u * ribbonTime)), taper,
        color: ['secondary', 'accent', 'primary', 'accent', 'secondary'], glow: 0.6,
      });
      const echo = side < 0;
      fx.ribbon({ name: echo ? 'echo' : 'seam', space: 'ground', segments: 80, dur: ribbonTime * fx.duration,
        path: (s, u) => [
          (s * 2 - 1) * span,
          side * crest(s, u * ribbonTime) + (echo ? 2.65 * wave : 0),
          echo ? 0.10 + 0.14 * Math.sin(Math.PI * s) : 0.12 + 0.09 * pulse(u * ribbonTime) * taper(s),
        ],
        tail: u => thaw * Math.max(0, Math.min(1, (front(u * ribbonTime) + 0.88) / 2)),
        head: u => 1 - thaw * Math.max(0, (0.91 - front(u * ribbonTime)) / 2),
        width: u => width * k * (echo ? 1.95 : 1) * swell(u * ribbonTime), taper,
        color: echo ? ['secondary', 'accent', 'secondary'] : ['primary', 'core', 'primary'],
        glow: echo ? 0.38 : 0.9,
      });
    }
    const count = Math.round(crystals);
    for (let i = 0; i < count; i++) {
      const x = 2 * ((i + fx.rand.range(0.35, 0.65)) / count) - 1;
      const y = (depth * 0.6 + radius * fx.rand.range(1.18, 2.1)) * (i % 3 === 1 ? -1 : 1);
      const z = fx.rand.range(0.18, 0.42);
      const r = radius * k * fx.rand.range(0.85, 1.18);
      const a = fx.rand.range(-0.45, 0.45);
      fx.shape(iceRosette, { name: 'crystals', space: 'ground', facing: 'upright', pos: [x * span, y, z], rot: a,
        size: u => r * open(u) * (0.65 + 0.58 * pulse(u - 0.07 * Math.abs(x))) *
          (1 - thaw * Math.min(1, Math.max(0, (front(u) - x) * 4))),
        color: 'core', color2: 'accent', glow: 0.34,
      });
    }
    fx.sprites({ name: 'powder', space: 'ground', sprite: 'mote', count: count * 7 * fx.intensity,
      at: 0.07, emit: 1.46, life: [0.35, 0.66],
      from: { shape: 'line', from: [-0.88 * span, depth * 0.48], to: [0.88 * span, depth * 0.48] },
      depthOffset: (p) => 0.06 + (0.65 + 0.85 * p.r[3]) * Math.sin(Math.PI * Math.min(1, p.u)) * (calm ? 0.45 : 0.95),
      dir: Math.PI / 2, spread: 1.1, speed: calm ? 0.5 : [0.9, 2.7], gravity: 5.5,
      size: [radius * 0.18, radius * 0.35], sizeOver: keys([0, 0], [0.22, 1], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.48,
    });
    fx.sound('chime', { at: 0.12, pitch: 0.94 + beats * 0.06, volume: 0.45 });
  },
});
