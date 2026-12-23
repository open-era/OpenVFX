// Airport luggage shrink-wrap booth shapes: a 3/4 perspective brushed-steel rotating turntable platter
// (`steelTurntable`), a rotating hard-shell suitcase wrapped in pale cling-film bands catching the booth light
// (`wrappedSuitcase`), and the vertical cling-film dispenser roll (`filmRollSpool`).
import { defineShape } from '../core/define.ts';

/**
 * 3/4-perspective brushed-steel round turntable platter with a solid metallic side rim skirt, radial sheen wedges
 * and spinning perimeter traction lugs.
 */
export const steelTurntable = defineShape({
  name: 'steel-turntable',
  about: 'A 3/4-perspective brushed-steel turntable platter with spinning rim lugs and metallic side skirt. c0 steel deck, c1 rim skirt and lug grooves, c2 brushed highlight.',
  thin: '',
  params: {
    /** Outer platter radius as a share of the quad half-size. */
    radius: 0.76,
    /** Whole turns per layer period (read from U). */
    spin: 1,
    /** Extra turn offset, in turns. */
    turn: 0,
    /** Booth-light sheen strength across the steel platter, 0.25..1.85. */
    sheen: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float R = clamp(p_radius, 0.35, 0.78);
  // 3/4 perspective cylindrical platter: top deck ellipse seamlessly joined by straight vertical rim walls to the bottom skirt.
  vec2 deckP = vec2(uv.x, (uv.y - 0.06) / 0.44);
  vec2 cylP = vec2(uv.x, (uv.y - clamp(uv.y, -0.08, 0.06)) / 0.44);
  float rDeck = length(deckP);
  float dDeck = (rDeck - R) * 0.52;
  float d = (length(cylP) - R) * 0.52;

  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(d, 0.14) * edgeFade;
  float glowA = EDGE * 0.32 * clamp(p_sheen, 0.2, 1.8) * halo(max(d, 0.0), 0.10) * edgeFade;
  float a = max(solid, glowA);

  float rotA = 6.2831853 * (p_spin * U + p_turn);
  vec2 rp = rot2(rotA) * deckP;
  float ang = atan(rp.y, rp.x);

  // Eight spinning traction lugs around the steel platter perimeter.
  float cell = 6.2831853 / 8.0;
  float lugA = floor(ang / cell + 0.5) * cell;
  vec2 lp = rot2(lugA) * rp;
  vec2 lBox = abs(lp - vec2(R * 0.84, 0.0)) - vec2(R * 0.09, R * 0.055);
  float dLug = length(max(lBox, 0.0)) + min(max(lBox.x, lBox.y), 0.0);
  float lugMask = 1.0 - smoothstep(-0.018, 0.018, dLug);

  float onSkirt = step(0.0, dDeck);
  float rimBand = smoothstep(R * 0.87, R * 0.98, rDeck);
  float innerRing = 1.0 - smoothstep(0.018, 0.05, abs(rDeck - R * 0.62));
  float spec = pow(0.5 + 0.5 * cos(atan(deckP.y, deckP.x) * 2.0 - 0.85), 3.0) * clamp(p_sheen, 0.2, 1.8);

  vec3 deckCol = mix(c0, c1, clamp(max(rimBand * 0.72, max(lugMask * 0.78, innerRing * 0.42)), 0.0, 1.0));
  deckCol = mix(deckCol, c2, clamp(spec * 0.56 * (1.0 - rimBand * 0.6), 0.0, 1.0));
  vec3 skirtCol = mix(c1, c0, 0.25 + 0.35 * (0.5 + 0.5 * cos(uv.x * 3.0)));
  vec3 surface = mix(deckCol, skirtCol, onSkirt);

  vec3 col = mix(c0, inked(surface, d), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Rotating hard-shell suitcase with top handle, twin caster wheels, vertical shell ribs, pale horizontal cling-film
 * wrap bands, and a sweeping specular booth-light sheen gliding across the wrapped corners.
 */
export const wrappedSuitcase = defineShape({
  name: 'wrapped-suitcase',
  about: 'A rotating hard-shell suitcase wrapped in pale cling-film bands catching booth light. c0 hard-shell body, c1 side face, wheels and shell ribs, c2 glossy cling-film sheen and corner bands.',
  thin: '',
  params: {
    /** Whole turns per layer period (read from U). */
    spin: 1,
    /** Extra turn offset, in turns. */
    turn: 0,
    /** Number of horizontal cling-film wrap bands across the suitcase, 2..7. */
    layers: 4,
    /** Booth-light sheen strength across the film bands and corners, 0.25..1.85. */
    sheen: 1,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float rotA = 6.2831853 * (p_spin * U + p_turn);
  float c = cos(rotA);
  float s = sin(rotA);
  float faceW = 0.44;
  float sideW = 0.20;
  float halfW = faceW * abs(c) + sideW * abs(s);
  float halfH = 0.50;
  // Moving vertical corner ridge separating the front hard-shell panel from the rotating side panel.
  float cornerX = (faceW * abs(c) - sideW * abs(s)) * sign(c * s + 1e-5);

  vec2 p = uv + vec2(0.0, 0.04);
  float dBody = sdRoundBox(p, vec2(halfW, halfH), 0.085);

  // Retractable carry handle loop at the top of the suitcase.
  vec2 hP = p - vec2(0.0, halfH + 0.06);
  float handleW = max(0.11, 0.20 * abs(c) + 0.07 * abs(s));
  float dHandleOut = sdRoundBox(hP, vec2(handleW, 0.11), 0.04);
  float dHandleIn = sdRoundBox(hP, vec2(max(handleW - 0.055, 0.03), 0.055), 0.02);
  float dHandle = max(dHandleOut, -dHandleIn);

  // Compact caster wheels tucked neatly under the bottom corners.
  vec2 wP = vec2(abs(p.x) - max(halfW - 0.09, 0.06), p.y + halfH + 0.045);
  float dWheels = length(wP) - 0.055;

  float d = min(min(dBody, dHandle), dWheels);
  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(d, 0.14) * edgeFade;
  float glowA = EDGE * 0.35 * clamp(p_sheen, 0.2, 1.8) * halo(max(dBody, 0.0), 0.14) * edgeFade;
  float a = max(solid, glowA);

  // Crisp 3D face vs side shading across the moving corner ridge + moulded vertical suitcase grooves.
  float onSide = smoothstep(cornerX - 0.025, cornerX + 0.025, p.x);
  float ribs = 0.5 + 0.5 * cos((p.x - cornerX) * 26.0);
  float isHardware = max(step(dHandle, dBody), step(dWheels, dBody));
  vec3 shell = mix(c0, c1, clamp(max(onSide * 0.62 + (1.0 - ribs) * 0.22, isHardware * 0.82), 0.0, 1.0));

  // Layered cling-film wrap bands wrapping horizontally with a subtle spiral pitch across the suitcase corners.
  float nBands = max(2.0, floor(p_layers + 0.5));
  float bandY = (p.y + halfH) / (2.0 * halfH);
  float bandWave = 0.5 + 0.5 * cos((bandY * nBands + 0.09 * p.x * sign(c + 1e-4)) * 6.2831853);
  float bandEdge = smoothstep(0.74, 0.95, bandWave) * step(dBody, -0.01);
  // Sweeping booth-light specular sheen stripe gliding across the wrapped shell & catching the turning corner edge.
  float sheenPos = sin(rotA * 2.0) * halfW * 0.72;
  float sheenW = 0.075 + 0.085 * clamp(p_sheen, 0.2, 1.8);
  float sheenStripe = smoothstep(sheenW, 0.0, abs(p.x - sheenPos - 0.16 * p.y)) * step(dBody, -0.01);
  float cornerGlint = (1.0 - smoothstep(0.0, 0.065, abs(p.x - cornerX))) * step(dBody, -0.01);

  float filmLit = clamp((bandEdge * 0.44 + sheenStripe * 0.68 + cornerGlint * 0.55) * (0.45 + 0.55 * clamp(p_sheen, 0.2, 1.8)), 0.0, 1.0);
  vec3 wrapped = mix(shell, c2, filmLit);

  vec3 col = mix(c0, inked(wrapped, d), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Compact vertical cling-film roll spool riding the side dispenser mast as it feeds film onto the suitcase.
 */
export const filmRollSpool = defineShape({
  name: 'film-roll-spool',
  about: 'A vertical clear cling-film roll on a metal dispenser core. c0 translucent film roll, c1 inner core caps, c2 specular film edge highlight.',
  thin: '',
  params: {
    /** Roll half-width as a share of the quad half-size. */
    width: 0.34,
    /** Roll half-height as a share of the quad half-size. */
    height: 0.62,
    /** Gloss sheen strength along the roll cylinder, 0.25..1.85. */
    sheen: 1,
  },
  glsl: `float sdSpoolBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float w = clamp(p_width, 0.18, 0.48);
  float h = clamp(p_height, 0.35, 0.72);
  float dRoll = sdSpoolBox(uv, vec2(w, h), 0.07);
  vec2 capP = vec2(uv.x, abs(uv.y) - (h + 0.05));
  float dCap = sdSpoolBox(capP, vec2(w * 0.65, 0.07), 0.03);
  float d = min(dRoll, dCap);

  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(d, 0.14) * edgeFade;
  float glowA = EDGE * 0.35 * clamp(p_sheen, 0.2, 1.8) * halo(max(dRoll, 0.0), 0.12) * edgeFade;
  float a = max(solid, glowA);

  float isCap = step(dCap, dRoll);
  float cylShade = smoothstep(-w, w, uv.x);
  float glossLine = smoothstep(w * 0.35, 0.0, abs(uv.x + w * 0.35)) * (1.0 - isCap);
  vec3 col = mix(c0, c1, clamp(max(isCap * 0.92, cylShade * 0.45), 0.0, 1.0));
  col = mix(col, c2, clamp(glossLine * (0.45 + 0.45 * clamp(p_sheen, 0.2, 1.8)), 0.0, 1.0));

  vec3 outCol = mix(c0, inked(col, d), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

// ---- 3D solid meshes (right, away, height; CCW outward winding; flat face normals computed by core/mesh-solids).
function buildMesh() {
  const positions: number[] = [];
  const indices: number[] = [];
  const v = (x: number, y: number, z: number): number => {
    const i = positions.length / 3;
    positions.push(x, y, z);
    return i;
  };
  const tri = (a: number, b: number, c: number): void => {
    indices.push(a, b, c);
  };
  const quad = (a: number, b: number, c: number, d: number): void => {
    indices.push(a, b, c, a, c, d);
  };
  const prismZ = (rings: ReadonlyArray<{ z: number; pts: ReadonlyArray<readonly [number, number]> }>): void => {
    const idx = rings.map((r) => r.pts.map(([x, y]) => v(x, y, r.z)));
    const n = rings[0]!.pts.length;
    for (let j = 0; j < idx.length - 1; j++) {
      const a = idx[j]!;
      const b = idx[j + 1]!;
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        quad(a[i]!, a[k]!, b[k]!, b[i]!);
      }
    }
    const bot = rings[0]!;
    const botC = v(
      bot.pts.reduce((s, p) => s + p[0], 0) / n,
      bot.pts.reduce((s, p) => s + p[1], 0) / n,
      bot.z,
    );
    const botR = idx[0]!;
    for (let i = 0; i < n; i++) tri(botC, botR[(i + 1) % n]!, botR[i]!);
    const top = rings[rings.length - 1]!;
    const topC = v(
      top.pts.reduce((s, p) => s + p[0], 0) / n,
      top.pts.reduce((s, p) => s + p[1], 0) / n,
      top.z,
    );
    const topR = idx[idx.length - 1]!;
    for (let i = 0; i < n; i++) tri(topC, topR[i]!, topR[(i + 1) % n]!);
  };
  const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, ang = 0): void => {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const rot = (x: number, y: number): [number, number] => [cx + x * c - y * s, cy + x * s + y * c];
    const pts: [number, number][] = [rot(-hx, -hy), rot(hx, -hy), rot(hx, hy), rot(-hx, hy)];
    prismZ([
      { z: cz - hz, pts },
      { z: cz + hz, pts },
    ]);
  };
  const circle = (r: number, n: number, cx = 0, cy = 0): [number, number][] =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  const cylY = (cx: number, cy: number, cz: number, r: number, hy: number, n: number): void => {
    const a: number[] = [];
    const b: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const x = cx + Math.cos(t) * r;
      const z = cz + Math.sin(t) * r;
      a.push(v(x, cy - hy, z));
      b.push(v(x, cy + hy, z));
    }
    const ca = v(cx, cy - hy, cz);
    const cb = v(cx, cy + hy, cz);
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      quad(a[i]!, b[i]!, b[k]!, a[k]!);
      tri(ca, a[i]!, a[k]!);
      tri(cb, b[k]!, b[i]!);
    }
  };
  const roundedRect = (hx: number, hy: number, r: number): [number, number][] => {
    const pts: [number, number][] = [];
    const corners: readonly [number, number, number][] = [
      [hx - r, -hy + r, -Math.PI / 2],
      [hx - r, hy - r, 0],
      [-hx + r, hy - r, Math.PI / 2],
      [-hx + r, -hy + r, Math.PI],
    ];
    for (const [cx, cy, a0] of corners) {
      for (let i = 0; i < 3; i++) {
        const a = a0 + (i / 2) * (Math.PI / 2);
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    }
    return pts;
  };
  return { positions, indices, prismZ, box, circle, cylY, roundedRect };
}

/** Brushed-steel turntable platter (unit radius, z = 0..0.214) with bevelled skirt and raised centre hub. */
export const turntablePlatter = {
  kind: 'lathe' as const,
  segments: 14,
  profile: [
    [0.95, 0],
    [1.0, 0.035],
    [1.0, 0.165],
    [0.94, 0.2],
    [0.62, 0.2],
    [0.59, 0.214],
    [0, 0.214],
  ] as const,
};

/** Radial traction lug sitting around the outer rim of the turntable platter. */
export const turntableLug = {
  kind: 'extrude' as const,
  depth: 0.09,
  bevel: 0.008,
  outline: [
    [-0.085, 0],
    [0.085, 0],
    [0.085, 0.044],
    [-0.085, 0.044],
  ] as const,
};

/** Hard-shell suitcase body (halfW 0.44, halfD 0.20, z = 0.09..1.09) with vertical moulded ribs; base at z = 0. */
export const suitcaseBody = (() => {
  const m = buildMesh();
  const bodyFull = m.roundedRect(0.44, 0.2, 0.065);
  const bodyBevel = m.roundedRect(0.405, 0.175, 0.055);
  m.prismZ([
    { z: 0.09, pts: bodyBevel },
    { z: 0.135, pts: bodyFull },
    { z: 1.045, pts: bodyFull },
    { z: 1.09, pts: bodyBevel },
  ]);
  for (const x of [-0.22, 0, 0.22]) {
    m.box(x, -0.206, 0.59, 0.036, 0.014, 0.42);
    m.box(x, 0.206, 0.59, 0.036, 0.014, 0.42);
  }
  return { kind: 'custom' as const, positions: m.positions, indices: m.indices };
})();

/** Retractable carry handle arch seated on top of the suitcase body (open centre preserved in 2D silhouette). */
export const suitcaseHandle = {
  kind: 'extrude' as const,
  depth: 0.068,
  bevel: 0.008,
  outline: [
    [-0.205, 1.07],
    [-0.145, 1.07],
    [-0.145, 1.2],
    [0.145, 1.2],
    [0.145, 1.07],
    [0.205, 1.07],
    [0.205, 1.25],
    [0.175, 1.28],
    [-0.175, 1.28],
    [-0.205, 1.25],
  ] as const,
};

/** Pair of wide corner caster wheels tucked beneath the suitcase (bottom touching z = 0). */
export const suitcaseWheel = {
  kind: 'extrude' as const,
  depth: 0.24,
  bevel: 0.012,
  outline: Array.from({ length: 8 }, (_, i): [number, number] => {
    const a = (i / 8) * Math.PI * 2;
    return [Math.cos(a) * 0.052, 0.052 + Math.sin(a) * 0.052];
  }),
};
