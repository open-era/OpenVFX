// Custom shapes for liquid.fingertip-smears: a pressed wet fingertip pad with curved whorl ridges
// and pooling lower meniscus, plus a rounded touchdown fingertip smudge with fluted lower drag streaks.
import { defineShape } from '../core/define.ts';

/**
 * Pressed wet fingertip pad sliding downward at the leading edge of a smear.
 * c0 = deep outer pigment rim (secondary), c1 = main wet paint body (primary),
 * c2 = curved fingerprint ridge highlights & glossy lower meniscus sheen (accent).
 */
export const fingertipPad = defineShape({
  name: 'liquid-fingertip-smears-pad',
  about: 'A rounded pressed fingertip pad with arched print ridges and a wet pooling lower edge.',
  params: { scale: 0.82, sag: 0.55, ridges: 1.0, phase: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.4, EDGE);
  float sc = max(0.01, p_scale);
  if (p_scale < 0.08) return vec4(0.0);
  if (soft < 0.01 && sc < 2.0 * px) return vec4(0.0);

  vec2 p = uv / sc;
  // Plump rounded fingertip oval: smooth rounded cap on top, slightly heavier pooling belly below.
  float sagAmt = clamp(p_sag, 0.0, 1.4) * 0.18;
  float stretchY = 1.12 + sagAmt * 0.32;
  float widthShape = 0.82 + sagAmt * 0.12 * (1.0 - smoothstep(-0.7, 0.3, p.y));
  vec2 q = vec2(p.x / max(0.58, widthShape), (p.y + sagAmt * 0.08) / stretchY);

  float ang = atan(q.y, q.x);
  float r = length(q);
  float organic = 0.018 * sin(ang * 3.0 + p_phase * 6.2831853) + 0.012 * cos(ang * 5.0 - p_phase * 3.14159);
  float d = (r - (0.74 + organic)) * sc;

  // Concentric arched fingerprint ridges inside the pad (coarser in pixel mode so blocks stay clean).
  float ridgeFreq = mix(15.0, 9.5, step(0.04, PIXEL));
  float whorlR = length(vec2(q.x * 1.18, (q.y + 0.12) * 0.88));
  float ridgeWave = 0.5 + 0.5 * sin(whorlR * ridgeFreq - q.y * 2.4 + p_phase * 6.2831853);
  float ridgeMask = (1.0 - smoothstep(0.24, 0.68, r)) * smoothstep(0.34, 0.78, ridgeWave) * clamp(p_ridges, 0.0, 1.5);

  // Outer pressed pigment rim & wet pooling lower belly.
  float outerRim = smoothstep(0.44, 0.74, r);
  float lowerPool = (1.0 - smoothstep(0.08, 0.56, length(q - vec2(0.03, -0.30))));
  // Curved glossy highlight crescent along the bottom-left pooling meniscus.
  float wetArc = (1.0 - smoothstep(0.025, 0.15, abs(r - 0.50))) * smoothstep(0.05, 0.65, -q.x * 0.42 - q.y * 0.84);
  // Subtle upper wet smear streaks joining cleanly into the ribbon above.
  float dragStreak = smoothstep(0.22, 0.72, q.y) * (0.5 + 0.5 * sin(q.x * 12.0 + p_phase * 6.2831853)) * (1.0 - smoothstep(0.12, 0.66, abs(q.x)));

  vec3 col = mix(c0, c1, clamp(0.28 + 0.64 * lowerPool + 0.24 * dragStreak - 0.38 * outerRim, 0.0, 1.0));
  col = mix(col, c2, clamp(0.44 * ridgeMask + 0.84 * wetArc + 0.26 * lowerPool * (1.0 - outerRim), 0.0, 1.0));

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float softRim = soft * 0.30 * halo(max(d, 0.0), 0.14) * edgeFade;
  float a = max(body * edgeFade, softRim);

  float inkD = d * max(1.0, 0.13 / max(sc * 0.48, 1e-4));
  vec3 outCol = mix(c0, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});

/**
 * Pressed fingertip smudge print left at the upper touchdown point, keeping a clean rounded oval cap
 * with gentle paint-streak notches along its lower edge as the smear drags downward.
 * c0 = deep pressed rim (secondary), c1 = smudged paint body (primary), c2 = ridge catchlight (accent).
 */
export const smudgePrint = defineShape({
  name: 'liquid-fingertip-smears-print',
  about: 'A rounded pressed fingertip smudge blotch with gentle lower drag streaks.',
  params: { scale: 0.80, drag: 0.4, phase: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.4, EDGE);
  float sc = max(0.01, p_scale);
  if (p_scale < 0.08) return vec4(0.0);
  if (soft < 0.01 && sc < 2.0 * px) return vec4(0.0);

  vec2 p = uv / sc;
  float dragAmt = clamp(p_drag, 0.0, 1.0);
  // Keep the upper cap cleanly rounded like a real fingertip; gently elongate only the lower hem.
  float stretchY = 1.08 + 0.16 * dragAmt * (1.0 - smoothstep(-0.8, 0.1, p.y));
  vec2 q = vec2(p.x / 0.80, (p.y + 0.04 * dragAmt) / stretchY);

  float ang = atan(q.y, q.x);
  float r = length(q);
  // Subtle paint-drag flutes strictly along the bottom edge (q.y < -0.15), never pinching the top dome.
  float bottomMask = (1.0 - smoothstep(-0.58, -0.08, q.y));
  float flute = (0.5 + 0.5 * cos(q.x * 10.0 + p_phase * 6.2831853)) * bottomMask * dragAmt;
  float wobble = 0.022 * sin(ang * 3.0 + p_phase * 6.2831853) + 0.055 * flute;
  float d = (r - (0.72 + wobble)) * sc;

  float rim = smoothstep(0.42, 0.72, r);
  float ridgeFreq = mix(14.0, 9.0, step(0.04, PIXEL));
  float ridges = (1.0 - smoothstep(0.18, 0.62, r)) * (0.5 + 0.5 * sin(length(q - vec2(0.0, 0.06)) * ridgeFreq + p_phase * 6.2831853));
  float upperGlint = (1.0 - smoothstep(0.06, 0.46, length(q - vec2(-0.14, 0.22))));

  vec3 col = mix(c1, c0, clamp(0.30 + 0.54 * rim - 0.24 * upperGlint, 0.0, 1.0));
  col = mix(col, c2, clamp(0.42 * ridges + 0.58 * upperGlint + 0.26 * flute, 0.0, 1.0));

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float softRim = soft * 0.28 * halo(max(d, 0.0), 0.15) * edgeFade;
  float a = max(body * edgeFade, softRim);

  float inkD = d * max(1.0, 0.13 / max(sc * 0.46, 1e-4));
  vec3 outCol = mix(c0, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});
