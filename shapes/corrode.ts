// Shapes for poison.corrode: an acid patch that eats outward along a ragged perimeter,
// darkens into pitted corrosion holes, cools into a stained crust, and erodes cleanly away.
import { defineShape } from '../core/define.ts';

const CORRODE_CONTOUR = `
float corrodeDist(vec2 uv) {
  float len = length(uv);
  vec2 dir = uv / max(len, 1e-4);
  float ph = fract(p_seed) * 7.0;
  float n1 = fbm(dir * 2.2 + vec2(ph, ph * 0.73));
  float n2 = fbm(uv * 3.6 + vec2(ph * 1.37 + 2.1, -ph * 0.81));
  float growMask = smoothstep(0.06, 0.36, p_radius);
  float jag = ((n1 - 0.46) * 0.36 + (n2 - 0.48) * 0.24) * p_ragged * growMask;
  return len - (p_radius + jag);
}`;

/**
 * The corroding acid patch: c0 active acid midtone, c1 deep corroded stain and darkened pits,
 * c2 sizzling accent froth near the eating margin. Cools with p_heat (1 -> 0) and erodes cleanly
 * with p_dissolve (0 -> 1) so flat/pixel themes leave zero translucent ghosts or checkers.
 */
export const corrodePatch = defineShape({
  name: 'corrode-patch',
  about:
    'A ragged corroding acid patch with darkening interior pits: c0 active acid, c1 deep stain and pits, ' +
    'c2 sizzling froth. Animates spread (radius), pit depth (pitGrow), cooling (heat) and solid erosion (dissolve).',
  params: {
    radius: 0.72,
    ragged: 1,
    pits: 1,
    pitGrow: 1,
    heat: 1,
    dissolve: 0,
    seed: 0,
    solid: 0,
  },
  glsl: `${CORRODE_CONTOUR}
vec4 shape(vec2 uv) {
  float isSolid = clamp(p_solid, 0.0, 1.0);
  float d = corrodeDist(uv);
  float ph = fract(p_seed) * 7.0;

  // Procedural corrosion pits eating darker holes inside the patch.
  float pitBig = fbm(uv * 4.8 + vec2(ph * 2.1 + 3.4, ph * 1.5 + 1.2));
  float pitFine = vnoise(uv * 10.5 + vec2(-ph * 1.7, ph * 2.6));
  float pitVal = 0.62 * pitBig + 0.38 * pitFine;

  // Flat themes erode solidly from pits and ragged edges instead of fading to a translucent ghost.
  float diss = clamp(p_dissolve, 0.0, 1.0);
  float erodeSoft = d + diss * 0.18;
  float erodeFlat = d + diss * (0.95 + 0.5 * (1.0 - pitVal));
  float dDraw = mix(erodeSoft, erodeFlat, isSolid);
  float bodyA = fill(dDraw) * step(diss, 0.992);
  float softFade = mix(1.0 - diss, 1.0, isSolid);

  float pitMask = (1.0 - smoothstep(-0.14, -0.01, d));
  float pitThresh = (0.34 + 0.14 * clamp(p_pits, 0.2, 2.0)) * clamp(p_pitGrow, 0.0, 1.0);
  float pitSoft = smoothstep(pitThresh + 0.07, pitThresh - 0.05, pitVal) * pitMask;
  float pitFlat = step(pitVal, pitThresh) * step(-0.05, -d);
  float inPit = mix(pitSoft, pitFlat, isSolid);

  // Subtle bubbling froth texture near the active eating edge while hot.
  float heat = clamp(p_heat, 0.0, 1.0);
  float nearRim = smoothstep(-0.28, -0.02, d);
  float froth = vnoise(uv * 13.0 + vec2(U * 5.0 + ph, -U * 3.5));
  float fizz = smoothstep(0.54, 0.78, froth) * nearRim * heat;

  // Surface cools from vivid sizzling acid (c0 + c2 froth) into a pitted corroded stain (c1 + c0 crust)
  // that stays light enough for the dark corrosion holes inside it to read clearly in every theme.
  float mottling = smoothstep(0.28, 0.74, pitBig);
  vec3 hotCol = mix(c1 * 0.76, c0, 0.45 + 0.55 * mottling);
  hotCol = mix(hotCol, c2, clamp(fizz * 0.75 + nearRim * heat * 0.3, 0.0, 0.85));
  vec3 coolCol = mix(c1 * 0.6, mix(c1 * 0.78, c0 * 0.72, mottling), 0.58);
  vec3 baseCol = mix(coolCol, hotCol, heat);

  // Darkened corrosion pits stay tinted by c1 so recolours carry cleanly while standing out sharply.
  vec3 pitCol = c1 * mix(0.16, 0.28, heat);
  vec3 col = mix(baseCol, pitCol, inPit * 0.94);

  // Soft outer acid glow only while hot in soft themes.
  float glowA = (1.0 - isSolid) * EDGE * 0.16 * heat * halo(max(dDraw, 0.0), 0.09) * softFade;
  float outA = max(bodyA * softFade, glowA);
  return vec4(inked(col, dDraw), outA);
}`,
});

/**
 * The bright sizzling eating line riding along the exact ragged perimeter of corrodePatch.
 * c0 accent eating edge, c1 hot sizzling sparks along the line, c2 primary glow halo.
 */
export const corrodeEdge = defineShape({
  name: 'corrode-edge',
  about:
    'A bright sizzling ragged perimeter eating outward around a corroding patch: c0 accent rim, ' +
    'c1 hot sizzling spots, c2 soft outer glow.',
  params: {
    radius: 0.72,
    ragged: 1,
    width: 0.08,
    sizzle: 1,
    seed: 0,
    solid: 0,
  },
  glsl: `${CORRODE_CONTOUR}
vec4 shape(vec2 uv) {
  float isSolid = clamp(p_solid, 0.0, 1.0);
  float d = corrodeDist(uv);
  float ph = fract(p_seed) * 7.0;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Animated sizzling crackle pulses dancing along the ragged eating line.
  float crackle = vnoise(uv * 12.0 + vec2(U * 9.0 + ph * 2.0, -U * 7.0 + ph));
  float hotSpot = smoothstep(0.52, 0.86, crackle) * clamp(p_sizzle, 0.0, 2.2) * 0.55;
  float bandW = p_width * (0.72 + 0.55 * crackle);
  float wDraw = max(bandW, mix(0.004, 1.05 * px, isSolid));
  float on = step(mix(1e-4, 0.72 * px, isSolid), p_width);

  float dLine = abs(d) - wDraw * 0.5;
  float lineA = fill(dLine) * on;
  float haloA = (1.0 - isSolid) * EDGE * 0.5 * halo(max(dLine, 0.0), wDraw * 1.4 + 0.035) * on;

  vec3 lineCol = mix(c0, c1, clamp(hotSpot + (1.0 - smoothstep(0.0, wDraw * 0.45, abs(d))) * 0.45, 0.0, 0.92));
  vec3 finalCol = mix(mix(c0, c2, 0.35), lineCol, clamp(lineA / max(max(lineA, haloA), 1e-4), 0.0, 1.0));

  float inkD = dLine * max(1.0, 0.1 / max(wDraw, 1e-4));
  return vec4(inked(finalCol, inkD), clamp(max(lineA, haloA), 0.0, 1.0));
}`,
});
