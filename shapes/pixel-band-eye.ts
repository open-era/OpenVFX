import { defineShape } from '../core/define.ts';

/**
 * One eye built from a grid of square pixel blocks. Three passes share the same cell grid, so they clip to the
 * same row aperture and stay aligned at every blink: the sclera matrix (layer 0), the iris with its pupil and
 * glint (layer 1), and the bright lid rim that moves one whole row per blink step and becomes the closed seam
 * (layer 2). The opening is a whole number of rows, so the eye opens and shuts in bands of pixels.
 */
export const pixelBandEye = defineShape({
  name: 'pixel-band-eye',
  about: 'An eye drawn as chunky pixel bands that open and shut a whole row at a time.',
  params: {
    layer: 0, span: 1.5, arch: 0.8, cols: 17, rows: 9, open: 1,
    iris: 0.5, pupil: 0.29, gap: 0.16, gazeX: 0, gazeY: 0, soft: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float cw = 2.0 * p_span / p_cols;
  float ch = 2.0 * p_arch / p_rows;
  float midR = (p_rows - 1.0) * 0.5;
  float topBand = floor(midR + 0.5);
  // Whole bands above and below the centre row are open.
  float k = floor(clamp(p_open, 0.0, 1.0) * topBand + 0.5);
  // Soft aura outside the open aperture, in soft themes only (p_soft is 0 in flat ones).
  float yn = clamp(q.y / max(p_arch, 1e-4), -1.0, 1.0);
  float hwAt = p_span * sqrt(max(0.0, 1.0 - yn * yn));
  float ap = (k + 0.5) * ch;
  float dA = max(max(abs(q.x) - hwAt, abs(q.y) - ap), 0.0);
  float haloR = 1.5 * min(cw, ch) / SIZE.y + 0.01;
  float outD = dA / SIZE.y;
  float aura = p_soft * 0.42 * halo(outD, haloR) * smoothstep(0.0, 0.12, outD);
  // The pixel cell under this fragment.
  vec2 cell = vec2((q.x + p_span) / cw, (q.y + p_arch) / ch);
  vec2 id = floor(cell);
  vec2 f = fract(cell) - 0.5;
  float ri = id.y - midR;
  vec2 c = (id + 0.5 - vec2(p_cols * 0.5, p_rows * 0.5)) * vec2(cw, ch);
  vec3 col = c0;
  float cov = 0.0;
  if (id.x >= 0.0 && id.x < p_cols && id.y >= 0.0 && id.y < p_rows) {
    float cy = clamp(c.y / max(p_arch, 1e-4), -1.0, 1.0);
    float hw = p_span * sqrt(max(0.0, 1.0 - cy * cy));
    if (abs(ri) <= k && abs(c.x) <= hw) {
      float halfCell = 0.5 - 0.5 * p_gap;
      float dW = max((abs(f.x) - halfCell) * cw, (abs(f.y) - halfCell) * ch);
      float dUv = dW / SIZE.y;
      float s = min(cw, ch) * 0.5 / SIZE.y;
      cov = max(fillw(dUv, s), p_soft * 0.35 * halo(max(dUv, 0.0), haloR));
      if (p_layer < 0.5) {
        bool corner = abs(c.x) > hw - cw * 1.05;
        bool under = k > 0.0 && abs(ri) >= k - 1.0;
        col = (corner || under) ? c1 : c0;
      } else if (p_layer < 1.5) {
        vec2 g = c - vec2(p_gazeX, p_gazeY);
        float r = length(g);
        if (r > p_iris) {
          cov = 0.0;
        } else {
          col = c0;
          if (r <= p_pupil) col = c1;
          vec2 glint = vec2(p_gazeX - 0.38 * p_iris, p_gazeY + 0.36 * p_iris);
          if (length(c - glint) < min(cw, ch) * 0.55) col = c2;
        }
      } else {
        if (abs(abs(ri) - k) > 0.25) {
          cov = 0.0;
        } else {
          col = mix(c1, c0, clamp(1.0 - abs(c.x) / max(hw, 0.001), 0.0, 1.0));
        }
      }
    }
  }
  if (cov < aura) {
    cov = aura;
    col = c0;
  }
  return vec4(col, cov);
}`,
});

/**
 * A round pool of the eye's light on the floor under it. Soft in soft themes; a crisp ellipse in the flat ones,
 * where it reads as the eye's cast shadow.
 */
export const eyePool = defineShape({
  name: 'eye-pool',
  about: 'A pool of light on the ground: soft in soft themes, a crisp ellipse in flat ones.',
  params: { power: 1, soft: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float radius = 0.26 + 0.24 * clamp(p_power, 0.0, 1.0);
  float d = r - radius;
  float a = mix(fillw(d, 0.3), halo(max(d, 0.0), 0.22) * (0.35 + 0.65 * p_power), p_soft);
  vec3 col = mix(c0, c1, p_soft * clamp(1.0 - r / max(radius, 0.01), 0.0, 1.0));
  return vec4(col, a);
}`,
});
