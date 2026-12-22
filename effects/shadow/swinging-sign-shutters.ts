import { defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { shutterFace, shopSign, signShadow, floorShade } from '../../shapes/sign-shutters.ts';

type Controls = 'span' | 'slats' | 'gap' | 'swing' | 'cycles' | 'board' | 'hanger' | 'standoff' | 'softness' | 'motes';

// Shutter panel and hanging sign proportions, in effect units at span 1.
const PANEL_W = 1.38;
const PANEL_H = 1.10;
const PANEL_Y = 1.15;
const PIVOT_Y = 2.16;

type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

function meshTools() {
  const positions: number[] = [];
  const indices: number[] = [];
  const v = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  const quad = (a: number, b: number, c: number, d: number): void => { tri(a, b, c); tri(a, c, d); };
  // A box in ground local axes (x right, y away, z up), optionally tipped about its own x axis.
  const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, tiltX = 0): void => {
    const c = Math.cos(tiltX), s = Math.sin(tiltX);
    const pt = (sx: number, sy: number, sz: number): number => v(cx + sx, cy + sy * c - sz * s, cz + sy * s + sz * c);
    const p000 = pt(-hx, -hy, -hz), p100 = pt(hx, -hy, -hz), p010 = pt(-hx, hy, -hz), p110 = pt(hx, hy, -hz);
    const p001 = pt(-hx, -hy, hz), p101 = pt(hx, -hy, hz), p011 = pt(-hx, hy, hz), p111 = pt(hx, hy, hz);
    quad(p000, p010, p110, p100);
    quad(p001, p101, p111, p011);
    quad(p000, p100, p101, p001);
    quad(p010, p011, p111, p110);
    quad(p000, p001, p011, p010);
    quad(p100, p110, p111, p101);
  };
  // A convex outline in the x/z plane, cut from y0 (toward the viewer) to y1, centred on (ox, oy).
  const prism = (outline: readonly (readonly [number, number])[], y0: number, y1: number, ox: number, oy: number): void => {
    const n = outline.length;
    const front = outline.map(([x, z]) => v(ox + x, y0, oy + z));
    const back = outline.map(([x, z]) => v(ox + x, y1, oy + z));
    for (let i = 1; i < n - 1; i++) {
      tri(front[0]!, front[i]!, front[i + 1]!);
      tri(back[0]!, back[i + 1]!, back[i]!);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      quad(front[i]!, back[i]!, back[j]!, front[j]!);
    }
  };
  // A round bar standing on the z axis between z0 and z1.
  const rod = (cx: number, cy: number, z0: number, z1: number, r: number, segs = 8): void => {
    const ring = Array.from({ length: segs }, (_, i) => {
      const a = (i / segs) * TAU;
      return [Math.cos(a) * r, Math.sin(a) * r] as const;
    });
    const bottom = ring.map(([x, y]) => v(cx + x, cy + y, z0));
    const top = ring.map(([x, y]) => v(cx + x, cy + y, z1));
    for (let i = 1; i < segs - 1; i++) {
      tri(bottom[0]!, bottom[i + 1]!, bottom[i]!);
      tri(top[0]!, top[i]!, top[i + 1]!);
    }
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      quad(bottom[i]!, bottom[j]!, top[j]!, top[i]!);
    }
  };
  const done = (): Solid => ({ kind: 'custom', positions, indices });
  return { box, prism, rod, done };
}

/** Fixed louvered shutter panel: frame, tilted slats and the bracket arm carrying the sign pivot. */
function shutterSolid(slats: number, gap: number, standoff: number): Solid {
  const b = meshTools();
  const yw = 0.045;
  const stileX = 0.93 * PANEL_W;
  const bottom = 0.05, top = 2.25;
  const railBottom = PANEL_Y - 0.92 * PANEL_H;
  const railTop = PANEL_Y + 0.925 * PANEL_H;
  b.box(-(stileX + PANEL_W) / 2, yw, (bottom + top) / 2, (PANEL_W - stileX) / 2, 0.06, (top - bottom) / 2);
  b.box((stileX + PANEL_W) / 2, yw, (bottom + top) / 2, (PANEL_W - stileX) / 2, 0.06, (top - bottom) / 2);
  b.box(0, yw, (bottom + railBottom) / 2, stileX, 0.06, (railBottom - bottom) / 2);
  b.box(0, yw, (railTop + top) / 2, stileX, 0.06, (top - railTop) / 2);
  const per = (railTop - railBottom) / slats;
  for (let i = 0; i < slats; i++) {
    const h = per * (1 - gap);
    b.box(0, 0.045, railBottom + i * per + h / 2, stileX, 0.055, h / 2, 0.34);
  }
  // Bracket arm mounted on the top rail, projecting out to the pivot.
  b.box(0, -standoff / 2, PIVOT_Y, 0.032, standoff / 2 + 0.05, 0.032);
  b.box(0, 0.035, PIVOT_Y, 0.12, 0.035, 0.15);
  return b.done();
}

/** The hanging sign board with its hanger rod and knob, pivot at the origin. */
function signSolid(board: number, hanger: number): Solid {
  const b = meshTools();
  const bw = board * 0.5;
  const bh = board * 0.36;
  const zc = -(hanger + bh);
  const c = Math.min(0.085, bw * 0.22);
  const outline: [number, number][] = [
    [-bw + c, -bh], [bw - c, -bh], [bw, -bh + c], [bw, bh - c],
    [bw - c, bh], [-bw + c, bh], [-bw, bh - c], [-bw, -bh + c],
  ];
  b.prism(outline, -0.045, 0.045, 0, zc);
  b.rod(0, 0, -hanger, 0, 0.030);
  b.rod(0, 0, -hanger - 0.04, -hanger + 0.04, 0.052);
  return b.done();
}

/** The raised metal medallion on the front face of the sign board. */
function emblemSolid(board: number, hanger: number): Solid {
  const b = meshTools();
  const bh = board * 0.36;
  const zc = -(hanger + bh);
  const r = bh * 0.48;
  const n = 12;
  const outline = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    return [Math.cos(a) * r, Math.sin(a) * r] as [number, number];
  });
  b.prism(outline, -0.073, -0.045, 0, zc);
  return b.done();
}

function make(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const p = fx.p;
    const s = p.span * Math.sqrt(fx.intensity);
    const N = Math.max(1, Math.round(p.slats));
    const G = Math.min(0.6, Math.max(0.05, p.gap));
    const k = Math.max(1, Math.round(p.cycles));
    const gust = fx.rand.range(0.93, 1.07);
    const phase = fx.rand.range(0, TAU);
    const motion = calm ? 0.4 : 1;
    const wave = (u: number): number => Math.sin(TAU * k * u + phase) + 0.07 * Math.sin(2 * TAU * k * u + 0.6 + phase * 0.5);
    const angle = (u: number): number => p.swing * gust * motion * wave(u);
    const cast = 1 + 0.4 * p.standoff;
    const shadowRole: Role = fx.recoloured('shadow') ? 'secondary' : 'dark';
    const floorRole: Role = fx.recoloured('floorShade') ? 'secondary' : 'dark';
    const bw = p.board * 0.5;
    const bh = p.board * 0.36;
    const rodQ = p.hanger / PANEL_H;
    const bwQ = bw / PANEL_H;
    const bhQ = bh / PANEL_H;
    const pivQ = (PIVOT_Y - PANEL_Y) / PANEL_H;
    const softQ = p.softness * (0.65 + 0.7 * p.standoff) / PANEL_H;
    // The 2D fallback quad is tight around the sign's whole swing; shopSign turns it about the pivot itself.
    const swingBound = p.swing * 1.18;
    const drop = p.hanger + 2 * bh;
    let reachX = 0.085, reachDown = drop;
    for (let i = 0; i <= 12; i++) {
      const th = (swingBound * i) / 12;
      const c = Math.cos(th), sn = Math.sin(th);
      reachX = Math.max(reachX, bw * c + drop * sn);
      reachDown = Math.max(reachDown, drop * c + bw * sn);
    }
    const qUp = 0.085 + 0.05;
    const qDown = reachDown + 0.05;
    const qw = reachX + 0.05;
    const qh = (qUp + qDown) / 2;
    const pivotCy = (qDown - qUp) / 2;
    const signPos: [number, number, number] = [0, -p.standoff * s, PIVOT_Y * s];
    const panelSize: [number, number] = [PANEL_W * s, PANEL_H * s];

    fx.mesh({
      name: 'shutters', geometry: shutterSolid(N, G, p.standoff), size: s, pos: [0, 0, 0],
      variation: 0, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.08,
      fallback: {
        shape: shutterFace,
        spec: {
          name: 'shutters', pos: [0, PANEL_Y * s, 0], facing: 'upright', size: panelSize,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { slats: N, gap: G },
        },
      },
    });

    fx.shape(signShadow, {
      name: 'shadow', pos: [0, PANEL_Y * s, 0.06 * s], facing: 'upright', size: panelSize,
      color: shadowRole, color2: shadowRole, color3: shadowRole, glow: 0,
      p: { slats: N, gap: G, angle, cast, soft: softQ, pivQ, rodQ, bwQ, bhQ, leanX: 0.16, leanY: -0.48 },
    });

    fx.mesh({
      name: 'sign', geometry: signSolid(p.board, p.hanger), size: s, pos: signPos,
      tilt: (u) => -angle(u), variation: 0, color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.55, emissive: 0.1,
      fallback: {
        shape: shopSign,
        spec: {
          name: 'sign', pos: [0, (PIVOT_Y - pivotCy) * s, p.standoff * s], facing: 'upright',
          size: [qw * s, qh * s], color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
          p: { qw, qh, bw, bh, rod: p.hanger, angle, pivotCy },
        },
      },
    });

    fx.mesh({
      name: 'sign', geometry: emblemSolid(p.board, p.hanger), size: s, pos: signPos,
      tilt: (u) => -angle(u), variation: 0, color: 'core', color2: 'accent', color3: 'secondary',
      rim: 0.7, emissive: 0.3, fallback: 'none',
    });

    fx.shape(floorShade, {
      name: 'floorShade', space: 'ground', pos: [0, -0.15 * s], size: [1.32 * s, 0.22 * s],
      color: floorRole, color2: floorRole, glow: 0, p: { shift: (u) => wave(u) * 0.9 },
    });

    fx.field({
      name: 'motes', sprite: 'mote', rate: p.motes * fx.intensity, life: [0.9, 1.8],
      from3d: { shape: 'box', w: 2.4 * s, h: 1.6 * s, d: 0.9 * s, at: [0, 1.35 * s, 0.35 * s] },
      dir: Math.PI / 2, spread: 0.7, speed: [0.02 * s, 0.09 * s], drag: 1.4, tilt: 0.22, dragZ: 1.4,
      gravity: -0.02, size: [0.035 * s, 0.075 * s], color: ['core', 'accent', 'primary'],
      alphaOver: fade(0.18, 0.4), glow: 0.8,
      flow: { strength: 0.05, scale: 0.8, scroll: 0.4, z: 0.03 },
    });

    fx.sound('wind', { loop: true, volume: 0.06, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'shadow.swinging-sign-shutters',
  title: 'Swinging sign shadow across shutters',
  category: 'shadow',
  use: 'Place at the base of a closed louvered shutter window so a hanging sign swings on its bracket and its shadow slides across the fixed slats.',
  find: {
    en: ['swinging sign shadow across shutters', 'hanging sign shadow on louvred shutters', 'sign swinging in front of shutter slats', 'moving shop sign shadow across window shutters', 'louver slat shadow of a hanging sign'],
    zh: ['摆动招牌影子扫过百叶窗', '悬挂招牌在百叶窗上的影子', '摇摆店招投影百叶板', '百叶窗上的招牌影', '风中招牌影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 1.7, extentMax: 2.25, center: [0, 0.8],
  kind: 'shadow', objects: ['shutters', 'sign'],
  params: {
    span: { default: 1, min: 0.8, max: 1.24, about: 'Scale of the shutter panel and hanging sign together.' },
    slats: { default: 7, min: 4, max: 10, about: 'Number of fixed louver slats across the shutter panel.' },
    gap: { default: 0.3, min: 0.12, max: 0.44, about: 'Share of each slat spacing left open as a gap.' },
    swing: { default: 0.42, min: 0.16, max: 0.56, about: 'Swing arc of the hanging sign to either side in radians.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings of the sign in each loop.' },
    board: { default: 0.9, min: 0.62, max: 1.06, about: 'Width of the hanging sign board in units at span 1.' },
    hanger: { default: 0.34, min: 0.22, max: 0.46, about: 'Length of the hanger rod from the pivot down to the board.' },
    standoff: { default: 0.5, min: 0.3, max: 0.66, about: 'Distance the sign hangs in front of the shutters, enlarging and softening its shadow.' },
    softness: { default: 0.065, min: 0.015, max: 0.12, about: 'Penumbra width of the cast shadow in units.' },
    motes: { default: 18, min: 4, max: 40, about: 'Dust motes drifting in the light before the shutters.' },
  },
  variants: {
    gale: {
      about: 'A brisk gust whips the sign hard and fast, its shadow racing across the slats.',
      speed: 1.3, params: { swing: 0.55, cycles: 2, softness: 0.035, gap: 0.34 },
    },
    dusk: {
      about: 'Low amber light throws a long soft shadow across a few wide shutter slats.',
      colors: ['#ffb35c', '#6d2f3a', '#ffd98c', '#fff4d6'], speed: 0.78,
      params: { swing: 0.33, slats: 5, gap: 0.23, softness: 0.115, standoff: 0.62 },
    },
    shuttered: {
      about: 'A tall, narrow sign sways only a little across many thin slats on a small shutter.',
      params: { span: 0.86, slats: 10, gap: 0.38, swing: 0.2, board: 0.72, hanger: 0.28, motes: 8 },
    },
  },
  build: make(false),
  reduced: make(true),
});
