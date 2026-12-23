// Shapes for ambient.cast-signing-doodles: the gauze-wrapped plaster cast cylinder, the tilted felt-tip marker pen,
// and the cheerful sign-off doodle star. All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A curved plaster cast segment wrapped in overlapping diagonal gauze strips with padded cuffs at both ends.
 * Padded inside [-0.78, 0.78] x [-0.56, 0.56] so glow and cuffs never clip the quad border.
 * c0: pale plaster gauze wrap (primary), c1: underside cylindrical depth & wrap seams (secondary), c2: cuff trim & sheen (accent).
 */
export const plasterBandage = defineShape({
  name: 'plaster-bandage',
  about: 'A cylindrical plaster cast wrapped in diagonal gauze bands with soft padded end cuffs.',
  params: { reveal: 1, tilt: 0, sheen: 0 },
  thin: '',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  vec2 q = rot2(p_tilt) * (uv / max(sc, 0.05));

  // Cylindrical plaster forearm cast body with slight natural taper from left to right.
  float halfLen = 0.68;
  float taper = mix(1.06, 0.90, clamp((q.x + halfLen) / (2.0 * halfLen), 0.0, 1.0));
  float halfH = 0.42 * taper;
  float dBody = sdRoundBox(vec2(q.x, q.y / max(taper, 0.5)), vec2(halfLen, 0.42), 0.16);

  // Soft cotton padding cuffs protruding slightly at both open ends of the cast.
  float dCuffL = sdRoundBox(q - vec2(-halfLen - 0.03, 0.0), vec2(0.072, 0.45), 0.06);
  float dCuffR = sdRoundBox(q - vec2(halfLen + 0.03, 0.0), vec2(0.072, 0.385), 0.055);
  float dCuffs = min(dCuffL, dCuffR);
  float dAll = min(dBody, dCuffs);

  // Overlapping diagonal woven plaster bandage seams across the body.
  float wrapCoord = q.x * 4.6 + q.y * 1.9;
  float seamLine = abs(fract(wrapCoord) - 0.5);
  float seamMask = (1.0 - smoothstep(0.015, 0.085, seamLine));
  float weave = 0.5 + 0.5 * sin(q.x * 24.0) * sin(q.y * 24.0);

  // Cylindrical shading across y (bright plaster body in c0 so deep secondary ink loops pop with high contrast!).
  float cyl = clamp((q.y / max(halfH, 0.1)) * 0.5 + 0.5, 0.0, 1.0);
  vec3 castCol = mix(c1, c0, 0.48 + 0.48 * smoothstep(0.04, 0.72, cyl));
  castCol = mix(castCol, c1, 0.24 * seamMask);
  castCol = mix(castCol, c0, 0.08 * weave * smoothstep(0.2, 0.9, cyl));

  // Gentle warm afternoon sheen sweeping across the cast once the doodle dries.
  float shPos = mix(-0.85, 0.85, clamp(p_sheen, 0.0, 1.0));
  float shBand = (1.0 - smoothstep(0.0, 0.28, abs(q.x - shPos))) * step(0.01, p_sheen) * step(p_sheen, 0.99);
  castCol = mix(castCol, c2, 0.38 * shBand);

  // Padded cotton cuffs in bold accent trim.
  float onCuff = fillw(dCuffs, 0.04) * (1.0 - fillw(dBody, 0.03));
  vec3 cuffCol = mix(c2, c0, 0.32 * smoothstep(-0.35, 0.35, q.y));
  vec3 col = mix(castCol, cuffCol, onCuff);

  float body = fillw(dAll, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.24 * halo(max(dAll, 0.0), 0.09);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dAll), a);
}`,
});

/**
 * A tilted felt-tip marker pen whose nib sits cleanly near the bottom-left of its local space so placing the shape
 * at the ink path head puts the nib right on the wet ink line. Padded inside [-0.74, 0.74] so glow never clips.
 * c0: marker barrel (primary), c1: tapered grip cone & felt nib (secondary), c2: colour ring & pocket clip (accent).
 */
export const feltMarker = defineShape({
  name: 'felt-marker',
  about: 'A chunky felt-tip marker pen with a bevelled nib, grip collar and colour-coded cap clip.',
  params: { reveal: 1, press: 1 },
  thin: '',
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_reveal, 0.0, 1.0);
  float alive = step(0.05, sc);
  // Pen lies along +y in local space with the nib tip at (0, -0.58), barrel extending to (0, +0.62).
  vec2 q = uv / max(sc, 0.05);

  // Felt nib tip (bottom, y = -0.58 .. -0.43).
  float dNib = segDist(q, vec2(0.0, -0.57), vec2(0.0, -0.42)) - mix(0.044, 0.086, clamp((q.y + 0.57) / 0.15, 0.0, 1.0));

  // Tapered grip collar (y = -0.43 .. -0.20).
  float gripT = clamp((q.y + 0.43) / 0.23, 0.0, 1.0);
  float gripW = mix(0.086, 0.175, gripT);
  float dGrip = max(abs(q.x) - gripW, max(q.y - (-0.20), (-0.43) - q.y)) - 0.016;

  // Main cylindrical marker barrel (y = -0.20 .. +0.60).
  float dBarrel = sdRoundBox(q - vec2(0.0, 0.20), vec2(0.175, 0.40), 0.065);

  // Side pocket clip along right side of the top cap.
  float dClip = sdRoundBox(q - vec2(0.215, 0.32), vec2(0.044, 0.23), 0.024);

  float dAll = min(min(dNib, dGrip), min(dBarrel, dClip));

  // Cylindrical shading across barrel width.
  float shade = smoothstep(-0.18, 0.18, q.x);
  vec3 barrelCol = mix(c1, c0, 0.35 + 0.58 * (1.0 - abs(shade * 2.0 - 0.65)));

  // Bright colour-coded band near the collar & end cap in c2 (accent).
  float bandMask = fillw(abs(q.y - (-0.09)) - 0.065, 0.04) + fillw(abs(q.y - 0.49) - 0.085, 0.04);
  barrelCol = mix(barrelCol, c2, clamp(bandMask, 0.0, 1.0));

  vec3 gripCol = mix(c1, c0, 0.25);
  vec3 nibCol = mix(c1, c2, 0.35 * clamp(p_press, 0.0, 1.0));
  vec3 clipCol = mix(c2, c0, 0.30);

  vec3 col = barrelCol;
  col = mix(col, gripCol, fillw(dGrip, 0.04) * (1.0 - fillw(dBarrel, 0.03)));
  col = mix(col, nibCol, fillw(dNib, 0.04) * (1.0 - fillw(dGrip, 0.03)));
  col = mix(col, clipCol, fillw(dClip, 0.04) * (1.0 - fillw(dBarrel, 0.03)));

  float body = fillw(dAll, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.26 * halo(max(dAll, 0.0), 0.08);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dAll), a);
}`,
});

/**
 * A cheerful hand-drawn 5-point marker doodle star that pops neatly beside the closed final loop.
 * Padded inside r <= 0.70 so glow never clips the quad border.
 * c0: star outline & main fill (accent or primary), c1: bright center gleam (core or primary), c2: inner ring (secondary).
 */
export const doodleStar = defineShape({
  name: 'doodle-star',
  about: 'A hand-drawn five-point doodle star popping neatly beside the final marker loop.',
  params: { radius: 0.64, width: 0.11, rot: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.0, 0.68);
  float minVis = mix(0.08, 0.025, step(0.2, EDGE));
  float alive = step(minVis, rad);
  float w = max(p_width, 0.90 * PIXEL);

  vec2 q = rot2(p_rot) * uv;
  float r = length(q);
  float ang = atan(q.y, q.x);
  // 5-point hand-drawn star radius profile.
  float k = 5.0;
  float s = abs(fract(ang / 6.2831853 * k + 0.5) - 0.5) * 2.0;
  float starEdge = mix(0.46, 1.0, pow(1.0 - s, 1.45)) * rad;
  float dFill = r - starEdge;
  float dOutline = abs(dFill) - w * 0.5;

  // Bold marker-drawn star with crisp inner highlight.
  float inMask = fillw(dFill, 0.05);
  float rimMask = fillw(dOutline, max(w * 1.8, 0.05));
  vec3 col = mix(c1, c2, smoothstep(0.10 * rad, 0.65 * rad, r));
  col = mix(col, c0, clamp(rimMask + 0.35 * smoothstep(0.35 * rad, 0.90 * rad, r), 0.0, 1.0));

  float dAll = min(dFill, dOutline);
  float body = fillw(dAll, 0.05);
  float softGlow = step(0.2, EDGE) * EDGE * 0.42 * halo(max(dAll, 0.0), 0.09);
  float a = max(body, softGlow) * alive;
  return vec4(inked(col, dAll), a);
}`,
});
