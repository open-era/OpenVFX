import { defineShape } from '../core/define.ts';

/** Quad padding around the wall rectangle, so the shader edge fades inside its own quad. */
export const WALL_PAD = 1.06;
/** Half of the mortar joint in wall-normalised q units: the same in shaders and solid bricks. */
export const WALL_GAP = 0.042;

const WALL_EDGE = (1 / WALL_PAD).toFixed(4);
const GRID = `
  float ch = 2.0 / max(p_rows, 1.0);
  float bl = p_bond * ch;
  float rowF = (q.y + 1.0) / ch;
  float row = floor(rowF);
  float parity = mod(row, 2.0);
  float uu = q.x / bl - parity * 0.5;
  float column = floor(uu);
  float lx = (uu - column - 0.5) * bl;
  float ly = (fract(rowF) - 0.5) * ch;
  float dFace = min(bl * 0.5 - abs(lx), ch * 0.5 - abs(ly)) - p_gap;
`;

const FLOW = `
  float lane = vnoise(vec2(q.x * 7.5 + PLAY * 19.0, 2.3));
  float laneMask = smoothstep(0.58, 0.74, lane) * (1.0 - smoothstep(0.9, 1.0, lane));
  float flowPh = fract(q.y * 0.62 + T * p_flow + lane * 5.0 + 0.7 * vnoise(vec2(q.x * 11.0, 7.0)));
  float run = smoothstep(0.55, 0.8, flowPh) * (1.0 - smoothstep(0.88, 0.98, flowPh));
  float riv = laneMask * run * clamp(p_wet, 0.0, 1.6);
`;

/** Wet brick face, damp mortar bed and (with pass 1) the wet gloss and rivulets laid over the solid bricks. */
export const wetBrickFace = defineShape({
  name: 'wet-brick-face',
  about: 'A wall of staggered wet bricks with dark mortar, glossy top rims and slow rivulets running down.',
  params: { rows: 7, bond: 2.2, gap: 0.042, relief: 1, wet: 1, flow: 0.6667, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.06 * vec2(ASPECT, 1.0);
  float dw = max(abs(uv.x), abs(uv.y)) - ${WALL_EDGE};
  float wall = fillw(dw, 0.055);
  ${GRID}
  float face = fillw(-dFace, 0.05);
  float tile = hash21(vec2(column + 1.5, row + 0.5) + vec2(PLAY * 37.13, PLAY * 11.7));
  float grain = vnoise(q * vec2(7.5, 7.5) + PLAY * 13.0);
  float wetK = clamp(p_wet, 0.0, 1.6);
  float rel = clamp(p_relief, 0.15, 2.2);
  float bw = max(bl - 2.0 * p_gap, 0.001);
  float bh = max(ch - 2.0 * p_gap, 0.001);
  float tx = clamp((lx + bl * 0.5 - p_gap) / bw, 0.0, 1.0);
  float ty = clamp((ly + ch * 0.5 - p_gap) / bh, 0.0, 1.0);
  float lipH = clamp(0.14 + 0.1 * rel, 0.08, 0.42);
  float lip = smoothstep(1.0 - lipH, 1.0, ty) * (0.55 + 0.45 * sin(tx * 3.1416)) * wetK;
  ${FLOW}
  float glint = step(0.93, hash21(vec2(column + 3.7, row + 1.3) + vec2(PLAY * 7.0))) * lip * 0.8;
  if (p_pass > 0.5) {
    float gl = clamp(0.5 * lip + 0.8 * riv + glint, 0.0, 1.0);
    vec3 gc = mix(c2, c1, clamp(0.2 + 0.5 * riv, 0.0, 1.0));
    if (EDGE < 0.2) return vec4(gc, step(0.24, gl) * wall);
    return vec4(gc, gl * wall);
  }

  vec3 brick = mix(c0, c1, 0.18 + 0.58 * tile);
  brick *= 0.72 + 0.24 * grain;
  float bev = 0.16 * rel;
  brick *= mix(1.0 - bev, 1.0 + bev * 0.45, smoothstep(0.0, 1.0, ty));
  brick = mix(brick, brick * 0.68, 0.4 * clamp(wetK, 0.0, 1.0));
  brick = mix(brick, c2, clamp(0.34 * lip, 0.0, 0.55));

  vec3 mortar = mix(c0, c1, 0.1 + 0.18 * grain) * (0.3 - 0.04 * clamp(wetK, 0.0, 1.0));
  vec3 shade = mix(mortar, brick, face);
  shade = mix(shade, c2, clamp(0.42 * riv, 0.0, 0.7));
  shade = mix(shade, c2, clamp(glint, 0.0, 0.6));

  shade = inked(shade, max(-dFace, dw));
  return vec4(shade, wall);
}`,
});

/** The descending band of blue light, masked to the same brick grid and wet rivulets. */
export const wetBrickPulse = defineShape({
  name: 'wet-brick-pulse',
  about: 'A bright band of light descending a brick wall, crest hot, body luminous and tail fading above.',
  params: { rows: 7, bond: 2.2, gap: 0.042, band: 0.42, tail: 0.5, sweep: 0.78, hold: 0, wet: 1, bricks: 1, flow: 0.6667 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.06 * vec2(ASPECT, 1.0);
  float dw = max(abs(uv.x), abs(uv.y)) - ${WALL_EDGE};
  float wall = fillw(dw, 0.055);
  float yF;
  if (p_hold > 0.5) {
    yF = -0.2 - p_band * 0.55;
  } else {
    float prog = clamp(U / max(0.08, p_sweep), 0.0, 1.0);
    yF = 1.03 - (2.06 + p_band + p_tail) * prog;
  }
  float d = q.y - yF;
  float over = clamp((d - p_band) / max(0.002, p_tail), 0.0, 1.0);
  float within = clamp(d / max(0.05, p_band), 0.0, 1.0);
  float head = smoothstep(-0.025, 0.04, d);
  float profile = head * mix(1.0, 0.68, within) * (1.0 - smoothstep(0.0, 1.0, over));
  float crest = smoothstep(-0.02, 0.03, d) * (1.0 - smoothstep(0.05, 0.17, d));
  float grain = vnoise(q * vec2(6.0, 4.0) + PLAY * 9.0);
  float light = profile * (0.72 + 0.28 * grain) + crest * 0.4;
  float face = 1.0;
  float gridW = 0.88;
  ${GRID}
  ${FLOW}
  if (p_bricks > 0.5) {
    face = fillw(-dFace, 0.05);
    gridW = mix(0.55, 1.0, face) + 0.85 * riv;
  } else {
    gridW = 0.88 + 0.25 * riv;
  }
  light *= gridW;
  vec3 shade = mix(c0, c1, clamp(0.1 + 0.72 * over + 0.18 * (1.0 - face), 0.0, 1.0));
  shade = mix(shade, c2, clamp(crest * 0.9 + 0.35 * riv, 0.0, 1.0));
  float a;
  if (EDGE < 0.2) {
    shade = mix(c0, c1, step(0.5, over + 0.25 * (1.0 - face)));
    shade = mix(shade, c2, step(0.42, crest + 0.2 * riv));
    a = step(0.28, light) * wall;
  } else {
    a = clamp(light * 0.9, 0.0, 1.0) * wall;
  }
  return vec4(shade, a);
}`,
});

/** A pool of blue light thrown onto the wet floor at the foot of the wall, with ripples spreading out. */
export const wetSpill = defineShape({
  name: 'wet-spill',
  about: 'An elongated puddle of light on the wet ground at a wall foot with two rings spreading out.',
  params: { lift: 1, wave: 0.5, ring: 0.7, spread: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float edge = fillw(max(abs(uv.x), abs(uv.y)) - 0.95, 0.06);
  vec2 c = vec2(0.0, 0.3);
  float r = length((uv - c) * vec2(1.0, 1.5));
  float pool = 1.0 - smoothstep(0.08, p_spread, r);
  float w = p_wave;
  float ring1 = 1.0 - smoothstep(0.0, 0.085, abs(r - w * 0.82));
  float ring2 = 1.0 - smoothstep(0.0, 0.07, abs(r - fract(w + 0.5) * 0.82));
  float rings = (ring1 + ring2 * 0.85) * (1.0 - 0.55 * w) * p_ring;
  float lit = (pool * 0.68 + rings * 0.9) * p_lift;
  vec3 shade = mix(c0, c1, clamp(pool * 0.22 + rings * 0.55, 0.0, 1.0));
  shade = mix(shade, c2, clamp(rings * 0.8, 0.0, 1.0));
  float a;
  if (EDGE < 0.2) {
    shade = mix(c0, c1, step(0.45, pool * 0.22 + rings * 0.55));
    shade = mix(shade, c2, step(0.45, rings));
    a = step(0.26, lit) * edge;
  } else {
    a = clamp(lit, 0.0, 1.0) * edge;
  }
  return vec4(shade, a);
}`,
});

export interface BrickGeometry {
  kind: 'custom';
  positions: number[];
  indices: number[];
}

export interface WetBrickField {
  /** Half-width of the wall in units. */
  span: number;
  /** Height of the wall in units. */
  height: number;
  rows: number;
  bond: number;
  /** Half of the mortar joint in wall-normalised q units (WALL_GAP). */
  gap: number;
  /** How far the thickest brick projects toward the viewer. */
  relief: number;
  salt: number;
}

function hash3(a: number, b: number, salt: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

function addTri(positions: number[], indices: number[], a: number[], b: number[], c: number[],
  nx: number, ny: number, nz: number): void {
  const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!;
  const vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  if (Math.hypot(cx, cy, cz) < 1e-12) return;
  const base = positions.length / 3;
  positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!);
  if (cx * nx + cy * ny + cz * nz < 0) indices.push(base, base + 2, base + 1);
  else indices.push(base, base + 1, base + 2);
}

/**
 * Solid staggered bricks standing on their bed, registered to the wet-brick-face and wet-brick-pulse grids:
 * local x is right, y is away (front faces toward the viewer at negative y), z is up about the wall centre.
 */
export function wetBrickWall(o: WetBrickField): BrickGeometry {
  const S = o.height * 0.5;
  const asp = o.span / S;
  const ch = 2 / Math.max(1, o.rows);
  const bl = o.bond * ch;
  const g = o.gap;
  const positions: number[] = [];
  const indices: number[] = [];
  const cols = Math.ceil((2 * asp) / bl) + 3;
  for (let row = 0; row < o.rows; row += 1) {
    const qy0 = -1 + row * ch;
    const qy1 = qy0 + ch;
    const shift = 0.5 * bl * (row % 2);
    const first = Math.floor((-asp - shift) / bl) - 1;
    for (let c = first; c < first + cols * 2; c += 1) {
      const cx = shift + (c + 0.5) * bl;
      const x0q = Math.max(cx - bl * 0.5 + g, -asp);
      const x1q = Math.min(cx + bl * 0.5 - g, asp);
      const y0q = Math.max(qy0 + g, -1);
      const y1q = Math.min(qy1 - g, 1);
      if (x1q - x0q >= 0.03 && y1q - y0q >= 0.03) {
        const x0 = x0q * S, x1 = x1q * S, z0 = y0q * S, z1 = y1q * S;
        const depth = hash3(c, row, o.salt);
        const t = o.relief * (0.78 + 0.22 * depth);
        const fl = [x0, -t, z0], fr = [x1, -t, z0], tr = [x1, -t, z1], tl = [x0, -t, z1];
        const bl0 = [x0, 0, z0], br0 = [x1, 0, z0], tr0 = [x1, 0, z1], tl0 = [x0, 0, z1];
        // Front face toward the viewer (-away).
        addTri(positions, indices, fl, fr, tr, 0, -1, 0);
        addTri(positions, indices, fl, tr, tl, 0, -1, 0);
        // Four sides back to the mortar bed.
        addTri(positions, indices, bl0, br0, fr, 0, 0, -1);
        addTri(positions, indices, bl0, fr, fl, 0, 0, -1);
        addTri(positions, indices, tl, tr, tr0, 0, 0, 1);
        addTri(positions, indices, tl, tr0, tl0, 0, 0, 1);
        addTri(positions, indices, fl, tl, tl0, -1, 0, 0);
        addTri(positions, indices, fl, tl0, bl0, -1, 0, 0);
        addTri(positions, indices, fr, br0, tr0, 1, 0, 0);
        addTri(positions, indices, fr, tr0, tr, 1, 0, 0);
      }
    }
  }
  return { kind: 'custom', positions, indices };
}
