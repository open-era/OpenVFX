import { defineShape } from '../core/define.ts';

/** Half thickness of a plastic star relative to its tip radius (the outline radius is 1). */
const STAR_THICK = 0.14;
/** Inner radius of the five-pointed star outline, as a share of the tip radius. */
const STAR_INNER = 0.46;

/**
 * A five-pointed star prism lying flat in the local right/away plane with its thickness along local up: the solid
 * plastic glow star stuck to a ceiling. Flat face normals, outward winding, 40 triangles.
 */
function starSolid(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const n = 10;
  const rim: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a = Math.PI / 2 + (i / n) * Math.PI * 2;
    const r = i % 2 === 0 ? 1 : STAR_INNER;
    rim.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const t = STAR_THICK;
  const positions: number[] = [0, 0, t, 0, 0, -t];
  for (const [x, y] of rim) positions.push(x, y, t);
  for (const [x, y] of rim) positions.push(x, y, -t);
  const indices: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const ti = 2 + i, tj = 2 + j, bi = 2 + n + i, bj = 2 + n + j;
    indices.push(0, ti, tj); // top cap, counterclockwise seen from above
    indices.push(1, bj, bi); // bottom cap, counterclockwise seen from below
    indices.push(bi, bj, tj, bi, tj, ti); // side wall
  }
  return { kind: 'custom', positions, indices };
}

export const CEILING_STAR_SOLID = starSolid();

/**
 * A loose cluster of five-pointed glow stars on one patch of quad, each with a hot inner heart, a mid band and a
 * rim, so a recolour reaches three roles. `size` is the star radius in quad units (a flat theme thins it as the
 * cluster dims, so its stars shrink in place to nothing instead of fading as ghosts). `glow` adds a soft halo in soft
 * themes only; in flat themes each star is drawn as crisp solid bands with the theme's ink.
 */
export const starCluster = defineShape({
  name: 'star-cluster',
  about: 'A loose cluster of five-pointed glow stars with a soft phosphor halo in soft themes.',
  thin: 'size',
  params: { count: 6, spread: 0.48, size: 0.1, glow: 0.9 },
  glsl: `float starRadius(vec2 dir, float turn) {
  float a = 0.62831853;
  float th = atan(dir.y, dir.x) - turn + a;
  th = abs(th - 2.0 * a * floor(th / (2.0 * a)) - a);
  vec2 nn = vec2(-0.2704, -0.6279);
  return -0.2704 / dot(vec2(cos(th), sin(th)), nn);
}
vec4 ceilingStar(vec2 uv, float fi, float si, float soft) {
  vec2 h = vec2(hash21(vec2(fi + 1.3, SEED * 31.7 + 5.1)), hash21(vec2(fi + 7.9, SEED * 17.3 + 2.6)));
  float ang = h.x * 6.2831853;
  float rad = p_spread * sqrt(h.y);
  vec2 p = uv - vec2(cos(ang), sin(ang)) * rad;
  float r = max(length(p), 0.0001);
  vec2 dir = p / r;
  float turn = hash21(vec2(fi + 3.7, SEED * 43.1 + 1.7)) * 6.2831853;
  float R = starRadius(dir, turn);
  float szr = si * (0.78 + 0.37 * hash21(vec2(fi + 8.3, SEED * 59.3 + 4.9)));
  float edgeR = R * szr;
  float d = r - edgeR;
  float detail = max(szr, 0.03);
  float cov = fillw(d, detail);
  vec3 col = c0;
  if (soft > 0.5) {
    float t = clamp(r / max(edgeR, 0.0001), 0.0, 1.0);
    col = mix(c2, c0, smoothstep(0.40, 0.62, t));
    col = mix(col, c1, smoothstep(0.76, 0.96, t));
  } else {
    col = c1;
    col = mix(col, c0, fillw(r - edgeR * 0.80, detail));
    col = mix(col, c2, fillw(r - edgeR * 0.54, detail));
  }
  col = inked(col, d * (0.22 / detail));
  float ha = halo(max(d, 0.0), szr * 1.25) * p_glow * soft * 0.5;
  vec3 hcol = mix(c1, c0, 0.3);
  float sa = cov + ha * (1.0 - cov);
  vec3 srgb = col * cov + hcol * ha * (1.0 - cov);
  return vec4(srgb, sa);
}
vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float si = max(p_size, 0.008);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_count) {
      vec4 s = ceilingStar(uv, float(i), si, soft);
      acc = vec4(s.rgb + acc.rgb * (1.0 - s.a), s.a + acc.a * (1.0 - s.a));
    }
  }
  for (int i = 5; i < 10; i++) {
    if (float(i) < p_count) {
      vec4 s = ceilingStar(uv, float(i), si, soft);
      acc = vec4(s.rgb + acc.rgb * (1.0 - s.a), s.a + acc.a * (1.0 - s.a));
    }
  }
  float ef = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float a = clamp(acc.a, 0.0, 1.0) * mix(1.0, ef, soft);
  vec3 col = a > 0.0001 ? acc.rgb / max(acc.a, 0.0001) : vec3(0.0);
  return vec4(col, a);
}`,
});

/**
 * Soft phosphor halos under the star clusters, lying on the ceiling plane. Five pools share one quad, each placed
 * at its cluster's spot in the quad and lit by its own level, so a cluster's halo dims with the cluster's stars.
 * Soft themes only: it returns nothing in flat themes (crisp stars carry them there).
 */
export const ceilingGlow = defineShape({
  name: 'ceiling-glow',
  about: 'Soft pools of phosphor light around overhead glow stars, one per stage, dimming with them.',
  params: {
    c0x: 0, c0y: 0, c1x: 0, c1y: 0, c2x: 0, c2y: 0, c3x: 0, c3y: 0, c4x: 0, c4y: 0,
    b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (EDGE < 0.2) return vec4(0.0);
  float o = 0.0;
  float inn = 0.0;
  float d = length(uv - vec2(p_c0x, p_c0y));
  o += halo(d, 0.44) * p_b0;
  inn += halo(d, 0.30) * p_b0;
  d = length(uv - vec2(p_c1x, p_c1y));
  o += halo(d, 0.44) * p_b1;
  inn += halo(d, 0.30) * p_b1;
  d = length(uv - vec2(p_c2x, p_c2y));
  o += halo(d, 0.44) * p_b2;
  inn += halo(d, 0.30) * p_b2;
  d = length(uv - vec2(p_c3x, p_c3y));
  o += halo(d, 0.44) * p_b3;
  inn += halo(d, 0.30) * p_b3;
  d = length(uv - vec2(p_c4x, p_c4y));
  o += halo(d, 0.44) * p_b4;
  inn += halo(d, 0.30) * p_b4;
  float sum = p_b0 + p_b1 + p_b2 + p_b3 + p_b4;
  float wash = (1.0 - smoothstep(0.12, 0.94, length(uv * vec2(0.85, 0.88)))) * sum * 0.11;
  float edge = 1.0 - smoothstep(0.82, 0.99, max(abs(uv.x), abs(uv.y)));
  float a = clamp(o * 0.5 + inn * 0.65 + wash, 0.0, 1.0) * edge;
  float gl = clamp(p_glow, 0.0, 1.6);
  a *= clamp(0.25 + 0.55 * gl, 0.0, 1.0);
  float inner = clamp(inn / max(o + inn, 0.0001) * 2.0 - 0.2, 0.0, 1.0);
  vec3 col = mix(c0, c1, inner);
  col = mix(col, c2, clamp(wash * 2.2, 0.0, 1.0));
  return vec4(col, a);
}`,
});
