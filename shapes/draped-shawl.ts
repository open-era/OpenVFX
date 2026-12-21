import { defineShape } from '../core/define.ts';

// A draped shawl: a flared cloth hanging from a rounded neckline down to a curved hem, folds fanning wider
// toward the hem, stitched trim along the neckline and hem, and a short fringe. The shader paints c0 on
// raised folds, c1 in the valleys and c2 on the trim, fringe and fold crests.
export const drapedShawl = defineShape({
  name: 'draped-shawl',
  about: 'A flared draped shawl with a rounded neckline, fanning folds, stitched trim and a short fringe.',
  params: { folds: 4, fringe: 15, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float reach = clamp(ax / 0.95, 0.0, 1.0);
  float top = 0.14 + 0.38 * cos(reach * 1.5707963);
  float bottom = -0.78 + 0.38 * pow(reach, 1.9);
  float edgeHalf = 0.95 - 0.20 * smoothstep(-0.05, 0.55, uv.y);
  float side = ax - edgeHalf;
  float dCloth = max(max(uv.y - top, bottom - uv.y), side);
  // Folds fan from the neckline down the flaring cloth and rustle with sway.
  float across = uv.x / max(edgeHalf, 0.2);
  float phase = across * p_folds * 3.14159265 + 0.26 * sin(uv.y * 3.1 + p_sway * 1.2)
    + 0.5 * across * across * (0.4 - uv.y) + 0.08 * p_sway;
  float ridge = 0.5 + 0.5 * cos(phase);
  float valley = 1.0 - smoothstep(0.08, 0.92, ridge);
  float shade = clamp(0.22 + 0.52 * valley + 0.14 * (0.5 - uv.y), 0.0, 0.94);
  vec3 cloth = mix(c0, c1, shade);
  // Stitched accent trim on the neckline and hem, and a light sheen on the fold crests.
  float hem = bottom - uv.y;
  float neck = top - uv.y;
  float hemBand = smoothstep(0.055, 0.075, hem) * (1.0 - smoothstep(0.19, 0.215, hem));
  float neckBand = smoothstep(0.05, 0.07, neck) * (1.0 - smoothstep(0.17, 0.195, neck));
  float stitch = step(0.36, fract(across * 15.0 + floor(uv.y * 22.0) * 0.5));
  float crest = smoothstep(0.82, 0.99, ridge);
  float trim = clamp(0.92 * (hemBand + neckBand) * (0.72 + 0.28 * stitch) + 0.3 * crest, 0.0, 1.0);
  cloth = mix(cloth, c2, trim);
  // Short fringe tassels below the hem.
  float cell = abs(fract(uv.x * p_fringe + 0.5) - 0.5) / max(p_fringe, 1.0);
  float fringeX = cell - 0.024;
  float hang = 0.15 + 0.03 * sin(uv.x * 23.0 + 0.7 + p_sway * 0.4);
  float fringeY = max(uv.y - (bottom + 0.012), (bottom - hang) - uv.y);
  float dFringe = max(max(fringeX, fringeY), ax - 0.95);
  vec3 fringeCol = mix(c2, c1, 0.22);
  float isFringe = step(dFringe, dCloth);
  vec3 col = mix(cloth, fringeCol, isFringe);
  float d = min(dCloth, dFringe);
  return vec4(inked(col, d), fill(d));
}`,
});

// A single licking flame tongue: a teardrop that bends and trembles with the layer clock.
export const shawlFlame = defineShape({
  name: 'shawl-flame',
  about: 'A small licking flame tongue with a trembling tip.',
  params: { width: 0.42, lean: 0.12, sway: 0.7, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float wob = p_sway * 0.18 * sin(T * 6.5 + p_phase + y * 4.4) * y;
  float bend = p_lean * y * y + wob;
  float w = p_width * sin(pow(clamp(y + 0.04, 0.0, 1.0), 0.72) * 3.14159265) * (1.0 - 0.30 * y);
  float dx = abs(uv.x - bend) - w;
  float dy = max(-uv.y - 0.94, uv.y - 0.94);
  float d = max(dx, dy);
  float core = 1.0 - smoothstep(0.0, 0.62, abs(uv.x - bend) / max(w, 0.001));
  vec3 col = mix(c0, c1, core * (1.0 - smoothstep(0.2, 0.88, y)));
  col = mix(col, c2, core * (1.0 - smoothstep(0.05, 0.55, y)) * 0.8);
  return vec4(inked(col, d), fill(d));
}`,
});
