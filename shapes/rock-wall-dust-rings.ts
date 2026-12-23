import { defineShape } from '../core/index.ts';

// A rough upright rock face: staggered blocks with joints, dark fissures, a lit right-hand facet per block
// and a broken skyline at the top. The silhouette stays inside the quad; `shade` darkens the receding slabs.
export const rockFace = defineShape({
  name: 'rock-face',
  about: 'An upright broken rock wall with cracked blocks, ledges and dark fissures.',
  params: { shade: 1, rough: 0.5, split: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float h = uv.y;
  float side = abs(x) - (0.78 - 0.04 * h
    + 0.04 * (vnoise(vec2(h * 3.1 + p_split * 7.0, 2.4)) - 0.5));
  float top = 0.8 + 0.07 * (vnoise(vec2(x * 3.3 + p_split * 5.0, 5.1)) - 0.5)
    - 0.04 * abs(x) + 0.03 * (vnoise(vec2(x * 9.0, 8.0)) - 0.5);
  float foot = -0.82 + 0.035 * (vnoise(vec2(x * 6.0 + p_split * 3.0, 7.7)) - 0.5);
  float d = max(max(side, h - top), foot - h);
  float mask = fillw(d, 0.075);

  // Uneven rock courses: nearly level strata broken at vertical faults into offset blocks.
  float bend = 0.1 * (vnoise(vec2(x * 1.8 + p_split * 5.0, h * 0.9)) - 0.5);
  float cols = 2.15 + p_rough * 0.8;
  float cq = (x + 0.1 * h) * cols + 0.28 * (vnoise(vec2(h * 2.2 + p_split * 3.0, 1.4)) - 0.5);
  float col = floor(cq);
  float cf = fract(cq);
  float q = (h + 0.14 * x + bend) * (2.5 + p_rough * 0.8);
  q += 0.32 * (vnoise(vec2(x * 3.4, q * 0.55 + p_split * 2.0)) - 0.5);
  // Each column runs on its own course offset, so the ledges step from block to block.
  q += 0.5 * hash21(vec2(col, 3.7 + p_split * 2.0));
  float layer = floor(q);
  float f = fract(q);
  float tone = hash21(vec2(col * 1.9 + layer * 2.3 + p_split * 4.0, layer * 1.7 + 3.1));
  float tone2 = hash21(vec2(col + 3.3, layer + 5.7));
  // Facet shading: a lit face rising through each course, a bright overhang lip and a shaded underside.
  float face = smoothstep(0.1, 0.42, f) * (1.0 - 0.45 * smoothstep(0.72, 1.0, f));
  float cap = smoothstep(0.86, 0.98, f);
  float under = (1.0 - smoothstep(0.0, 0.14, f));
  float lit = 0.16 + 0.28 * tone + 0.2 * tone2 + 0.26 * (cf - 0.5) + 0.34 * face + 0.18 * cap - 0.3 * under;
  float grain = 0.14 * (vnoise(uv * 12.0 + p_split * 4.0) - 0.5) + 0.08 * (vnoise(uv * 28.0) - 0.5);
  lit = clamp(lit + grain, 0.0, 1.0);
  vec3 rock = mix(c1, c0, smoothstep(0.34, 0.98, lit));
  rock = mix(rock, c2, smoothstep(0.88, 1.0, lit) * 0.45);
  rock = mix(rock, c2, smoothstep(0.82, 0.98, f) * 0.58);

  // Dark fissures: mostly at the fault between blocks, with a few ledge shadows.
  float cfault = (1.0 - smoothstep(0.0, 0.085, min(cf, 1.0 - cf) + 0.025 * (vnoise(uv * 17.0) - 0.5)))
    * step(0.42, hash21(vec2(col + 1.1, floor(q * 0.4) + 6.3)));
  float ledge = (1.0 - smoothstep(0.0, 0.1, f + 0.02 * (vnoise(uv * 19.0 + 4.0) - 0.5))) * step(0.5, tone);
  rock = mix(rock, c1 * 0.34, max(cfault * 0.7, ledge * 0.6));

  // Light catches the upper face; the foot falls into shade.
  rock *= 0.76 + 0.24 * smoothstep(-0.95, 0.4, h);
  rock *= p_shade;
  return vec4(inked(rock, d), mask);
}`,
});

// A circular bank of dust: rolling lumps around a rough hoop with a detached inner fringe.
export const dustRing = defineShape({
  name: 'dust-ring',
  about: 'A rough circular bank of dust with rolling lumps and a broken inner fringe.',
  params: { radius: 0.68, breadth: 0.13, crumble: 0.05, turn: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 0.001);
  vec2 q = rot2(p_turn) * dir;
  vec2 offset = vec2(8.0 * SEED, 5.0 * PLAY);
  float roll = vnoise(q * 4.5 + offset);
  float lumps = vnoise(q * 10.0 + offset + U * 0.4);
  float fleck = vnoise(uv * 23.0 + offset);
  float ridge = r - p_radius - p_breadth * 0.5 * (roll - 0.5);
  float bank = min(1.3, 0.26 + 0.68 * lumps + 0.42 * roll + 0.23 * fleck - p_crumble);
  float d = abs(ridge) - bank * p_breadth;
  float cap = smoothstep(-0.15, 0.62, ridge / p_breadth + fleck * 0.4);
  vec3 dust = mix(c1, c0, smoothstep(0.22, 0.75, roll + 0.3 * lumps));
  dust = mix(dust, c2, cap * (0.66 + 0.3 * lumps));
  return vec4(inked(dust, 2.4 * d), fillw(d, p_breadth * 1.5));
}`,
});

/** A closed lumpy dusty hoop, 240 outward-wound triangles in local x right, y up, z toward viewer. */
function buildHoop(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const major = 20;
  const minor = 6;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < major; i++) {
    const a = (i / major) * Math.PI * 2;
    const rim = 0.86 * (1 + 0.075 * Math.sin(2 * a + 0.7) + 0.045 * Math.sin(5 * a + 2.1));
    for (let j = 0; j < minor; j++) {
      const b = (j / minor) * Math.PI * 2;
      const tube = 0.21 * (1 + 0.3 * Math.sin(3 * a + 1.3 + b) + 0.16 * Math.sin(4 * a - 2 * b + 0.5));
      const rad = rim + tube * Math.cos(b);
      positions.push(rad * Math.cos(a), rad * Math.sin(a), tube * Math.sin(b) + 0.035 * Math.sin(3 * a + 0.4));
    }
  }
  const idx = (i: number, j: number): number => (i % major) * minor + (j % minor);
  for (let i = 0; i < major; i++) {
    for (let j = 0; j < minor; j++) {
      const a = idx(i, j);
      const b = idx(i + 1, j);
      const c = idx(i + 1, j + 1);
      const d = idx(i, j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom', positions, indices };
}

export const dustyHoop = buildHoop();
