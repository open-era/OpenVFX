// Shape for ambient.golden-eye-coat: a pair of golden eyes with animated lids, dark sockets, a slit or round
// pupil and a moving gaze. Flat themes draw opaque inked eyes; soft themes add a warm halo.
//
// Every periodic motion reads U (0..1 per layer period) in whole cycles, so the 4 s loop closes cleanly.
import { defineShape } from '../core/define.ts';

export const coatEyePair = defineShape({
  name: 'coat-eye-pair',
  about:
    'A pair of glowing golden eyes with animated eyelids, dark socket framing, drifting gaze and slit or round pupils: ' +
    'c0 golden iris, c1 bright inner ring, c2 hot catchlight.',
  params: {
    /** Lid opening 0 (shut) to 1 (wide open). Animate for blinking and closing on stop. */
    open: 1,
    /** 0 for round amber ovals, 1 for narrow cat slits. */
    slit: 0.5,
    /** Horizontal pupil gaze -1 (left) to 1 (right). */
    gazeX: 0,
    /** Vertical pupil gaze -1 (down) to 1 (up). */
    gazeY: 0,
    /** Half-separation between the two eye centres, in quad units. */
    sep: 0.5,
    /** Half-width of each eye, in quad units. */
    eyeW: 0.4,
    /** Inward brow slant, radians (positive angles the inner corners down). */
    slant: 0.16,
    /** Soft halo strength outside the eyes (soft themes only). */
    halo: 1,
    /** 1 for flat themes (opaque inked eyes, clean cut when shut); 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  float slit = clamp(p_slit, 0.0, 1.0);
  float ew = max(p_eyeW, 0.04);
  float eh = ew * mix(0.85, 0.45, slit) * open;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Cut a shut eye cleanly once it is thinner than a pixel so flat themes leave no hairline.
  float eyeOn = step(mix(0.008, max(0.85 * px, 0.02), S), eh);

  // Mirror across x to form a pair and give each eye an inward brow slant.
  float side = uv.x >= 0.0 ? 1.0 : -1.0;
  vec2 center = vec2(side * p_sep, 0.0);
  vec2 q = rot2(-p_slant * side) * (uv - center);

  // Almond outline from two meeting lid arcs (analytic vesica).
  float b = max(eh, 1e-4);
  float rad = (ew * ew + b * b) / (2.0 * b);
  float off = rad - b;
  float dEye = length(vec2(q.x, abs(q.y) + off)) - rad;
  float body = fillw(dEye, ew * 2.2) * eyeOn;

  // Thin dark rim outside the eye in flat themes (one art pixel in pixel art) so it reads on any backdrop.
  float dSock = dEye - 0.012;
  float sockA = stroke(dSock, 0.012) * S * eyeOn;

  // Pupil follows the gaze.
  vec2 pr = q - vec2(p_gazeX * ew * 0.36, p_gazeY * ew * 0.2);
  float pw = ew * mix(0.24, 0.10, slit);
  float ph = ew * mix(0.38, 0.48, slit);
  float dPupil = (length(vec2(pr.x / max(pw, 0.01), pr.y / max(ph, 0.01))) - 1.0) * min(pw, ph);
  float pupilSoft = mix(0.018, max(PIXEL * 0.85, 0.009), S);
  float inPupil = (1.0 - smoothstep(-pupilSoft, pupilSoft, dPupil)) * step(0.22, open);

  // Golden iris: c0 body, c1 bright ring and outer rim, c2 bright catchlight.
  float irisR = length(vec2(pr.x, pr.y * 1.15)) / ew;
  float ringBand = (1.0 - smoothstep(0.14, 0.42, abs(irisR - 0.34))) * mix(0.86, 0.84, S);
  float outerTip = smoothstep(ew * 0.64, ew * 0.96, abs(q.x)) * 0.5;
  vec3 eyeCol = mix(c0, c1, clamp(max(ringBand, outerTip), 0.0, 1.0));

  // Bright catchlight beside the upper edge of the pupil.
  float glintR = length(pr - vec2(-ew * 0.13, ew * 0.1)) / ew;
  float glint = (1.0 - smoothstep(0.06, mix(0.2, 0.13, S), glintR)) * step(0.3, open);
  eyeCol = mix(eyeCol, c2, clamp(glint * 0.95, 0.0, 1.0));

  // Slit pupil darkened from c0 so every recolour still reaches it.
  eyeCol = mix(eyeCol, c0 * 0.12, inPupil * 0.95);

  // Soft halo in glowing themes, strictly zero at the quad edge.
  float edgeDist = max(abs(uv.x), abs(uv.y));
  float outerMask = 1.0 - smoothstep(0.84, 0.97, edgeDist);
  float haloA = (1.0 - S) * EDGE * 0.66 * open * p_halo * halo(max(dEye, 0.0), 0.16) * outerMask * eyeOn;

  float a = max(max(body, sockA), haloA);
  vec3 sockCol = c0 * 0.16;
  vec3 haloCol = mix(c0, c1, 0.4);
  vec3 underCol = mix(haloCol, sockCol, sockA);
  vec3 finalRgb = mix(underCol, inked(eyeCol, dEye * 1.75), body);
  return vec4(finalRgb, a);
}`,
});
