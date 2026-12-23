// Beetle shapes: the hard wing covers of a beetle seen from above, and the dark slit that opens between them.
// Both read the same `gap`, `zip` and `len`, so a cover layer and a slit layer given the same numbers line up.
// The body points up the quad (head at +y); an effect turns it with the layer's `rot`.
import { defineShape } from '../core/define.ts';

/** Half-width of the opening at height y: widest at the rear, closed at the head where the covers are hinged. */
const GAP_AT = `float beetleGap(float y, float gap, float len, float zip) {
  float t = clamp((y + len) / max(2.0 * len, 0.001), 0.0, 1.0);
  // The seam parts from the rear forward: zip 0 is shut, 1 is parted along its whole length.
  float z = zip * 1.4;
  float open = 1.0 - smoothstep(z - 0.4, z, t);
  return gap * open * (1.0 - t * t) * (0.58 + 0.42 * (1.0 - t));
}`;

/**
 * The two hard wing covers, parted along their seam. `gap` is how far each cover has swung out from the midline
 * (a share of the quad), `lift` how much of the pale inner lip stands up to the light, `len` and `wid` the size of
 * a cover (half-length of the body and half-width of one cover), `crease` how dark the closed seam is.
 */
export const beetleCovers = defineShape({
  name: 'beetle-covers',
  about: 'Two hard wing covers meeting along a seam that parts into a gap, with a pale lifted lip on each inner edge.',
  params: { gap: 0, zip: 1, lift: 0.65, len: 0.82, wid: 0.48, crease: 1 },
  thin: '',
  glsl: `${GAP_AT}
vec4 shape(vec2 uv) {
  float sx = abs(uv.x);
  float g = beetleGap(uv.y, p_gap, p_len, p_zip);
  // Broad rounded shoulders near +y tapering smoothly toward the rear (-y), flaring slightly as the covers open.
  float rear = clamp(-uv.y / max(p_len, 0.001), 0.0, 1.0);
  float shoulder = clamp(uv.y / max(p_len, 0.001), 0.0, 1.0);
  float w = p_wid * (1.0 - 0.22 * rear * rear + 0.08 * shoulder * (1.0 - shoulder));
  vec2 q = vec2((sx - g) / max(w, 0.01), uv.y / max(p_len, 0.01));
  float dOval = (length(q) - 1.0) * min(w, p_len);
  float d = max(dOval, g - sx);

  float across = max(sx - g, 0.0);
  float rnd = clamp(across / max(w, 0.01), 0.0, 1.0);
  // Rounded carapace gradient from c0 on the crown to c2 along the curved outer flanks and rear.
  float flank = smoothstep(0.36, 0.94, rnd) * 0.65 + rear * 0.24;
  vec3 shell = mix(c0, c2, clamp(flank, 0.0, 0.84));

  // Glossy specular shoulder highlight: soft gaussian in soft themes, crisp cel band in flat themes.
  float rawSheen = exp(-pow(abs((rnd - 0.44) / 0.17), 2.0)) * (1.0 - 0.48 * rear) * smoothstep(-0.2, 0.55, uv.y / max(p_len, 0.01) + 0.45);
  float celSheen = smoothstep(0.42, 0.55, rawSheen);
  float sheenAmt = mix(celSheen * 0.48, rawSheen * 0.6, EDGE) * clamp(0.45 + 0.45 * p_lift, 0.0, 1.15);
  shell = mix(shell, c1, clamp(sheenAmt, 0.0, 0.8));

  // Fine longitudinal elytra grooves in soft themes.
  float ridge = 0.5 + 0.5 * sin(across * 18.0 / max(w, 0.12));
  shell *= 1.0 - 0.11 * EDGE * ridge * smoothstep(0.0, 0.12, across);

  // Small triangular scutellum accent at the top hinge where the covers lock.
  float scutY = (uv.y - p_len * 0.64) / max(p_len * 0.34, 0.01);
  float scutMask = smoothstep(0.0, 0.2, scutY) * (1.0 - smoothstep(0.08 * (1.0 - scutY) + 0.01, 0.13 * (1.0 - scutY) + 0.02, sx));
  shell = mix(shell, c2 * 0.55, clamp(scutMask, 0.0, 0.75));

  // Pale lifted lip along each inner edge catching the light as the covers part.
  float lipW = max(0.032 + 0.072 * p_lift, PIXEL * 1.15);
  float lipSoft = mix(smoothstep(lipW * 0.9, lipW * 1.05, across), smoothstep(lipW * 0.42, lipW, across), EDGE);
  float lip = (1.0 - lipSoft) * smoothstep(0.01, 0.07, p_gap + 0.035 * p_lift);
  vec3 col = mix(shell, c1, lip * 0.92);

  // Closed seam crease before the covers swing apart.
  float closed = 1.0 - smoothstep(0.0, 0.055, p_gap);
  float seamW = max(0.028, PIXEL * 1.1);
  float seamMask = 1.0 - smoothstep(seamW * 0.38, seamW, across);
  col = mix(col, c2 * 0.32, closed * p_crease * seamMask);

  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The dark slit between the covers: the rounded abdomen below, deepest on the midline, with the folded membrane
 * of the hidden wings catching travelling light inside. `reveal` controls how brightly the folded wings stand out.
 */
export const beetleSlit = defineShape({
  name: 'beetle-slit',
  about: 'The dark gap that widens between two wing covers, with the pale folds of the hidden wings deep inside.',
  params: { gap: 0, zip: 1, len: 0.82, reveal: 0.75, shimmer: 0 },
  thin: '',
  glsl: `${GAP_AT}
vec4 shape(vec2 uv) {
  float sx = abs(uv.x);
  float g = beetleGap(uv.y, p_gap, p_len, p_zip);
  // Taper the rear of the exposed abdomen smoothly to a rounded tip instead of a flat cut.
  float tailTaper = smoothstep(-p_len * 0.98, -p_len * 0.58, uv.y);
  float gw = (g * 1.08 + 0.005 * step(0.001, p_gap)) * (0.28 + 0.72 * tailTaper);
  float dVert = abs(uv.y) - p_len * 0.95;
  float d = max(sx - gw, dVert);
  float depth = clamp(sx / max(gw, 0.001), 0.0, 1.0);

  // Deeply shaded segmented abdomen recess coloured from c0 so recolouring reaches the cavity.
  float seg = 0.5 + 0.5 * sin(uv.y * 16.0);
  vec3 recess = c0 * mix(0.26, 0.64, depth * depth) * (0.88 + 0.12 * seg);

  // Creased wing membrane folds catching a travelling sheen down the slit as the covers hold open.
  float foldWave = 0.5 + 0.5 * sin(uv.y * 21.0 + sx * 13.0);
  float fold = mix(step(0.56, foldWave), pow(foldWave, 2.6), EDGE);
  float sweep = exp(-pow(abs((uv.y / max(p_len, 0.01) - (0.85 - 1.7 * p_shimmer)) / 0.42), 2.0));
  float openMask = smoothstep(0.016, 0.095, g);
  float shown = clamp(p_reveal * (0.24 + 0.76 * fold) * (0.78 + 0.42 * sweep) * (1.0 - 0.52 * depth) * openMask, 0.0, 0.96);
  vec3 wingCol = mix(c1, c2, clamp(0.35 * fold + 0.32 * sweep, 0.0, 0.9));
  vec3 col = mix(recess, wingCol, shown);
  return vec4(col, fillw(d, 0.42) * step(0.001, p_gap));
}`,
});
