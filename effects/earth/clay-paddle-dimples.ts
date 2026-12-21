import { bump, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { clayDimples, clayPaddle, claySlab } from '../../shapes/clay-paddle-dimples.ts';

const DURATION = 2.35;
const PRESS_START = 0.18;
const EXIT_DUR = 0.26;
const SHRINK_START = DURATION - 0.64;
const unit = (x: number) => clamp01(x);
const smooth = (x: number) => {
  const v = unit(x);
  return v * v * (3 - 2 * v);
};

/**
 * A wooden paddle walks along a soft clay slab, pressing a row of round depressions one after another. Each press
 * sinks a shadowed bowl with a raised lip of squeezed clay and shakes out crumbs and dry dust; the paddle lifts off
 * and the row sits in the clay, settling a little before the slab shrinks away.
 */
export default defineEffect({
  id: 'earth.clay-paddle-dimples',
  title: 'Paddle pressing dimples into clay',
  category: 'earth',
  use: 'Play over a slab of soft clay when a wooden paddle walks along it pressing a row of round dimples that stay in the clay.',
  find: {
    en: ['paddle presses dimples into clay', 'row of round dents in clay', 'paddle dimpling clay', 'wooden paddle prints in soft clay', 'dimple row pressed in pottery'],
    zh: ['木拍在黏土上压出一排圆坑', '陶泥压出圆窝', '黏土上一排压痕', '拍打陶土留下凹坑'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.45,
  kind: 'deform',
  objects: ['clay', 'paddle'],
  params: {
    radius: { default: 1.8, min: 1.45, max: 2.2, about: 'Half-size of the clay slab and the dimple row in units.' },
    count: { default: 5, min: 3, max: 6, about: 'Number of round dimples the paddle presses in the row.' },
    spacing: { default: 0.22, min: 0.16, max: 0.225, about: 'Distance between neighbouring dimple centres, as a share of the clay half-size.' },
    dimple: { default: 0.11, min: 0.065, max: 0.12, about: 'Radius of each round depression, as a share of the clay half-size.' },
    depth: { default: 0.85, min: 0.45, max: 1, about: 'Depth of the bowls and strength of their shadowed walls.' },
    lip: { default: 0.72, min: 0.2, max: 1.05, about: 'Height and width of the raised clay squeezed up around each dimple.' },
    bend: { default: 0.14, min: -0.3, max: 0.3, about: 'How far the row bows in a shallow arc, in shares of the clay half-size; 0 keeps it straight.' },
    pressTime: { default: 0.8, min: 0.5, max: 1.2, about: 'Seconds the paddle takes to press the whole row.' },
    crumbs: { default: 5, min: 1, max: 9, about: 'Flakes of clay squeezed out around each dimple.' },
    dust: { default: 5, min: 1, max: 10, about: 'Dry clay motes puffed out at each press.' },
    grain: { default: 1, min: 0.2, max: 1.6, about: 'Roughness and pores of the clay surface.' },
  },
  variants: {
    terracotta: {
      about: 'A deep row of round dimples pressed into warm red potting clay with tall squeezed lips.',
      colors: ['#c56843', '#612f25', '#ffc080'],
      params: { depth: 0.95, lip: 0.9, dimple: 0.116, crumbs: 7, dust: 6 },
    },
    porcelain: {
      about: 'Many small shallow dimples in smooth pale porcelain with hardly any crumbs.',
      colors: ['#bbd4dd', '#4d6b80', '#f3fbff'],
      params: { count: 6, spacing: 0.175, dimple: 0.068, depth: 0.55, lip: 0.4, crumbs: 1, dust: 2, grain: 0.25 },
      speed: 1.12,
    },
    bareRow: {
      about: 'The pressed row of dimples and clay without the paddle, for a clay surface the game already draws.',
      scale: 0.92,
      params: { count: 6, spacing: 0.185, dimple: 0.09, depth: 0.86, lip: 0.82, bend: -0.16 },
      parts: { paddle: { off: true } },
    },
    deepPress: {
      about: 'A tight row of big deep bowls with thick clay ridges squeezed between them.',
      colors: ['#a9794c', '#40281a', '#ffd09a'],
      params: { count: 4, spacing: 0.22, dimple: 0.12, depth: 1, lip: 1.05, crumbs: 8, bend: 0.22 },
      scale: 0.95,
    },
  },
  build(fx) {
    const { radius, count, spacing, dimple, depth, lip, bend, pressTime, crumbs, dust, grain } = fx.p as Record<
      'radius' | 'count' | 'spacing' | 'dimple' | 'depth' | 'lip' | 'bend' | 'pressTime' | 'crumbs' | 'dust' | 'grain',
      number
    >;
    const k = Math.sqrt(fx.intensity);
    const S = radius * k;
    const n = Math.max(2, Math.round(count));
    const pressEnd = PRESS_START + pressTime;
    const t = (u: number) => u * DURATION;
    const shrink = DURATION - SHRINK_START;
    const sizeCurve = (u: number) => S * ease.outCubic(unit(t(u) / 0.16)) * (1 - smooth((t(u) - SHRINK_START) / shrink));
    const pressCurve = (u: number) => unit((t(u) - PRESS_START) / pressTime);
    const settleCurve = (u: number) => smooth((t(u) - pressEnd) / Math.max(0.3, SHRINK_START - pressEnd));

    // Seed choices: organic slab edge, grain phase, row angle and a small bend wobble.
    const salt = fx.rand.next();
    const tilt = fx.rand.range(-0.08, 0.08);
    const rowBend = bend * fx.rand.range(0.86, 1.14);

    // Dimple centres in the same coordinates as the dimples shape: uv * S, in the row frame.
    const rowHalf = Math.max(0.5 * spacing * (n - 1), 0.0001);
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const dimpleAt = (i: number): [number, number] => {
      const cx = (i - 0.5 * (n - 1)) * spacing;
      const nx = Math.min(1, Math.max(-1, cx / rowHalf));
      const cy = rowBend * (1 - nx * nx);
      const ux = ct * cx + st * cy;
      const uy = -st * cx + ct * cy - 0.018;
      return [ux * S, uy * S];
    };

    // Where the paddle is and how it is turned at any moment of the play.
    const pose = (u: number) => {
      const time = t(u);
      const press01 = unit((time - PRESS_START) / pressTime);
      const s = press01 * n;
      const raw = Math.floor(s + 1e-6);
      const active = Math.min(n - 1, raw);
      const frac = raw >= n ? 1 : s - raw;
      const down = 1 - smooth(frac / 0.34) + smooth((frac - 0.56) / 0.34);
      const hover = unit(down);
      const move = smooth((frac - 0.56) / 0.38);
      const next = Math.min(active + 1, n - 1);
      const p0 = dimpleAt(active);
      const p1 = dimpleAt(next);
      let x = p0[0] + (p1[0] - p0[0]) * move;
      let y = p0[1] + (p1[1] - p0[1]) * move;
      const enter = smooth((time - 0.02) / 0.14);
      const ex = unit((time - pressEnd) / EXIT_DUR);
      const exitScale = (1 + 0.18 * ex) * (1 - smooth((ex - 0.42) / 0.58));
      const scale = enter * (1 + 0.16 * hover) * exitScale;
      x += 0.30 * S * ex;
      y += 0.10 * S * hover + 0.42 * S * ex;
      const rot = tilt - 0.42 + 0.12 * Math.sin(Math.PI * move) + 0.10 * Math.sin(Math.PI * ex);
      return { x, y, scale, rot };
    };

    // The clay slab.
    fx.shape(claySlab, {
      name: 'clay', dur: DURATION, size: sizeCurve,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { thick: 0.09, grain, salt },
    });

    // The row of round depressions, appearing one after another under the paddle.
    fx.shape(clayDimples, {
      name: 'dimples', dur: DURATION, size: sizeCurve,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        count: n, spacing, dimple, bend: rowBend, tilt, press: pressCurve,
        depth, lip, settle: settleCurve, grain, salt,
      },
    });

    // Clay crumbs and dry dust shaken out of each press.
    const stepT = pressTime / n;
    const dimpleR = dimple * S * 1.04;
    for (let i = 0; i < n; i++) {
      const at = PRESS_START + stepT * (i + 0.3);
      const [dx, dy] = dimpleAt(i);
      fx.sprites({
        name: 'crumbs', sprite: 'shard', at, dur: stepT * 0.35 + 0.62,
        count: Math.max(1, Math.round(crumbs * fx.intensity)), emit: stepT * 0.34,
        life: [0.26, 0.46],
        from: { shape: 'ring', r: 0.62 * dimpleR, at: [dx, dy] },
        speed: [0.7, 1.75], gravity: 8.5, drag: 1.9,
        size: [0.06, 0.11], sizeOver: keys([0, 1], [0.58, 0.72], [1, 0]),
        rot: [0, Math.PI * 2], spin: [-7, 7],
        color: ['accent', 'primary', 'secondary'], glow: 0.1,
      });
      fx.sprites({
        name: 'dust', sprite: 'mote', at: at + stepT * 0.04, dur: stepT * 0.4 + 0.8,
        count: Math.max(1, Math.round(dust * fx.intensity)), emit: stepT * 0.38,
        life: [0.36, 0.62],
        from: { shape: 'ring', r: 0.7 * dimpleR, at: [dx, dy] },
        speed: [0.3, 0.95], gravity: 0.5, drag: 2.4,
        size: [0.055, 0.10], sizeOver: keys([0, 0.45], [0.38, 1], [1, 0]), rot: [0, Math.PI * 2],
        alpha: 0.8, alphaOver: bump(0.3),
        color: ['accent', 'primary', 'secondary'], glow: 0.1,
      });
    }

    // The wooden paddle, drawn over the clay as it presses each spot along the row.
    fx.shape(clayPaddle, {
      name: 'paddle', dur: DURATION, size: u => 0.30 * S * pose(u).scale,
      pos: u => { const q = pose(u); return [q.x, q.y]; }, rot: u => pose(u).rot,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { grain: 0.8 + 0.4 * grain, salt },
    });

    // One soft thud for every dimple, then a light sweep as the paddle lifts away.
    for (let i = 0; i < n; i++) {
      fx.sound('hit', { at: PRESS_START + stepT * (i + 0.3), volume: 0.24, pitch: 0.5 + 0.05 * i });
    }
    fx.sound('sweep', { at: pressEnd, volume: 0.16, pitch: 0.72 });
    fx.feel({ shake: 0.04 * depth });
  },
});
