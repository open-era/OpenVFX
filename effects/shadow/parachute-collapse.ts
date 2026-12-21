import { defineEffect, ease } from '../../core/index.ts';
import { parachuteShade, parachuteShadowFold } from '../../shapes/parachute-shadow-fold.ts';

const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'shadow.parachute-collapse',
  title: 'Parachute collapsing into a shadow heap',
  category: 'shadow', kind: 'deform', objects: ['canopy', 'cords', 'risers'],
  use: 'Place at touchdown as a parachute loses air and folds into a dark pile beside its tether.',
  find: {
    en: ['parachute collapsing into shadow heap', 'deflating parachute', 'airdrop canopy folds on landing', 'parachute silk crumples into a pile', 'slack suspension lines'],
    zh: ['降落伞塌成一堆暗影', '伞衣落地收拢', '空投降落伞泄气', '伞绳松弛'],
  },
  events: ['land', 'land.heavy'], timing: 'once', duration: 2.2,
  center: [0, 1.48], extent: 2.18, extentMax: 2.9,
  params: {
    span: { default: 1.83, min: 1.35, max: 2.22, about: 'Half width of the canopy while full of air.' },
    height: { default: 1.75, min: 1.12, max: 2.15, about: 'Height of the taut skirt above the landing point.' },
    crown: { default: 1.47, min: 1.03, max: 1.78, about: 'Depth of the inflated dome above the scalloped skirt.' },
    panels: { default: 7, min: 4, max: 10, about: 'Number of sewn panels and their suspension intervals.' },
    settle: { default: 0.62, min: 0.46, max: 0.74, about: 'Fraction of the play before the skirt reaches the ground.' },
    slack: { default: 0.32, min: 0.12, max: 0.58, about: 'Amount the loose cords bow out as tension leaves them.' },
    pile: { default: 0.58, min: 0.34, max: 0.86, about: 'Height of the crumpled silk once it settles.' },
    spread: { default: 0.72, min: 0.5, max: 0.95, about: 'Fraction of the open span retained by the pile.' },
  },
  variants: {
    cargo: { about: 'A broad cargo canopy holds its air before folding into a thick heap.', params: { panels: 10, span: 2.22, settle: 0.73, pile: 0.85, spread: 0.9 }, speed: 0.83 },
    drogue: { about: 'A small low brake chute snaps shut and leaves a narrow patch.', params: { panels: 5, height: 1.2, span: 1.36, crown: 1.1, spread: 0.52, settle: 0.47 }, speed: 1.32 },
    dusk: { about: 'Indigo fabric with peach stripes slumps flat under long loose lines.', colors: ['#645fc1', '#241e48', '#ffab79'], params: { height: 2.1, slack: 0.56, pile: 0.35, spread: 0.91 } },
  },
  build(fx) {
    const { span, height, crown, panels, settle, slack, pile, spread } = fx.p as Record<
      'span' | 'height' | 'crown' | 'panels' | 'settle' | 'slack' | 'pile' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(panels);
    const phase = fx.rand.angle();
    const side = fx.rand.range(-0.32, 0.32);
    const calm = fx.reduced ? 0.3 : 1;
    const dur = fx.duration;
    const descent = (u: number) => smooth((u - 0.08) / (settle - 0.08));
    const fold = (u: number) => smooth((u - settle * 0.47) / (settle * 0.53 + 0.09));
    const slacken = (u: number) => Math.sin(Math.PI * descent(u));
    const shrink = (u: number) => 1 - smooth((u - 0.8) / 0.15);
    const rest = (u: number) => smooth((u - settle) / (0.86 - settle));
    const radius = (u: number) => k * span * shrink(u) * (1 - (1 - spread) * fold(u) + 0.045 * calm * slacken(u));
    const mid = (u: number) => k * shrink(u) * (side * (0.2 + 0.8 * descent(u)) + calm * 0.12 * Math.sin(phase + u * 8) * (1 - descent(u)));
    const base = (u: number) => k * (height * (1 - descent(u)) * (fx.reduced ? 0.78 : 1) + 0.025 * shrink(u));
    const loft = (u: number) => k * shrink(u) * (crown * (1 - fold(u)) + pile * fold(u) * (1.18 - 0.28 * rest(u)));

    // The ground footprint gathers around the last fold, after the cords go slack.
    fx.shape(parachuteShade, {
      name: 'shadow', space: 'ground', dur, pos: u => [mid(u), 0],
      size: [u => radius(u) * (0.62 + 0.59 * descent(u)), u => k * shrink(u) * (0.16 + 0.12 * fold(u))],
      color: 'secondary', color2: 'primary', glow: 0,
      p: { fold, phase, tone: fx.recoloured('shadow') ? 0.62 : fx.look.backdrop === 'light' ? 0.17 : 0.32 },
    });
    for (let i = 0; i <= n; i++) {
      const x = 2 * i / n - 1;
      const bow = fx.rand.range(0.65, 1.2) * Math.sign(x || 1);
      fx.ribbon({
        name: 'cords', dur: dur * settle, segments: 15, color: ['secondary', 'primary', 'core'], glow: 0,
        width: t => k * (0.048 + 0.018 * Math.abs(x)) * (1 - smooth((t - 0.76) / 0.22)),
        taper: () => 1,
        path: (s, t) => {
          const u = t * settle;
          const sag = Math.sin(Math.PI * s) * slacken(u) * slack * calm;
          const foot = k * Math.sign(x || 1) * 0.085 * shrink(u);
          return [foot * (1 - s) + (mid(u) + x * radius(u)) * s + k * bow * sag,
            (1 - s) * 0.18 * k * (1 - descent(u)) + s * (base(u) + 0.025 * loft(u)) * (1 - 0.52 * sag)];
        },
      });
    }
    for (const sign of [-1, 1]) {
      fx.ribbon({
        name: 'risers', dur: dur * settle, segments: 5, color: ['secondary', 'accent'], glow: 0,
        width: t => 0.085 * k * (1 - descent(t * settle)), taper: s => 1 - 0.32 * s,
        path: (s, t) => [sign * k * (0.025 + 0.06 * s), k * s * 0.21 * (1 - descent(t * settle))],
      });
    }
    fx.shape(parachuteShadowFold, {
      name: 'canopy', dur, pos: u => [mid(u), base(u) + 0.49 * loft(u)],
      size: [u => radius(u) / 0.94, u => loft(u) / 1.7],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { panels: n, fold, slack: u => slacken(u) * calm, phase, shade: fx.look.backdrop === 'light' ? 0.13 : 0.31 },
    });
    fx.sound('whoosh', { at: dur * settle * 0.36, volume: 0.24, pitch: 0.79 });
    fx.sound('hit', { at: dur * settle, volume: 0.12, pitch: 0.72 });
  },
});
