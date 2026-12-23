// Shape for a checkpoint flag: a ribbon of light shaped like a pennant or swallowtail banner anchored on the left
// (uv.x = -0.78, matching the flagpole) that snaps open outward, ripples from the pole to the tip, and waves gently.
import { defineShape } from '../core/define.ts';

/** A waving pennant / swallowtail flag in c0 (cloth), c1 (hot highlight/ripple) and c2 (trim/fold accent). */
export const checkpointFlag = defineShape({
  name: 'checkpoint-flag',
  about:
    'A waving pennant or swallowtail flag anchored at uv.x = -0.78: unfolds smoothly from the pole toward +x, carries ' +
    'an outward snap ripple and gentle cloth wave in c0, c1 and c2.',
  params: {
    /** Unfurl share from pole (0) to full length (1); may overshoot slightly past 1 for a juicy snap. */
    unfurl: 1,
    /** Flag half-height at the pole in uv units; keep <= 0.52 so waving cloth and halo stay inside the quad. */
    height: 0.44,
    /** Fly-end style: 0 is a pointed triangular pennant, 1 is a notched swallowtail banner. */
    cut: 0.35,
    /** Cloth wave vertical amplitude in uv units. */
    wave: 0.14,
    /** Wave phase in radians; advance over time so ripples travel from the pole outward toward the tip. */
    phase: 0,
    /** Spatial wave frequency along the cloth (radians per flag length). */
    freq: 5.5,
    /** Normalized position (0..1) of the bright snap ripple sweeping outward from pole to tip on unfurl. */
    ripple: 0.5,
    /** Strength of the bright snap ripple, 0..1. */
    flash: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float unfurl = max(p_unfurl, 0.0);
  if (unfurl <= 0.015 || p_height <= 0.01) return vec4(0.0);

  // Pole sits at uv.x = -0.78; full flag spans 1.52 uv units toward +x (up to +0.74, leaving margin for wave & glow).
  float poleX = -0.78;
  float L = min(1.54, 1.5 * unfurl);
  float xPos = uv.x - poleX;
  float fx = clamp(xPos / max(L, 0.02), 0.0, 1.0);

  // Cloth wave pinned at the pole (fx = 0) and rippling smoothly outward to the fly end (fx = 1).
  float pin = smoothstep(0.0, 0.32, fx);
  float waveY = sin(fx * p_freq - p_phase) * p_wave * pin;
  float slope = cos(fx * p_freq - p_phase) * p_wave * p_freq * 0.16 * pin;
  float wy = uv.y - waveY;

  // Taper profile: triangular pennant at cut = 0, fuller banner with swallowtail V-notch as cut -> 1.
  float tipRatio = mix(0.08, 0.78, p_cut);
  float halfH = p_height * mix(1.0, tipRatio, fx);

  // Exact Euclidean distances to the four edges (pole, top/bottom sloped edges, and swallowtail-notched fly edge).
  float dLeft = -xPos;
  float edgeSlope = (p_height * (1.0 - tipRatio)) / max(L, 0.05);
  float dVert = (abs(wy) - halfH) / sqrt(1.0 + edgeSlope * edgeSlope);

  float notchDepth = L * 0.32 * p_cut;
  float vFrac = clamp(abs(wy) / max(halfH, 0.01), 0.0, 1.0);
  float rightX = L - notchDepth * (1.0 - vFrac);
  float notchSlope = notchDepth / max(halfH, 0.02);
  float dRight = (xPos - rightX) / sqrt(1.0 + notchSlope * notchSlope);

  float dx = max(dLeft, dRight);
  float d = length(max(vec2(dx, dVert), 0.0)) + min(max(dx, dVert), 0.0);

  float bodyA = fillw(d, 0.25);
  float glowA = EDGE * 0.45 * halo(max(d, 0.0), 0.14);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0);

  // Cloth shading: bright c1 on wave crests, hoist edge and an angled sheen ripple sweeping from pole to tip;
  // vibrant c0 body and warm c2 trim stripe along the top and bottom borders.
  float sheenPos = fx - (wy / max(p_height, 0.1)) * 0.22;
  float snap = exp(-pow(abs((sheenPos - p_ripple) * 4.8), 2.0)) * p_flash;
  float fold = clamp(0.5 + 0.5 * slope * 2.4, 0.0, 1.0);
  float trim = smoothstep(0.54, 0.70, vFrac) * (1.0 - smoothstep(0.86, 0.96, vFrac));
  float hoist = 1.0 - smoothstep(0.0, 0.28, fx);

  float isSoft = smoothstep(0.05, 0.4, EDGE);
  // Soft themes: glowing luminous ribbon of light with subtle cloth folds and bright trim.
  vec3 softCol = mix(c0, c2, clamp(trim * 0.85 + (1.0 - fold) * 0.28, 0.0, 1.0));
  softCol = mix(softCol, c1, clamp(snap * 0.9 + max(fold - 0.45, 0.0) * 0.65 + hoist * 0.78, 0.0, 1.0));

  // Flat/pixel themes: crisp cel-shaded pennant with bold c2 trim stripe and angled c1 light sheen.
  vec3 flatCol = c0;
  flatCol = mix(flatCol, c2, fillw(0.40 - trim, 0.1));
  flatCol = mix(flatCol, c1, fillw(0.45 - (snap * 0.95 + max(fold - 0.50, 0.0) * 0.85 + hoist * 0.78), 0.1));
  vec3 col = mix(flatCol, softCol, isSoft);

  // Keep toon ink proportional when the flag is small or furled so it never collapses into a solid black smudge.
  float minDim = min(L * 0.5, p_height);
  float inkD = d * max(1.0, 0.14 / max(minDim, 0.01));
  col = inked(col, inkD);
  return vec4(col, a);
}`,
});
