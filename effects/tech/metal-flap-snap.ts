import { defineEffect, ease } from '../../core/index.ts';
import { flapHinges, flapPair } from '../../shapes/metal-flap-snap.ts';

const unit = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'tech.metal-flap-snap',
  title: 'Metal flaps snapping shut',
  category: 'tech',
  use: 'Center on a hatch as opposing rows of hinged metal flaps fold in and snap shut in quick succession.',
  find: {
    en: ['snapping folding metal flaps', 'metal flaps snapping shut', 'folding armor plates', 'hinged shutter closing', 'mechanical hatch slam'],
    zh: ['金属翻板啪嗒合拢', '折叠装甲板', '铰链挡板闭合', '机械舱盖扣紧'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1, extent: 1.72, extentMax: 2.38,
  kind: 'figure', objects: ['hinges'],
  params: {
    rows: { default: 3, min: 2, max: 5, about: 'Number of opposing pairs of metal flaps.' },
    span: { default: 1.25, min: 0.85, max: 1.65, about: 'Distance from the seam to either hinge line.' },
    height: { default: 2.1, min: 1.4, max: 2.8, about: 'Height of the complete stack of flaps.' },
    swing: { default: 0.26, min: 0.16, max: 0.35, about: 'Seconds for each pair to fold shut.' },
    stagger: { default: 0.2, min: 0.04, max: 0.28, about: 'Seconds between the first and last pair starting to fold.' },
    bevel: { default: 0.09, min: 0.045, max: 0.16, about: 'Width of the folded rim on each plate.' },
    gauge: { default: 0.095, min: 0.06, max: 0.135, about: 'Thickness of the pin barrels relative to the span.' },
    sparks: { default: 7, min: 2, max: 14, about: 'Metal sparks kicked out by each meeting pair.' },
  },
  variants: {
    vault: { about: 'Two heavy brushed steel doors close with a slow, nearly simultaneous slam.',
      colors: ['#9db7c4', '#243244', '#f0faff'], speed: 0.78, params: { rows: 2, stagger: 0.05, swing: 0.35, bevel: 0.15, gauge: 0.13 } },
    louvers: { about: 'Five slender brass shutters click shut from top to bottom.',
      colors: ['#d69b52', '#51343a', '#fff3ba'], params: { rows: 5, span: 1, height: 2.6, stagger: 0.28, swing: 0.18, sparks: 3 } },
    lockdown: { about: 'A wide red emergency hatch slams shut with an extra shower of sparks.',
      colors: ['#f44b35', '#552539', '#ffe18b'], speed: 1.25, params: { span: 1.6, height: 1.65, sparks: 13, stagger: 0.08 } },
  },
  build(fx) {
    const { rows, span, height, swing, stagger, bevel, gauge, sparks } = fx.p as Record<
      'rows' | 'span' | 'height' | 'swing' | 'stagger' | 'bevel' | 'gauge' | 'sparks', number>;
    const count = Math.round(rows);
    const k = Math.sqrt(fx.intensity);
    const pitch = height * k / count;
    const calm = fx.reduced;
    const last = 0.065 + swing + stagger;
    const release = Math.max(0.25 - Math.max(0, last - 0.6), 0.17);
    const scale = (u: number) => ease.outCubic(unit(u / 0.12)) * ease.smooth(unit((0.97 - u) / release));
    // Keep a margin for edge filtering even as each row contracts to a point.
    const padding = (u: number) => 1 + 0.2 / Math.sqrt(Math.max(0.005, scale(u)));
    const box = (u: number) => scale(u) * padding(u);
    const width = (u: number) => span * k / 0.79 * box(u);
    const halfRow = (u: number) => pitch * 0.86 * box(u);
    for (let i = 0; i < count; i++) {
      const y = (0.5 * (count - 1) - i) * pitch;
      const start = 0.065 + stagger * i / (count - 1);
      const hit = start + swing;
      const angle = fx.rand.range(1.16, 1.35) * (calm ? 0.47 : 1);
      const phase = fx.rand.range(-0.12, 0.12);
      const turn = (u: number) => {
        if (u < hit) return angle * (1 - ease.in(unit((u - start) / swing)));
        const recoil = unit((u - hit) / 0.125);
        return calm ? 0 : 0.38 * Math.sin(Math.PI * recoil) * (1 - recoil);
      };
      const pos = (u: number): [number, number] => [0, y * scale(u)];
      fx.shape(flapPair, {
        name: 'flaps', pos, size: [width, halfRow], dur: 1, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { padding, reach: u => Math.cos(turn(u)), lift: u => Math.sin(turn(u)), bevel,
          shine: u => 0.86 + phase - 0.64 * turn(u) - 0.48 * ease.out(unit((u - hit) / 0.3)),
          impact: u => calm ? 0 : 0.72 * (1 - unit(Math.abs(u - hit) / 0.075)) },
      });
      fx.shape(flapHinges, {
        name: 'hinges', pos, size: [width, halfRow], dur: 1, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
        p: { padding, gauge, turn },
      });
      fx.sprites({ name: 'sparks', at: hit, from: { shape: 'point', at: [0, y] }, sprite: 'spark',
        count: sparks * fx.intensity, size: [0.035, 0.068], aspect: [1.7, 3.7], speed: [2.2, calm ? 2.8 : 5.4],
        life: [0.12, 0.24], drag: 4.5, gravity: 5, sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.75 });
      fx.sound('hit', { at: hit, pitch: 1.55 - 0.6 * i / (count - 1), volume: 0.68 / Math.sqrt(count) });
    }
    fx.signal('closed', last);
    fx.feel({ at: last, shake: 0.09, hitstop: 24 });
  },
});
