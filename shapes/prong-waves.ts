// Shapes for tech.prong-waves: a train of faint concentric wave rings spreading out from the prongs.
import { defineShape } from '../core/define.ts';

/**
 * A train of faint concentric wave rings expanding outward, with a gentle three-lobed ripple and an optional floor
 * cut so the rings above the ground stay clear of it. c0: leading ring, c1: trailing rings, c2: bright crest arcs.
 */
export const prongWave = defineShape({
  name: 'prong-wave',
  about: 'Faint concentric wave rings with a soft ripple, a bright crest and an optional floor clip.',
  params: {
    /** Leading ring radius in uv units (0..1). */
    radius: 0.8,
    /** Ring thickness in uv units. */
    width: 0.045,
    /** Spacing between trailing rings in uv units. */
    gap: 0.13,
    /** Number of rings in the train (1..6, rounded). */
    rings: 3,
    /** Amplitude of the angular ripple in uv units. */
    ripple: 0.018,
    /** Ripple phase in radians. */
    phase: 0,
    /** uv.y below which rings are clipped away; -1.5 and lower leaves them whole. */
    cut: -1.5,
    /** 1 for flat themes (fx.look.solid > 0), 0 for soft translucent light. */
    solid: 0,
    /** Life envelope 0..1: fades the rings and thins them in flat themes. */
    fade: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float count = clamp(floor(p_rings + 0.5), 1.0, 6.0);
  if (p_fade <= 0.001) return vec4(0.0);
  float dBest = 10.0;
  float wBest = p_width;
  float stBest = 0.0;
  float idxBest = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < count) {
      float rr = p_radius - fi * p_gap;
      if (rr > 0.04) {
        float rip = p_ripple * (1.0 - 0.1 * fi) * sin(ang * 3.0 + p_phase + fi * 0.85);
        float ringFade = pow(0.64, fi);
        float st = clamp(p_fade * ringFade, 0.0, 1.0);
        float wBase = p_width * (1.0 - 0.13 * fi);
        float wSoft = wBase * (0.45 + 0.55 * st);
        float wFlat = max(wBase * (0.55 + 0.45 * ringFade), PIXEL * 1.08);
        float w = mix(wSoft, wFlat, S);
        float d = abs(r - rr + rip) - w * 0.5;
        if (d < dBest) {
          dBest = d;
          wBest = w;
          stBest = st;
          idxBest = fi;
        }
      }
    }
  }
  if (dBest > 1.6) return vec4(0.0);
  float fm = mix(smoothstep(p_cut - 0.01, p_cut + 0.035, uv.y), step(p_cut, uv.y), S);
  float body = fillw(dBest, 0.11) * mix(stBest, 1.0, S);
  float haloA = (1.0 - S) * EDGE * 0.3 * stBest * halo(max(dBest, 0.0), max(wBest, 0.02) * 2.6 + 0.025);
  float cover = max(body, haloA) * fm;
  if (cover < 0.002) return vec4(0.0);
  float crest = smoothstep(0.3, 0.85, 0.5 + 0.5 * cos(ang * 2.0 + p_phase * 1.7 + 0.6));
  vec3 leadCol = mix(c0, c2, crest * 0.6);
  vec3 trailCol = mix(c1, c2, crest * 0.2);
  vec3 ringCol = idxBest < 0.5 ? leadCol : trailCol;
  return vec4(ringCol, cover);
}`,
});
