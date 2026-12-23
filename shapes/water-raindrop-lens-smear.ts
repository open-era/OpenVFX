// Custom shapes for water.raindrop-lens-smear: a glossy refractive camera-lens raindrop with curved glass
// highlight & caustic belly, and a delicate broken condensation-halo on cold glass.
import { defineShape } from '../core/define.ts';

/**
 * Glossy refractive raindrop bead on camera lens glass.
 * Features a bottom-heavy teardrop silhouette, deep refractive outer rim (c0), luminous lower caustic crescent (c1),
 * and a bold curved upper-left specular glass highlight + sharp 4-point star glint (c2).
 */
export const lensBead = defineShape({
  name: 'water-raindrop-lens-smear-lens-bead',
  about: 'A glossy camera-lens water bead with a curved specular highlight crescent, star glint and caustic belly.',
  params: { scale: 0.76, sag: 0.9, glint: 1.0, phase: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.4, EDGE);
  float sc = max(0.01, p_scale);
  if (p_scale < 0.08) return vec4(0.0);
  if (soft < 0.01 && sc < 2.0 * px) return vec4(0.0);

  vec2 p = uv / sc;
  // Smooth teardrop elongation as the bead swells and becomes heavy enough to slide.
  float sagAmt = clamp(p_sag, 0.0, 1.8) * 0.22;
  float stretchY = 1.0 + sagAmt * 0.55;
  float widthTaper = 1.0 + sagAmt * 0.35 * clamp(-p.y, -0.4, 0.9) - sagAmt * 0.48 * clamp(p.y, 0.0, 1.0);
  vec2 q = vec2(p.x / max(0.55, widthTaper), (p.y + sagAmt * 0.14) / stretchY);
  float ang = atan(q.y, q.x);
  float r = length(q);
  float organic = 0.015 * sin(ang * 3.0 + p_phase * 6.2831853);
  float d = (r - (0.72 + organic)) * sc;

  // 1. Deep outer refractive shadow rim (secondary) and dark upper refraction pocket.
  float outerRim = smoothstep(0.46, 0.72, r);
  float upperPocket = (1.0 - smoothstep(0.05, 0.55, length(q - vec2(-0.1, 0.22))));

  // 2. Luminous focused caustic crescent at the lower-right belly (primary).
  float lowerBelly = (1.0 - smoothstep(0.06, 0.52, length(q - vec2(0.08, -0.34))));
  float causticArc = (1.0 - smoothstep(0.04, 0.26, abs(r - 0.52))) * (1.0 - smoothstep(-0.45, 0.15, q.y));

  // 3. Bold curved specular glass highlight crescent along upper-left dome (accent).
  float hlArc = (1.0 - smoothstep(0.02, 0.12, abs(r - 0.47))) * smoothstep(0.15, 0.65, -q.x * 0.65 + q.y * 0.76);
  // Secondary small reflection dot beside the crescent.
  float hlDot = (1.0 - smoothstep(0.04, 0.14, length(q - vec2(-0.42, -0.02))));
  // Crisp 4-point star glint marking the brightest highlight spot.
  float gl = clamp(p_glint, 0.25, 1.8);
  vec2 sp = abs(p - vec2(-0.24, 0.28));
  float starR = 0.46 * gl;
  float starW = max(0.042 * gl, 0.85 * PIXEL / sc);
  float starX = smoothstep(starW, 0.0, sp.y) * smoothstep(starR, 0.0, sp.x);
  float starY = smoothstep(starW, 0.0, sp.x) * smoothstep(starR, 0.0, sp.y);
  float star = clamp(max(starX, starY), 0.0, 1.0);
  // Subtle lower-right rim reflection line.
  float rimCatch = smoothstep(0.60, 0.70, r) * (1.0 - smoothstep(-0.48, 0.05, q.y)) * smoothstep(-0.1, 0.45, q.x);

  // Rich glass-droplet shading: deep secondary rim/dome, vivid primary caustic belly, brilliant accent highlight & star.
  vec3 col = mix(c0, c1, clamp(0.18 + 0.78 * lowerBelly + 0.65 * causticArc - 0.35 * upperPocket - 0.35 * outerRim, 0.0, 1.0));
  col = mix(col, c2, clamp(0.92 * hlArc + 0.85 * hlDot + 0.90 * star + 0.62 * rimCatch, 0.0, 1.0));

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float softRim = soft * 0.32 * halo(max(d, 0.0), 0.13) * edgeFade;
  float starGlow = soft * 0.62 * star * (1.0 - smoothstep(0.55, 0.96, length(p))) * edgeFade;
  float a = max(body * edgeFade, max(softRim, starGlow));

  float inkD = d * max(1.0, 0.13 / max(sc * 0.48, 1e-4));
  vec3 haloCol = mix(c0, c2, star);
  vec3 outCol = mix(haloCol, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});

/**
 * Delicate broken condensation dew-film halo on cold lens glass that clears as the bead swells and slides away.
 * c0 = outer cool mist edge (secondary), c1 = wet film meniscus (primary), c2 = caught specular rim glints (accent).
 */
export const lensMist = defineShape({
  name: 'lens-mist',
  about: 'Delicate asymmetric dew-film arcs condensing around a forming lens raindrop.',
  params: { radius: 0.64, width: 0.10, arcs: 3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  if (p_width < 0.024) return vec4(0.0);
  float hw = p_width * 0.5;

  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_phase * 6.2831853;
  float nArc = max(3.0, floor(p_arcs + 0.5));
  float wave = 0.5 + 0.34 * cos(ang * nArc + 0.5) + 0.20 * sin(ang * (nArc + 1.0) - 1.3);
  wave = clamp(wave, 0.0, 1.0);
  float taper = smoothstep(0.28, 0.78, wave);
  float gapLift = (1.0 - smoothstep(0.20, 0.46, wave)) * 0.18;

  float effW = max(hw * (0.22 + 0.78 * taper), 0.85 * PIXEL * step(0.36, wave));
  float d = abs(r - p_radius) - effW + gapLift + (effW < 0.001 ? 0.14 : 0.0);

  float rimT = clamp((r - (p_radius - max(effW, 1e-4))) / max(2.0 * effW, 1e-4), 0.0, 1.0);
  float catchLight = smoothstep(0.15, 0.88, cos(ang + 2.35));
  vec3 col = mix(c1, c0, smoothstep(0.28, 0.65, rimT));
  col = mix(col, c2, clamp(0.62 * catchLight + 0.30 * (1.0 - rimT), 0.0, 1.0));

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.82, 0.98, r));
  float outerHalo = soft * 0.34 * halo(max(d, 0.0), 0.16) * edgeFade;
  float innerFog = soft * 0.14 * smoothstep(p_radius + 0.08, 0.0, r) * step(0.03, p_width) * edgeFade;
  float a = max(body * edgeFade, max(outerHalo, innerFog));

  float inkD = d * max(1.0, 0.12 / max(effW * 2.0, 1e-4));
  vec3 outCol = mix(mix(c0, c1, 0.45), inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});
