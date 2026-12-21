// The glowing membrane stretched across the ground with a ragged hole widening in its centre: the film itself, the
// hot ragged rim that rides the widening lip, and the soft luminous wisp rising out of the opening (fallback of the
// mist volume). Every shape handles soft and flat themes: soft themes get a translucent sheen and a light spill,
// flat themes a solid body with an ink outline.
import { defineShape } from '../core/define.ts';

// The ragged outline of the opening, shared by the film and its rim so the two line up exactly. A is the play's
// random tear angle, jag the raggedness of the lobes and teeth.
const APERTURE = `
float aperture(float ang, float open, float jag, float A) {
  float elong = 1.0 + 0.09 * cos(2.0 * (ang - A));
  float lobes = 1.0 + jag * (0.050 * sin(4.0 * ang + A + 0.8) + 0.032 * sin(7.0 * ang - 1.7 * A) + 0.020 * sin(11.0 * ang + 2.3 * A));
  float teeth = jag * (0.018 * sin(ang * 23.0 + A * 2.0) + 0.012 * sin(ang * 37.0 - A)) * smoothstep(0.0, 0.08, open);
  return max(0.0, open * elong * lobes + teeth);
}`;

/** The luminous membrane film: a taut glowing disc lying flat with a ragged hole widening at its centre. */
export const membraneFilm = defineShape({
  name: 'membrane-film',
  about: 'A taut glowing film lying flat with a ragged hole widening in the middle, its radial folds stretched toward the tearing lip.',
  params: { open: 0.03, jag: 0.55, phase: 0.3, heat: 0.85, veins: 1 },
  glsl: `${APERTURE}
vec4 shape(vec2 uv) {
  float A = p_phase * 6.2831853;
  float jag = clamp(p_jag, 0.0, 1.2);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Outer edge of the film: an irregular taut disc.
  float R_out = 0.61 + jag * (0.040 * sin(3.0 * ang + A) + 0.026 * sin(5.0 * ang - 2.0 * A) + 0.015 * sin(8.0 * ang + 3.0 * A));
  // The opening tears off-centre, drifting along the tear axis A as it widens.
  vec2 off = p_open * 0.24 * vec2(cos(A), sin(A));
  vec2 qh = uv - off;
  float rh = length(qh);
  float angh = atan(qh.y, qh.x);
  float R_in = aperture(angh, p_open, jag, A);
  float filmD = max(r - R_out, R_in - rh);
  float cov = fillw(filmD, 0.25);
  float span = max(R_out - R_in, 0.03);
  float w = clamp((rh - R_in) / span, 0.0, 1.0);
  // Radial tension folds, a few long creases, stress ripples and mottled sheen pulled toward the opening.
  float angNoise = 1.4 * sin(ang * 3.0 + A) + 0.7 * sin(ang * 5.0 - A * 2.0);
  float fibres = 0.5 + 0.5 * sin(ang * (20.0 + 16.0 * p_veins) + angNoise + 2.0 * A);
  float fibrePow = pow(fibres, 3.0);
  float crease = pow(0.5 + 0.5 * cos(ang * 3.0 + A * 1.7 + 0.6 * sin(ang * 5.0 - A)), 5.0);
  float ripple = 0.5 + 0.5 * sin(rh * (30.0 - 8.0 * p_veins) - A * 2.0 + angNoise);
  float mott = fbm(uv * 5.5 + vec2(A * 3.1, -A * 1.7));
  float stress = exp(-max(rh - R_in, 0.0) / (0.028 + 0.09 * R_in));
  float outLip = exp(-max(R_out - r, 0.0) / 0.020);
  float h = clamp(p_heat, 0.0, 1.4);
  float sheen = 0.16 + 0.30 * mott + 0.34 * fibrePow + 0.16 * ripple + 0.22 * crease * (0.35 + 0.65 * w);
  vec3 body = mix(c1 * 0.94, c0, clamp(0.06 + 0.86 * sheen + 0.30 * stress, 0.0, 1.0));
  body = mix(body, c0, clamp(fibrePow * (0.22 + 0.22 * p_veins), 0.0, 0.6));
  body = mix(body, c2, clamp(0.68 * stress * h + 0.42 * outLip, 0.0, 0.82));
  // A soft light spill over the floor around the film (soft themes only: flat themes draw solid bodies).
  float haloOut = EDGE * 0.30 * h * halo(max(r - R_out, 0.0), 0.30) * step(R_out - 0.01, r);
  float flatMode = step(EDGE, 0.2);
  vec3 col = mix(body, inked(body, filmD), flatMode);
  float filmA = 0.86 + 0.14 * clamp(sheen + stress, 0.0, 1.0);
  float softA = max(cov * filmA, haloOut * (1.0 - cov));
  return vec4(mix(mix(body, c0, clamp(haloOut * 2.0, 0.0, 1.0)), col, flatMode), mix(softA, cov, flatMode));
}`,
});

/** The hot ragged rim riding the widening lip of the opening, its beaded light spilling inward and over the film. */
export const membraneRim = defineShape({
  name: 'membrane-rim',
  about: 'A hot ragged beaded ring around a widening opening, glowing white-hot on the lip and spilling light inside.',
  params: { open: 0.03, jag: 0.55, phase: 0.3, width: 0.05, heat: 0.85, bloom: 1 },
  glsl: `${APERTURE}
vec4 shape(vec2 uv) {
  float A = p_phase * 6.2831853;
  float jag = clamp(p_jag, 0.0, 1.2);
  vec2 off = p_open * 0.24 * vec2(cos(A), sin(A));
  vec2 qh = uv - off;
  float rh = length(qh);
  float angh = atan(qh.y, qh.x);
  float R_in = aperture(angh, p_open, jag, A);
  float dr = rh - R_in;
  float w = max(p_width, 0.008);
  float h = clamp(p_heat, 0.0, 1.4);
  float g = clamp(p_bloom, 0.0, 2.0);
  // Beaded flicker around the lip.
  float beads = 0.72 + 0.28 * sin(angh * 17.0 + A * 3.0 + 1.6 * sin(angh * 6.0 - A));
  float hot = exp(-(dr * dr) / (w * w * 0.40)) * beads;
  float mid = exp(-abs(dr) / (w * 1.5));
  vec3 rc = mix(c2, c1, clamp(mid * 2.0, 0.0, 1.0));
  rc = mix(rc, c0, clamp(hot * (0.45 + 0.55 * h), 0.0, 1.0));
  // Soft themes: a hot glow bleeding into the opening and a soft bloom over the film around it.
  float inGlow = exp(-max(-dr, 0.0) / (w * 2.0 + 0.025)) * step(dr, 0.0) * (0.22 + 0.5 * h);
  float bloom = EDGE * 0.26 * g * exp(-abs(dr) / (w * 3.2 + 0.045)) * (0.4 + 0.6 * h);
  float softA = max(max(clamp(mid * 1.2 * (0.5 + 0.6 * h), 0.0, 1.0), hot), max(inGlow * 0.65, bloom));
  vec3 softCol = mix(rc, c0, clamp(inGlow * 0.7 + bloom * 1.5, 0.0, 1.0));
  // Flat themes: a crisp bright band hugging the ragged lip, inked like the film around it.
  float bw = w * 1.25;
  float bandD = abs(dr) - bw;
  float band = fillw(bandD, 0.16);
  vec3 flatCol = inked(mix(c1, c0, clamp(0.30 + 0.55 * beads, 0.0, 1.0)), bandD);
  float flatMode = step(EDGE, 0.2);
  return vec4(mix(softCol, flatCol, flatMode), mix(softA, band, flatMode));
}`,
});

/** A soft rising wisp of luminous mist above the opening (fallback of the mist volume). */
export const membraneVeil = defineShape({
  name: 'membrane-veil',
  about: 'A soft billowing wisp of luminous mist lifting from an opening; raise age from 0 to 1 to swell and thin it.',
  params: { age: 0.3, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * (1.05 + 0.30 * a);
  q.x += p_drift * a + sin(q.y * 3.1 + PLAY * 6.2831853 + a * 3.0) * 0.12 * a;
  q.y += 0.12 * a;
  float r = length(q * vec2(1.0, 0.84));
  float ang = atan(q.y, q.x);
  float lumps = 0.13 * sin(ang * 3.0 + PLAY * 8.0 + a * 1.9) + 0.07 * sin(ang * 5.0 - PLAY * 5.0 - a * 1.3);
  float n = fbm(q * 2.3 + vec2(PLAY * 9.0, -a * 1.7));
  float d = r - (0.60 + lumps + (n - 0.47) * 0.34);
  float folds = fbm(q * 2.9 + vec2(7.3 * PLAY, -a * 2.0) + (n - 0.47) * 1.1);
  float light = clamp(0.58 - 0.40 * q.y + (folds - 0.47) * 0.85, 0.0, 1.0);
  float s = 0.06 + 0.16 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(0.24 - s, 0.58 + s, light));
  rgb = mix(rgb, c0, smoothstep(0.84 - s, 0.99 + s, light));
  float live = smoothstep(0.0, 0.14, a) * (1.0 - smoothstep(0.66, 1.0, a));
  float body = fillw(d, 0.86) * live;
  float haloA = EDGE * 0.42 * halo(max(d, 0.0), 0.38) * live;
  float flatMode = step(EDGE, 0.2);
  vec3 col = mix(rgb, inked(rgb, d), flatMode);
  return vec4(col, mix(max(body, haloA), fillw(d, 0.86), flatMode));
}`,
});
