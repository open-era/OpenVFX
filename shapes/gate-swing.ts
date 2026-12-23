import { defineShape } from '../core/define.ts';

// One gate leaf swinging in a simple ground-perspective projection shared by the leaf and its cast shadow.
// Local leaf coordinates are (L along the leaf from the hinge, h up from the ground); the ground line at leaf
// distance L sits at screen y = hingeY - ky * L * sin(angle), and height foreshortens by (1 + kz * depth).

export const gateSwingSlab = defineShape({
  name: 'gate-swing-slab',
  about: 'A worn concrete slab with expansion joints, aggregate speckle, hairline cracks, a rust stain at the hinge and a back lip.',
  params: { grain: 0, wear: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 2.5;
  float F = 2.5;
  float d = max(max(-2.42 - p.x, p.x - 2.42), max(-2.35 - p.y, p.y - 0.20));
  vec2 g = vec2(p_grain * 1.37, p_grain * 0.71);
  float mott = fbm(p * 1.35 + g);
  float coarse = fbm(p * 0.62 - g * 0.5 + 4.3);
  float broom = vnoise(vec2(p.x * 1.4 + g.x, p.y * 19.0));
  vec3 base = mix(c0, c1, 0.48 + 0.36 * mott + 0.18 * (coarse - 0.5));
  base = mix(base, c0, 0.18 * (broom - 0.5));
  // Worn pale repairs and damp patches pick up the accent role.
  base = mix(base, c2, 0.4 * smoothstep(0.4, 0.82, coarse) * (0.7 + 0.3 * p_wear));
  // Aggregate pebbles scattered through the pour.
  vec2 cell = floor(p * 7.0 + g);
  vec2 f = fract(p * 7.0 + g) - 0.5;
  float rnd = hash21(cell);
  vec2 off = (vec2(hash21(cell + 2.3), hash21(cell + 5.1)) - 0.5) * 0.45;
  float pebble = length(f - off) - (0.11 + 0.15 * rnd);
  float peb = fillw(pebble, 0.12) * step(0.68, rnd);
  base = mix(base, rnd > 0.82 ? c2 : mix(c0, c1, 0.2) * 0.5, 0.62 * peb);
  // Expansion joints cut the slab into pours.
  float joint = min(min(abs(p.x + 0.82), abs(p.x - 0.88)), abs(p.y + 1.0));
  float groove = 1.0 - smoothstep(0.0, 0.045, joint);
  base = mix(base, mix(c0, c1, 0.12) * 0.4, 0.82 * groove);
  base = mix(base, c1, 0.35 * (1.0 - smoothstep(0.0, 0.03, abs(joint - 0.075))));
  // Hairline cracks wandering out from the joints.
  float crack = abs(p.x + 0.55 + 0.22 * sin(p.y * 5.5 + 0.8) + 0.07 * sin(p.y * 17.0));
  float crackMask = (1.0 - smoothstep(0.0, 0.016, crack)) * smoothstep(-1.9, -1.7, p.y) * (1.0 - smoothstep(-0.45, -0.25, p.y));
  float fork = abs(p.y + 1.35 + 0.18 * sin(p.x * 6.0 + 1.2) + 0.06 * sin(p.x * 15.0));
  float forkMask = (1.0 - smoothstep(0.0, 0.014, fork)) * smoothstep(0.1, 0.3, p.x) * (1.0 - smoothstep(1.9, 2.1, p.x));
  base = mix(base, mix(c0, c1, 0.1) * 0.38, 0.85 * max(crackMask, forkMask));
  // Rust and oil stain spreading from the hinge foot.
  float stain = 1.0 - smoothstep(0.12, 0.62, length((p - vec2(-1.42, -0.46)) * vec2(0.85, 1.55)));
  base = mix(base, mix(c0, c1, 0.1) * 0.5, 0.6 * stain * (0.6 + 0.4 * mott));
  base = mix(base, c2, 0.22 * stain * smoothstep(0.4, 0.7, coarse));
  // Back lip: the thickness of the slab along its rear edge and a worn bright top line.
  float lip = smoothstep(0.105, 0.14, p.y);
  base = mix(base, mix(c0, c1, 0.15) * 0.7, 0.8 * lip);
  base = mix(base, c2, 0.45 * (1.0 - smoothstep(0.0, 0.025, abs(p.y - 0.115))));
  float D = d * 2.0 / F;
  return vec4(inked(base, D), fillw(D, 0.3));
}`,
});

const LEAF_DISTANCE = `float leafD(float L, float h, float W, float H, float bars, float g) {
  float w = 0.05 * g;
  float fr = 0.075 * g;
  float tipH = 0.2 * g;
  float d = max(abs(L - (0.02 + fr)) - fr, max(-h - 0.01, h - H));
  d = min(d, max(abs(L - (W - 0.02 - fr)) - fr, max(-h - 0.01, h - H)));
  d = min(d, max(max(-L, L - W), abs(h - 0.16) - 0.085 * g));
  d = min(d, max(max(-L, L - W), abs(h - (H - 0.10)) - 0.075 * g));
  d = min(d, max(max(-L, L - W), abs(h - 0.55 * H) - 0.045 * g));
  float n = clamp(floor(bars + 0.5), 1.0, 12.0);
  float L0 = 0.04 + 2.0 * fr;
  float stepL = (W - 2.0 * L0) / (n + 1.0);
  float idx = clamp(floor((L - L0) / max(stepL, 0.001) + 0.5), 1.0, n);
  float Lb = L0 + idx * stepL;
  d = min(d, max(abs(L - Lb) - w, max(0.07 - h, h - (H - 0.02))));
  float t = clamp((h - (H - 0.06)) / (tipH + 0.06), 0.0, 1.0);
  d = min(d, max(abs(L - Lb) - mix(w * 1.85, 0.0, t), max((H - 0.08) - h, h - (H + tipH))));
  return d;
}`;

export const gateSwingShadow = defineShape({
  name: 'gate-swing-shadow',
  about: 'The latticed cast shadow of a hinged gate leaf, projected onto a concrete floor and clipped to the slab.',
  params: { hingeX: -1.66, hingeY: -0.32, width: 2.3, height: 1.9, angle: 0.12, bars: 6, gauge: 1, ky: 0.22, sx: 0.55, sz: -0.25 },
  glsl: `${LEAF_DISTANCE}
vec4 shape(vec2 uv) {
  vec2 p = uv * 2.5;
  float F = 2.5;
  float c = cos(p_angle), s = sin(p_angle);
  float Zg = (p_hingeY - p.y) / p_ky;
  float dX = p.x - p_hingeX;
  float det = c * p_sz - s * p_sx;
  det = (det < 0.0 ? -1.0 : 1.0) * max(abs(det), 0.08);
  float L = (dX * p_sz - Zg * p_sx) / det;
  float h = (c * Zg - s * dX) / det;
  float d = leafD(L, h, p_width, p_height, p_bars, p_gauge);
  float slab = max(max(-2.42 - p.x, p.x - 2.42), max(-2.35 - p.y, p.y - 0.20));
  d = max(d, slab);
  float D = d * 2.0 / F;
  vec3 sh = mix(c0, c1, 0.18) * 0.42;
  sh = mix(sh, c2, 0.12 * smoothstep(-0.35, 0.0, D));
  return vec4(sh, fillw(D, 0.3));
}`,
});

export const gateSwingLeaf = defineShape({
  name: 'gate-swing-leaf',
  about: 'A hinged iron gate leaf with rails, vertical bars and spear finials, swinging in ground perspective from a fixed hinge post.',
  params: { hingeX: -1.66, hingeY: -0.32, width: 2.3, height: 1.9, angle: 0.12, bars: 6, gauge: 1, ky: 0.22, kz: 0.085 },
  glsl: `${LEAF_DISTANCE}
vec4 shape(vec2 uv) {
  vec2 p = uv * 2.5;
  float F = 2.5;
  float c = cos(p_angle), s = sin(p_angle);
  float L = (p.x - p_hingeX) / max(c, 0.18);
  float Z = L * s;
  float gy = p_hingeY - p_ky * Z;
  float sc = 1.0 + p_kz * Z;
  float h = (p.y - gy) / max(sc, 0.35);
  float g = p_gauge;
  float w = 0.05 * g;
  float fr = 0.075 * g;
  // Leaf silhouette in local coordinates.
  float dLeaf = leafD(L, h, p_width, p_height, p_bars, g);
  float L0 = 0.04 + 2.0 * fr;
  float n = clamp(floor(p_bars + 0.5), 1.0, 12.0);
  float stepL = (p_width - 2.0 * L0) / (n + 1.0);
  float idx = clamp(floor((L - L0) / max(stepL, 0.001) + 0.5), 1.0, n);
  float Lb = L0 + idx * stepL;
  // Hinge knuckles bridging leaf and post.
  float kn = min(
    min(max(abs(L + 0.02) - 0.055 * g, abs(h - 0.22 * p_height) - 0.055 * g),
        max(abs(L + 0.02) - 0.055 * g, abs(h - 0.56 * p_height) - 0.055 * g)),
    max(abs(L + 0.02) - 0.055 * g, abs(h - 0.88 * p_height) - 0.055 * g));
  dLeaf = min(dLeaf, kn);
  // Fixed hinge post standing on the slab.
  float postW = 0.075 * g;
  float postTop = p_hingeY + p_height + 0.24;
  float dPost = max(abs(p.x - p_hingeX) - postW, max(p_hingeY - 0.06 - p.y, p.y - postTop));
  dPost = min(dPost, length(p - vec2(p_hingeX, postTop + 0.06)) - 0.085 * g);
  float dAll = min(dLeaf, dPost);
  float D = dAll * 3.2 / F;
  // Brushed metal shading and a moving sheen that sweeps along the bars.
  float shade = 0.5 + 0.5 * sin(h * 2.2 - L * 1.2 + 0.7);
  float sheenPos = mix(-0.5, 0.55 * p_height + 0.35 * p_width + 0.5, U);
  float band = exp(-pow(abs((h * 0.55 + L * 0.35 - sheenPos) / 0.34), 2.0));
  vec3 metal = mix(c1, c0, 0.32 + 0.5 * shade);
  metal = mix(metal, c2, 0.8 * band);
  metal = mix(metal, c0, 0.3 * (1.0 - smoothstep(0.0, w * 0.9, abs(L - Lb))) * step(0.07, h));
  // The top rail and the spear finials are picked out in the accent metal.
  float trim = smoothstep(p_height - 0.24, p_height - 0.17, h);
  metal = mix(metal, c2, 0.55 * trim);
  vec3 post = mix(c1, c0, 0.28 + 0.3 * shade);
  post = mix(post, c2, 0.55 * band + 0.35 * (1.0 - smoothstep(0.0, 0.03 * g, abs(p.x - p_hingeX + 0.035 * g))));
  post = mix(post, c2, 0.45 * (1.0 - smoothstep(0.04, 0.12, p.y - postTop)));
  vec3 col = dPost < dLeaf ? post : metal;
  return vec4(inked(col, D), fillw(D, 0.1));
}`,
});
