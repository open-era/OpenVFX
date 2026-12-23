// Shapes for the dew drops sliding down stairs: a solid flight of wet steps and a glassy dew bead.
import { defineShape } from '../core/define.ts';

export const stairFlight = defineShape({
  name: 'dew-stair-flight',
  about: 'A blocky flight of stone steps descending to the right with a wet highlighted nosing on every tread. c0 is the stone body, c1 the shaded faces, c2 the wet nosing and glow.',
  params: { steps: 5, run: 0.8, rise: 0.54, built: 1, erased: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(p_steps, 3.0, 6.0);
  float run = max(p_run, 0.1);
  float rise = max(p_rise, 0.1);
  float W = n * run;
  float H = n * rise;
  float unit = max(W, H);
  vec2 q = uv * SIZE + vec2(W * 0.5, H * 0.5);
  float cx = clamp(floor(q.x / run), 0.0, n - 1.0);
  float topY = (n - cx) * rise;
  float xLeft = cx * run;
  float below = topY - q.y;
  // Stepped silhouette, negative inside the flight.
  float d = max(max(-q.x, q.x - W), max(q.y - topY, -q.y));
  // Face of each step darkens downward from its lip, with deeper shade toward the base.
  float col = below / rise;
  float stepT = clamp(col, 0.0, 1.0);
  vec3 face = mix(c0, c1, 0.14 + 0.66 * smoothstep(0.0, 1.0, stepT));
  face = mix(face, c1, 0.42 * smoothstep(1.0, n, col));
  // Subtle stone strata and grain so the masonry does not read as flat colour.
  float strata = 0.5 + 0.5 * sin(q.y * 13.0 + 0.7 * sin(q.x * 2.1 + PLAY * 6.0));
  float grain = vnoise(q * vec2(11.0, 17.0) + vec2(PLAY * 13.0, cx * 2.7));
  face *= 0.91 + 0.12 * grain + 0.05 * strata;
  // Shadow cast by the step above along the left of each tread.
  float shadeLeft = 1.0 - smoothstep(0.0, rise * 0.62, q.x - xLeft);
  face *= 1.0 - 0.30 * shadeLeft * step(0.5, cx);
  // Wet tread strip running along the top of every step.
  float nose = rise * 0.27;
  float dNose = max(q.y - topY, (topY - nose) - q.y);
  float sheenWave = 0.5 + 0.5 * sin(q.x * 4.3 + cx * 2.3 + PLAY * 5.0);
  float sheen = smoothstep(0.25, 0.95, vnoise(vec2(q.x * 3.4 + cx * 1.7, cx * 3.9) + PLAY * 4.0));
  vec3 wet = mix(c2, c0, 0.20 + 0.28 * sheen + 0.12 * sheenWave);
  float wetCov = fillw(dNose / unit, 0.07);
  vec3 rgb = mix(face, wet, wetCov);
  // Bright lip line right on the edge of each tread.
  float line = max(q.y - topY, (topY - rise * 0.07) - q.y);
  rgb = mix(rgb, mix(c2, c0, 0.35), fillw(line / unit, 0.04) * 0.85);
  // Soft themes bloom slightly above the wet lips; flat themes stay crisp.
  float soft = step(0.2, EDGE);
  float band = 1.0 - smoothstep(nose, nose * 3.2, below);
  float glowAmt = clamp(soft * EDGE * (0.55 * band + 0.35 * wetCov), 0.0, 1.0);
  float bloom = glowAmt * halo(max(d, 0.0), 0.09 * unit);
  rgb = mix(rgb, c2, clamp(glowAmt * 1.15, 0.0, 1.0));
  float cov = fillw(d / unit, 0.14);
  // The flight builds in left to right and erases right to left as whole columns, so no step is left floating.
  float coord = clamp(q.x / run, 0.0, n);
  float front = p_built * (n + 0.3);
  float back = (n + 0.3) - p_erased * (n + 0.3);
  float edge = max(fwidth(coord) * 0.75, 0.006 + 0.05 * EDGE);
  float vis = clamp((front - coord) / edge, 0.0, 1.0) * clamp((back - coord) / edge, 0.0, 1.0);
  float a = max(cov, bloom) * vis;
  return vec4(inked(rgb, d * 1.8 / unit), a);
}`,
});

export const dewBead = defineShape({
  name: 'dew-bead',
  about: 'A glassy dew bead with a flat base, a pale specular spot, a bright caustic low in the drop and a shaded underside. c0 is the body, c1 the deep shade, c2 the highlight.',
  params: { pull: 0, fall: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv / 0.50;
  v.x /= 1.0 + 0.42 * clamp(p_pull, 0.0, 1.5);
  v.y /= 1.0 + 0.42 * clamp(p_fall, 0.0, 1.5);
  float body = length(v) - 1.0;
  body = max(body, -(v.y + 0.94));
  float shade = (1.0 - smoothstep(-0.95, 0.55, v.y));
  float rim = smoothstep(0.55, 1.0, length(v));
  vec3 rgb = mix(c0, c1, clamp(0.16 + 0.72 * shade + 0.25 * rim, 0.0, 1.0));
  // Bright caustic low in the bead.
  float caustic = pow(clamp(1.0 - length(v - vec2(0.16, -0.40)) / 0.42, 0.0, 1.0), 1.8);
  rgb = mix(rgb, c2, 0.55 * caustic);
  // Specular highlight at the upper left.
  float lit = pow(clamp(1.0 - length((v - vec2(-0.32, 0.40)) * vec2(1.0, 1.32)) / 0.32, 0.0, 1.0), 1.5);
  rgb = mix(rgb, c2, 0.95 * lit);
  // Small secondary glint.
  rgb = mix(rgb, c2, 0.75 * fillw(length(v - vec2(-0.08, 0.62)) - 0.085, 0.12));
  // Thin darker rim inside the edge for a glassy read.
  float edgeRing = stroke(body + 0.14, 0.055) * 0.45;
  rgb = mix(rgb, c1, edgeRing);
  float soft = step(0.2, EDGE);
  float cov = fillw(body * 0.50, 0.26);
  float haloAmt = soft * EDGE * 0.28 * halo(max(body * 0.50, 0.0), 0.20);
  rgb = mix(rgb, c2, clamp(soft * EDGE * 0.30 * (1.0 - cov), 0.0, 1.0));
  float a = max(cov, haloAmt);
  return vec4(inked(rgb, body * 0.50), a);
}`,
});
