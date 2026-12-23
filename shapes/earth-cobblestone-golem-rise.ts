// Custom shapes for earth.cobblestone-golem-rise: beveled street cobblestone sett blocks that tilt
// and glow along their mortar underside, and a swelling circular cobblestone square mortar ring.
import { defineShape } from '../core/define.ts';

/**
 * A chunky beveled cobblestone paving sett block with a chiselled upper face (`c0`), weathered dark
 * stone side/base body (`c1`), and glowing mortar-seam underside & fracture highlight (`c2`).
 * Cleanly scales around its center via `p_scale` so flat themes vanish with zero grey ghosts.
 */
export const cobbleSettBlock = defineShape({
  name: 'cobble-sett-block',
  about: 'A chunky beveled cobblestone sett block with chiselled top face, weathered sides and glowing mortar underside.',
  params: {
    scale: 1,
    glowAmt: 1,
    variant: 0,
    eyes: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Slightly irregular hand-dressed paving sett block strictly inside [-0.76, 0.76] x [-0.62, 0.62]
  float wTop = 0.66 - 0.06 * clamp(q.y + 0.5, 0.0, 1.0);
  float hBox = 0.50;
  float chip = 0.025 * sin(q.x * 7.5 + p_variant * 3.1) + 0.018 * cos(q.y * 9.0 - p_variant * 2.3);
  vec2 b = abs(q) - vec2(wTop - 0.11, hBox - 0.11);
  float dBlock = (length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.11 + chip) * s;

  // Chiselled top paving face shifted slightly upward for chunky 3D stone depth
  vec2 bt = abs(q - vec2(0.0, 0.13)) - vec2(wTop - 0.18, 0.22);
  float dTop = (length(max(bt, vec2(0.0))) + min(max(bt.x, bt.y), 0.0) - 0.08 + chip * 0.6) * s;

  // Glowing underside mortar edge where frost or amber golem light clings to the lifted block
  float dMortar = max(dBlock - 0.04 * s, -(q.y + 0.18) * s);
  dMortar = max(dMortar, dBlock + 0.01 * s);

  // Fine granite stone speckle grain
  float grain = 0.5 + 0.3 * sin(q.x * 19.0 + p_variant * 4.0) * cos(q.y * 17.0 - p_variant * 2.0);

  float vis = step(0.10, p_scale);
  float cBlock = fillw(dBlock, max(0.06 * s, 0.03)) * vis;
  float cTop = fillw(dTop, max(0.055 * s, 0.025)) * vis * cBlock;
  float underLip = (1.0 - smoothstep(-0.45, 0.05, q.y)) * smoothstep(-0.22 * s, 0.0, dBlock);

  // Optional glowing waking-golem eye slits with dark stone sockets carved into the top keystone block (when p_eyes > 0.5)
  float dEyeL = max(abs(q.x + 0.20) - 0.095, abs(q.y - 0.12) - 0.055) * s;
  float dEyeR = max(abs(q.x - 0.20) - 0.095, abs(q.y - 0.12) - 0.055) * s;
  float dEyes = min(dEyeL, dEyeR);
  float cSockets = fillw(dEyes - 0.045 * s, max(0.05 * s, 0.025)) * vis * step(0.5, p_eyes) * cBlock;
  float cEyes = fillw(dEyes, max(0.045 * s, 0.022)) * vis * step(0.5, p_eyes) * cBlock;

  // Soft mortar ember halo beneath the lifted sett on soft themes only
  float mortarHalo = (1.0 - flatMode) * EDGE * (0.28 + 0.30 * p_glowAmt) * vis
    * halo(max(dBlock, 0.0), 0.11) * (1.0 - smoothstep(-0.35, 0.35, q.y))
    * (1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y))));

  float cover = max(cBlock, mortarHalo);

  // Colour: dark stone sides (c1) -> lit chiselled upper face (c0) -> glowing mortar underside & waking eyes (c2)
  vec3 sideCol = mix(c1, mix(c1, c0, 0.25), grain * 0.45);
  vec3 topCol = mix(c0, c2, clamp(0.16 + 0.22 * smoothstep(0.0, 0.4, q.y), 0.1, 0.45));
  vec3 col = mix(sideCol, topCol, clamp(cTop * (0.88 + 0.12 * flatMode), 0.0, 1.0));
  col = mix(col, c2, clamp(underLip * (0.65 + 0.35 * p_glowAmt) * (0.85 + 0.15 * flatMode), 0.0, 0.95));
  col = mix(col, c1, clamp(cSockets, 0.0, 1.0));
  col = mix(col, c2, clamp(cEyes, 0.0, 1.0));
  col = mix(c2, col, clamp(cBlock, 0.0, 1.0));
  col = inked(col, dBlock * 1.35);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * Circular cobblestone square pavement ring on the ground that swells and cracks open with glowing
 * radial mortar seams (`c2`) between sunken paving courses (`c1` bed, `c0` outer stone kerb).
 */
export const mortarHeaveRing = defineShape({
  name: 'mortar-heave-ring',
  about: 'A circular cobblestone square bed with glowing radial mortar joints swelling beneath lifting paving setts.',
  params: {
    swell: 0.8,
    glowAmt: 1,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Perspective street-square ellipse strictly inside [-0.82, 0.82] x [-0.54, 0.54]
  vec2 pEll = q / vec2(0.80, 0.52);
  float r = length(pEll);
  float ang = atan(pEll.y, pEll.x);
  float kerbWave = 0.025 * sin(ang * 10.0) + 0.015 * cos(ang * 16.0);
  float dBed = (r - 1.0 + kerbWave) * 0.52 * s;

  // Concentric cobblestone masonry ring courses + radiating mortar seam cracks
  float course1 = abs(r - 0.56) - (0.032 + 0.022 * p_swell);
  float course2 = abs(r - 0.84) - (0.028 + 0.016 * p_swell);
  float spokes = abs(fract((ang / 6.2831853) * 10.0 + 0.5) - 0.5) * max(r, 0.22) * 0.62 - (0.024 + 0.018 * p_swell);
  float dSeams = max(min(min(course1, course2), max(spokes, r - 0.92)), dBed + 0.02 * s);
  // Central waking core pit
  float dCore = (r - (0.28 + 0.08 * p_swell)) * 0.52 * s;

  float vis = step(0.10, p_scale);
  float cBed = fillw(dBed, max(0.06 * s, 0.03)) * vis;
  float cSeams = fillw(min(dSeams, dCore), max(0.055 * s, 0.025)) * vis * cBed * smoothstep(0.05, 0.25, p_swell);
  float kerbRim = smoothstep(0.76, 0.96, r) * cBed;

  float softGlow = (1.0 - flatMode) * EDGE * (0.30 + 0.34 * p_glowAmt) * vis * p_swell
    * halo(max(min(dSeams, dCore), 0.0), 0.11)
    * (1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y))));

  float bedAlpha = mix(0.68 + 0.2 * p_swell, 1.0, flatMode);
  float cover = max(max(cBed * bedAlpha, cSeams), softGlow);

  // Colour: dark sunken pavement bed (c1) -> sunlit kerb stone ring (c0) -> glowing radial mortar seams (c2)
  vec3 bedCol = mix(c1, c0, clamp(kerbRim * 0.65, 0.0, 0.72));
  vec3 seamCol = mix(c0, c2, clamp(0.62 + 0.35 * p_glowAmt, 0.55, 1.0));
  vec3 col = mix(bedCol, seamCol, clamp(cSeams, 0.0, 1.0));
  col = mix(c2, col, clamp(cBed, 0.0, 1.0));
  col = inked(col, dBed * 1.25);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});
