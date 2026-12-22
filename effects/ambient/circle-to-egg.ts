import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { eggStretch } from '../../shapes/ambient-circle-to-egg.ts';

type Controls = 'radius' | 'height' | 'taper' | 'pullTime' | 'rim' | 'shine' | 'spring';
const duration = 1.85;

function step(t: number, a: number, b: number): number {
  return ease.smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
}

function latheProfile(height: number, taper: number, widthScale: number, steps = 32): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = -1 + (2 * i) / steps;
    const w = widthScale * (1 - taper * t * (1 - 0.3 * t * t));
    const r = i === 0 || i === steps ? 0 : Math.max(0.01, w * Math.sqrt(Math.max(0, 1 - t * t)));
    out.push([r, t * height]);
  }
  return out;
}

function build(fx: Fx<Controls>): void {
  const { radius, height, taper, pullTime, rim, shine, spring } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const start = calm ? 0.19 : 0.32;
  const finish = start + (calm ? 0.92 : pullTime);
  const light = fx.rand.range(2.02, 2.58);
  const base = radius * Math.sqrt(fx.intensity);
  const lift = base * height;
  const recess = lift * (2 - Math.sqrt(3));
  const size = (t: number) => base * step(t, 0, calm ? 0.25 : 0.16) * (1 - step(t, calm ? 1.31 : 1.47, 1.76));
  // Give the crown a little follow-through, then let the sides catch up.
  const pull = (t: number) => step(t, start, finish);
  const flex = (t: number) => {
    if (calm) return 0;
    const s = Math.min(1, Math.max(0, (t - finish) / 0.38));
    return spring * Math.sin(2 * Math.PI * s) * (1 - s) ** 2;
  };
  const across = (u: number) => {
    const t = duration * u;
    return 1.22 * size(t) * (1 - 0.1 * pull(t) - 0.55 * flex(t));
  };
  const up = (u: number) => {
    const t = duration * u;
    return 1.16 * size(t) * (1 + (height - 1) * pull(t) + flex(t));
  };
  const profile = { taper: (u: number) => taper * step(duration * u, start + 0.04, finish + 0.06) };
  const form = { dur: duration, size: [across, up] as const, facing: 'camera' as const, pos: [0, lift, -recess] as const };
  const bodyFallback = {
    shape: eggStretch,
    spec: { ...form, name: 'body', color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const, p: profile },
  };
  const stages = [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1] as const;
  for (let i = 0; i < stages.length; i += 1) {
    const s = stages[i]!;
    const prev = i === 0 ? -1 : (stages[i - 1]! + s) * 0.5;
    const next = i === stages.length - 1 ? 2 : (s + stages[i + 1]!) * 0.5;
    fx.mesh({
      name: 'body', dur: duration,
      geometry: { kind: 'lathe', profile: latheProfile(1 + (height - 1) * s, taper * s, 1 - 0.1 * s), segments: 28 },
      pos: [0, recess, lift],
      size: (u) => {
        const t = u * duration;
        const p = pull(t);
        return p >= prev && p < next ? size(t) * (1 - (i === stages.length - 1 ? 0.55 * flex(t) : 0)) : 0;
      },
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.28 + 0.02 * s, emissive: 0.22,
      fallback: bodyFallback,
    });
  }
  fx.shape(eggStretch, {
    ...form, name: 'body', color: 'primary', color2: 'secondary', color3: 'accent', alpha: 0.78, p: profile,
  });
  fx.shape(eggStretch, {
    ...form, name: 'rim', color: 'secondary', color2: 'accent', p: { ...profile, cut: 1, rim },
  });
  fx.shape(eggStretch, {
    ...form, name: 'glints', color: fx.recoloured('glints', true) ? 'primary' : 'core',
    p: { ...profile, cut: 2, rim, shine, angle: (u: number) => light - (calm ? 0 : 0.38 * pull(u * duration)) },
  });
  fx.sound('pop', { volume: 0.28, pitch: 0.92 });
  fx.sound('sparkle', { at: finish, volume: 0.23 });
}

export default defineEffect({
  id: 'ambient.circle-to-egg',
  title: 'Circle stretching into an egg',
  category: 'ambient',
  use: 'Play over a round token when it transforms into an egg, with a narrowing crown and a plump base.',
  find: {
    en: ['circle stretching into egg shape', 'circle to egg', 'round dot morphs into an ovoid', 'elastic shape change', 'stretch a ball vertically'],
    zh: ['圆形拉伸成蛋形', '圆变鸡蛋', '圆球变成卵形', '弹性形变', '圆点竖向拉长'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once', duration, extent: 1.55, extentMax: 2.8, center: [0, 1.2],
  kind: 'deform', objects: [], elemental: true,
  params: {
    radius: { default: 0.88, min: 0.55, max: 1.15, about: 'Radius of the initial circle in units.' },
    height: { default: 1.38, min: 1.18, max: 1.61, about: 'Finished height as a multiple of the starting diameter.' },
    taper: { default: 0.29, min: 0.16, max: 0.4, about: 'How much the crown narrows and the base fills out.' },
    pullTime: { default: 0.61, min: 0.32, max: 0.88, about: 'Seconds spent stretching the circle into an egg.' },
    rim: { default: 0.09, min: 0.05, max: 0.16, about: 'Width of the coloured border relative to the drawing box.' },
    shine: { default: 1, min: 0.52, max: 1.35, about: 'Size of the two curved reflections on the surface.' },
    spring: { default: 0.12, min: 0, max: 0.25, about: 'Elastic overshoot at full stretch; 0 for no bounce.' },
  },
  variants: {
    outline: { about: 'A hollow contour for a shape tutorial.', parts: { body: { off: true }, glints: { off: true } }, params: { rim: 0.14 } },
    jelly: { about: 'A tall glossy bead that stretches quickly and springs back.', params: { height: 1.6, spring: 0.25, shine: 1.3, pullTime: 0.34 }, colors: ['#f867aa', '#9e357f', '#ffb77e'] },
    pebble: { about: 'A small matte egg that settles gently into a broad base.', params: { radius: 0.64, height: 1.21, taper: 0.36, spring: 0, pullTime: 0.84 }, parts: { glints: { off: true } } },
  },
  build, reduced: build,
});
