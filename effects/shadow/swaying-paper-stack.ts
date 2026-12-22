import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { swayingLeaf } from '../../shapes/swaying-paper-stack.ts';

function sway(fx: Fx, calm: boolean) {
  const { count, height, breadth, swing, curl, lag, shadow, fold } = fx.p as Record<'count' | 'height' | 'breadth' | 'swing' | 'curl' | 'lag' | 'shadow' | 'fold', number>;
  const n = Math.round(count);
  const stackHeight = height*Math.min(1, (n-1)/5);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(-0.6, 0.6);
  const motion = calm ? 0.14 : 1;
  const close = { size: (u: number) => 1 - ease.inOut(Math.min(1, u / 0.86)) };
  const size: [number, number] = [2.18*k, 1.64*k];
  const common = { size, close, dur: fx.duration, glow: 0, alpha: 1 };
  const wind = (u: number, h: number) => TAU*u + phase - lag*h;
  const lean = (u: number, h: number) => motion*swing*(0.09 + 0.91*h)*Math.sin(wind(u,h));

  // A grazing light projects the top edge farther across the desk as the pile leans.
  fx.shape(swayingLeaf, {
    ...common, name: 'castShadow', color: fx.recoloured('castShadow') ? 'primary' : 'dark', color2: 'secondary',
    p: { shade: 1, breadth, fold, level: -stackHeight/2 - 1.8*shadow,
      shift: u => shadow*3.3 + 0.45*lean(u,1), tilt: u => 0.05*lean(u,1) },
  });

  for (let i = 0; i < n; i++) {
    const h = i/(n-1);
    const top = i === n-1;
    const offset = fx.rand.range(-0.065, 0.065);
    const angle = fx.rand.range(-0.032, 0.032);
    const level = stackHeight*(h-0.5);
    const shift = (u: number) => offset + lean(u,h);
    const tilt = (u: number) => angle - 0.22*lean(u,h);
    const bow = (u: number) => curl*(0.2 + 0.8*h)*(0.48 + motion*0.52*Math.sin(wind(u,h)*2 + h));
    const leaf = { breadth, tilt, bow, fold: top ? fold : fold*0.25 };
    // Each lifted edge draws its own narrow moving line across the page below it.
    if (i > 0) fx.shape(swayingLeaf, {
      ...common, name: 'slivers', color: fx.recoloured('slivers') ? 'primary' : 'dark', color2: 'secondary',
      p: { ...leaf, shade: 2 + shadow, shift: u => shift(u) + shadow*0.42, level: level - shadow*0.56 },
    });
    const name = top ? 'letter' : 'pages';
    const tint = fx.recoloured(name);
    fx.shape(swayingLeaf, {
      ...common, name,
      color: tint ? (top || i%2 === 0 ? 'primary' : 'accent') : 'core',
      color2: top || i%2 === 0 ? 'accent' : 'primary', color3: top && !tint ? 'primary' : 'secondary',
      p: { ...leaf, shift, level, face: top ? 1 : 0 },
    });
  }
  fx.sound('whoosh', { volume: 0.14, pitch: 1.35 });
}

export default defineEffect({
  id: 'shadow.swaying-paper-stack',
  title: 'Swaying paper stack with thin shadows',
  category: 'shadow',
  use: 'Place at the centre of a pile of letters on a draughty desk to let the sheets sway and cast fine sliding shadows.',
  find: {
    en: ['swaying paper stack thin shadows', 'wobbling pile of documents', 'fluttering letter edges', 'desk paperwork in a breeze'],
    zh: ['摇晃的纸堆', '纸张边缘细影', '风吹文件堆', '信纸摇曳投影'],
  },
  events: ['item.drop'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 2.18, extentMax: 2.18,
  kind: 'shadow', objects: ['pages', 'letter'],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of individually moving sheets.' },
    height: { default: 0.82, min: 0.48, max: 1.12, about: 'Height of a full stack, scaled down for fewer than six sheets.' },
    breadth: { default: 1, min: 0.72, max: 1.1, about: 'Width of the paper relative to standard stationery.' },
    swing: { default: 0.34, min: 0.1, max: 0.49, about: 'Sideways travel of the free top sheet in each direction.' },
    curl: { default: 0.085, min: 0.018, max: 0.14, about: 'Lift of the corners as the breeze bends each page.' },
    lag: { default: 0.92, min: 0.16, max: 1.95, about: 'How far the top sheet trails the base in radians.' },
    shadow: { default: 0.075, min: 0.034, max: 0.12, about: 'Reach of each thin shadow and the larger cast on the desk.' },
    fold: { default: 0.43, min: 0.21, max: 0.64, about: 'Depth of the folded corner on the letter.' },
  },
  variants: {
    invoices: { about: 'A high, narrow stack of blue invoices rocks slowly in a quiet office.',
      colors: ['#e6f5ff', '#30508a', '#6ca6d9'], speed: 0.75, params: { count: 8, height: 1.1, breadth: 0.8, swing: 0.18 } },
    looseNotes: { about: 'Three loose notes catch a lively gust and curl high above the desk.',
      speed: 1.36, params: { count: 3, height: 0.52, swing: 0.48, curl: 0.14, lag: 1.6, shadow: 0.11 } },
    parchment: { about: 'Wide, warm parchment leaves with a deep folded corner drift in unison.',
      colors: ['#ffe9bd', '#804330', '#d8934f'], params: { breadth: 1.1, height: 0.6, fold: 0.63, lag: 0.21, count: 4 } },
    cairn: { about: 'A balanced stack of grey stones rocks gently back and forth in a light breeze.',
      colors: ['#c9c1b4', '#4a453e', '#8c8274'], speed: 0.68,
      params: { count: 5, height: 0.92, breadth: 0.9, swing: 0.2, curl: 0.02, lag: 1.8, shadow: 0.12, fold: 0.21 },
      parts: { letter: { off: true } } },
    lamplit: { about: 'Warm lamplight throws long slender pen shadows across a tall stack of paper.',
      colors: ['#ffe4a3', '#3d2a1e', '#f4b95a'], speed: 0.84,
      params: { count: 8, height: 0.88, breadth: 1.06, swing: 0.3, curl: 0.055, lag: 1.15, shadow: 0.11 },
      parts: { castShadow: { colors: { primary: '#35210f' } }, slivers: { colors: { primary: '#5c3a1c' } } } },
  },
  build(fx) { sway(fx, false); },
  reduced(fx) { sway(fx, true); },
});
