import { defineEffect, ease, fade, fall, type Fx } from '../../core/index.ts';
import { apronCloth, hemStar } from '../../shapes/apron-hem-shine.ts';

type Control = 'span' | 'drop' | 'bib' | 'folds' | 'hemWidth' | 'stitches' | 'reach' | 'trail' | 'travel' | 'sparkle';

const DURATION = 1.9;
const U_START = 0.07;
const CLOSE_START = 0.84;
const CLOSE_END = 0.975;
const SPARKLE_MARKS = [0.16, 0.39, 0.62, 0.85];

function shine(fx: Fx<Control>, calm: boolean) {
  const { span, drop, bib, folds, hemWidth, stitches, reach, trail, travel, sparkle } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const sp = span * k;
  const dr = drop * k;
  const bi = bib * k;
  const hw = hemWidth * k;
  const rc = reach * k;
  const phase = fx.rand.range(0, Math.PI * 2);
  const turn = fx.rand.range(-0.28, 0.28);
  const wind = fx.rand.range(-0.22, 0.22);
  const lightBg = fx.look.backdrop === 'light';

  // Region the cloth shape covers (with room for the lit hem's glow), in effect units about the waistband origin.
  const archRy = 0.34 * sp;
  const glowR = hw * 2.2 + 0.10;
  const yTop = bi + archRy + 0.08 * sp;
  const yBot = -dr - 0.04 * sp - glowR;
  const hwq = sp * 1.08 + glowR + 0.06;
  const hhq = (yTop - yBot) / 2;
  const cy = (yTop + yBot) / 2;

  // The side hem the glint climbs: from the bottom corner up to the waistband.
  const bandY = -0.01 * sp;
  const bandH = 0.07 * sp;
  const hemTop = bandY - bandH;
  const y0 = -dr + hw * 0.6;
  const y1 = hemTop - hw * 0.2;
  const spanY = Math.max(y1 - y0, 0.05);
  const hemPoint = (t: number): readonly [number, number] => {
    const y = y0 + spanY * t;
    const w = sp * (0.72 + 0.28 * Math.min(1, Math.max(0, -y / dr)));
    return [-(w - hw * 0.5), y] as const;
  };
  const tv = calm ? Math.min(0.62, travel * 1.22) : travel;
  const climbProgress = (u: number) => ease.inOut(Math.min(1, Math.max(0, (u - U_START) / Math.max(0.05, tv))));
  const climbEnd = U_START + tv;
  const trailFade = Math.max(0.08, CLOSE_START - climbEnd);
  const trailEff = (u: number) => trail * (1 - ease.smooth(Math.min(1, Math.max(0, (u - climbEnd) / trailFade))));
  const env = (u: number) => (0.92 + 0.08 * ease.out(Math.min(1, u / 0.1)))
    * (1 - ease.smooth(Math.min(1, Math.max(0, (u - CLOSE_START) / (CLOSE_END - CLOSE_START)))));
  const gEnv = (u: number) => {
    const rise = ease.smooth(Math.min(1, Math.max(0, (u - U_START + 0.02) / 0.07)));
    const fallDur = Math.max(0.05, Math.min(0.14, CLOSE_START - climbEnd));
    const fallOff = 1 - ease.smooth(Math.min(1, Math.max(0, (u - climbEnd) / fallDur)));
    return rise * fallOff;
  };

  const common = {
    dur: DURATION,
    size: [(u: number) => hwq * env(u), (u: number) => hhq * env(u)] as const,
    pos: [0, cy] as const,
  };
  const clothParams = {
    span: sp, drop: dr, bib: bi, folds, hemWidth: hw, stitches: Math.round(stitches), phase,
    head: climbProgress, trail: trailEff, hw: hwq, hh: hhq, cy,
  };
  fx.shape(apronCloth, {
    ...common, name: 'apron', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...clothParams, pass: 0 },
  });
  fx.shape(apronCloth, {
    ...common, name: 'hem', color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { ...clothParams, pass: 1 },
  });
  fx.shape(apronCloth, {
    ...common, name: 'shine', color: 'core', color2: 'accent', color3: 'primary',
    glow: lightBg ? 0.16 : (calm ? 0.34 : 0.56),
    p: { ...clothParams, pass: 2 },
  });
  fx.shape(hemStar, {
    name: 'glint', dur: DURATION,
    pos: (u: number) => {
      const [gx, gy] = hemPoint(climbProgress(u));
      const e = env(u);
      return [gx * e, cy + (gy - cy) * e] as const;
    },
    size: (u: number) => Math.max(0, rc * gEnv(u) * (calm ? 0.86 : 1) * (0.96 + 0.04 * Math.cos(u * 7))),
    rot: (u: number) => turn + wind + (calm ? 0.10 : 0.40) * climbProgress(u),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: lightBg ? 0.2 : (calm ? 0.42 : 0.62),
    p: { luster: 1 },
  });

  // Sparkle bursts shed from the hem at the moments the glint passes those points.
  const n = Math.max(4, Math.round(sparkle));
  const base = Math.floor(n / 4);
  const rem = n % 4;
  for (let i = 0; i < SPARKLE_MARKS.length; i += 1) {
    const count = (base + (i < rem ? 1 : 0)) * fx.intensity;
    if (count > 0) {
      const f = SPARKLE_MARKS[i] as number;
      const at = (U_START + tv * f) * DURATION;
      const [sx, sy] = hemPoint(ease.inOut(f));
      const spd = k * (calm ? 0.55 : 1);
      fx.sprites({
        name: 'sparkles', at, emit: 0.05, count,
        sprite: 'mote', life: [0.3, 0.45],
        from: { shape: 'disc', at: [sx, sy], r: 0.05 * k },
        dir: 2.35 + fx.rand.range(-0.2, 0.2), spread: 1.25,
        speed: [0.14 * spd, 0.5 * spd],
        gravity: -0.55 * k, drag: 1.3,
        size: [0.042 * k, 0.075 * k], aspect: [1.2, 2.0],
        rot: [0, Math.PI * 2], spin: calm ? [-1.0, 1.0] : [-2.2, 2.2],
        sizeOver: fall(0.22), alphaOver: fade(0.06, 0.45),
        color: ['core', 'accent', 'primary'],
        glow: lightBg ? 0.24 : 0.60,
      });
    }
  }

  fx.sound('shimmer', { at: U_START * DURATION, volume: calm ? 0.16 : 0.24, pitch: calm ? 1.0 : 1.12 });
  fx.sound('sparkle', { at: climbEnd * DURATION, volume: 0.15, pitch: 1.38 });
}

export default defineEffect({
  id: 'light.apron-hem-shine',
  title: 'Shine travels up apron hem',
  category: 'light',
  use: 'Place over a character\'s waist or a hanging apron when light catches the stitched side hem and runs up it from the bottom corner to the waistband.',
  find: {
    en: ['shine travels up apron hem', 'light climbs stitched apron edge', 'apron hem glint upward', 'sparkle runs up apron seam', 'apron shine'],
    zh: ['光泽沿围裙下摆向上移动', '围裙缝边闪光', '围裙下摆反光上行', '围裙边缝亮光'],
  },
  events: ['ui.confirm', 'item.drop', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 1.86,
  center: [-0.2, -0.32],
  kind: 'glints',
  objects: ['apron', 'hem'],
  params: {
    span: { default: 1, min: 0.78, max: 1.24, about: 'Half width of the apron skirt at its hem in units.' },
    drop: { default: 1.12, min: 0.84, max: 1.42, about: 'Length of the apron skirt from waistband to hem in units.' },
    bib: { default: 0.5, min: 0.32, max: 0.68, about: 'Height of the bib above the waistband in units.' },
    folds: { default: 2.6, min: 1.2, max: 4.2, about: 'Number of soft vertical fold ridges across the skirt.' },
    hemWidth: { default: 0.17, min: 0.12, max: 0.22, about: 'Width of the sewn hem border and thread.' },
    stitches: { default: 10, min: 6, max: 16, about: 'Number of running stitches up the side hem.' },
    reach: { default: 0.44, min: 0.3, max: 0.62, about: 'Half-size of the glint star in units.' },
    trail: { default: 0.46, min: 0.2, max: 0.66, about: 'Fraction of the side hem left glowing behind the glint.' },
    travel: { default: 0.52, min: 0.36, max: 0.64, about: 'Fraction of the play spent climbing the side hem.' },
    sparkle: { default: 10, min: 4, max: 20, about: 'Number of sparkle motes shed along the climb.' },
  },
  variants: {
    baker: {
      about: 'A warm cream baker\'s apron with a broad sewn hem and a slow, soft golden shine.',
      colors: ['#f3dcae', '#8d6a3c', '#ffd36b', '#fff9e8'],
      speed: 0.86,
      params: { span: 1.08, drop: 1.18, bib: 0.46, folds: 1.9, hemWidth: 0.2, stitches: 8, reach: 0.46, trail: 0.58, travel: 0.6, sparkle: 14 },
    },
    butcher: {
      about: 'A heavy blood-red canvas apron flashes fast with a sharp bright shine and a flurry of sparkles.',
      colors: ['#c23a2f', '#48120f', '#ff9366', '#ffe6d5'],
      speed: 1.22,
      params: { span: 1.04, drop: 1.06, bib: 0.56, folds: 3.7, hemWidth: 0.21, stitches: 14, reach: 0.36, trail: 0.3, travel: 0.4, sparkle: 20 },
    },
    silverService: {
      about: 'A tall narrow slate-blue serving apron carries a cool silver shine slowly to the waist with a long afterglow.',
      colors: ['#8fb9e8', '#1c3259', '#e2f4ff', '#ffffff'],
      speed: 0.82,
      params: { span: 0.84, drop: 1.34, bib: 0.42, folds: 2, hemWidth: 0.13, stitches: 8, reach: 0.54, trail: 0.62, travel: 0.62, sparkle: 6 },
    },
    childs: {
      about: 'A small short apron for a child glides a gentle glint up its hem quickly with few sparkles.',
      scale: 0.7, speed: 1.1,
      params: { span: 1, drop: 0.9, bib: 0.4, folds: 2.4, hemWidth: 0.16, stitches: 7, reach: 0.42, trail: 0.44, travel: 0.46, sparkle: 5 },
    },
  },
  build(fx) { shine(fx, false); },
  reduced(fx) { shine(fx, true); },
});
