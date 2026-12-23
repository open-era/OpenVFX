import { defineShape } from '../core/index.ts';

/** A framed casement window with two louvred shutter leaves meeting at the middle. */
export const shutterWindow = defineShape({
  name: 'window-shutter',
  about: 'A framed casement window with two louvred shutter leaves meeting in the middle; gap opens the leaves, jolt knocks the frame and slats sets the louvre count.',
  params: { gap: 0.1, jolt: 0, slats: 7, sheen: -1.6 },
  glsl: `float plate(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) / 0.93;
  q.x -= p_jolt / 0.93;
  float ax = 0.58;
  float ay = 0.84;
  float ox = 0.70;
  float oy = 0.93;
  float g = clamp(p_gap, 0.0, 0.55);
  float frameD = max(plate(q, vec2(ox, oy), 0.06), -plate(q, vec2(ax, ay), 0.018));
  float sillD = plate(q - vec2(0.0, -0.955), vec2(0.725, 0.042), 0.02);
  float d = min(frameD, sillD);
  float bevel = clamp(0.5 + 0.36 * (q.y * 0.94 - q.x * 0.5), 0.0, 1.0);
  float grain = 0.5 + 0.5 * sin(q.x * 37.0 + q.y * 23.0 + 3.0 * vnoise(q * 7.0));
  float band = fillw(abs(q.x * 0.55 + q.y - p_sheen) - 0.10, 0.22);
  vec3 wood = mix(c1 * 0.78, c0, 0.24 + 0.42 * bevel);
  wood = mix(wood, c2, 0.32 * smoothstep(0.5, 1.0, bevel) * (0.55 + 0.45 * grain));
  wood = mix(wood, c0, 0.32 * band * (0.65 + 0.35 * grain));
  vec3 col = wood;
  if (sillD < frameD) {
    col = mix(c1 * 0.72, c0, 0.26 + 0.38 * smoothstep(-0.998, -0.92, q.y));
  }
  float glassD = plate(q, vec2(ax, ay), 0.012);
  if (glassD < 0.0) {
    float glint = 0.5 + 0.5 * sin((q.x * 2.6 + q.y) * 1.8 + 0.6);
    col = mix(c1 * 0.34, c2 * 0.42, 0.45 * glint);
    col = mix(col, c0 * 0.5, 0.12 * (1.0 - smoothstep(0.45, 0.78, abs(q.x * 0.7 + q.y * 0.5 - 0.1))));
    d = min(d, glassD);
  }
  float a = abs(q.x);
  float hw = max(0.0, (ax - g) * 0.5);
  float cx = (ax + g) * 0.5;
  vec2 lq = vec2(a - cx, q.y);
  float leafD = plate(lq, vec2(hw, ay - 0.012), 0.022);
  if (leafD < 0.0) {
    float lbev = clamp(0.5 + 0.40 * (q.y * 0.9 - q.x * 0.28), 0.0, 1.0);
    vec3 stile = mix(c1 * 0.82, c0, 0.26 + 0.46 * lbev);
    stile = mix(stile, c2, 0.26 * smoothstep(0.56, 1.0, lbev) * (0.5 + 0.5 * grain));
    stile = mix(stile, c0, 0.28 * band);
    vec3 face = stile;
    float panelD = plate(lq, vec2(hw - 0.062, ay - 0.076), 0.016);
    if (panelD < 0.0) {
      float span = 2.0 * (ay - 0.076);
      float sy = (q.y + (ay - 0.076)) / span * p_slats;
      float f = fract(sy);
      float tilt = 0.28 + 0.72 * smoothstep(0.02, 0.86, f);
      float groove = 1.0 - smoothstep(0.0, 0.11, min(f, 1.0 - f));
      vec3 slat = mix(c2 * 0.66, mix(c1, c0, 0.48), tilt);
      slat = mix(slat, c0, 0.30 * band);
      slat = mix(slat, c2 * 0.52, 0.55 * groove);
      float seamShade = mix(0.62, 1.0, smoothstep(0.0, 0.12, a - g - 0.062));
      face = slat * seamShade;
      face = mix(face, c0, 0.45 * fillw(a - (g + 0.04), 0.05));
    }
    float hingeY = min(abs(q.y - 0.54), min(abs(q.y), abs(q.y + 0.54)));
    float hinge = max(abs(a - (ax - 0.008)) - 0.02, hingeY - 0.05);
    face = mix(face, c1 * 0.58, fillw(hinge, 0.12));
    face = mix(face, c2, 0.7 * fillw(hinge + 0.016, 0.08));
    col = face;
    d = min(d, leafD);
  }
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});

/** A vertical seam flash: hot spindle where the leaves meet, with short tapered pressure spikes. */
export const seamBurst = defineShape({
  name: 'seam-burst',
  about: 'A vertical seam flash with a hot centre and short tapered horizontal pressure spikes.',
  params: { width: 0.3, reach: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float h = max(0.0, 1.0 - uv.y * uv.y);
  float w = p_width * sqrt(h);
  float spindle = abs(uv.x) - w;
  float x = abs(uv.x);
  float tw = 0.07 * (1.0 - 0.82 * min(x, 1.0));
  float ry = min(abs(uv.y - 0.44), min(abs(uv.y + 0.06), abs(uv.y + 0.56)));
  float ray = max(ry - tw, x - p_reach);
  float d = min(spindle, ray);
  float k = clamp(1.0 - x / max(w, 0.02), 0.0, 1.0);
  vec3 hot = mix(c2, c1, smoothstep(0.0, 0.5, k));
  hot = mix(hot, c0, smoothstep(0.42, 0.95, k));
  vec3 rayCol = mix(c2, c1, 0.65);
  hot = mix(hot, rayCol, step(spindle, ray));
  float a = max(fillw(d, 0.4), 0.55 * halo(max(spindle, 0.0), 0.22) * smoothstep(0.0, 0.35, h));
  return vec4(inked(hot, d), a);
}`,
});
