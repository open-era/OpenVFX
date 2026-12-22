import { defineEffect } from '../../core/index.ts';
import { stripPeel } from '../../shapes/strip-peel.ts';

const duration = 2.4;

function peel(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { count, breadth, length, radius, pace, tilt, pattern, gloss } = fx.p as Record<'count' | 'breadth' | 'length' | 'radius' | 'pace' | 'tilt' | 'pattern' | 'gloss', number>;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const unit = 2.15 * k * (n === 1 ? 1 : n === 2 ? 0.87 : 0.74);
  const rise = (x: number) => {
    const v = Math.max(0, Math.min(1, x));
    return v * v * (3 - 2 * v);
  };
  const stagger = (n - 1) * 0.105;
  for (let i = 0; i < n; i++) {
    const offset = (i - (n - 1) / 2) * (breadth + radius * 1.32 + 0.045);
    const phase = i * 2.4;
    const start = i * 0.105;
    const dur = duration - stagger;
    const advance = (u: number) => {
      const t = Math.pow(rise((u - 0.025) / 0.84), pace);
      return calm ? 0.38 + 0.19 * t : t;
    };
    const frame = 1 + Math.abs(offset);
    const size = (u: number) => {
      const time = u * duration;
      return unit * frame * rise(time / 0.28) * (1 - rise((time - 1.85) / 0.48));
    };
    const layer = { dur: duration, size, rot: tilt, glow: 0, space: 'ground' as const };
    const p = {
      advance: (u: number) => advance((u * duration - start) / dur),
      breadth, reach: length, radius, pattern, gloss, frame, offset,
      ripple: (u: number) => (calm ? 0 : 0.035 * Math.sin(phase + u * 16) * Math.sin(u * Math.PI)),
    };
    fx.shape(stripPeel, { ...layer, name: 'film', pos: [0, 0, 0], color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, pass: 0 } });
    fx.shape(stripPeel, { ...layer, name: 'curl', pos: [0, 0, 0.04], color: 'accent', color2: 'secondary', color3: 'primary', p: { ...p, pass: 1 } });
    fx.shape(stripPeel, { ...layer, name: 'selvage', pos: [0, 0, 0.06], color: 'core', color2: 'primary', color3: 'accent', p: { ...p, pass: 2 } });
  }
  fx.sound('whoosh', { at: 0.21 });
}

export default defineEffect({
  id: 'ambient.plastic-strip-peel',
  title: 'Peeling plastic strip',
  category: 'ambient',
  use: 'Place over a sealed surface to lift the right edge of its protective film and roll it back to the left.',
  find: {
    en: ['peeling plastic strip curling', 'protective film rolling back', 'peel off clear tape', 'curling adhesive backing'],
    zh: ['塑料条卷曲剥离', '撕保护膜', '胶带卷起', '揭开透明薄膜'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.15, extentMax: 2.85,
  kind: 'peel', objects: [],
  params: {
    count: { default: 1, min: 1, max: 3, about: 'Number of parallel strips lifting in sequence.' },
    breadth: { default: 0.3, min: 0.18, max: 0.43, about: 'Width of each flat strip across the surface.' },
    length: { default: 0.69, min: 0.45, max: 0.77, about: 'Half the length of film stuck to the surface.' },
    radius: { default: 0.235, min: 0.15, max: 0.29, about: 'Radius of the lifted loop as the material winds up.' },
    pace: { default: 1, min: 0.55, max: 1.8, about: 'Higher values hold the edge down longer before the pull.' },
    tilt: { default: 0.18, min: -1.57, max: 1.57, about: 'Angle of the attached strip in radians.' },
    pattern: { default: 0, min: 0, max: 1, about: 'Amount of repeating diamond print, 0 for plain film.' },
    gloss: { default: 0.85, min: 0.15, max: 1, about: 'Strength of the specular streak across the bend.' },
  },
  variants: {
    wallpaper: {
      about: 'Three strips of faded floral wallpaper peel down gently at different times.',
      colors: ['#edc897', '#864835', '#6b9d84', '#ffefd0'], speed: 0.55,
      params: { count: 3, tilt: 1.57, breadth: 0.39, radius: 0.17, pattern: 1, gloss: 0.16, pace: 1.25 },
    },
    foilSeal: {
      about: 'A short wide metallic seal springs off a fresh container.',
      colors: ['#92babe', '#304365', '#ecc264', '#f7fffe'], speed: 1.45,
      params: { breadth: 0.42, length: 0.49, radius: 0.2, tilt: -0.32, pace: 0.65, gloss: 1 },
    },
    twinTape: {
      about: 'Two narrow lengths of bright packing tape curl away in quick succession.',
      colors: ['#fb8539', '#972348', '#ffd64b', '#fff1de'], speed: 1.15,
      params: { count: 2, tilt: 0.48, breadth: 0.19, length: 0.75, radius: 0.21 },
    },
  },
  build(fx) { peel(fx, false); },
  reduced(fx) { peel(fx, true); },
});
