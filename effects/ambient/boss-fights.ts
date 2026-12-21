import { bump, clamp01, defineEffect, ease, fall, lerp, ramp } from '../../core/index.ts';
import type { MeshSpec, Vec2 } from '../../core/index.ts';
import { burst, screenTint } from '../../shapes/basic.ts';
import { figure } from '../../shapes/ambient-name-card.ts';

// The card stands in space as three extruded slabs: the slanted zigzag plate and two proud colour bands on its
// face. A flat 2D host looks down on the floor at 30 degrees, so it projects an upright solid's height by cos 30
// degrees; the silhouette, lettering and shards are lifted by the same factor to stay on the card in both views.
const FLAT = Math.sqrt(3) / 2;
const CARD_BASE = 1.6; // how far the card's bottom edge stands above the floor, in effect units
const CARD_DEPTH = 0.28;
const BAND_DEPTH = 0.36;
const BEVEL = 0.03;
const CENTER_Y = FLAT * (CARD_BASE + 1.3);

type Pt = readonly [number, number];

/** The zigzag long edges of the card, as two polylines from the left edge to the right edge in the slanted frame. */
function cardOutlines(len: number, hh: number, slant: number, teeth: number, jag: number): { body: Pt[]; top: Pt[]; bottom: Pt[] } {
  const tri = (t: number): number => Math.abs(t - Math.floor(t) - 0.5) * 2;
  const round = (v: number): number => Math.round(v * 1e4) / 1e4;
  const edge = (sign: number): Pt[] => {
    const yAt = (qx: number): number => sign * (hh - jag * tri(qx / teeth));
    const xAt = (qx: number): number => qx - slant * yAt(qx);
    // The leading edge shifts with the slant; xAt still rises with qx for every allowed slant and tooth size.
    const solve = (target: number): number => {
      let lo = target - Math.abs(slant) * hh - 2, hi = target + Math.abs(slant) * hh + 2;
      for (let i = 0; i < 48; i += 1) {
        const mid = (lo + hi) / 2;
        if (xAt(mid) < target) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const q0 = solve(-len), q1 = solve(len);
    const out: Pt[] = [[-len, yAt(q0)]];
    const step = teeth / 2;
    for (let k = Math.floor(q0 / step) + 1; k * step < q1; k += 1) {
      const qx = k * step;
      if (qx > q0 + 1e-9 && qx < q1 - 1e-9) {
        const x = xAt(qx), y = yAt(qx);
        const prev = out[out.length - 1]!;
        // Skip kinks crowded against a corner so the bevel never folds a sliver edge.
        if (x >= -len + 0.14 && x <= len - 0.14 && Math.hypot(x - prev[0], y - prev[1]) > 1e-7) out.push([x, y]);
      }
    }
    out.push([len, yAt(q1)]);
    return out;
  };
  const top = edge(1);
  const bottom = edge(-1);
  const split = hh * 0.3;
  const body: Pt[] = [...top, ...bottom.slice().reverse()];
  const topBand: Pt[] = [...top, [len, split], [-len, split]];
  const bottomBand: Pt[] = [[-len, -split], [len, -split], ...bottom.slice().reverse()];
  // Local x starts at the card's left edge so the size curve slashes it open from the left.
  const shift = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [round(x + len), round(y)] as const);
  return { body: shift(body), top: shift(topBand), bottom: shift(bottomBand) };
}

export default defineEffect({
  id: 'ambient.boss-fights',
  title: 'Boss name card',
  category: 'ambient',
  objects: [],
  kind: 'peel',
  use: 'Play it centred on screen when a boss is revealed: a jagged title card slashes in with its name, holds, then tears as the boss\'s silhouette bursts through.',
  find: {
    en: ['boss', 'boss intro', 'name card', 'title card', 'boss reveal', 'versus card', 'enemy name', 'boss banner'],
    zh: ['boss', '首领', '名牌', '标题卡', 'boss 登场', '对决卡片'],
  },
  events: ['spawn.enemy'],
  timing: 'once',
  needs: ['text'],
  duration: 3.5,
  // The card stands above the floor, so its centre (and the framing of both views) rises with it.
  center: [0, CENTER_Y],
  extent: 4.8,
  // At reach 5.4, cardHeight 2.1 and figureSize 1.8 together the card's diagonal and the figure's height both grow.
  extentMax: 6.6,
  params: {
    slashAngle: { default: 0.4, min: -0.9, max: 0.9, about: 'How steeply the card slants as it cuts across the frame, in radians: 0 is a level band.' },
    inkSpeed: { default: 0.5, min: 0.22, max: 0.9, about: 'Seconds the card and its lettering take to slide in from opposite edges.' },
    holdTime: { default: 0.9, min: 0.25, max: 1.6, about: 'Seconds the card holds once it has fully drawn in, before it tears.' },
    tearSpeed: { default: 0.32, min: 0.16, max: 0.55, about: 'Seconds the tear takes to rip the card open and clear it away.' },
    reach: { default: 3.6, min: 1.8, max: 5.4, about: 'Half-length of the card across the screen, in units.' },
    cardHeight: { default: 1.3, min: 0.6, max: 2.1, about: 'Half-height of the card band, in units.' },
    figureSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the silhouette that tears through, against the card\'s height.' },
    sparks: { default: 18, min: 0, max: 45, about: 'Ink shards thrown off as the card slashes in and as it tears; 0 for none.' },
  },
  variants: {
    quickCut: {
      about: 'A snap reveal: the card slashes in fast and barely holds before it tears away.',
      params: { inkSpeed: 0.26, holdTime: 0.3, tearSpeed: 0.2 },
    },
    towering: {
      about: 'A towering boss: a taller card and a much larger silhouette that fills the frame as it tears through.',
      params: { cardHeight: 2, figureSize: 1.7, reach: 4.6, holdTime: 1.3 },
    },
    crimson: {
      about: 'A blood-red card with a fiercer tear, for a villain or a rival.',
      colors: ['#ff2d3a', '#7a0b14', '#ffd1a8'], params: { sparks: 32 },
    },
    whisper: {
      about: 'A hushed, narrow card with a slow reveal and a small, quiet tear: a lesser foe or a quiet threat.',
      params: { reach: 2.2, cardHeight: 0.75, inkSpeed: 0.75, sparks: 4, figureSize: 0.6 },
    },
  },
  build(fx) {
    const inkSpeed = fx.p.inkSpeed;
    const holdTime = fx.p.holdTime;
    const tearSpeed = fx.p.tearSpeed;
    const linger = 0.4;
    // The timeline: the card finishes sliding in, the hold ends and the tear begins, the tear finishes and the
    // figure stands clear, and the figure has faded away.
    const tDrawn = inkSpeed;
    const tTear = tDrawn + holdTime;
    const tOpen = tTear + tearSpeed;

    const reach = fx.p.reach;
    const cardHeight = fx.p.cardHeight;
    const slant = fx.p.slashAngle;
    const label = fx.label;
    const mid = Math.ceil(label.length / 2);
    const left = label.slice(0, mid);
    const right = label.slice(mid);
    const letterSize = Math.min(0.9, cardHeight * 0.62);
    const leftGap = letterSize * 0.17 * Math.max(1, mid);
    const rightGap = letterSize * 0.17 * Math.max(1, label.length - mid);
    const teeth = 0.55 + cardHeight * 0.3;
    const jag = 0.12 + cardHeight * 0.04;
    const outlines = cardOutlines(reach, cardHeight, slant, teeth, jag);
    const bodyGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: outlines.body, depth: CARD_DEPTH, bevel: BEVEL };
    const topGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: outlines.top, depth: BAND_DEPTH, bevel: BEVEL };
    const bottomGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: outlines.bottom, depth: BAND_DEPTH, bevel: BEVEL };
    // Height of the card's centre in the 2D projection, where the lettering, the burst and the figure all sit.
    const lift = FLAT * (CARD_BASE + cardHeight);
    const cardTopY = CARD_BASE + cardHeight;

    // The card: a slanted zigzag plate with its top band and bottom stripe standing proud of the face. It slashes
    // open from the left edge over `inkSpeed`, holds, then tears apart in noise over `tearSpeed`. Its back face
    // stands behind the figure, so the figure bursts through in front of it.
    const figureAlpha = (u: number): number => {
      const t = u * (tearSpeed + linger);
      const grow = ease.outBack(clamp01(t / tearSpeed));
      const gone = 1 - ease.in(clamp01((t - tearSpeed) / linger));
      return Math.max(0, grow) * gone;
    };
    const figH = (cardHeight + 1) * fx.p.figureSize;
    const card = {
      name: 'card', at: 0, dur: tOpen, pos: [-reach, 0, cardTopY] as const,
      size: (u: number): number => ease.outCubic(clamp01((u * tOpen) / inkSpeed)),
      erode: (u: number): number => ease.in(clamp01(((u * tOpen) - tTear) / tearSpeed)),
      fallback: 'none' as const,
    };
    // The figure's darker back layer stands behind the card: hidden by the front figure at 0 degrees and parting
    // from it in depth at 45 degrees.
    fx.shape(figure, {
      name: 'figure', at: tTear, dur: tearSpeed + linger, size: [figH * 0.62, figH],
      pos: [0, lift, -0.42], facing: 'upright', color: 'secondary', color2: 'secondary',
      alpha: figureAlpha, glow: 0.12,
    });
    fx.mesh({
      ...card, geometry: bodyGeometry, color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.15,
    });
    fx.mesh({
      ...card, geometry: topGeometry, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.6, emissive: 0.16,
    });
    fx.mesh({
      ...card, geometry: bottomGeometry, color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.6, emissive: 0.16,
    });

    // The title: the game's label, split in two, each half sliding in from its own edge and meeting at the centre,
    // then fading as the hold ends. Letters are text, so a game's own art cannot swap them, but their role and size
    // are still the game's to change.
    const titleFade = Math.min(0.16, tearSpeed * 0.5);
    const titleAlpha = (t: number): number =>
      t < tTear - titleFade ? 1 : 1 - ease.in(clamp01((t - (tTear - titleFade)) / titleFade));
    const edgeIn = reach + 0.9;
    fx.text({
      name: 'title', text: left, dur: tTear, size: letterSize, color: 'core',
      pos: (u) => {
        const t = u * tTear;
        return [lerp(-edgeIn, -leftGap, ease.outCubic(clamp01(t / inkSpeed))), lift + 0.02];
      },
      alpha: (u) => titleAlpha(u * tTear),
    });
    fx.text({
      name: 'title', text: right, dur: tTear, size: letterSize, color: 'core',
      pos: (u) => {
        const t = u * tTear;
        return [lerp(edgeIn, rightGap, ease.outCubic(clamp01(t / inkSpeed))), lift + 0.02];
      },
      alpha: (u) => titleAlpha(u * tTear),
    });

    // Ink shards shed from the card's own leading edge as it slashes in: the edge's own path over `inkSpeed`, cut
    // into short pieces, each shedding its share as the edge sweeps over it. Part of the card itself.
    const shardY = lift + FLAT * cardHeight * 0.6;
    const edgeX = (k: number): number => lerp(-edgeIn, reach * 0.1, ease.outCubic(k)) + slant * (FLAT * cardHeight * 0.6);
    const EDGE_PIECES = 5;
    for (let i = 0; i < EDGE_PIECES; i += 1) {
      const k0 = i / EDGE_PIECES;
      const k1 = (i + 1) / EDGE_PIECES;
      const n = Math.round((fx.p.sparks * (i + 1)) / EDGE_PIECES) - Math.round((fx.p.sparks * i) / EDGE_PIECES);
      fx.sprites({
        name: 'card', sprite: 'shard', count: n * fx.intensity, at: inkSpeed * k0, emit: inkSpeed * (k1 - k0),
        life: [0.2, 0.4], from: { shape: 'line', from: [edgeX(k0), shardY], to: [edgeX(k1), shardY] },
        dir: Math.PI - 0.5, spread: 1.1, speed: [1.5, 4], gravity: 3, drag: 1.5,
        size: [0.05, 0.1], aspect: [1.6, 2.6], sizeOver: fall(0.5), color: ['secondary', 'primary', 'accent'], glow: 0.8,
        depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * p.u,
      });
    }

    // The tear: a jagged burst at the card's centre as the silhouette rips through, the shards it throws and the
    // brief flash as it rips the card open. One part, one moment.
    fx.shape(burst, {
      name: 'tear', at: tTear, dur: 0.22, pos: [0, lift, 0.12], size: ramp(0.3, 1.6 + figH * 0.5, ease.outExpo), rot: fx.rand.angle(),
      color: 'core', color2: 'accent', alpha: fall(0.35), glow: 1, p: { spikes: 7, sharp: 2.2 },
    });
    fx.sprites({
      name: 'tear', sprite: 'shard', count: Math.round(fx.p.sparks * 0.8) * fx.intensity, at: tTear, life: [0.25, 0.5],
      from: { shape: 'point', at: [0, lift] }, spread: Math.PI * 2, speed: [2, 6], gravity: 5, drag: 1.5, size: [0.05, 0.12],
      aspect: [1.5, 3], sizeOver: fall(0.4), color: ['accent', 'primary', 'secondary'], glow: 0.9,
      depthOffset: (p) => (p.r[3] - 0.5) * 2.2 * p.u,
    });
    fx.post(screenTint, {
      name: 'tear', at: tTear, dur: 0.12, flash: true, color: 'core', alpha: bump(0.3),
    });

    // The silhouette: it tears through at `tTear`, stands through the tear, then fades with the linger.
    fx.shape(figure, {
      name: 'figure', at: tTear, dur: tearSpeed + linger, size: [figH * 0.62, figH], color: 'secondary', color2: 'core',
      pos: [0, lift, 0.3], facing: 'upright', alpha: figureAlpha, glow: 0.3,
    });

    fx.sound('whoosh', { volume: 0.7 });
    fx.sound('hit', { at: tTear, volume: 0.9, pitch: 0.8 });
    fx.feel({ shake: 0.15 });
    fx.feel({ at: tTear, shake: 0.4, hitstop: 60, zoom: 0.08 });
    fx.signal('reveal', tTear);
  },
});
