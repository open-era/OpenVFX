// Shapes for ambient.candlelit-arch-dust: a round stone arch warm-lit from below by a small candle,
// the floor pool of its light, the wax stub and the soft shaft of lit air under the crown.
import { defineShape } from '../core/define.ts';

/**
 * One stone pier: a tapered shaft with plinth and capital, lit on the side that faces the candle.
 * c0 lit stone, c1 shaded stone, c2 warm highlight.
 */
export const archPier = defineShape({
  name: 'candle-arch-pier',
  about: 'A stone pier with plinth and capital, warm-lit on its inner side and near the foot. c0 lit stone, c1 shaded stone, c2 warm highlight.',
  params: { side: 1, lit: 1, taper: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float hw = 0.74 + p_taper * (-y);
  float shaft = max(abs(uv.x) - hw, abs(y) - 0.98);
  float plinth = max(abs(uv.x) - (hw + 0.14), abs(y + 0.86) - 0.11);
  float capital = max(abs(uv.x) - (hw + 0.11), abs(y - 0.86) - 0.1);
  float d = min(min(shaft, plinth), capital);
  // The candle stands low at the centre of the arch: the inner face and the foot catch the light.
  float inner = clamp(0.5 + 0.5 * uv.x * p_side, 0.0, 1.0);
  float low = clamp(1.0 - (y + 0.3) * 0.42, 0.14, 1.0);
  float warm = clamp(p_lit * pow(inner, 1.7) * (0.26 + 0.74 * low), 0.0, 1.0);
  float course = abs(fract((y * 0.5 + 0.5) * 3.0) - 0.5);
  float seam = smoothstep(0.43, 0.5, course);
  vec3 stone = mix(c1 * 0.58, c0, warm);
  stone = mix(stone, c2, 0.5 * smoothstep(0.6, 1.0, warm));
  stone = mix(stone, c1 * 0.4, seam * 0.5);
  return vec4(inked(stone, d), fill(d));
}`,
});

/** A cut stone voussoir block (the Canvas 2D fallback of each arch stone). c0 lit stone, c1 shaded stone, c2 highlight. */
export const archBlock = defineShape({
  name: 'candle-arch-stone',
  about: 'A cut stone block with a warm lit face and chiselled edges. c0 lit stone, c1 shaded stone, c2 warm highlight.',
  params: { lit: 1, bias: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.82, 0.72) + 0.12;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.12;
  float warm = clamp(p_lit * (0.3 + 0.5 * p_bias + 0.25 * (0.5 - 0.5 * uv.y)), 0.0, 1.0);
  vec3 stone = mix(c1 * 0.58, c0, warm);
  stone = mix(stone, c2, 0.42 * smoothstep(0.62, 1.0, warm));
  return vec4(inked(stone, d), fill(d));
}`,
});

/** A short melted candle stub with a warm melt pool and wick. */
export const waxStub = defineShape({
  name: 'candle-arch-wax',
  about: 'A melted wax stub with a drip, glowing melt pool and wick. c0 lit wax, c1 shaded wax, c2 melt pool.',
  params: { top: 0.8, lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float top = p_top;
  float hw = 0.74 + 0.05 * (1.0 - clamp((uv.y + 1.0) * 0.5, 0.0, 1.0));
  vec2 q = abs(vec2(uv.x, uv.y - (top - 0.92) * 0.5)) - vec2(hw, (top + 0.92) * 0.5) + 0.12;
  float body = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.12;
  float dripY = top - 0.12 - 0.34;
  vec2 dq = vec2(uv.x + hw * 0.36, uv.y - clamp(uv.y, dripY, top - 0.04));
  float drip = length(dq) - hw * 0.2;
  float d = min(body, drip);
  float up = clamp((uv.y + 0.9) / 1.8, 0.0, 1.0);
  float center = 1.0 - clamp(abs(uv.x) / hw, 0.0, 1.0) * 0.55;
  float lit = clamp(p_lit * (0.25 + 0.55 * up + 0.35 * center), 0.0, 1.0);
  vec3 wax = mix(c1 * 0.55, c0, lit);
  float pool = length(vec2(uv.x / max(hw * 0.84, 0.01), (uv.y - top + 0.03) / 0.09)) - 1.0;
  wax = mix(wax, c2, fill(pool * 0.07) * 0.92);
  float wick = max(abs(uv.x) - 0.05, max(uv.y - (top + 0.13), top - 0.01 - uv.y));
  wax = mix(wax, c1 * 0.3, fill(wick));
  return vec4(inked(wax, min(d, wick)), max(fill(d), fill(wick)));
}`,
});

/** The pool of candlelight spilled on the ground. */
export const candlePool = defineShape({
  name: 'candle-arch-pool',
  about: 'A warm elliptical pool of light on the ground with a hotter centre. c0 rim, c1 body, c2 hot centre.',
  params: { flat: 0, flare: 0, feather: 0.55, heat: 0.46 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rough = (vnoise(uv * 3.1 + vec2(8.2, 4.1) * PLAY) - 0.5) * 0.07;
  float rr = r + rough + 0.05 * p_flare * uv.x;
  float edge = 0.9 + 0.05 * p_flare;
  float mid = clamp(1.0 - rr / edge, 0.0, 1.0);
  float core = clamp(1.0 - rr / max(p_heat + 0.12 + 0.05 * p_flare, 0.05), 0.0, 1.0);
  vec3 col = mix(c0 * 0.8, c1, smoothstep(0.0, 0.55, mid));
  col = mix(col, c2, smoothstep(0.25, 0.9, core) * 0.85);
  col *= 0.92 + 0.14 * p_flare;
  if (p_flat > 0.5) {
    float bands = floor(mid * 4.0 + 0.25) / 4.0;
    vec3 flatCol = mix(c0 * 0.8, c1, smoothstep(0.1, 0.75, bands));
    flatCol = mix(flatCol, c2, smoothstep(0.55, 1.0, core));
    return vec4(flatCol, fill((rr - (edge - 0.14)) * 2.4));
  }
  float soft = 1.0 - smoothstep(edge - p_feather * 0.75, edge, rr);
  float a = soft * (0.28 + 0.3 * mid + 0.2 * core) * (0.86 + 0.18 * p_flare);
  return vec4(col, clamp(a, 0.0, 0.92));
}`,
});

/** The soft warm shaft of candlelit dusty air under the arch (fallback of the volume). */
export const litShaft = defineShape({
  name: 'candle-arch-shaft',
  about: 'A warm tapered shaft of candlelit air rising under the arch. c0 hot centre, c1 warm body, c2 cool edge.',
  params: { flat: 0, pulse: 1, core: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float rise = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float halfW = mix(0.36, 0.94, pow(rise, 0.75));
  float dx = abs(uv.x) / max(halfW, 0.05);
  float radial = clamp(1.0 - dx, 0.0, 1.0);
  float vertical = smoothstep(-1.0, -0.76, uv.y) * (1.0 - smoothstep(0.25, 1.0, uv.y));
  float heat = clamp(1.0 - length(vec2(uv.x * 1.5, (uv.y + 0.72) * 0.75)), 0.0, 1.0);
  vec3 col = mix(c2 * 0.82, c1, smoothstep(0.0, 0.55, heat));
  col = mix(col, c0, smoothstep(p_core, 1.0, heat) * 0.85);
  if (p_flat > 0.5) {
    float d = max(abs(uv.x) - (0.18 + 0.42 * pow(rise, 0.75)), max(-1.0 - uv.y, uv.y - 0.9));
    float steps = floor(heat * 3.0 + 0.5) / 3.0;
    vec3 flatCol = mix(c2 * 0.82, c1, smoothstep(0.0, 0.5, steps));
    flatCol = mix(flatCol, c0, smoothstep(0.7, 1.0, steps) * 0.4);
    return vec4(flatCol, fill(d * 2.0));
  }
  float body = radial * radial * vertical * (0.78 + 0.22 * p_pulse);
  return vec4(col, clamp(body * 0.42, 0.0, 0.5));
}`,
});

/** The soft halo of candle glow around the flame. */
export const candleHalo = defineShape({
  name: 'candle-arch-halo',
  about: 'A soft golden halo around a candle flame with a hot centre. c0 outer glow, c1 warm inner, c2 hot centre.',
  params: { flat: 0, power: 2.1, core: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (p_flat > 0.5) {
    float rad = 0.56;
    vec3 col = mix(c0 * 0.85, c1, (1.0 - smoothstep(0.0, 0.34, rad - r)));
    col = mix(col, c2, (1.0 - smoothstep(0.03, 0.16, r)));
    return vec4(col, fill(r - rad));
  }
  float x = clamp(1.0 - r, 0.0, 1.0);
  vec3 col = mix(c0 * 0.85, c1, smoothstep(0.0, 0.6, x));
  col = mix(col, c2, smoothstep(0.72, 1.0, x) * p_core);
  return vec4(col, pow(x, p_power) * 0.72);
}`,
});
