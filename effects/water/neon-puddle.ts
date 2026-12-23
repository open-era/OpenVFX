import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { streetPool, wetLetters } from '../../shapes/neon-puddle.ts';

// Seven perimeter and cross strokes, followed by the six spokes from the centre.
const tubes: Record<string, number> = {
  A: 119, B: 127, C: 57, D: 15 + 2304, E: 121, F: 113, G: 125,
  H: 118, I: 9 + 2304, J: 30, K: 48 + 512 + 4096, L: 56, M: 54 + 128 + 512,
  N: 54 + 128 + 4096, O: 63, P: 115, Q: 63 + 4096, R: 115 + 4096, S: 109,
  T: 1 + 2304, U: 62, V: 8192, W: 54 + 1024 + 4096,
  X: 128 + 512 + 1024 + 4096, Y: 128 + 512 + 2048, Z: 9 + 512 + 1024,
  '0': 63, '1': 6, '2': 91, '3': 79, '4': 102, '5': 109, '6': 125, '7': 7, '8': 127, '9': 111,
  '-': 64, '+': 64 + 2304, ' ': 0,
};

function reflect(fx: Fx, calm: boolean) {
  const p = fx.p;
  const r = p.radius! * Math.sqrt(fx.intensity);
  const sign = Array.from((fx.label || 'OPEN').trim().toUpperCase() || 'OPEN').slice(0, 8);
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0] = sign.map(ch => tubes[ch] ?? 0);
  const common = {
    space: 'ground' as const, size: [r, r * p.depth!] as const,
    close: { size: keys([0, 1], [0.25, 0.84], [0.7, 0], [1, 0]) },
  };
  const motion = calm ? 0.16 : 1;
  const phase = (u: number) => u * (calm ? 1 : 2);
  const pool = { phase, rough: p.roughness!, motion, drift: fx.rand.range(-0.12, 0.12) };
  fx.shape(streetPool, {
    ...common, name: 'puddle', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: pool,
  });
  fx.shape(wetLetters, {
    ...common, name: 'letters', color: 'accent', color2: 'core', color3: 'primary', glow: 0.35,
    p: { a, b, c, d, e, f, g, h, count: sign.length, phase, bend: p.bend! * motion,
      weight: p.tube!, height: p.height!, frequency: p.frequency! },
  });
  // Keep characters outside the tube alphabet in the host font, in sign order.
  sign.forEach((ch, i) => {
    if (tubes[ch] !== undefined) return;
    const pitch = Math.min(0.334, 1.34 / sign.length);
    const x = (i + 0.5 - sign.length / 2) * pitch;
    fx.text({
      name: 'letters', text: ch, space: 'ground', color: 'accent', close: common.close,
      size: r * Math.min(pitch * 0.7, p.depth! * p.height! * 0.44),
      pos: u => [r * x, r * p.depth! * 0.04 * motion * p.bend! * Math.sin(phase(u) * Math.PI * 2 + i)],
      rot: u => Math.PI + 0.08 * motion * p.bend! * Math.sin(phase(u) * Math.PI * 2 + i),
    });
  });
  fx.shape(streetPool, {
    ...common, name: 'ripples', color: 'primary', color2: 'core', glow: 0.18,
    p: { ...pool, rings: 1, radius: p.ripple! * (calm ? 0.62 : 1) },
  });
  fx.sound('rain', { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'water.neon-puddle',
  title: 'Neon sign in a puddle',
  category: 'water',
  use: 'Place on wet pavement to reflect a wavering OPEN sign or up to eight Latin letters or digits supplied as text.',
  find: {
    en: ['rippling neon text in puddle', 'upside down text in puddle', 'wet street sign reflection', 'neon letters on water'],
    zh: ['水洼里荡漾的霓虹字', '积水中的倒字', '雨夜招牌倒影', '水面霓虹灯'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 4, release: 0.65, attack: 0.22,
  kind: 'reflect', objects: [], needs: ['text'], elemental: true,
  extent: 3.2, extentMax: 4.2,
  params: {
    radius: { default: 3.2, min: 2.5, max: 4.2, about: 'Half width of the patch of wet ground.' },
    depth: { default: 0.56, min: 0.4, max: 0.76, about: 'Front to back reach relative to the width.' },
    roughness: { default: 1, min: 0.25, max: 1.45, about: 'How unevenly the shore follows the paving.' },
    bend: { default: 0.83, min: 0.08, max: 1.38, about: 'Sideways displacement of reflected strokes at wave crests.' },
    height: { default: 1.1, min: 0.8, max: 1.32, about: 'Vertical stretch of the reflected sign.' },
    tube: { default: 1, min: 0.74, max: 1.31, about: 'Thickness of the neon tubing.' },
    frequency: { default: 1, min: 0.52, max: 1.55, about: 'Number of wave crests crossing the letters.' },
    ripple: { default: 0.33, min: 0.2, max: 0.49, about: 'Reach of the paired rings from each raindrop.' },
  },
  variants: {
    upsideDown: { about: 'A tall upside-down inscription in nearly still water for a readable reflection.',
      params: { bend: 0.1, height: 1.3, depth: 0.68, ripple: 0.21, roughness: 0.42 }, speed: 0.6 },
    downpour: { about: 'Fast broad rings break a pink shop sign across a shallow roadside puddle.',
      colors: ['#50ceff', '#251976', '#ff3087'], params: { ripple: 0.49, bend: 1.28, depth: 0.45, frequency: 1.34 }, speed: 1.45 },
    amber: { about: 'Heavy amber tubes glow in a small sheltered pool with no fresh raindrops.',
      colors: ['#ff9646', '#702457', '#ffca38'], params: { radius: 2.65, tube: 1.26, frequency: 0.56 }, parts: { ripples: { off: true } } },
    swirl: { about: 'The reflected digits and ripples turn together across the puddle like a slow eddy.',
      spin: 1.25, params: { bend: 1, frequency: 1.24, ripple: 0.46 } },
    polishedWood: { about: 'Orange tube digits mirror clearly on a dark polished wood surface with no raindrop rings.',
      colors: { primary: '#b46628', secondary: '#422616', accent: '#ff8a1a', core: '#ffe8b8' },
      speed: 0.5, params: { bend: 0.12, frequency: 0.55, height: 1.28, depth: 0.68, roughness: 0.25, tube: 1.18, ripple: 0.21 },
      parts: { ripples: { off: true } } },
    circuitWindows: { about: 'Crisp thick circuit lettering lit in warm and cool panes like glowing window cells, with no puddle or raindrop rings.',
      colors: { primary: '#2b7bff', secondary: '#101a44', accent: '#ff9d2e', core: '#ffd97a' },
      speed: 0.3, glow: 1.2,
      params: { bend: 1.24, height: 1.32, tube: 1.31, frequency: 1.55, depth: 0.74, radius: 2.9 },
      parts: { puddle: { off: true }, ripples: { off: true }, letters: { size: 1.04, glow: 1.2 } } },
  },
  build(fx) { reflect(fx, false); },
  reduced(fx) { reflect(fx, true); },
});
