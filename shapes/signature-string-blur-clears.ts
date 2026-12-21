// Shapes for signature.string-blur-clears: an upright taut string trembling as a broad horizontal vibration blur
// whose clear front sweeps downward into a crisp line, and the bright glint that rides that front.
import { defineShape } from '../core/define.ts';

/** Upright taut string with a standing-wave vibration blur that clears from the top pin downward. */
export const stringBlur = defineShape({
  name: 'string-blur',
  about:
    'A vertical taut string: c0 primary vibration blur, c1 secondary bright outer blur and strands, c2 core crisp ' +
    'string line. The blur above the y position `front` has collapsed to stillness, so the vibration settles downward.',
  params: {
    /** Vertical uv.y of the two pins, from -1 to 1. */
    span: 0.92,
    /** Maximum horizontal half-width of the vibration blur in uv.x. */
    blurX: 0.58,
    /** Half-thickness of the crisp string line in uv.x. */
    thickX: 0.05,
    /** uv.y of the clearing front: above it the string is still, below it the blur still vibrates. */
    front: 2,
    /** Half-width in uv.y of the soft transition around the clearing front. */
    soft: 0.11,
    /** 0..1 opening and closing scale of the whole string. */
    reveal: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float softTheme = step(0.201, EDGE);
  float along = clamp(uv.y / p_span, -1.0, 1.0);
  float env = sqrt(max(1.0 - along * along, 0.0));
  float clearF = smoothstep(p_front - p_soft, p_front + p_soft, uv.y);
  float rv = clamp(p_reveal, 0.0, 1.0);
  float a = p_blurX * env * (1.0 - clearF) * rv;
  float w = p_thickX * rv;
  float d = abs(uv.x);
  float t = d / max(a, 1e-5);
  if (softTheme > 0.5) {
    float cap = 1.0 - smoothstep(p_span - 0.008, p_span + 0.008, abs(uv.y));
    float band = 0.0;
    float turn = 0.0;
    if (a > 1e-4) {
      // Arcsine-like motion blur: dim across the middle, bright at the turning points, soft outer halo.
      float prof = (1.0 - smoothstep(0.84, 1.0, t)) * (0.42 + 0.58 * smoothstep(0.45, 0.92, t));
      prof *= 0.84 + 0.16 * sin(t * 8.0 - U * 24.0 + SEED * 6.2831);
      float halo = EDGE * 0.24 * (1.0 - smoothstep(1.0, 1.9, t));
      // Thin bright filament at the outer turning point of the swing, so the blur reads as a vibrating string.
      turn = (1.0 - smoothstep(0.0, max(w * 1.6, 0.007), abs(d - a * 0.82))) * 0.5 * smoothstep(0.0, 0.04, a);
      band = clamp(prof + halo + turn, 0.0, 1.0) * cap;
    }
    vec3 bandCol = mix(c0, c1, smoothstep(0.25, 0.95, t));
    bandCol = mix(bandCol, c2, clamp(0.55 * (1.0 - smoothstep(0.0, 0.30, t)) + turn * 0.9, 0.0, 1.0));
    float lA = 0.0;
    if (w > 1e-5) lA = (1.0 - smoothstep(w * 0.5, w, d)) * cap;
    vec3 lineCol = mix(c2, c1, smoothstep(w * 0.6, w, d));
    float outA = 1.0 - (1.0 - band) * (1.0 - lA);
    vec3 col = (bandCol * band + lineCol * lA * (1.0 - band)) / max(outA, 1e-5);
    return vec4(col, clamp(outA, 0.0, 1.0));
  }
  if (w <= 1e-5) return vec4(c0, 0.0);
  // Flat styles: the vibration reads as crisp ghost stands of the same string, collapsing as the front passes.
  float cap = step(abs(uv.y), p_span);
  float off1 = a * 0.42;
  float off2 = a * 0.82;
  float sO = fill(abs(d - off2) - w * 0.68) * cap;
  float sI = fill(abs(d - off1) - w * 0.84) * cap;
  float sC = fill(d - w) * cap;
  vec3 col = c0;
  float alpha = sO;
  col = mix(col, c1, sI);
  alpha = max(alpha, sI);
  col = mix(col, c2, sC);
  alpha = max(alpha, sC);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/** Bright horizontal glint with a hot core that rides the clearing front down the string. */
export const stringCrest = defineShape({
  name: 'string-clear-crest',
  about:
    'A horizontal lens of light with a hot core and soft crown that rides the clearing front: c0 accent body, ' +
    'c1 core hot centre, c2 primary thin ends.',
  params: {
    /** Half-width of the lens as a fraction of the quad half-width. */
    halfW: 0.6,
    /** Half-thickness of the lens as a fraction of the quad half-height. */
    thick: 0.22,
    /** 0..1 scale of the lens, for a clean opening and closing. */
    reveal: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float softTheme = step(0.201, EDGE);
  float rv = clamp(p_reveal, 0.0, 1.0);
  float on = step(1e-4, rv);
  float hw = max(p_halfW * rv, 1e-4);
  float th = p_thick * rv;
  float ax = abs(uv.x);
  float x = ax / hw;
  if (x >= 1.0 || on < 0.5) return vec4(c0, 0.0);
  float taper = max(1.0 - x * x, 0.0);
  float body = th * taper;
  if (softTheme > 0.5) {
    float edgeX = 1.0 - smoothstep(0.86, 1.0, x);
    float t = (abs(uv.y) - body) / max(th, 1e-4);
    float cov = (1.0 - smoothstep(-0.15, 0.55, t)) * edgeX;
    float core = (1.0 - smoothstep(0.0, 0.42, t)) * (1.0 - smoothstep(0.22, 0.62, x));
    float glow = EDGE * 0.55 * (1.0 - smoothstep(-0.1, 1.1, t)) * (1.0 - smoothstep(0.65, 1.0, x));
    float a = clamp(cov * 0.88 + glow * 0.9, 0.0, 1.0);
    vec3 col = mix(c0, c1, clamp(core * 1.5, 0.0, 1.0));
    col = mix(col, c2, smoothstep(0.30, 0.92, x) * 0.75);
    return vec4(col, a);
  }
  float covLens = fill(abs(uv.y) - body) * fill(ax - hw);
  float covCore = fill(abs(uv.y) - th * 0.42 * taper) * fill(ax - hw * 0.80);
  vec3 col = mix(c0, c2, clamp(x * x * 0.85, 0.0, 1.0));
  col = mix(col, c1, covCore);
  float a = max(covLens, covCore);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
