import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'radius' | 'ringWidth' | 'strokeSpeed' | 'washDepth' | 'flecks' | 'brush' | 'sheen' | 'dust' | 'tilt';

/** The whole play, in seconds. */
const D = 2.2;
/** Seconds the brush takes round the ring at stroke speed 1. */
const STROKE = 0.75;
/** Pieces the ring is cut into for the drops the brush flicks off. */
const PIECES = 4;

/** A loaded brush's pace round the ring: a quick start, slowing as it comes back to where it began. */
const stroke = (x: number): number => {
  const c = clamp01(x);
  return 0.5 * ease.out(c) + 0.5 * ease.smooth(c);
};

export default defineEffect({
  id: 'ambient.nubian',
  title: 'Whitewash ring',
  category: 'ambient',
  kind: 'creep',
  objects: [],
  use: 'A building, shrine or monument is being whitewashed, renewed or blessed. Play it at the foot of a rounded dome or round tower: a bright band is brushed once around it and then dries and clears.',
  find: {
    en: ['whitewash', 'whitewash ring', 'lime wash', 'paint band', 'brush stroke ring', 'dome painting', 'renew wall', 'plaster', 'nubian dome', 'painting a ring'],
    zh: ['白灰圈', '刷白', '石灰刷墙', '涂刷圆圈', '圆顶粉刷', '努比亚'],
  },
  events: ['checkpoint', 'level.complete', 'ui.confirm'],
  timing: 'once',
  duration: D,
  // At radius 1.1 the sheen spreads to about 2 units; at radius 2.2 with the widest band and the farthest sheen it
  // reaches about 4.1, and the flicked drops a little past that.
  extent: 2.1,
  extentMax: 4.6,
  center: [0, 0],
  params: {
    radius: { default: 1.1, min: 0.6, max: 2.2, about: 'Radius of the white band round the dome, in units: 1.1 suits a house one unit across.' },
    ringWidth: { default: 0.28, min: 0.1, max: 0.6, about: 'Width of the band the brush lays down, in units: a thin stripe to a broad course of lime.' },
    strokeSpeed: { default: 1, min: 0.6, max: 2.5, about: 'How fast the brush sweeps round the ring: 0.6 a slow careful stroke, 2.5 a quick flick; the band then clears sooner or later to fit.' },
    washDepth: { default: 0.8, min: 0.2, max: 1, about: 'How heavy the coat of lime is: 0.2 a thin wash that lets the wall show, 1 a solid white coat with a strong sheen.' },
    flecks: { default: 14, min: 0, max: 40, about: 'How many drops of lime the brush flicks off as it goes; 0 for none.' },
    brush: { default: 1, min: 0.5, max: 1.7, about: 'Size of the wet brush head that travels at the front of the stroke, as a share of the band width.' },
    sheen: { default: 0.7, min: 0.25, max: 1.6, about: 'How far the sheen of drying lime spreads out from the band, in units.' },
    dust: { default: 8, min: 0, max: 24, about: 'How many specks of dry lime dust drift up as the band dries; 0 for none.' },
    tilt: { default: 0.5, min: 0.2, max: 1, about: 'How the ring is seen: 1 a round ring facing the player, 0.2 a flat ellipse as in a low side view.' },
  },
  variants: {
    indigo: {
      about: 'An indigo and ochre band, the painted colours of a Nubian doorway, with a calm blue sheen.',
      colors: { primary: '#2e5fb8', secondary: '#16346b', accent: '#e0a43a', core: '#f2e4c0' }, params: { washDepth: 1, ringWidth: 0.34 },
    },
    quick: {
      about: 'A hurried slap of lime round a small dome, with the brush flicking many drops.',
      speed: 1.35, params: { strokeSpeed: 2.2, flecks: 30, radius: 0.8, ringWidth: 0.2, sheen: 0.4 },
    },
    grand: {
      about: 'A broad slow ceremonial course round a great dome, with a wide sheen and drifting lime dust.',
      speed: 0.8, params: { radius: 1.8, ringWidth: 0.5, strokeSpeed: 0.7, sheen: 1.3, dust: 20, brush: 1.4 },
    },
    wash: {
      about: 'A thin pale wash with no drops and no brush head, only the band and its faint sheen.',
      params: { washDepth: 0.3, flecks: 0, ringWidth: 0.16, dust: 3 }, parts: { brush: { off: true } },
    },
    layered: {
      about: 'Several offset, overlapping strokes of chalky white lime, like layered brush marks washed across stone.',
      colors: ['#f5f2e9', '#eae4d4', '#ffffff', '#fffdf6'], glow: 0.7,
      params: { ringWidth: 0.5, washDepth: 1, radius: 1.1, strokeSpeed: 0.8, flecks: 2, dust: 16, brush: 1.3, sheen: 0.3 },
      parts: {
        band: { opacity: 0.92 },
        edge: { offset: [0.14, 0.1], rotation: 0.35, stretch: [1.12, 0.9], size: 1.6, opacity: 0.88, delay: -0.04, speed: 0.96 },
        sheen: { offset: [-0.12, -0.06], rotation: -0.5, stretch: [1.05, 0.92], size: 1.25, opacity: 0.55, delay: -0.08 },
        flecks: { density: 0.4 },
        brush: { size: 1.1, opacity: 0.9 },
      },
    },
  },
  source: 'nubian/whitewash-ring',
  build(fx) {
    const R = fx.p.radius;
    const W = fx.p.ringWidth;
    const depth = fx.p.washDepth;
    const tilt = fx.p.tilt;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;

    // Seconds the brush takes round, and the moments that follow from it: the band stands until it has dried,
    // then the end of the stroke is rubbed out first, the way it was laid.
    const Ts = STROKE / fx.p.strokeSpeed;
    const dried = Ts + 0.45;
    const rubFrom = dried + 0.1;
    const rubTo = D - 0.05;

    // White lime is the hot colour over a dark backdrop. Over a light one every theme turns core deep, so the main
    // colour is the lime there.
    const hot: Role = fx.look.backdrop === 'light' ? 'primary' : 'core';

    /** The ring, a circle seen from `tilt`, round at `r` units: place s (0 to 1) starts at the left and goes by the front. */
    const around = (r: number) => (s: number): [number, number] => {
      const a = Math.PI + TAU * s;
      return [Math.cos(a) * r, Math.sin(a) * r * tilt];
    };
    /** The time (seconds) the brush has gone a share f of the way round. */
    const reach = (f: number): number => {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 14; i += 1) {
        const mid = (lo + hi) / 2;
        if (stroke(mid) < f) lo = mid;
        else hi = mid;
      }
      return ((lo + hi) / 2) * Ts;
    };

    // ---- the band: laid down in one sweep, left to dry, then rubbed out from where it began.
    const head = (u: number): number => stroke((u * D) / Ts);
    const rub = (u: number): number => ease.in(clamp01((u * D - rubFrom) / (rubTo - rubFrom)));
    const bandAlpha = 0.45 + 0.55 * depth;
    const thin = (u: number): number => clamp01((D - u * D) / 0.1);
    // Unrecoloured, the band is white lime all through. Given colours of its own, its body takes the main colour and a
    // stripe down its middle the hot core, so every colour of a list shows on it.
    const own = fx.recoloured();
    fx.ribbon({
      name: 'band', path: around(R), head, tail: rub, width: (u) => W * thin(u), taper: () => 1, segments: 56,
      color: own ? 'primary' : hot, alpha: (u) => bandAlpha * thin(u), glow: 0.5,
    });
    if (own) {
      fx.ribbon({
        name: 'band', path: around(R), head, tail: rub, width: (u) => 0.4 * W * thin(u), taper: () => 1, segments: 56,
        color: hot, alpha: (u) => bandAlpha * thin(u), glow: 0.5,
      });
    }

    // ---- the clean edge: two fine lines of the deeper shade that set just behind the brush, outside and in.
    const edgeW = Math.max(0.04, 0.03 * chunk, 0.16 * W);
    const lag = (u: number): number => stroke((u * D - 0.07) / Ts);
    for (const side of [1, -1]) {
      fx.ribbon({
        name: 'edge', path: around(R + (side * W) / 2), head: lag, tail: rub, width: (u) => edgeW * thin(u), taper: () => 1, segments: 56,
        color: 'secondary', alpha: (u) => 0.95 * thin(u), glow: 0,
      });
    }

    // ---- the wet brush: a short, brighter stretch at the head of the stroke that is gone when the band is closed.
    const bdur = Ts + 0.12;
    const bh = (u: number): number => stroke((u * bdur) / Ts);
    const bClose = (u: number): number => clamp01((u * bdur - Ts) / 0.1);
    fx.ribbon({
      name: 'brush', dur: bdur, path: around(R), head: bh, tail: (u) => Math.max(0, bh(u) - 0.075) + (1 - Math.max(0, bh(u) - 0.075)) * bClose(u),
      width: (u) => W * 1.3 * fx.p.brush * (1 - bClose(u)), segments: 28, color: ['secondary', 'accent', 'primary', 'primary'], alpha: fall(0.92), glow: 0.9,
    });

    // ---- drops of lime flicked off the bristles, from the part of the ring the brush has just passed.
    const k = Math.min(1.4, Math.max(0.8, Math.sqrt(R / 1.1)));
    const sizeOf = pix ? [0.05, 0.08] : soft ? [0.05, 0.09] : [0.04, 0.065];
    for (let i = 0; i < PIECES; i += 1) {
      const a0 = Math.PI + (TAU * i) / PIECES;
      const a1 = Math.PI + (TAU * (i + 1)) / PIECES;
      const count = Math.round((fx.p.flecks * (i + 1)) / PIECES) - Math.round((fx.p.flecks * i) / PIECES);
      const mid = (a0 + a1) / 2;
      const at = reach(i / PIECES);
      if (count > 0) fx.sprites({
        name: 'flecks', sprite: 'mote', count: count * n, at, emit: Math.max(0.03, reach((i + 1) / PIECES) - at), life: [0.3, 0.55],
        from: { shape: 'line', from: [Math.cos(a0) * R, Math.sin(a0) * R * tilt], to: [Math.cos(a1) * R, Math.sin(a1) * R * tilt] },
        dir: Math.atan2(Math.sin(mid) * tilt, Math.cos(mid)) - 0.4 * Math.cos(mid), spread: 1.4, speed: [1.2 * k, 3.2 * k], gravity: 5, drag: 1.2,
        size: sizeOf as [number, number], sizeOver: fall(0.35), color: [hot, 'accent', 'primary'], glow: 0.7,
      });
    }

    // ---- the sheen: once the lime is on, a faint shine spreads out from the band and runs once round it.
    const sAt = Ts;
    const sDur = Math.min(0.95, D - sAt - 0.03);
    const reachOut = fx.p.sheen;
    const Q = R + reachOut + 0.35 * W + 0.2;
    const strength = 0.3 + 0.5 * depth;
    if (soft) {
      fx.shape(glow, {
        name: 'sheen', at: sAt, dur: sDur, pos: [0, 0.35 * R], size: [0.95 * R + 0.3, (0.7 * R + 0.2) * (0.6 + 0.4 * tilt)],
        color: 'accent', color2: 'core', glow: 1, alpha: (u) => 0.45 * strength * ease.smooth(1 - Math.abs(2 * u - 1)), p: { power: 1.5 },
      });
      fx.shape(ring, {
        name: 'sheen', at: sAt, dur: sDur, size: [Q, Q * tilt], color: 'accent', color2: 'core', color3: 'secondary', glow: 0.8,
        alpha: (u) => strength * keys([0, 0], [0.2, 1], [1, 0])(u),
        p: { radius: (u) => (R + reachOut * ease.outCubic(u)) / Q, width: (u) => (W * (0.9 - 0.4 * u)) / Q, bloom: 0.7 },
      });
    } else {
      fx.shape(solidRing, {
        name: 'sheen', at: sAt, dur: sDur, size: [Q, Q * tilt], color: 'accent', color2: 'core', glow: 0,
        p: { radius: (u) => (R + reachOut * ease.outCubic(u)) / Q, width: (u) => (0.15 * chunk * strength * (1 - ease.in(u))) / Math.max(0.6, Q) * 2 },
      });
    }
    // A bright run of light along the band, ahead of the dust.
    const gh = (u: number): number => clamp01(u * 1.25);
    fx.ribbon({
      name: 'sheen', at: sAt * 0.6, dur: Math.min(0.9, D - sAt * 0.6 - 0.03), path: around(R), head: gh, tail: (u) => clamp01(u * 1.25 - 0.25),
      width: (u) => W * 0.75 * (u > 0.97 ? 0 : 1), taper: () => 1, segments: 40, color: ['accent', 'core'], alpha: soft ? (u) => strength * fall(0.8)(u) : 1, glow: 1,
    });

    // ---- dry lime dust, drifting up off the dome as it dries.
    if (fx.p.dust > 0) {
      fx.sprites({
        name: 'dust', sprite: 'mote', count: fx.p.dust * n, at: Ts * 0.8, emit: 0.4, life: [0.5, 0.75],
        from: { shape: 'box', w: 1.8 * R, h: 1.2 * R * tilt, at: [0, 0.2 * R] }, dir: Math.PI / 2, spread: 0.9, speed: [0.15, 0.45], gravity: -0.5, drag: 0.8,
        size: pix ? [0.04, 0.06] : [0.04, 0.075], sizeOver: pix ? fall(0.3) : undefined, alphaOver: pix ? undefined : fade(0.2, 0.5),
        color: ['accent', hot, 'primary'], glow: 0.8, wobble: { amp: 0.06, freq: 1.2 },
      });
    }

    fx.light({ name: 'light', at: Ts * 0.5, dur: 1, color: 'primary', radius: 2.5 * R + 1, intensity: keys([0, 0], [0.3, 0.7], [1, 0]) });
    fx.sound('sweep', { volume: 0.7, pitch: 1 });
    fx.sound('sparkle', { at: Ts, volume: 0.35 });
  },
});
