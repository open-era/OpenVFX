// Shapes for the glowing rain stair climb: a small flight of solid steps that light up and dissolve behind the
// climber, and a tiny articulated figure that hops up them with arms lifted into the rain.
import { defineShape } from '../core/define.ts';

export const rainStairs = defineShape({
  name: 'rain-stairs',
  about: 'A flight of solid steps rising to the right: each tread lights as the climber reaches it, and the flight builds in and dissolves away along a diagonal front. c0 is the riser body, c1 the treads, c2 the lit lips and glow.',
  params: { steps: 5, run: 0.5, rise: 0.34, lit: 1, built: 1, erased: 0 },
  glsl: `float stairBox(vec2 p, vec2 c, vec2 h) {
  vec2 d = abs(p - c) - h;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  float n = clamp(p_steps, 1.0, 8.0);
  float run = max(p_run, 0.05);
  float rise = max(p_rise, 0.05);
  float W = n * run;
  float H = n * rise;
  // Local stair space: x 0..W, y 0..H, the quad padded around it.
  vec2 q = uv * SIZE + vec2(W * 0.5, H * 0.5);
  // Union of the step columns, each column reaching a little into the next so its inner seam stays buried.
  float d = 1e5;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float reach = fi < n - 1.5 ? 0.11 : 0.0;
      vec2 c = vec2((fi + 0.5) * run + reach * 0.5, 0.5 * (fi + 1.0) * rise);
      vec2 h = vec2(0.5 * run + reach * 0.5, 0.5 * (fi + 1.0) * rise);
      d = min(d, stairBox(q, c, h));
    }
  }
  float unit = max(W, H);
  float cx = clamp(floor(q.x / run), 0.0, n - 1.0);
  float topY = (cx + 1.0) * rise;
  float below = topY - q.y;
  float li = clamp(p_lit - cx, 0.0, 1.0);
  // Tread slab and glowing lip along the top of each step.
  float treadH = min(rise * 0.34, 0.12);
  float tread = fillw((below - treadH) / unit, 0.14);
  vec3 face = mix(c0 * 0.74, mix(c0, c1, 0.38), 1.0 - smoothstep(0.0, rise, below));
  vec3 treadCol = mix(c1, c2, 0.32 + 0.48 * li);
  vec3 rgb = mix(face, treadCol, tread);
  float lip = fillw((abs(below - 0.018) - 0.024) / unit, 0.06);
  rgb = mix(rgb, mix(c2, c1, 0.3 * (1.0 - li)), lip);
  // Darker joint between the overlapping step columns, painted into the stone so the union stays opaque.
  float joint = cx > 0.5 ? fillw((abs(q.x - cx * run - 0.055) - 0.026) / unit, 0.0) : 0.0;
  rgb = mix(rgb, c0 * 0.62, joint * 0.62);
  // Build-in and dissolve fronts still move from the foot to the top, but each step wipes as a whole block:
  // the front coordinate stays inside the column, so no lower strip of an upper step lingers behind.
  float fx = clamp(q.x / run - cx, 0.0, 1.0);
  float fy = clamp(q.y / max(topY, 0.01), 0.0, 1.0);
  float diag = cx + 0.68 * fx + 0.28 * fy;
  float builtFront = p_built * (n + 0.6);
  float eraseFront = p_erased * (n + 0.6);
  float edge = max(fwidth(diag) * 0.75, 0.006 + 0.05 * EDGE);
  float vis = clamp((builtFront - diag) / edge, 0.0, 1.0) * clamp((diag - eraseFront) / edge, 0.0, 1.0);
  // A glowing rim rides the dissolving front.
  float rim = (1.0 - smoothstep(0.0, 0.6, diag - eraseFront)) * smoothstep(0.0, 0.04, p_erased) * (1.0 - smoothstep(0.8, 1.0, p_erased));
  // The rim lives on the stone itself: outside the staircase only the tight bloom below may show.
  rim *= 1.0 - smoothstep(-0.02, 0.04, d);
  rgb = mix(rgb, mix(c2, c1, 0.28), rim * 0.85);
  // Soft themes bloom above lit lips and the dissolving rim; flat themes stay hard-edged.
  float soft = step(0.2, EDGE);
  float band = 1.0 - smoothstep(treadH, treadH * 2.8, below);
  float glowAmt = clamp(soft * EDGE * (0.5 * li * band + 0.9 * rim), 0.0, 1.0);
  float bloom = glowAmt * halo(max(d, 0.0), 0.12 * unit);
  rgb = mix(rgb, c2, glowAmt * 0.45);
  float cov = fillw(d / unit, 0.0);
  float a = max(cov, bloom) * vis;
  return vec4(inked(rgb, d * 1.6 / unit), a);
}`,
});

export const stairClimber = defineShape({
  name: 'stair-climber',
  about: 'A small glowing figure in the quad, arms lifted toward the rain, one leg reaching up in stride with a fluttering scarf. c0 is the body, c1 the head and glow, c2 the scarf and chest band.',
  params: { stride: 0, reach: 0, cape: 0 },
  glsl: `float limbSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  // Drawn at 0.8 of the quad so the soft halo never touches the quad's edge.
  vec2 q = uv * 1.25;
  float s = clamp(p_stride, -1.0, 1.0);
  float r = clamp(p_reach, 0.0, 1.0);
  float cf = clamp(p_cape, 0.0, 1.0);
  vec2 footA = vec2(-0.06 - 0.20 * s, -0.86 + 0.13 * max(s, 0.0));
  vec2 footB = vec2(0.06 + 0.20 * s, -0.86 + 0.13 * max(-s, 0.0));
  vec2 handA = mix(vec2(-0.26, 0.12), vec2(-0.22, 0.87), r) + vec2(-0.05 * s * (1.0 - r), 0.0);
  vec2 handB = mix(vec2(0.26, 0.12), vec2(0.22, 0.87), r) + vec2(0.05 * s * (1.0 - r), 0.0);
  float dHead = length(q - vec2(0.0, 0.73)) - 0.18;
  float dTorso = limbSeg(q, vec2(0.0, 0.52), vec2(0.0, 0.06), 0.14);
  float dLegA = limbSeg(q, vec2(-0.07, 0.10), footA, 0.085);
  float dLegB = limbSeg(q, vec2(0.07, 0.10), footB, 0.085);
  float dArmA = limbSeg(q, vec2(-0.13, 0.50), handA, 0.065);
  float dArmB = limbSeg(q, vec2(0.13, 0.50), handB, 0.065);
  float dBody = min(min(dHead, dTorso), min(min(dLegA, dLegB), min(dArmA, dArmB)));
  vec2 cA = vec2(-0.08, 0.48);
  vec2 cB = vec2(-0.32 - 0.09 * cf, 0.28 - 0.10 * cf);
  vec2 cC = vec2(-0.50 - 0.15 * cf, -0.04 - 0.18 * cf);
  float dCape = min(limbSeg(q, cA, cB, 0.10), limbSeg(q, cB, cC, 0.055));
  float d = min(dBody, dCape);
  vec3 rgb = c0;
  float capeMask = fillw(dCape, 0.28) * fillw(dBody + 0.015, 0.2);
  rgb = mix(rgb, c2, capeMask);
  float band = fillw(abs(q.y - 0.36) - 0.035, 0.12) * fillw(dTorso, 0.45);
  rgb = mix(rgb, c2, band * 0.9);
  rgb = mix(rgb, c1, fillw(dHead, 0.3));
  rgb = mix(rgb, c1, 0.22 * smoothstep(0.12, 0.95, q.y) * fillw(dBody, 0.35));
  float shapeCov = fillw(d, 0.35);
  float soft = step(0.2, EDGE);
  float bloom = soft * EDGE * 0.85 * halo(max(d, 0.0), 0.26) * (1.0 - shapeCov);
  rgb = mix(rgb, mix(c1, c2, 0.25), clamp(bloom * 1.8, 0.0, 1.0));
  float a = max(shapeCov, bloom);
  return vec4(inked(rgb, d * 1.7), a);
}`,
});
