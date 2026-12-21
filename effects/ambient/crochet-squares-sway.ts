import { defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { crochetSquare, crochetTassel } from '../../shapes/crochet-square.ts';

type Control = 'count' | 'size' | 'sway' | 'whip' | 'pace' | 'lace' | 'yarn' | 'fringe' | 'tassel' | 'glints';

const DURATION = 4;
const RELEASE = 0.55;
// The square drawn inside its shape quad spans -H..H, so the quad is size / H.
const H = 0.68;
const MAX_SQUARES = 5;
const MAX_GLINTS = 8;
const MAX_FRINGE = 5;
const ROLES = ['primary', 'secondary', 'accent'] as const;

function swayChain(calm: boolean) {
  return function build(fx: Fx<Control>): void {
    const { count, size, sway, whip, pace, lace, yarn, fringe, tassel, glints } = fx.p as Record<Control, number>;
    const n = Math.max(1, Math.min(MAX_SQUARES, Math.round(count)));
    const beats = calm ? 1 : Math.max(1, Math.round(pace));
    const strength = Math.sqrt(fx.intensity);
    const s = size * strength;
    const d = Math.SQRT2 * s;
    const quad = s / H;
    const sw = sway * (calm ? 0.32 : 1);
    const lagStep = whip * 0.30;
    const gain = whip * 0.5;
    const phase0 = fx.rand.angle();
    const cw = 1.15 * yarn * s;
    const linkR = 1.05 * cw / quad;
    const linkW = 0.36 * cw / quad;
    const tasselSalt = fx.rand.next();

    // Draw every random number up front, so changing a count never reshuffles the rest of the play.
    const sq = Array.from({ length: MAX_SQUARES }, () => ({
      amp: fx.rand.range(0.92, 1.08),
      lag: fx.rand.range(-0.10, 0.10),
      spin: fx.rand.range(-Math.PI / 8, Math.PI / 8),
    }));
    const gl = Array.from({ length: MAX_GLINTS }, () => ({
      anchor: fx.rand.next(),
      ox: fx.rand.range(-1, 1),
      oy: fx.rand.range(-1, 1),
      phase: fx.rand.angle(),
      rate: 1 + Math.floor(fx.rand.next() * 3),
      size: fx.rand.range(0.11, 0.20),
      dir: fx.rand.next() < 0.5 ? -1 : 1,
    }));

    const angleAt = (i: number, u: number): number => {
      const f = n > 1 ? i / (n - 1) : 0;
      const a = TAU * beats * u + phase0 - lagStep * i + sq[i]!.lag * (0.4 + whip);
      const amp = (1 + gain * f) * sq[i]!.amp;
      return sw * amp * (0.84 * Math.sin(a) + 0.16 * Math.sin(2 * a + 0.7));
    };
    const endAngle = (u: number): number => {
      const a = TAU * beats * u + phase0 - lagStep * (n + 0.7);
      return sw * (1 + gain * 1.3) * (0.84 * Math.sin(a) + 0.16 * Math.sin(2 * a + 0.7));
    };
    const chainAt = (u: number) => {
      const theta: number[] = [];
      const centre: Vec2[] = [];
      const joint: Vec2[] = [[0, 0]];
      let x = 0;
      let y = 0;
      for (let i = 0; i < n; i++) {
        const th = angleAt(i, u);
        theta.push(th);
        const sx = Math.sin(th);
        const cy = Math.cos(th);
        centre.push([x + d * sx, y - d * cy]);
        x += 2 * d * sx;
        y -= 2 * d * cy;
        joint.push([x, y]);
      }
      return { theta, centre, joint };
    };

    const closeSize = keys([0, 1], [0.12, 0.9], [0.36, 0], [1, 0]);
    const closeAlpha = keys([0, 1], [0.2, 1], [0.36, 0], [1, 0]);
    const closing = { size: closeSize, alpha: closeAlpha };

    // ---- the linking cord running from the hook down through every corner joint
    fx.ribbon({
      name: 'cord',
      segments: Math.max(8, n * 6),
      width: cw * (fx.look.theme.pixel > 0 ? 1.2 : 1),
      path: (t, u) => {
        const { joint } = chainAt(u);
        const f = Math.min(n - 1e-6, Math.max(0, t * n));
        const k = Math.floor(f);
        const g = f - k;
        const a = joint[k]!;
        const b = joint[k + 1]!;
        return [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g];
      },
      taper: () => 1,
      color: ['secondary', 'primary', 'accent', 'primary'],
      glow: 0,
      close: closing,
    });

    // ---- the tassel of wavy yarn strands hanging from the bottom joint
    const strands = Math.max(0, Math.min(MAX_FRINGE, Math.round(fringe)));
    const tasselUnit = tassel * (s / 0.5);
    if (strands > 0) {
      const strandW = 0.72 * cw * (fx.look.theme.pixel > 0 ? 1.25 : 1);
      const gap = 1.05 * strandW;
      const fan = (strands > 1 ? (strands - 1) * 0.5 * gap : 0) + 0.25 * strandW;
      const curl = 0.11 * tasselUnit;
      const halfW = fan + 0.6 * strandW + curl + 0.02;
      const Hhalf = tasselUnit / 1.70;
      fx.shape(crochetTassel, {
        name: 'tassel',
        pos: u => {
          const th = endAngle(u);
          const p0 = chainAt(u).joint[n]!;
          return [p0[0] + 0.88 * Hhalf * Math.sin(th), p0[1] - 0.88 * Hhalf * Math.cos(th)];
        },
        rot: endAngle,
        size: [halfW, Hhalf],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: 0,
        p: {
          strands,
          yarn: (strandW * 0.5) / halfW,
          spread: gap / halfW,
          curl: curl / halfW,
          salt: tasselSalt,
        },
        close: closing,
      });
    }

    // ---- the linked crocheted squares, each hung from its top corner by the joint loop above
    for (let i = 0; i < n; i++) {
      const body = ROLES[i % 3]!;
      const hi = ROLES[(i + 1) % 3]!;
      const sh = ROLES[(i + 2) % 3]!;
      fx.shape(crochetSquare, {
        name: 'squares',
        pos: u => chainAt(u).centre[i]!,
        rot: u => chainAt(u).theta[i]! + Math.PI / 4,
        size: quad,
        color: hi,
        color2: body,
        color3: sh,
        glow: 0,
        p: {
          lace,
          yarn: yarn * 0.37,
          spin: sq[i]!.spin,
          link: linkR,
          linkW,
          hook: i === 0 ? 1 : 0,
        },
        close: closing,
      });
    }

    // ---- twinkling stitch glints riding on the joints and square faces
    const gCount = Math.max(0, Math.min(MAX_GLINTS, Math.round(glints)));
    const anchors = 2 * n + 1;
    for (let g = 0; g < gCount; g++) {
      const r = gl[g]!;
      const pick = Math.min(anchors - 1, Math.floor(r.anchor * anchors));
      const tw = (u: number): number => {
        const c = 0.5 + 0.5 * Math.cos(TAU * (r.rate * u + r.phase));
        return c * c * c;
      };
      fx.shape(burst, {
        name: 'glints',
        pos: u => {
          const ch = chainAt(u);
          if (pick <= n) {
            const p = ch.joint[pick]!;
            return [p[0] + r.ox * 0.06 * s, p[1] + r.oy * 0.06 * s];
          }
          const i = pick - n - 1;
          const c = ch.centre[i % n]!;
          const a = ch.theta[i % n]! + Math.PI / 4;
          const lx = r.ox * 0.30 * s;
          const ly = r.oy * 0.30 * s;
          return [c[0] + lx * Math.cos(a) - ly * Math.sin(a), c[1] + lx * Math.sin(a) + ly * Math.cos(a)];
        },
        rot: u => r.phase + TAU * r.dir * u * 0.25,
        size: u => r.size * (s / 0.5) * (0.6 + 0.7 * tw(u)),
        color: ROLES[g % 3]!,
        color2: 'core',
        color3: 'primary',
        alpha: u => 0.15 + 0.85 * tw(u),
        glow: 0.8,
        p: { radius: 0.9, spikes: 4, sharp: 1.6, inner: 0.12, jitter: 0.35 },
        close: closing,
      });
    }

    fx.sound('wind', { loop: true, volume: 0.06, pitch: 1.35 });
  };
}

export default defineEffect({
  id: 'ambient.crochet-squares-sway',
  title: 'Linked crochet squares swaying',
  category: 'ambient',
  use: 'Anchor it at a hook or nail above a cozy shop, shelf or doorway to hang a linked chain of crocheted squares that sways in a soft breeze.',
  find: {
    en: ['linked crochet squares swaying', 'hanging crochet granny square chain', 'swaying crochet garland', 'crocheted squares linked corner to corner', 'yarn squares swaying in a breeze'],
    zh: ['相连的钩针方格摇摆', '悬挂的钩花方格链', '钩针方格串轻轻摆动', '毛线方格挂饰摇曳'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  center: [0, -2.39],
  extent: 2.66,
  extentMax: 6.5,
  kind: 'cord',
  objects: [],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of crocheted squares linked in the hanging chain.' },
    size: { default: 0.5, min: 0.36, max: 0.54, about: 'Half-side of one square before its diamond turn, in units.' },
    sway: { default: 0.12, min: 0.04, max: 0.17, about: 'Swing angle of the top square in radians at its widest.' },
    whip: { default: 0.6, min: 0, max: 0.85, about: 'How much the lower squares lag behind and swing wider than the top; 0 swings the chain rigidly.' },
    pace: { default: 2, min: 1, max: 3, about: 'Whole swings each four-second loop, rounded to a whole number.' },
    lace: { default: 0.35, min: 0, max: 1, about: 'Openness of the square pattern; 0 is solid stitching and 1 is open airy lace.' },
    yarn: { default: 0.18, min: 0.1, max: 0.22, about: 'Thread thickness of the stitches, border and cord.' },
    fringe: { default: 3, min: 0, max: 5, about: 'Yarn strands in the tassel below the last square; 0 for none.' },
    tassel: { default: 0.65, min: 0.25, max: 0.85, about: 'Length of the tassel strands in units.' },
    glints: { default: 4, min: 0, max: 8, about: 'Twinkling stitch glints riding the chain; 0 for none.' },
  },
  variants: {
    chunky: {
      about: 'Three big thick-wool squares swing slow and heavy with a long full tassel and few glints.',
      colors: ['#e8894a', '#a63a2a', '#4a1f2e', '#ffd9a0'],
      params: { count: 3, size: 0.5, yarn: 0.2, lace: 0.25, sway: 0.17, whip: 0.85, pace: 1, fringe: 5, tassel: 0.85, glints: 2 },
    },
    lace: {
      about: 'Five small fine-cotton squares open into airy lace and sway fast with many tiny glints.',
      colors: ['#8fe3ff', '#3f7fd0', '#1f3f8a', '#f2ffff'],
      params: { count: 5, size: 0.36, yarn: 0.1, lace: 0.95, sway: 0.16, whip: 0.8, pace: 3, fringe: 2, tassel: 0.45, glints: 8 },
    },
    festive: {
      about: 'Bright bunting colours, a full tassel and a scatter of glints on a lively quick swing.',
      colors: ['#ff3d7f', '#8a2be2', '#ffc12b', '#fff6cc'],
      params: { count: 4, size: 0.42, yarn: 0.14, lace: 0.75, sway: 0.17, whip: 0.85, pace: 3, fringe: 4, tassel: 0.7, glints: 8 },
    },
  },
  build: swayChain(false),
  reduced: swayChain(true),
});
