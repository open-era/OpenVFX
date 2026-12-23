import { defineShape } from '../core/define.ts';

/**
 * Banded wooden sesame oil press rim holding a textured seed mash cake with outward ripples dying at the rim.
 * Kept strictly inside r <= 0.68 in UV so soft halos never clip the quad border.
 * c0: wooden press rim & shaded cake (secondary), c1: warm sesame seed mash (primary), c2: ripple crests & hoops (accent).
 */
export const sesamePressCake = defineShape({
  name: 'sesame-press-cake',
  about: 'A banded wooden sesame press rim with textured seed mash and concentric ripples dying out at the rim.',
  params: {
    ripple: 0.0,
    spread: 1.0,
    rings: 3.0,
    force: 1.0,
    glow: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Outer banded wooden press rim (r = 0.54..0.66) and recessed sesame mash surface (r < 0.54).
  float outerR = 0.66;
  float innerR = 0.54;
  float dOuter = r - outerR;
  float dInner = r - innerR;

  // Radial stave joints & iron binding hoop around the wooden press rim.
  float stave = smoothstep(0.86, 0.96, abs(sin(ang * 6.0 + 0.3)));
  float dHoop = abs(r - 0.625) - 0.022;
  float hoopMask = fillw(dHoop, 0.14);

  // Textured roasted sesame seed mash grain inside the press rim + central wedge seam slot.
  float grain = vnoise(uv * 22.0 + vec2(SEED * 11.3, PLAY * 5.7));
  float seamSlot = fillw(max(abs(uv.x) - 0.14, abs(uv.y) - 0.036), 0.16);

  // Concentric circular ripples radiating from the wedge seam and dying cleanly before the wooden rim!
  float prog = clamp(p_ripple, 0.0, 1.0);
  float maxReach = clamp(0.49 * p_spread, 0.25, innerR - 0.015);
  float frontR = prog * maxReach;
  float env = smoothstep(0.0, 0.08, prog) * (1.0 - smoothstep(0.74, 1.0, prog));
  // Radial attenuation ensures ripples vanish cleanly right at the wooden rim.
  float rimFade = smoothstep(innerR, innerR * 0.64, r);
  float behindFront = smoothstep(frontR + 0.08, frontR - 0.02, r) * smoothstep(max(0.0, frontR - 0.38), frontR - 0.06, r);
  float waveFreq = clamp(floor(p_rings + 0.5), 1.0, 5.0) * 18.0;
  float crest = 0.5 + 0.5 * cos((r - frontR) * waveFreq);
  float rippleMask = pow(crest, 2.0) * behindFront * env * rimFade * clamp(0.72 + 0.45 * p_force, 0.45, 1.4);

  // Wooden press rim colours: shaded wood (c0) with bright iron hoop & stave highlights (c2).
  vec3 rimCol = mix(c0, c1, 0.18 + 0.16 * (1.0 - smoothstep(-0.54, 0.54, uv.y)));
  rimCol = mix(rimCol, c0 * 0.60, stave * 0.55);
  rimCol = mix(rimCol, c2, hoopMask * 0.92);

  // Sesame mash cake colours: deeper toasted mash (c1/c0 blend) so pale ash wedge & accent ripples pop crisply!
  vec3 mashCol = mix(c1, c0, 0.34 + (grain - 0.5) * 0.36);
  mashCol = mix(mashCol, c0 * 0.52, seamSlot * 0.76);
  mashCol = mix(mashCol, c2, clamp(rippleMask * 0.96, 0.0, 0.98));

  float inMash = fillw(dInner, 0.22);
  vec3 col = mix(rimCol, mashCol, inMash);
  col = inked(col, dOuter);

  float aOuter = fillw(dOuter, 0.28);
  float softHalo = EDGE * 0.36 * p_glow * halo(max(dOuter, 0.0), 0.14);
  float a = max(aOuter, softHalo);
  vec3 finalCol = mix(c2, col, clamp(aOuter / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Tapered hardwood ash wedge set into the sesame seed cake seam, crowned with a bronze ferrule impact band.
 * c0: ash wood wedge body (primary), c1: wood grain & beveled side (secondary), c2: ferrule band & knock flash (core / primary).
 */
export const ashPressWedge = defineShape({
  name: 'ash-press-wedge',
  about: 'A tapered ash hardwood wedge with wood grain and a struck bronze ferrule band.',
  params: {
    flash: 0.0,
    glow: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Tapered trapezoid wedge: wide flat crown at y = +0.52 (halfW = 0.32), sharp point at y = -0.54 (halfW = 0.05).
  float t = clamp((0.52 - uv.y) / 1.06, 0.0, 1.0);
  float halfW = mix(0.32, 0.05, t);
  float dX = abs(uv.x) - halfW;
  float dY = max(-0.54 - uv.y, uv.y - 0.52);
  float dWedge = length(max(vec2(dX, dY), vec2(0.0))) + min(max(dX, dY), 0.0) - 0.025;

  // Fine vertical ash wood grain lines + beveled right shadow face.
  float grain = smoothstep(0.55, 0.92, abs(sin(uv.x * 26.0 + uv.y * 3.0)));
  float bevel = smoothstep(0.02, halfW, uv.x);

  // Bronze ferrule reinforcement collar just below the striking crown (y = 0.34..0.46).
  float dBand = max(abs(uv.y - 0.40) - 0.062, dX - 0.01);
  float bandMask = fillw(dBand, 0.16);

  // Impact flash across the flat top crown when struck by the wooden mallet.
  float dCrown = length(vec2(uv.x * 0.75, uv.y - 0.50)) - (0.16 + 0.14 * clamp(p_flash, 0.0, 1.0));
  float flashMask = fillw(dCrown, 0.18) * clamp(p_flash, 0.0, 1.0);

  vec3 col = mix(c0, c1, 0.24 * bevel + 0.26 * grain);
  col = mix(col, c2, max(bandMask * 0.85, flashMask * 0.96));
  col = inked(col, dWedge);

  float aWedge = fillw(dWedge, 0.24);
  float aFlash = flashMask * 0.9;
  float aBody = max(aWedge, aFlash);
  float softHalo = EDGE * 0.42 * p_glow * max(halo(max(dWedge, 0.0), 0.14), clamp(p_flash, 0.0, 1.0) * halo(max(dCrown, 0.0), 0.22));
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c2, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Artisan hardwood mallet with cylindrical barrel head and turned wooden handle, pivoting to strike the wedge.
 * Oriented with striking face pointing down (-y) and handle extending right (+x) so rot swings it cleanly.
 * c0: hardwood mallet head & handle (secondary), c1: end-grain striking face & grip wrap (primary), c2: strike gleam (core / primary).
 */
export const woodenPressMallet = defineShape({
  name: 'wooden-press-mallet',
  about: 'A chunky wooden workshop mallet with a cylindrical barrel head and turned handle.',
  params: {
    flash: 0.0,
    glow: 0.65,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Cylindrical wooden mallet head on the left (x = -0.34, spanning y = -0.30..+0.30).
  vec2 hq = abs(uv - vec2(-0.34, 0.0)) - vec2(0.18, 0.28);
  float dHead = length(max(hq, vec2(0.0))) + min(max(hq.x, hq.y), 0.0) - 0.045;

  // Turned wooden handle extending right (+x from -0.16 to +0.58).
  vec2 sq = abs(uv - vec2(0.22, 0.0)) - vec2(0.38, 0.072);
  float dHandle = length(max(sq, vec2(0.0))) + min(max(sq.x, sq.y), 0.0) - 0.032;

  float dMallet = min(dHead, dHandle);

  // Reinforced end-grain striking caps on top & bottom of the barrel head + leather handle grip.
  float dCaps = max(abs(abs(uv.y) - 0.25) - 0.055, abs(uv.x + 0.34) - 0.19);
  float capMask = fillw(dCaps, 0.16);
  float dGrip = max(abs(uv.x - 0.36) - 0.16, abs(uv.y) - 0.085);
  float gripMask = fillw(dGrip, 0.16);

  // Brief specular gleam along the bottom striking face at contact.
  float dFace = length(vec2((uv.x + 0.34) * 0.9, uv.y + 0.28)) - 0.16;
  float flashMask = fillw(dFace, 0.18) * clamp(p_flash, 0.0, 1.0);

  vec3 col = mix(c0, c1, 0.18 + 0.22 * smoothstep(-0.25, 0.25, uv.y));
  col = mix(col, c1, max(capMask * 0.85, gripMask * 0.78));
  col = mix(col, c2, clamp(0.22 * smoothstep(0.04, 0.20, uv.y) + flashMask * 0.92, 0.0, 0.95));
  col = inked(col, dMallet);

  float aMallet = fillw(dMallet, 0.24);
  float softHalo = EDGE * 0.38 * p_glow * halo(max(dMallet, 0.0), 0.14);
  float a = max(aMallet, softHalo);
  vec3 finalCol = mix(c1, col, clamp(aMallet / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
