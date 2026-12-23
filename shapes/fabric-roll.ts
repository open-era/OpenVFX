import { defineShape } from '../core/define.ts';

// Orthographic view of a pleated sheet and its winding cylinder. The cloth's
// free edge is at the left; the cylinder axis leans forward over the sheet.
export const fabricRoll = defineShape({
  name: 'fabric-roll',
  about: 'Woven cloth with a rippling depth profile, bound edges and a spiral roll end.',
  params: { open: 1, width: 0.34, wave: 0.1, folds: 2, phase: 0, radius: 0.15, turn: 0, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x - uv.y * 0.13;
  float endX = -0.54 + 1.24 * p_open;
  float r = max(p_radius * sqrt(max(1.0 - 0.68 * p_open, 1e-4)), 1e-4);
  float dx = x - endX;
  float s = (x + 0.84) / 1.54;
  float a = s * 6.283185 * p_folds - p_phase;
  float loose = 1.0 - smoothstep(-0.38, 0.0, dx);
  float depth = p_wave * loose / (1.0 + 0.17 * max(0.0, p_folds - 2.0));
  float z = depth * (sin(a) + 0.12 * sin(2.0 * a + 0.7));
  float slope = depth * 4.08 * p_folds * (cos(a) + 0.24 * cos(2.0 * a + 0.7));
  vec3 normal = normalize(vec3(-slope, 0.18, 1.0));
  float halfW = p_width * (1.0 + 0.35 * z);
  float v = (uv.y - 0.84 * z - 0.056 * x) / halfW;
  float edge = abs(v);
  float startX = -0.84 + 0.012 * cos(2.6 * v + p_phase) + 0.018 * v * v;
  float d = max(max(startX - x, dx), (edge - 1.0) * halfW);
  float contact = smoothstep(-1.55 * r, -0.92 * r, dx);
  float light = (0.56 + 0.46 * dot(normal, vec3(-0.65, 0.27, 0.71))) * (1.0 - 0.34 * contact);
  float glint = pow(max(0.0, dot(normal, vec3(-0.32, 0.16, 0.93))), 22.0);
  float warp = sin(318.0 * x + 8.0 * z) * sin(v * 86.0);
  float stripe = smoothstep(0.36, 0.4, edge) - smoothstep(0.68, 0.72, edge);
  vec3 dye = mix(c0, c1, stripe);
  dye = mix(dye, c2, 1.0 - smoothstep(0.115, 0.15, edge));
  vec3 col = dye * (light + 0.037 * warp) + 0.13 * glint * c2;
  if (p_layer > 0.5 && p_layer < 1.5) {
    d = max(d, (0.79 - edge) * halfW);
    float stitches = smoothstep(-0.3, 0.12, cos(82.0 * x + 3.0 * z));
    float thread = 1.0 - smoothstep(0.032, 0.06, abs(edge - 0.89));
    col = mix(c0, c1, stitches * thread) * light;
  }
  if (p_layer > 1.5) {
    float y = uv.y - 0.056 * endX;
    float w = p_width + 0.012;
    float t = clamp(dx / r, -1.0, 1.0);
    float front = sqrt(max(0.0, 1.0 - t * t));
    float face = y + 0.44 * r * front;
    float cylinder = max(abs(dx) - r, abs(face) - w);
    vec2 cap = vec2(dx, (y - w) / 0.44);
    float rho = length(cap) / r;
    d = min(cylinder, (rho - 1.0) * r * 0.6);
    float belt = abs(face / w);
    float stripes = smoothstep(0.36, 0.4, belt) - smoothstep(0.68, 0.72, belt);
    vec3 wrap = mix(c0, c1, stripes);
    wrap = mix(wrap, c2, max(smoothstep(0.79, 0.81, belt), 1.0 - smoothstep(0.115, 0.15, belt)));
    float seam = smoothstep(0.91, 0.98, cos(asin(t) + p_turn));
    col = wrap * (0.44 + 0.53 * front - 0.24 * t - 0.17 * seam) + c2 * 0.16 * pow(front, 12.0);
    float coil = cos(17.0 * rho - atan(cap.y, cap.x + 0.00001) + p_turn);
    vec3 endGrain = mix(c1, c2, smoothstep(-0.24, 0.26, coil)) * (0.42 + 0.56 * smoothstep(0.06, 0.3, rho));
    col = mix(col, endGrain, 1.0 - smoothstep(0.93, 1.0, rho));
  }
  return vec4(inked(col, d * 3.4), fillw(d, 0.11));
}`,
});
