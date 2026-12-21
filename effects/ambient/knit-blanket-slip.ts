import { defineEffect, ease } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import type { ChairSolid } from '../../shapes/knit-blanket-slip.ts';
import { CHAIR_KL, chairLift, chairSolids, knitThrow } from '../../shapes/knit-blanket-slip.ts';

const duration = 2.35;
const limit = (n: number) => Math.min(1, Math.max(0, n));

export default defineEffect({
  id: 'ambient.knit-blanket-slip',
  title: 'Knit blanket sliding off a chair',
  category: 'ambient',
  use: 'Place at the front edge of a chair seat as a knitted throw slips free and crumples on the floor.',
  find: {
    en: ['knit blanket sliding off chair', 'wool throw slips off seat', 'falling knitted blanket', 'fringed cloth falling in folds', 'blanket pooling on floor'],
    zh: ['针织毯从椅子上滑落', '毛毯滑下椅座', '流苏毯落地', '织物堆叠起皱'],
  },
  events: ['item.drop'],
  timing: 'once', duration, extent: 1.7, extentMax: 1.7,
  center: [0, chairLift],
  kind: 'deform', objects: ['chair'],
  params: {
    width: { default: .37, min: .25, max: .41, about: 'Half span of the throw relative to the chair frame.' },
    folds: { default: 4, min: 2, max: 6, about: 'Number of ridges in the hanging fabric.' },
    gauge: { default: 13, min: 7, max: 19, about: 'Stitches and fringe knots across a row.' },
    fringe: { default: .106, min: .055, max: .155, about: 'Length of loose yarn below the knitted border.' },
    slide: { default: 1.43, min: 1.08, max: 1.65, about: 'Seconds for the blanket to slide free and settle at normal gravity.' },
    skew: { default: .11, min: -.17, max: .17, about: 'Which corner slides ahead and how far it leads.' },
    back: { default: .76, min: .54, max: .835, about: 'Height of the curved chair back above its seat.' },
  },
  variants: {
    chunky: { about: 'A broad hand-knit wool blanket with thick ribs and a long fringe.', colors: ['#eb8756', '#692e46', '#ffe5a4'], params: { gauge: 7, width: .405, folds: 3, fringe: .152, slide: 1.62 } },
    runner: { about: 'A narrow strip of fine blue lace slides off a low chair left corner first.', colors: ['#87cbe0', '#303a67', '#fcf3da'], params: { width: .255, gauge: 17, skew: -.16, back: .56, fringe: .064 } },
    tumble: { about: 'A small green throw pulled off in a quick twist from the right.', colors: ['#87db9a', '#24505e', '#ffcb74'], params: { slide: 1.08, skew: .17, folds: 6, width: .31 }, speed: 1.18 },
  },
  build(fx) {
    const { width, folds, gauge, fringe, slide, skew, back } = fx.p as Record<'width' | 'folds' | 'gauge' | 'fringe' | 'slide' | 'skew' | 'back', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const weight = fx.look.gravity;
    const rate = Math.sqrt(Math.abs(weight));
    const progress = (u: number) => limit((duration*u-.08)*rate/slide);
    const travel = (u: number) => {
      const v = progress(u);
      return weight < 0 ? -.44*v*v : calm ? ease.smooth(v) : v*(.18+.82*v);
    };
    const size = (u: number) => 1.7 * (1-ease.smooth(limit((u-.81)/.18)));
    const drift = (u: number) => .085*Math.tanh(fx.look.wind*u*u*.62);
    const p = { width, folds, gauge: Math.round(gauge), phase, fringe, travel, drift,
      skew: skew*(calm ? .25 : 1), swell: Math.sqrt(fx.intensity)*(calm ? .68 : 1) };
    // The spindle chair is a set of solid extruded parts standing on the floor, modelled in the drawing's own uv
    // space with heights stretched by 2/sqrt(3) to cancel the 30-degree look-down of flat 2D hosts. `center` and the
    // away offsets keep the 2D projection exactly where the drawn chair was, its feet still at the same contact point.
    // Front legs sit at the floor origin, the seat slab in the middle, the back panel and rear legs deeper behind.
    const L = chairLift;
    const at = (away: number): [number, number, number] => [0, away, CHAIR_KL * (L - 0.5 * away)];
    const parts = chairSolids(back);
    // A taller back leans slightly further behind the seat, keeping its inlay and knobs proud of its front face.
    const backAway = 0.40 + 0.12 * (back - 0.76);
    const chair = (g: ChairSolid, away: number, color: Role, color2: Role, color3: Role, rim = 0.5, emissive = 0.02): void => {
      fx.mesh({ name: 'chair', geometry: g, pos: at(away), size, variation: 0, color, color2, color3, rim, emissive, fallback: 'none' });
    };
    chair(parts.legFL, 0, 'secondary', 'dark', 'accent', 0.45, 0.02);
    chair(parts.legFR, 0, 'secondary', 'dark', 'accent', 0.45, 0.02);
    chair(parts.legRL, 0.466, 'dark', 'secondary', 'accent', 0.4, 0.02);
    chair(parts.legRR, 0.466, 'dark', 'secondary', 'accent', 0.4, 0.02);
    chair(parts.brace, 0.08, 'secondary', 'dark', 'accent', 0.45, 0.02);
    chair(parts.back, backAway, 'secondary', 'accent', 'core', 0.55, 0.02);
    chair(parts.inlay, backAway - 0.07, 'core', 'accent', 'core', 0.35, 0.04);
    chair(parts.knobL, backAway - 0.09, 'accent', 'accent', 'core', 0.4, 0.03);
    chair(parts.knobR, backAway - 0.09, 'accent', 'accent', 'core', 0.4, 0.03);
    chair(parts.apron, 0.20, 'secondary', 'dark', 'accent', 0.5, 0.02);
    chair(parts.seat, 0.20, 'accent', 'secondary', 'core', 0.55, 0.02);
    chair(parts.lip, -0.03, 'core', 'accent', 'core', 0.35, 0.04);
    // The knitted throw and its fringe keep the original drawings: fixed upright cards standing in space in front of
    // the chair at their own depths, so the camera turn separates cloth from seat while the 2D x/y stays as drawn.
    const card = (z: number): [number, number, number] => [0, L, z];
    fx.shape(knitThrow, { name: 'blanket', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, pos: card(0.30), facing: 'upright', p });
    fx.shape(knitThrow, { name: 'fringe', dur: duration, size, color: 'accent', color2: 'core', glow: 0, pos: card(0.42), facing: 'upright', p: { ...p, trim: 1 } });
    fx.sound('hit', { at: .08 + slide/Math.max(1,rate), volume: .14, pitch: .58 });
  },
});
