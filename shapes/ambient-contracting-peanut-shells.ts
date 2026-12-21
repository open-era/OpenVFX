// Shapes for ambient.contracting-peanut-shells: a closed peanut pod tightening and wrinkling as it roasts, and the
// oval bed of glowing coals under it.
import { defineShape } from '../core/define.ts';

/**
 * A closed two-lobed peanut pod in its shell. As `tighten` rises the waist pinches in, the lobes pull together and
 * the reticulated shell wrinkles deepen; as `roast` rises the shell toasts from c0 toward c1 while its raised bumps,
 * seam and rim catch c2. c0 is the shell skin, c1 its toasted grooves and shaded belly, c2 its hot highlights,
 * glowing seam and rim.
 */
export const peanutPod = defineShape({
  name: 'peanut-pod',
  about: 'A closed two-lobed peanut pod in its shell whose waist pinches tight and whose netted skin wrinkles as it roasts.',
  params: { tighten: 0, roast: 0, wrinkle: 1, seam: 0, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float tight = clamp(p_tighten, 0.0, 1.0);
  float roast = clamp(p_roast, 0.0, 1.0);
  // Each pod layer leans one lobe a little by its own seed, so a pile is never stamped twice the same.
  float lean = (SEED - 0.5) * 0.08;

  // Contracting pulls the two lobes in and squeezes the waist between them: the whole pod draws tighter.
  float cx = mix(0.40, 0.36, tight);
  vec2 rad = vec2(mix(0.455, 0.43, tight), mix(0.47, 0.405, tight));
  float waistX = 0.20 - 0.04 * tight;
  float waistK = mix(0.30, 0.85, tight) * exp(-(uv.x * uv.x) / (waistX * waistX));
  vec2 q = vec2(uv.x, uv.y * (1.0 + waistK));

  float dL = (length((q - vec2(cx, 0.0)) / vec2(rad.x * (1.0 + lean), rad.y)) - 1.0) * rad.y;
  float dR = (length((q + vec2(cx, 0.0)) / vec2(rad.x * (1.0 - lean), rad.y)) - 1.0) * rad.y;
  float d = min(dL, dR) / (1.0 + waistK);
  float solid = fill(d);

  // Roundness: the top of each lobe catches the light and the belly and flanks fall into c1.
  float ny = clamp(uv.y / max(rad.y, 0.1), -1.2, 1.2);
  float lit = clamp(0.60 + 0.42 * (1.0 - ny * ny) - 0.18 * ny + 0.10 * cos(uv.x * 5.5 + 0.6), 0.25, 1.1);
  float hl = smoothstep(0.72, 1.08, lit);

  // Reticulated shell skin: two warped thread families crossing to a net of ridges, deepening as it tightens.
  float wf = mix(7.2, 5.6, step(0.02, PIXEL));
  vec2 wq = uv * wf + vec2(SEED * 17.0, SEED * 9.0);
  wq += 0.55 * vec2(vnoise(wq * 0.35 + 3.1), vnoise(wq * 0.35 - 5.7));
  float r1 = abs(sin(wq.x * 0.92 + wq.y * 0.70));
  float r2 = abs(sin(wq.x * 0.66 - wq.y * 1.04 + 0.6));
  float net = min(r1, r2);
  float groove = 1.0 - smoothstep(0.0, 0.52, net);
  float bump = smoothstep(0.68, 0.98, net);
  float crease = clamp(p_wrinkle, 0.0, 1.6) * (0.45 + 0.55 * tight);

  // The shell's own lengthwise suture and the crease across its waist light up as the roast deepens.
  float sutY = 0.035 * sin(uv.x * 6.5 + SEED * 6.0) + 0.02 * sin(uv.x * 13.0 - SEED * 4.0);
  float suture = 1.0 - smoothstep(0.0, 0.024 + 0.5 * PIXEL, abs(uv.y - sutY));
  float waistLine = 1.0 - smoothstep(0.0, 0.03 + 0.5 * PIXEL, abs(uv.x - 0.01 * sin(uv.y * 9.0)));
  float heatGlow = clamp(p_seam, 0.0, 1.0);

  vec3 col = mix(c0, c1, clamp(0.06 + 0.56 * roast + 0.38 * (1.0 - lit), 0.0, 1.0));
  col = mix(col, c2, clamp(0.34 * hl * (0.40 + 0.35 * roast) + 0.24 * bump * crease * lit, 0.0, 1.0));
  float rimShade = smoothstep(-0.09, -0.03, d) * 0.42;
  col = mix(col, c1, clamp(groove * crease * (0.52 + 0.38 * roast) + rimShade, 0.0, 1.0));
  float hot = clamp(max(suture, waistLine) * heatGlow * (0.50 + 0.50 * roast), 0.0, 1.0);
  float rimHeat = smoothstep(-0.085, -0.018, d) * heatGlow * 0.42;
  col = mix(col, c2, clamp(max(hot * 0.9, rimHeat), 0.0, 1.0));

  float guard = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * p_bloom * 0.10 * halo(max(d, 0.0), 0.10) * (0.35 + 0.65 * heatGlow) * guard;
  float cover = max(solid, haloA);
  vec3 glowCol = mix(c2, c1, 0.35);
  vec3 rgb = mix(glowCol, inked(col, d), clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * An oval bed of glowing coals under the pods: a mottled patch of dark ash and warm embers with drifting hotspots
 * and a soft glow in soft themes. c0 is the ash and dark coal, c1 the warm ember patches, c2 the white-hot spots
 * and the glow.
 */
export const emberBed = defineShape({
  name: 'ember-bed',
  about: 'An oval bed of glowing coals: mottled ash and embers with drifting hotspots and a soft warm halo.',
  params: { heat: 1, flicker: 1, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float heat = clamp(p_heat, 0.0, 1.6);
  vec2 e = uv / vec2(0.72, 0.44);
  float r = length(e);
  float d = (r - 1.0) * 0.44;
  float solid = fillw(d, 0.55);

  // Slow-drifting coal patches: dark ash, warm embers and a few white-hot spots.
  float drift = T * 0.32 * p_flicker;
  float pf = mix(7.5, 5.2, step(0.02, PIXEL));
  vec2 g = uv * pf + vec2(0.12 * drift, -0.08 * drift) + vec2(SEED * 5.0);
  float n1 = vnoise(g);
  float n2 = vnoise(g * 1.9 + vec2(3.7, 1.3) - vec2(0.25 * drift, 0.18 * drift));
  float breathe = 0.72 + 0.28 * sin(T * 2.8 + n2 * 5.0 + SEED * 6.0) * p_flicker;
  vec3 col = mix(c0, c1, smoothstep(0.42, 0.86, n1 * (0.7 + 0.3 * breathe)));
  col = mix(col, c2, smoothstep(0.58, 0.86, n2 * (0.65 + 0.35 * heat)) * (0.44 + 0.42 * heat) * (0.7 + 0.3 * breathe));
  col = mix(c0, col, smoothstep(0.0, 0.30, 1.0 - r));

  float guard = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * p_bloom * 0.34 * halo(max(d, 0.0), 0.055) * (0.45 + 0.55 * heat) * guard;
  float cover = max(solid, haloA);
  vec3 glowCol = mix(c1, c2, 0.30 * heat);
  vec3 rgb = mix(glowCol, inked(col, d), clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
