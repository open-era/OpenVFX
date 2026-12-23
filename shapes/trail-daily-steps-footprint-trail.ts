// Shapes for trail.daily-steps-footprint-trail: morning sunrise peeking over the hedge, silky dewy grass meadow,
// bold alternating pressed footprints with sunlit dew rims, and crisp morning dewdrop sparkles. All GLSL converts to WGSL.
import { defineShape } from '../core/define.ts';

/** Rising morning sun clearing a low hedge crest behind the dewy meadow, casting a warm first-light horizon wash. */
export const sunriseHedgeWash = defineShape({
  name: 'sunrise-hedge-wash',
  about: 'A low rising morning sun clearing a scalloped garden hedge crest with a warm first-light dawn glow.',
  params: { sweep: 0.5, strength: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float st = clamp(p_strength, 0.0, 1.0);
  if (st < 0.03) return vec4(0.0);

  // Isotropic coords; rising sun clears a gentle hedge horizon near the upper-right of the meadow.
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float rise = mix(-0.18, 0.14, clamp(p_sweep, 0.0, 1.0));
  vec2 sunC = vec2(ASPECT * 0.42, 0.22 + rise);
  float r = length(p - sunC);
  float sunR = (0.26 + 0.08 * st) * (0.4 + 0.6 * st);

  // Soft scalloped garden hedge skyline masking the lower half of the rising sun.
  float hedgeY = 0.06 + 0.055 * sin(p.x * 3.8 + PLAY * 6.28) + 0.032 * sin(p.x * 8.4 + 1.2);
  float aboveHedge = smoothstep(hedgeY - 0.04, hedgeY + 0.04, p.y);
  float dSun = r - sunR;

  // Gentle short dawn rays radiating around the rising sun rim (never long spiky sticks!).
  float ang = atan(p.y - sunC.y, p.x - sunC.x);
  float rays = 0.5 + 0.5 * cos(ang * 10.0 - p_sweep * 1.4);
  float rayHalo = pow(rays, 2.2) * smoothstep(sunR * 2.5, sunR * 0.9, r) * smoothstep(sunR * 0.7, sunR * 1.15, r);

  float edgeGuard = (1.0 - smoothstep(0.82, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.97, abs(uv.y)));

  if (EDGE <= 0.2) {
    // Flat / pixel themes: crisp graphic rising sun disc + clean short sun-crest halo above the hedge line.
    float sunDisc = fillw(dSun, 0.25) * step(hedgeY, p.y);
    float ringHalo = fillw(abs(r - (sunR + 0.12 * st)) - 0.04 * st, 0.22) * step(0.55, rays) * step(hedgeY + 0.02, p.y);
    vec3 col = mix(c0, c2, sunDisc * 0.72);
    col = mix(col, c1, ringHalo * (1.0 - sunDisc));
    float a = max(sunDisc, ringHalo) * step(0.15, edgeGuard);
    return vec4(col, a);
  }

  // Soft themes: glowing sunrise disc peeking over the hedge with a warm atmospheric dawn wash.
  // Fade sunFill smoothly with st so the disc stays luminous golden-white instead of turning grey as it exits.
  float sunFill = fillw(dSun, 0.28) * aboveHedge * st;
  float dawnGlow = halo(max(dSun, 0.0), 0.95) * (0.55 + 0.45 * aboveHedge) * 0.55 * st;
  float rayA = rayHalo * aboveHedge * 0.34 * st;

  vec3 col = mix(c1, c0, smoothstep(0.0, 0.75, dawnGlow + rayA));
  col = mix(col, c2, clamp(fillw(dSun, 0.28) * 0.90 + halo(max(dSun, 0.0), 0.26) * 0.55 * aboveHedge, 0.0, 1.0));
  float a = clamp(max(sunFill * 0.94, dawnGlow + rayA), 0.0, 1.0) * edgeGuard;
  return vec4(col, a);
}`,
});

/** Dew-covered morning meadow turf strip beneath the walking trail, catching warm first light along its upper edge. */
export const dewMeadowField = defineShape({
  name: 'dew-meadow-field',
  about: 'A gently curved strip of dewy morning grass catching first light so pressed footprints stand out crisply.',
  params: { curve: 0.35, sweep: 1, reveal: 1, warmth: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.03) return vec4(0.0);

  // Follow the gentle S-curve of the walking path strictly inside [-0.80, 0.80] of the quad.
  float xNorm = uv.x / 0.78;
  float pathY = sin(xNorm * 2.2) * p_curve * 0.32;
  float halfW = 0.78 * (0.28 + 0.72 * rev);
  float halfH = 0.54 * rev;

  // Soft scalloped grass-edge contour without high-frequency Moire stripes.
  float tuft = 0.032 * sin(uv.x * 16.0 + PLAY * 6.28) + 0.018 * sin(uv.x * 29.0 + 1.4);
  vec2 q = vec2(uv.x, uv.y - pathY);
  float rx = abs(q.x) / max(halfW, 0.05);
  float ry = abs(q.y) / max(halfH + tuft * rev, 0.05);
  float dNorm = pow(pow(rx, 4.0) + pow(ry, 2.2), 0.28) - 1.0;
  float d = dNorm * 0.44;

  // Smooth morning light wash moving left-to-right across the dewy grass.
  float lightLead = mix(-1.05, 1.15, clamp(p_sweep, 0.0, 1.0));
  float litField = smoothstep(lightLead + 0.38, lightLead - 0.38, uv.x);

  // Silky low-frequency meadow texture + subtle morning dew sheen along the upper hedge-facing rim.
  vec2 nUv = vec2(fract(uv.x * 1.3 + PLAY * 1.7) * 5.0, fract(uv.y * 1.2 + 0.5) * 4.0);
  float meadow = vnoise(nUv);
  float topRim = smoothstep(-0.08 * rev, 0.46 * rev, q.y) * clamp(p_warmth, 0.2, 1.8) * 0.48;

  // c0: secondary (calm deep morning turf so dark pressed footprints + sunlit rims read boldly),
  // c1: primary (subtle dew sheen across grass), c2: accent (warm sunrise rim along the top margin).
  vec3 turf = c0 * (0.68 + 0.20 * meadow);
  vec3 col = mix(turf, mix(c0 * 0.92, c1 * 0.88, 0.38), litField * 0.55);
  col = mix(col, c2, clamp(topRim * (0.35 + 0.65 * litField), 0.0, 1.0));

  float body = fillw(d, 0.34);
  float glowA = EDGE > 0.2 ? EDGE * 0.24 * litField * halo(max(d, 0.0), 0.13) * rev : 0.0;
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  return vec4(inked(col, d), max(body, glowA) * guard);
}`,
});

/** Bold, unmistakable alternating footprint (distinct sole pad + heel pad) pressed dark into morning dew with a bright sunlit rim. */
export const dewFootprint = defineShape({
  name: 'dew-footprint',
  about: 'A bold pressed boot/foot print in morning dew: dark indented sole and heel ovals ringed by bright first light.',
  params: { press: 1, side: 1, catchLight: 1 },
  thin: '',
  glsl: `float sdOval(vec2 p, vec2 r) {
  vec2 q = p / max(r, vec2(0.02));
  float k0 = length(q);
  float k1 = length(q / max(r, vec2(0.02)));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
vec4 shape(vec2 uv) {
  float pr = clamp(p_press, 0.0, 1.0);
  if (pr < 0.04) return vec4(0.0);

  // Bold anatomical footprint pointing along +x (heel on left, wider arched sole on right), strictly inside [-0.76, 0.76].
  float s = 0.30 + 0.70 * pr;
  vec2 p = uv / s;
  p.y *= p_side >= 0.0 ? 1.0 : -1.0;

  // Distinct heel pad (left) + tapered curved forefoot sole pad (right) so every print reads instantly as a real footprint!
  float dHeel = sdOval(p - vec2(-0.42, -0.02), vec2(0.24, 0.22));
  float dSole = sdOval(p - vec2(0.22, 0.04), vec2(0.42, 0.29));
  // Subtle waist indentation on the inner arch of the sole.
  float dArch = length(p - vec2(-0.08, -0.44)) - 0.26;
  float dSoleShaped = max(dSole, -dArch);
  // Crisp two-part boot print: heel and forefoot slightly separated by a narrow arch bridge.
  float dPrint = min(dHeel, dSoleShaped);

  // Sunlit dew rim hugging the outer edge of the pressed dark print (strongest on the upper sunward lip!).
  float rimW = max(0.075, PIXEL * 0.85);
  float rimBand = stroke(dPrint - 0.045, rimW);
  vec2 nDir = normalize(p + vec2(0.001, 0.001));
  float sunFace = clamp(0.48 + 0.52 * nDir.y + 0.22 * nDir.x, 0.0, 1.0);
  float catchAmt = clamp(p_catchLight, 0.0, 1.0);

  // Deep pressed dark oval interior (tinted with c0 so recolours preserve hue while reading unmistakably as a dark print!).
  float depthGrad = (1.0 - smoothstep(-0.18, 0.0, dPrint));
  vec3 hollowCol = mix(c0 * 0.42, c0 * 0.20, depthGrad);
  // Subtle wet sheen along the sun-facing inner wall of the pressed oval.
  hollowCol = mix(hollowCol, c1 * 0.85, sunFace * catchAmt * 0.28 * (1.0 - depthGrad));

  // Luminous morning-dew rim crescent catching the sunrise.
  vec3 rimCol = mix(c1, c2, clamp(0.25 + 0.75 * sunFace * catchAmt, 0.0, 1.0));

  float body = fillw(dPrint, 0.24);
  float rimFill = rimBand * (0.58 + 0.42 * catchAmt) * (0.52 + 0.48 * sunFace);
  float glowA = EDGE > 0.2 ? EDGE * 0.58 * catchAmt * halo(max(dPrint, 0.0), 0.19) * pr : 0.0;

  vec3 col = mix(hollowCol, rimCol, clamp(rimFill * 1.15, 0.0, 1.0));
  float a = max(max(body, rimFill * pr), glowA);
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  vec3 finalRgb = body > 0.01 ? inked(col, dPrint * 1.1) : rimCol;
  return vec4(finalRgb, a * guard);
}`,
});

/** Crisp four-point morning dewdrop sparkle star pinned onto each footprint rim (lingering longest on the final step). */
export const dewSparkleStar = defineShape({
  name: 'dew-sparkle-star',
  about: 'A glittering four-point morning dewdrop star with a diamond core and slender rays strictly inside its quad.',
  params: { open: 1, pulse: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(p_open, 0.0, 1.0);
  if (s < 0.04) return vec4(0.0);
  vec2 q = abs(uv) / s;

  // Slender sparkling four-point rays + tiny 45-degree glints + diamond center (all strictly inside 0.66).
  float armLen = 0.64 * (0.86 + 0.14 * clamp(p_pulse, 0.0, 1.0));
  float dH = max(q.x - armLen, q.y - max(0.0, (1.0 - q.x / armLen) * 0.14));
  float dV = max(q.y - armLen, q.x - max(0.0, (1.0 - q.y / armLen) * 0.14));
  vec2 r45 = abs(rot2(0.785398) * uv) / s;
  float dDiag = max(max(r45.x, r45.y) - 0.30, min(r45.x, r45.y) - 0.055);
  float dCore = (q.x + q.y - 0.24) * 0.7071;

  float dStar = min(min(dH, dV), min(dDiag, dCore)) * s;
  float starFill = fillw(dStar, 0.28);
  float coreFill = fillw(dCore * s, 0.20);

  float rad = length(q) / 0.64;
  // c0: core (blazing dewdrop pinpoint), c1: accent (sunlit rays), c2: primary (outer shimmer).
  vec3 col = mix(c1, c2, smoothstep(0.30, 0.92, rad));
  col = mix(col, c0, max(coreFill, 1.0 - smoothstep(0.0, 0.36, rad)));

  float haloA = EDGE > 0.2 ? EDGE * 0.60 * halo(max(dStar, 0.0), 0.20 * s) * s : 0.0;
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  vec3 finalRgb = starFill > 0.01 ? inked(col, dStar * 1.9) : mix(c1, c2, 0.45);
  return vec4(finalRgb, max(starFill, haloA) * guard);
}`,
});
