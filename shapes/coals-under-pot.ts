import { defineShape } from '../core/define.ts';

// The 2D projection of the coal bed: a mound of hot, faceted lumps with glowing seams where they meet.
export const coalBed = defineShape({
  name: 'coals-under-pot-bed',
  about: 'A low mound of glowing coal lumps with bright glowing seams between them.',
  params: { pulse: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float drive = clamp(p_pulse, 0.0, 1.2);
  float edge = length(uv * vec2(0.92, 1.06)) + 0.14 * (vnoise(uv * 3.2 + 1.7) - 0.5);
  float mound = 1.0 - smoothstep(0.62, 0.98, edge);
  vec2 q = uv * vec2(3.6, 3.0) + vec2(3.1, 7.4);
  vec2 g = floor(q), f = fract(q);
  float best = 9.0, next = 9.0;
  vec2 id = g;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 c = g + o;
      vec2 h = vec2(hash21(c), hash21(c + 19.3));
      vec2 p = o + 0.12 + 0.76 * h - f;
      float d = dot(p, p);
      if (d < best) { next = best; best = d; id = c; }
      else if (d < next) { next = d; }
    }
  }
  float d1 = sqrt(best), d2 = sqrt(next);
  float seam = 1.0 - smoothstep(0.02, 0.07 + 0.1 * drive, d2 - d1);
  float face = hash21(id + 3.7);
  float core = 1.0 - smoothstep(0.04, 0.34 + 0.26 * drive, d1);
  float lit = clamp(0.16 + 0.34 * face + (0.35 + 0.35 * drive) * core, 0.0, 1.0);
  vec3 body = mix(c0, c1, lit);
  vec3 col = mix(body, c2, clamp(seam * (0.5 + 0.34 * drive) + core * (0.12 + 0.3 * drive), 0.0, 1.0));
  float a = mound * (0.84 + 0.16 * seam);
  return vec4(col, a);
}`,
});

export interface CoalBedGeometry {
  kind: 'custom';
  positions: number[];
  indices: number[];
}

/** Deterministic value in 0..1 from an integer seed (no clock, no Math.random). */
const rnd = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * The coal bed as one baked solid: a ring of faceted lumps around the pot and a heaped core under its base,
 * in effect units (right, away, up). Baked so the lumps stay put across loop periods and cost one draw item.
 */
export function coalBedGeometry(bedR: number, coalR: number): CoalBedGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  let n = 0;
  const ring = 5;
  const addLump = (x: number, y: number, z: number, rx: number, ry: number, rz: number): void => {
    const base = positions.length / 3;
    const rot = rnd(n++) * Math.PI * 2;
    positions.push(x + (rnd(n++) - 0.5) * rx * 0.28, y + (rnd(n++) - 0.5) * ry * 0.28, z + rz * 0.95);
    for (let i = 0; i < ring; i++) {
      const a = rot + (i / ring) * Math.PI * 2 + (rnd(n++) - 0.5) * 0.36;
      const rr = 0.82 + 0.34 * rnd(n++);
      positions.push(x + Math.cos(a) * rx * rr, y + Math.sin(a) * ry * rr, z + (rnd(n++) - 0.5) * rz * 0.2);
    }
    const bottom = positions.length / 3;
    positions.push(x + (rnd(n++) - 0.5) * rx * 0.28, y + (rnd(n++) - 0.5) * ry * 0.28, z - rz * 0.42);
    for (let i = 0; i < ring; i++) {
      const a = base + 1 + i;
      const b = base + 1 + ((i + 1) % ring);
      indices.push(base, a, b);
      indices.push(bottom, b, a);
    }
  };
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (rnd(n++) - 0.5) * 0.24;
    const r = bedR * (0.84 + 0.32 * rnd(n++));
    const s = coalR * (0.8 + 0.45 * rnd(n++));
    addLump(Math.cos(a) * r, Math.sin(a) * r, s * 0.16, s, s * (0.82 + 0.36 * rnd(n++)), s * (1.0 + 0.42 * rnd(n++)));
  }
  for (let i = 0; i < 10; i++) {
    const a = rnd(n++) * Math.PI * 2;
    const r = bedR * (0.1 + 0.36 * rnd(n++));
    const s = coalR * (0.72 + 0.4 * rnd(n++));
    addLump(Math.cos(a) * r, Math.sin(a) * r, s * 0.34, s, s * (0.82 + 0.36 * rnd(n++)), s * (0.96 + 0.4 * rnd(n++)));
  }
  return { kind: 'custom', positions, indices };
}
