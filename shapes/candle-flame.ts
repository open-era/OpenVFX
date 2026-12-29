// Delicate teardrop candle flame with a smooth rounded cup, serene breathing sway, and bright inner heart.
// Strictly periodic in U (0..1) and fixed per PLAY so loops join cleanly.
// Colour slots: c0 = luminous heart, c1 = golden mid-body, c2 = warm outer rim & tip.
import { defineShape } from '../core/define.ts';

export const candleTeardrop = defineShape({
  name: 'candle-teardrop',
  about:
    'A smooth, delicate teardrop candle flame with gentle breathing sway and a luminous lower heart. ' +
    'c0 is the bright inner heart, c1 the smooth golden body, and c2 the deeper warm rim and slender tip.',
  params: {
    /** Overall height inside the quad, 0..1.2; animate to 0 on stop to pinch out the flame. */
    tall: 1,
    /** Half-width of the smooth teardrop belly in uv space. */
    width: 0.36,
    /** Gentle sideways lean from draught or wind in uv space. */
    draft: 0.08,
    /** Horizontal anchor of the teardrop base in uv space. */
    anchor: 0,
    /** Amplitude of the serene breathing sway, 0..2. */
    breath: 1,
    /** Soft outer candlelight halo on glowing themes, 0..2. */
    bloom: 0.85,
    /** Per-play or per-vane phase offset, 0..1. */
    phase: 0,
    /** 1 draws the theme ink border around the outer teardrop; 0 keeps inner crossed vanes borderless in flat themes. */
    ink: 1,
    /** Scale of the inner core zone (0 leaves a smooth body for a separate heart layer; 1 draws the full inner core). */
    coreSize: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_tall <= 0.02) return vec4(0.0);
  float br = clamp(p_breath, 0.0, 2.0);
  float hScale = clamp(p_tall, 0.0, 1.2);
  float wSink = sqrt(clamp(hScale, 0.0, 1.0));
  float ph = (p_phase + PLAY) * 6.2831853;
  vec2 p = vec2(uv.x - p_anchor, uv.y);

  // Serene periodic breathing: slow fundamental pulse plus a delicate second harmonic, comfortably inside uv -1..1.
  float pulse = 0.048 * br * sin(6.2831853 * U + ph) + 0.02 * br * sin(12.5663706 * U + ph * 1.7 + 0.8);
  float base = -0.74;
  float hMax = (1.36 + pulse) * hScale;
  float h = clamp((p.y - base) / max(hMax, 0.05), 0.0, 1.3);

  // Subtle graceful curve along the spine: steady at the bottom, softly leaning near the pointed tip.
  float lean = p_draft * pow(h, 1.75) * 0.6;
  float sway = br * (
    0.05 * sin(6.2831853 * U - h * 2.4 + ph) +
    0.022 * sin(12.5663706 * U - h * 4.2 + ph * 1.9)
  ) * smoothstep(0.14, 0.88, h);
  float xc = lean + sway;

  // Classic candle teardrop profile: rounded bottom cup, widest around h = 0.28, crisp slender point at h = 1.
  float belly = sin(3.14159265 * pow(clamp(h, 0.0, 1.0), 0.68));
  float rx = max(clamp(p_width, 0.14, 0.62) * wSink * (1.0 - 0.03 * pulse), 0.025);
  float halfW = rx * pow(max(belly, 0.0), 0.78) * (1.0 - 0.1 * h);
  float dx = abs(p.x - xc) - halfW;
  float dyTop = p.y - (base + hMax);
  float dyBot = base - p.y;
  float d = max(dx, max(dyBot, dyTop));

  // Smooth concentric thermal zones inside the teardrop: luminous core low-mid, golden mantle, warm edge & tip.
  float normX = abs(p.x - xc) / max(halfW, 0.025);
  float coreY = (h - 0.35) / 0.34;
  float coreDist = length(vec2(normX * 1.1, coreY)) - 0.88;
  float tipShade = smoothstep(0.42, 0.94, h);
  float rimShade = smoothstep(0.4, 0.96, normX);
  float cupShade = smoothstep(0.16, 0.0, h) * 0.72;

  float edgeBlend = clamp(EDGE * 1.4, 0.0, 1.0);
  float coreMask = p_coreSize <= 0.01 ? 0.0 : mix(step(coreDist, 0.0), 1.0 - smoothstep(-0.22, 0.18, coreDist), edgeBlend);
  float outerMix = clamp(max(max(tipShade * 0.9, rimShade * 0.78), cupShade), 0.0, 1.0);
  float outerBand = mix(step(0.46, outerMix), outerMix, edgeBlend);

  vec3 rgb = mix(c1, c2, outerBand);
  rgb = mix(rgb, c0, coreMask);

  float bodyMask = fillw(d, 0.45);
  float borderFade = smoothstep(1.0, 0.8, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.48 * p_bloom * halo(max(d, 0.0), 0.22) * borderFade;
  float alpha = max(bodyMask, glowA);
  vec3 bodyRgb = mix(rgb, inked(rgb, d), clamp(p_ink, 0.0, 1.0));
  vec3 haloRgb = mix(c1, c2, tipShade);
  vec3 finalRgb = mix(haloRgb, bodyRgb, bodyMask);
  return vec4(finalRgb, alpha);
}`,
});
