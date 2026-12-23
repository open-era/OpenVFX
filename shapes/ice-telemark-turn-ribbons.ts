// Shapes for ice.telemark-turn-ribbons: a sculptural free-heel telemark ski blade with upturned tip and cable binding,
// plus a sweeping pushed-snow crescent berm and alpine wind-drift shadow that softens as fresh snow covers it.
import { defineShape } from '../core/define.ts';

/**
 * Free-heel telemark ski gliding along the carved curve: curved upturned tip (+x), sculpted waist,
 * free-heel boot-toe binding block & raised heel cable, and gleaming outer steel carving edge.
 * c0: waxed dark base & binding block (secondary), c1: ski top deck (primary), c2: steel carving edge & tip glint (accent).
 */
export const telemarkSkiBlade = defineShape({
  name: 'telemark-ski-blade',
  about: 'A curved free-heel telemark ski blade with upturned tip, binding mount and gleaming steel carving edge.',
  params: {
    length: 0.88,
    width: 0.17,
    glint: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float halfL = p_length * 0.94;
  float nx = clamp(uv.x / max(halfL, 0.05), -1.0, 1.0);
  // Pronounced upturned telemark ski tip curling smoothly upward at +x.
  float tipUp = max(0.0, nx - 0.38);
  float camberY = 0.16 * tipUp * tipUp * 3.4 - 0.035 * (1.0 - nx * nx);
  float dy = uv.y - camberY;

  // Classic hourglass sidecut with pointed upturned tip and squared-rounded tail.
  float noseTaper = 1.0 - smoothstep(0.48, 1.02, nx);
  float tailTaper = 1.0 - 0.28 * smoothstep(0.76, 1.0, -nx);
  float sidecut = 0.76 + 0.28 * nx * nx;
  float halfW = p_width * sidecut * noseTaper * tailTaper;

  float dX = abs(uv.x) - halfL;
  float dY = abs(dy) - halfW;
  float dOuter = length(max(vec2(dX, dY), vec2(0.0))) + min(max(dX, dY), 0.0);

  float body = fillw(dOuter, 0.22);
  if (body <= 0.001 && EDGE <= 0.2) return vec4(0.0);

  float softHalo = EDGE > 0.2
    ? EDGE * 0.36 * halo(max(dOuter, 0.0), 0.13) * (1.0 - smoothstep(0.86, 1.0, length(uv)))
    : 0.0;
  float cover = clamp(max(body, softHalo), 0.0, 1.0);

  // Free-heel duckbill toe-plate & trailing cable heel-throw perched near center waist.
  float dToe = max(abs(uv.x - 0.08 * halfL) - 0.17 * halfL, abs(dy) - p_width * 0.78);
  float dCable = max(abs(uv.x + 0.22 * halfL) - 0.10 * halfL, abs(dy) - p_width * 0.56);
  float bindMask = clamp(max(fillw(dToe, 0.2), fillw(dCable, 0.2)), 0.0, 1.0);

  // Gleaming steel carving edge running along the outside rail (dy < 0) + tip sheen.
  float edgeBand = smoothstep(halfW * 0.24, halfW * 0.94, -dy) * step(abs(uv.x), halfL * 0.98);
  float tipGlint = exp(-pow(abs((nx - 0.72) / 0.20), 2.0)) * p_glint;
  float edgeAmt = clamp(edgeBand * 0.94 + tipGlint * 0.62, 0.0, 1.0);

  // Colour roles: c1 (primary) ski deck, c0 (secondary) binding mount & inner bevel, c2 (accent) steel carving edge & glint.
  float innerShade = smoothstep(-halfW * 0.25, halfW * 0.95, dy);
  vec3 col = mix(c1, c0, clamp(innerShade * 0.58 + bindMask * 0.80, 0.0, 0.92));
  col = mix(col, c2, edgeAmt * 0.94);

  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, dOuter);
  vec3 rgb = mix(c2, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Sweeping pushed-snow crescent berm and wind-drifted cool-blue shadow hugging the outer underside
 * of the telemark knee-dip apex. Softens and erodes naturally as fresh snow drifts over its ridge.
 * c0: cool-blue concave carve shadow (secondary), c1: pushed-up crescent snow berm (primary), c2: frosted ridge crest & star glint (accent).
 */
export const telemarkDipBank = defineShape({
  name: 'telemark-dip-bank',
  about: 'A sweeping crescent snow berm and cool alpine shadow hugging the outside of a telemark carve apex, softening under drifting snow.',
  params: {
    radius: 0.84,
    drift: 0,
    glint: 1,
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float ph = fract(p_phase) * 6.2831853;

  // Wind-swept snow noise drifting softly from left to right across the bank.
  vec2 nUv = vec2(uv.x * 2.8 - U * 0.75, uv.y * 4.2 + U * 0.22) + vec2(fract(PLAY * 2.9) * 5.0, fract(PLAY * 6.1) * 5.0);
  float n = fbm(nUv);

  // Graceful organic crescent snow berm curving smoothly upward along both wings of the telemark arc.
  float arcY = 0.58 * uv.x * uv.x - 0.18;
  float wingTaper = exp(-pow(abs(uv.x / max(0.15, p_radius * 0.56)), 2.0));
  float scalloped = 0.045 * sin(uv.x * 7.5 + ph) * wingTaper;
  float halfThick = (0.21 * wingTaper + 0.055 * (n - 0.5) * wingTaper) * (1.0 - 0.58 * p_drift);
  float dy = uv.y - (arcY + scalloped);

  // Smooth tapered crescent SDF (no flat trapezoidal box ends) eroded organically by drifting snow.
  float dEnds = abs(uv.x) - p_radius * 0.96;
  float dBand = abs(dy) - max(0.001, halfThick);
  float driftErode = p_drift * (0.14 + 0.24 * (1.0 - n));
  float dBerm = max(dEnds, dBand) + driftErode;

  float body = fillw(dBerm, 0.24);

  // Crisp 4-point sunlit ice star glint flashing near the snow berm crest as the ski bites.
  vec2 gUv = rot2(0.28 + ph * 0.18) * (uv - vec2(0.14, -0.18));
  float star = exp(-abs(gUv.x) * 24.0 - abs(gUv.y) * 5.0) + exp(-abs(gUv.y) * 24.0 - abs(gUv.x) * 5.0);
  float glintAmt = clamp(star * p_glint * (1.0 - p_drift), 0.0, 1.0);
  if (PIXEL > 0.0) glintAmt = step(0.36, glintAmt);

  float softHalo = EDGE > 0.2
    ? EDGE * 0.34 * halo(max(dBerm, 0.0), 0.14) * (1.0 - smoothstep(0.84, 1.0, length(uv))) * (1.0 - p_drift)
    : 0.0;
  float cover = clamp(max(max(body, softHalo), glintAmt * 0.92), 0.0, 1.0);
  if (cover <= 0.002) return vec4(0.0);

  // Shade the upper concave cut (dy > 0) in cool-blue shadow (c0), the pushed snow wall (dy < 0) in bright snow (c1),
  // and the crisp sunlit outer lip + star glint in frost accent (c2).
  float bermSide = (1.0 - smoothstep(-0.10, 0.14, dy));
  float ridgeLip = exp(-pow(abs((dy + halfThick * 0.55) / max(0.04, halfThick * 0.38)), 2.0));
  vec3 col = mix(c0, c1, clamp(bermSide * 0.84 + smoothstep(0.38, 0.80, n) * 0.22, 0.0, 0.94));
  col = mix(col, c2, clamp(ridgeLip * 0.68 + glintAmt * 0.96, 0.0, 0.96));

  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, dBerm);
  vec3 rgb = mix(c2, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
