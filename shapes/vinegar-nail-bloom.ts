// Shapes for the vinegar reaction: a shallow pool of clear liquid with a lit meniscus rim, a brown stain that
// creeps outward from the submerged nails, the billowing dye-cloud fallback and the cluster of pointed nails.
import { defineShape } from '../core/define.ts';

/** The clear liquid pool on the ground: pale depth, drifting caustic lines, a lit meniscus lip. */
export const vinegarPool = defineShape({
  name: 'vinegar-pool',
  about: 'A shallow round pool of clear liquid seen from above or in ground space, with a glossy meniscus rim.',
  params: { radius: 0.84, wobble: 0.045, phase: 0, lines: 2.2, rim: 0.07, glint: 0.6, ripple: 0 },
  glsl: `
float poolEdge(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float w = 1.0 + p_wobble * (vnoise(vec2(cos(ang) * 1.9 + p_phase * 6.2831853, sin(ang) * 1.9 + 0.4)) * 2.0 - 1.0);
  return length(uv) - p_radius * w;
}
vec4 shape(vec2 uv) {
  float edge = poolEdge(uv);
  float inside = clamp(-edge / 0.16, 0.0, 1.0);
  float deep = clamp(-edge / 0.34, 0.0, 1.0);
  float k = p_phase * 6.2831853;
  float ang = atan(uv.y, uv.x);
  // Clear liquid body: pale near the centre, a touch deeper toward the rim, with slow caustic bands drifting across it.
  float rip = vnoise(uv * 2.3 + vec2(k * 0.7 + p_ripple * 1.4, -k * 0.9 - p_ripple * 0.9));
  float wave = sin((uv.x * p_lines + uv.y * (p_lines * 0.72) + rip * 1.7) * 5.6 + k * 2.0 + p_ripple * 2.4);
  float caust = smoothstep(0.55, 0.96, 0.5 + 0.5 * wave) * p_glint;
  float fine = smoothstep(0.6, 0.95, 0.5 + 0.5 * sin((uv.x * 5.1 - uv.y * 4.4 + rip * 2.0) * 4.0 - k));
  // Deeper near the rim (c2), paling toward the middle (c1).
  vec3 body = mix(c2, c1, smoothstep(0.0, 0.85, deep));
  body = mix(body, c0, clamp(0.42 * caust * inside + 0.16 * fine * p_glint, 0.0, 1.0));
  // Meniscus lip: a crisp deeper band at the rim, lit pale along one side.
  float lip = smoothstep(-p_rim, -p_rim * 0.35, edge) * inside;
  float arc = smoothstep(0.05, 0.8, 0.5 + 0.5 * sin(ang + 2.1 + k));
  vec3 rgb = mix(body, c2, 0.6 * lip);
  rgb = mix(rgb, c0, 0.55 * lip * arc);
  return vec4(inked(rgb, edge), fill(edge));
}`,
});

/** Brown murk spreading outward from the nail seeds across the pool surface, clipped to the pool outline. */
export const vinegarStain = defineShape({
  name: 'vinegar-stain',
  about: 'A billowing brown stain that creeps outward from a ring of seed points inside a pool outline.',
  params: { radius: 0.84, wobble: 0.045, phase: 0, count: 4, ring: 0.35, front: 1, reach: 0.9, swirl: 0.55 },
  glsl: `
float poolEdge(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float w = 1.0 + p_wobble * (vnoise(vec2(cos(ang) * 1.9 + p_phase * 6.2831853, sin(ang) * 1.9 + 0.4)) * 2.0 - 1.0);
  return length(uv) - p_radius * w;
}
vec4 shape(vec2 uv) {
  float edge = poolEdge(uv);
  float k = p_phase * 6.2831853;
  // Union of noisy blobs growing around each nail; the front boundary is the least distance to any blob.
  float stainD = 4.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float a = k + 6.2831853 * fi / max(1.0, p_count);
      vec2 s = vec2(cos(a), sin(a)) * p_ring;
      float lump = 0.72 + 0.5 * fbm(uv * 2.3 + vec2(fi * 3.7 + k, 4.1 - k * 0.6));
      float rad = p_reach * p_front * (0.62 + 0.55 * lump);
      stainD = min(stainD, length(uv - s) - rad);
    }
  }
  // Inside the pool and inside the stain: the intersection of the two regions.
  float both = max(stainD, edge);
  float cover = fill(both);
  // Inside: dark rust-brown murk with paler amber wisps and a fresh glowing amber front where it is still spreading.
  float murk = fbm(uv * 3.2 + vec2(k * 1.3, -k * 0.8) + vec2(0.0, 0.35 * p_front));
  float wisp = smoothstep(0.46, 0.78, vnoise(rot2(0.6 + p_swirl) * uv * 4.6 + vec2(k * 1.7, p_front * 2.6)));
  float fresh = smoothstep(-0.26, 0.0, stainD) * smoothstep(0.0, 0.35, p_front);
  vec3 deep = c1 * (0.56 + 0.3 * murk);
  vec3 amber = c2 * (0.78 + 0.28 * murk);
  vec3 rgb = mix(deep, amber, clamp(0.2 + 0.8 * wisp * (0.4 + 0.6 * murk), 0.0, 1.0));
  rgb = mix(rgb, c0, clamp(0.55 * fresh + 0.22 * wisp * (1.0 - murk), 0.0, 1.0) * (0.5 + 0.5 * p_front));
  return vec4(inked(rgb, both), cover);
}`,
});

/** A billowing dye cloud in liquid: dense dark core, murky body, pale lit rim, ragged dissolving edge. */
export const dyeCloud = defineShape({
  name: 'dye-cloud',
  about: 'A rounded billowing cloud of dye or murk with a dense dark core, a warm body and a pale lit rim.',
  params: { age: 0.3, phase: 0, fill: 0.78, lobes: 0.6, relief: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float k = p_phase * 6.2831853;
  // A slowly turning lumpy silhouette of broad billows, settling rounder as the cloud spreads.
  float lumpy = 0.62 + 0.42 * vnoise(rot2(k + p_lobes * 0.4) * uv * 1.9 + vec2(k * 1.3, -a * 1.1))
    + 0.18 * vnoise(rot2(-k * 0.7) * uv * 3.6 + vec2(5.2 - k, a * 1.8));
  float radius = p_fill * lumpy * (0.94 + 0.06 * a);
  float edge = length(uv) - radius;
  // Murky whorls inside the cloud, churning as it ages.
  float whorl = fbm(rot2(0.35 + 0.5 * a + k * 0.3) * uv * 2.4 + vec2(k, -a * 0.8));
  float dense = edge - (whorl - 0.5) * 0.5;
  float body = fill(edge);
  float core = (1.0 - smoothstep(-0.44, -0.04, dense));
  float lip = smoothstep(-0.28, -0.03, edge);
  vec3 rgb = mix(c1, c2 * 0.86, clamp(0.85 * core * p_relief, 0.0, 1.0));
  rgb = mix(rgb, c0, clamp(lip * 0.72 + (whorl - 0.44) * 0.7 * p_relief, 0.0, 1.0));
  // A pale sheen on the upper-left shoulder, as light catches the suspended cloud.
  float sheen = smoothstep(0.24, 0.62, whorl) * smoothstep(-0.16, 0.0, edge) * smoothstep(0.35, 0.95, dot(normalize(uv + vec2(1e-4)), vec2(-0.62, 0.78)));
  rgb = mix(rgb, c0, 0.5 * sheen);
  return vec4(inked(rgb, edge), body);
}`,
});

/** The cluster of pointed iron nails standing in the pool; the 2D projection of the spike mesh's ring layout. */
export const nailCluster = defineShape({
  name: 'nail-cluster',
  about: 'A ring of upright pointed iron nails sticking out of a liquid pool, each a tapering spike with a flat head.',
  params: { count: 4, loop: 0.35, h: 0.5, w: 0.12, phase: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float k = p_phase;
  float d = 4.0;
  vec2 local = vec2(0.0);
  float halfw = p_w;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float a = k + 6.2831853 * fi / max(1.0, p_count);
      // Ground position of the nail on the ring, projected into the flat view (away axis halved, height up).
      vec2 base = vec2(cos(a) * p_loop, sin(a) * p_loop * 0.5);
      vec2 q = uv - base;
      float t = clamp(q.y / max(p_h, 1e-4), 0.0, 1.0);
      float hw = p_w * (1.0 - 0.8 * t);
      float dn = max(abs(q.x) - hw, max(-q.y, q.y - p_h));
      // Flat head: a squat cap across the top of the spike.
      float head = max(abs(q.x) - p_w * 0.55, abs(q.y - p_h) - p_w * 0.2);
      dn = min(dn, head);
      if (dn < d) { d = dn; local = q; halfw = max(hw, p_w * 0.55); }
    }
  }
  float cover = fill(d);
  // Shaded iron: dark shaft with a bright lit edge and a warm glint on the head.
  float lit = (1.0 - smoothstep(-0.85, 0.5, local.x / max(halfw, 1e-3)));
  float topness = clamp((local.y / max(p_h, 1e-4) - 0.6) * 2.5, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, clamp(lit * 0.85 + topness * 0.3, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(lit * topness * 0.8 + pow(lit, 3.0) * 0.3, 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
