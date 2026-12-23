// Shapes for impact.wooden-dummy-training-hall: luminous camphor-wood grain flush and palm-heel impact seal.
import { defineShape } from '../core/define.ts';

/**
 * A turned camphor-wood training post face illuminated from within along curving cathedral wood grain.
 * c0 is the main glowing grain flush, c1 the hot palm-contact heart, c2 the deeper seasoned timber body.
 */
export const camphorGrainFlush = defineShape({
  name: 'camphor-grain-flush',
  about: 'Turned camphor-wood post grain lit from within by a spreading warm flush: c0 glowing veins, c1 strike heart, c2 timber body.',
  params: { postW: 0.54, reach: 0.68, lines: 5, glow: 1, fade: 1, shiver: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfW = max(p_postW, 0.0);
  float halfH = max(p_reach, 0.0);
  if (halfW <= 0.008 || halfH <= 0.008 || p_fade <= 0.005) return vec4(0.0);

  // Brief horizontal timber shiver right after the palm blow.
  float tremor = sin(uv.y * 14.0 + T * 44.0) * p_shiver * 0.038;
  vec2 q = vec2(uv.x - tremor, uv.y);

  // Turned vertical camphor-wood post silhouette: straighter cylindrical walls with gently bevelled caps.
  float colHalfW = halfW * (0.96 + 0.04 * cos(clamp(q.y / 0.72, -1.0, 1.0) * 3.14159));
  vec2 postExt = vec2(colHalfW, 0.7);
  float postCorner = min(colHalfW * 0.28, 0.11);
  vec2 pb = abs(q) - max(postExt - vec2(postCorner), vec2(0.001));
  float dPost = length(max(pb, 0.0)) + min(max(pb.x, pb.y), 0.0) - postCorner;

  // Elliptical flush front spreading upward and downward from the palm strike at (0, 0).
  // Wider horizontally so the flush fills the cylindrical post width while its curved front travels vertically.
  float flushR = length(vec2(q.x / max(halfW * 1.42, 0.01), q.y / max(halfH, 0.01)));
  float dFlush = (flushR - 1.0) * min(halfW * 1.15, halfH);

  // Smooth intersection of the turned timber post and the spreading flush wave.
  float kSmooth = 0.09;
  float h = max(kSmooth - abs(dPost - dFlush), 0.0) / kSmooth;
  float dOuter = max(dPost, dFlush) + h * h * kSmooth * 0.25;

  // Organic camphor wood grain: curving cathedral arches wrapping a heartwood eye near the strike.
  float seedOff = fract(PLAY * 17.31) * 6.2831853;
  float knotY = 0.14 * sin(seedOff);
  float knotX = 0.1 * cos(seedOff * 1.7);
  float flow = (fbm(vec2(q.x * 2.4 + seedOff, q.y * 1.15 + seedOff * 0.4)) - 0.5) * 0.65;
  float arch = length(vec2((q.x - knotX) * 2.55, (q.y - knotY) * 0.68));
  float grainPos = arch * (p_lines * 0.58) + q.x * (p_lines * 0.28) + flow * 1.4;
  float ringA = 0.5 + 0.5 * cos(grainPos * 6.2831853);
  float ringB = 0.5 + 0.5 * cos(grainPos * 12.5663706 + q.y * 3.2 + seedOff);
  float fibre = mix(ringA, ringA * 0.76 + ringB * 0.24, 0.35);

  // Cylindrical depth across the turned timber post (brighter face, deeper curved sides).
  float nx = clamp(q.x / max(colHalfW, 0.01), -1.0, 1.0);
  float cyl = sqrt(max(0.0, 1.0 - nx * nx * 0.7));

  // Warm inner heart radiating from the palm impact point, stronger along the glowing grain veins.
  float heartDist = length(vec2(q.x / max(halfW * 0.96, 0.01), q.y / max(halfH * 0.74, 0.01)));
  float heart = clamp(1.0 - heartDist, 0.0, 1.0);
  float glowAmt = clamp(p_glow, 0.35, 2.0);
  float veinBias = clamp(0.64 - 0.22 * glowAmt, 0.16, 0.64);
  float vein = smoothstep(veinBias, min(veinBias + 0.36, 0.98), fibre);

  // Subtle horizontal wooden-dummy mortise collar bands above and below the strike zone.
  float collar = 1.0 - 0.24 * (exp(-pow(abs((q.y - 0.36) * 22.0), 2.0)) + exp(-pow(abs((q.y + 0.36) * 22.0), 2.0)));

  // Three-role timber colour ramp: c2 seasoned body, c0 warm luminous grain veins, c1 hot contact core.
  float veinLit = clamp((vein * 0.78 + heart * 0.32) * cyl * collar, 0.0, 1.0);
  vec3 col = mix(c2, c0, veinLit);
  float hotMask = smoothstep(0.32, 0.9, heart * (0.48 + 0.52 * vein) * (0.62 + 0.38 * glowAmt));
  col = mix(col, c1, hotMask);

  // Flat themes (toon / pixel): opaque, bold curving wood-grain bands that contract cleanly to zero.
  if (EDGE < 0.2) {
    float minSpan = min(halfW, halfH);
    float vis = fill(dOuter) * step(max(0.8 * px, 0.025), minSpan);
    vec3 flatCol = mix(c2, c0, step(0.36, veinLit));
    flatCol = mix(flatCol, c1, step(0.54, hotMask));
    float inkScale = max(1.0, 0.14 / max(minSpan, 1e-4));
    return vec4(inked(flatCol, dOuter * inkScale), vis);
  }

  // Soft themes: glowing grain lit from within plus an unclipped warm outer halo.
  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y))));
  float bodyA = fill(dOuter) * mix(0.42, 1.0, veinLit * 0.78 + heart * 0.4) * p_fade;
  float haloR = 0.12 + 0.08 * clamp(glowAmt, 0.4, 1.8);
  float haloA = EDGE * 0.52 * clamp(glowAmt * 0.72, 0.35, 1.2) * halo(max(dOuter, 0.0), haloR) * p_fade * edgeGuard;
  float a = clamp(max(bodyA, haloA), 0.0, 1.0);
  return vec4(inked(col, dOuter), a);
}`,
});

/**
 * Palm-heel contact seal and twin directional acoustic shock crescents flanking the post.
 * c0 is the shock crescent, c1 the hot palm-heel centre, c2 the outer contact rim.
 */
export const palmSealRipple = defineShape({
  name: 'palm-seal-ripple',
  about: 'Palm-heel contact imprint and twin acoustic shock crescents expanding off the post: c0 shock arcs, c1 hot centre, c2 contact rim.',
  params: { radius: 0.44, width: 0.14, core: 0.28, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 eq = vec2(uv.x * 1.04, uv.y * 0.96);
  float r = length(eq);
  float ang = atan(eq.y, eq.x);

  // Twin acoustic shock crescents thickest to left and right of the struck post, tapering along the grain axis.
  float sideWeight = 0.35 + 0.65 * pow(abs(cos(ang)), 1.35);
  float halfW = p_width * 0.5 * sideWeight;
  float ringR = p_radius * (1.0 + 0.05 * cos(ang * 2.0));
  float ringD = abs(r - ringR) - halfW;

  // Compact palm-heel imprint core at the contact point.
  vec2 palmQ = vec2(uv.x * 1.18, uv.y * 0.88);
  float coreR = length(palmQ);
  float coreD = coreR - p_core;

  float edgeGuard = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));

  float ringVis = EDGE < 0.2
    ? fill(ringD) * step(0.75 * px, halfW)
    : max(fill(ringD), EDGE * 0.5 * p_bloom * halo(max(ringD, 0.0), p_width * 1.2 + 0.025) * edgeGuard);

  float coreVis = p_core > 0.015
    ? (EDGE < 0.2
        ? fill(coreD) * step(0.75 * px, p_core)
        : max(fill(coreD), EDGE * 0.46 * p_bloom * halo(max(coreD, 0.0), 0.12) * edgeGuard))
    : 0.0;

  float a = clamp(max(ringVis, coreVis), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 ringCol = mix(c0, c1, clamp(0.5 - ringD / max(halfW * 2.0, 0.01), 0.0, 1.0) * 0.5);
  vec3 coreCol = mix(c1, c2, smoothstep(0.0, max(p_core, 0.01), coreR));
  vec3 col = coreVis > ringVis ? coreCol : ringCol;

  float dMain = coreVis > ringVis ? coreD : ringD;
  float inkScale = max(1.0, 0.12 / max(coreVis > ringVis ? p_core : halfW, 1e-4));
  return vec4(inked(col, dMain * inkScale), a);
}`,
});
