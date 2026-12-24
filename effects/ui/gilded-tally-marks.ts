import { clamp01, defineEffect, ease, fall, type Fx } from '../../core/index.ts';
import { gildedStroke, tallyPaper } from '../../shapes/ui-gilded-tally-marks.ts';

type Param = 'spacing' | 'height' | 'weight' | 'cascade' | 'flicker' | 'ruling' | 'flecks' | 'lean' | 'paperTone';

function gild(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const width = 3.06 * p.spacing + 0.28;
  const height = 1.27 * p.height + 0.3;
  const size = (u: number) => k * ease.outCubic(clamp01(u / 0.13)) * ease.smooth(clamp01((0.95 - u) / 0.21));
  fx.shape(tallyPaper, {
    name: 'paper', dur: fx.duration, size: [u => width * size(u), u => height * size(u)],
    pos: [0, 0, 0], facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ruling: p.ruling, shade: fx.recoloured('paper') ? Math.sqrt(p.paperTone) : p.paperTone },
  });

  // The whole count is present first. Each stroke catches the light from its own starting tip.
  for (let i = 0; i < 5; i++) {
    const slash = i === 4;
    const name = slash ? 'strike' : 'tallies';
    const x = slash ? 0 : (i - 1.5) * p.spacing;
    // Each stroke stands a little proud of the sheet, the crossing slash nearest the viewer.
    const lift = slash ? 0.27 : 0.06 + i * 0.045;
    const dx = slash ? 2.13 * p.spacing : -p.lean + fx.rand.range(-0.033, 0.033);
    const dy = p.height * (slash ? 0.69 : -fx.rand.range(0.91, 1.04));
    const span = Math.max(Math.abs(dx), Math.abs(dy)) + 0.39;
    const phase = fx.rand.range(0, 6.28);
    const start = 0.17 + (calm ? 0.5 : i / 4) * p.cascade;
    const sweep = (u: number) => 1.32 * ease.smooth(clamp01((u - start) / 0.26)) - 0.16;
    fx.shape(gildedStroke, {
      name, dur: fx.duration, pos: u => [x * size(u), 0, lift * size(u)], facing: 'upright', size: u => span * size(u),
      color: slash || (fx.look.solid > 0 && !fx.recoloured(name)) ? 'accent' : 'primary',
      color2: 'gold', color3: 'core', glow: 0.34,
      p: {
        dx: dx / span, dy: dy / span, pen: p.weight * (slash ? 1.13 : 1) / span,
        bend: fx.rand.range(-0.035, 0.035) / span, sweep,
        shine: calm ? 1 : u => 1 - p.flicker * Math.pow(0.5 + 0.5 * Math.sin(30 * u + phase + Math.sin(11 * u)), 3),
      },
    });
    const at = (start + 0.19) * fx.duration;
    if (!calm) {
      fx.sprites({
        name: 'glints', sprite: 'flare', at, from: { shape: 'point', at: [(x + 0.72 * dx) * k, 0.72 * dy * k] },
        count: p.flecks * fx.intensity, speed: [0.5 * k, 1.95 * k], drag: 2.8, life: [0.19, 0.38],
        size: [0.055 * k, 0.115 * k], sizeOver: fall(0.21), color: ['core', 'gold', 'accent'], glow: 0.9,
        depthOffset: q => lift + (q.r[3] - 0.5) * 0.55 * q.u,
      });
    }
  }
  fx.sound('sweep', { at: 0.17 * fx.duration, volume: 0.29 });
  fx.sound('coin', { at: (0.36 + p.cascade) * fx.duration, volume: 0.48 });
}

export default defineEffect({
  id: 'ui.gilded-tally-marks',
  title: 'Glowing tally marks turning gold',
  category: 'ui',
  use: 'Center on a completed streak to turn four glowing strokes and their crossing slash into gold.',
  find: {
    en: ['glowing tally marks turning gold', 'gilded count', 'five stroke streak reward', 'golden score slip'],
    zh: ['发光计数划痕变金色', '五划计数', '连击奖励', '金色计分纸条'],
  },
  events: ['score.gain', 'combo'],
  timing: 'once', duration: 2, extent: 1.78, extentMax: 2.17,
  kind: 'hud', objects: ['paper'],
  params: {
    spacing: { default: 0.46, min: 0.37, max: 0.58, about: 'Distance between tally strokes on the slip.' },
    height: { default: 0.77, min: 0.54, max: 1.02, about: 'Half the height of the upright brush strokes.' },
    weight: { default: 0.086, min: 0.057, max: 0.118, about: 'Half the width of the brush nib.' },
    cascade: { default: 0.26, min: 0.08, max: 0.34, about: 'Fraction of the play between the first and last gilding sweeps.' },
    flicker: { default: 0.14, min: 0, max: 0.86, about: 'Depth of the individual light dips, 0 for steady strokes.' },
    paperTone: { default: 0.34, min: 0.18, max: 1, about: 'Brightness of the paper beneath the luminous strokes.' },
    ruling: { default: 0.48, min: 0, max: 1, about: 'Strength of the ruled lines, 0 for plain paper.' },
    flecks: { default: 4, min: 1, max: 9, about: 'Glints shed as each stroke turns gold.' },
    lean: { default: 0.065, min: -0.1, max: 0.15, about: 'Sideways bias of the upright strokes at each tip.' },
  },
  variants: {
    onPaper: {
      about: 'Luminous blue tallies turn amber on a folded sheet of cream notebook paper.',
      colors: { primary: '#006cca', accent: '#214fb0', gold: '#ce6009' },
      parts: { paper: { colors: { secondary: '#ffefc3', primary: '#755133', accent: '#bf4c45' } } },
      params: { ruling: 1, paperTone: 1, weight: 0.105, lean: -0.075, spacing: 0.51 },
    },
    flickering: {
      about: 'Violet tallies flicker independently over the scene before settling into electric blue.',
      colors: { primary: '#d879ff', secondary: '#5d32bd', accent: '#39ecff', gold: '#39acff', core: '#fefaff' },
      parts: { paper: { off: true } }, params: { flicker: 0.86, cascade: 0.34, height: 0.94, flecks: 2 },
    },
    quickBonus: {
      about: 'A compact, heavy count flashes from cherry to lemon for a quick bonus.',
      colors: { primary: '#ff4264', secondary: '#481934', accent: '#ffe260' }, speed: 1.42,
      params: { height: 0.54, weight: 0.115, cascade: 0.08, flecks: 8, ruling: 0 },
    },
    preserveJar: {
      about: 'Luminous honey-amber tallies glow in space with the paper slip hidden, for tallying preserves on a jar.',
      colors: { primary: '#f59324', secondary: '#8a2b46', accent: '#d94352', gold: '#f7c93c', core: '#fff2c8' },
      parts: { paper: { off: true } }, speed: 0.9, glow: 1.3, scale: 1.08,
      params: { height: 1.0, weight: 0.112, spacing: 0.52, cascade: 0.18, flicker: 0.26, flecks: 6 },
    },
  },
  build(fx) { gild(fx, false); },
  reduced(fx) { gild(fx, true); },
});
