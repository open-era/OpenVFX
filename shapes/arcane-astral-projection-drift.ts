// Shapes for arcane.astral-projection-drift: a glowing practice mat on the floor and a luminous astral silhouette.
import { defineShape } from '../core/define.ts';

/**
 * A glowing practice mat on the floor (`space: 'ground'`): rounded rectangular body (`c2`), luminous rim and
 * pulsing hum band (`c0`), and four glowing corner runes plus a central cord-anchor medallion (`c1`).
 */
export const astralMat = defineShape({
  name: 'astral-mat',
  about:
    'A glowing rectangular practice mat: c0 luminous rim and hum wave, c1 glowing corner runes and centre anchor, ' +
    'c2 mat body and outer aura. Pass solid: 1 on flat themes.',
  params: {
    /** Width of the glowing mat border in quad half-size units. */
    width: 0.068,
    /** Strength of the pulsing mat hum and corner flare. */
    hum: 1,
    /** Warmth and breadth of the glowing core medallion and corner runes. */
    warmth: 0.65,
    /** Pulse phase in turns, driven by layer time so the hum breathes smoothly. */
    phase: 0,
    /** 1 draws opaque flat-style bands without see-through tint; 0 draws soft luminous glow. */
    solid: 0,
  },
  glsl: `
vec4 astralMatOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float astralSdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float humWave = 0.5 + 0.5 * sin(p_phase * TURN);
  float humAmp = clamp(p_hum, 0.0, 2.5);

  // Outer rounded practice mat bounds, leaving room for glow inside the -1..1 quad.
  float dBox = astralSdBox(uv, vec2(0.66, 0.44), 0.10);
  float inside = fill(dBox);

  // Base mat surface in c2 (translucent glowing weave on soft themes, crisp opaque mat on flat themes).
  float bodyA = inside * mix(0.30 + 0.18 * p_warmth + 0.08 * humAmp * humWave, 1.0, S);
  vec4 col = vec4(c2, clamp(bodyA, 0.0, 1.0));

  // Travelling hum contour inside the mat: expands gently with hum phase.
  float waveFrac = fract(p_phase);
  vec2 wb = mix(vec2(0.14, 0.10), vec2(0.62, 0.40), waveFrac);
  float dWave = abs(astralSdBox(uv, wb, 0.07)) - max(0.028 + 0.018 * humAmp, 0.8 * PIXEL);
  float waveFade = sin(waveFrac * 3.14159265);
  float waveA = inside * fill(dWave) * waveFade * mix(0.72 * clamp(humAmp * 0.65, 0.18, 1.0), step(0.16, waveFade) * step(0.22, humAmp), S);
  col = astralMatOver(vec4(mix(c0, c1, 0.4 * p_warmth), clamp(waveA, 0.0, 1.0)), col);

  // Glowing outer rim of the mat in c0, thickened slightly by hum.
  float rimW = max(p_width * (0.88 + 0.18 * humAmp * humWave), mix(0.018, 0.9 * PIXEL, S));
  float dRim = abs(dBox + rimW * 0.5) - rimW * 0.5;
  float rimA = max(fill(dRim), (1.0 - S) * EDGE * 0.68 * halo(max(dRim, 0.0), rimW * 2.2 + 0.05) * (1.0 - smoothstep(0.88, 1.0, length(uv))));
  vec3 rimC = mix(c0, c1, 0.28 * p_warmth + 0.25 * humWave * clamp(humAmp * 0.5, 0.0, 1.0));
  col = astralMatOver(vec4(rimC, clamp(rimA, 0.0, 1.0)), col);

  // Four glowing corner runes (diamonds at each corner of the mat) in c1.
  vec2 cp = abs(uv) - vec2(0.55, 0.34);
  float cRad = 0.068 + 0.048 * p_warmth + 0.022 * clamp(humAmp, 0.0, 2.0) * humWave;
  float dCorner = (abs(cp.x) + abs(cp.y)) * 0.7071 - cRad;
  float cornerA = max(fillw(dCorner, cRad * 1.4), (1.0 - S) * EDGE * 0.75 * halo(max(dCorner, 0.0), 0.11 + 0.05 * p_warmth));
  col = astralMatOver(vec4(c1, clamp(cornerA, 0.0, 1.0)), col);

  // Central anchor medallion where the silver cord rises from the mat.
  float r = length(uv);
  float medR = 0.13 + 0.11 * p_warmth + 0.025 * clamp(humAmp, 0.0, 2.0) * humWave;
  float dMedRing = abs(r - medR) - max(0.024 + 0.012 * p_warmth, 0.8 * PIXEL);
  float dMedCore = r - medR * (0.50 + 0.22 * p_warmth);
  float medA = max(fillw(dMedCore, medR), fillw(dMedRing, medR));
  medA = max(medA, (1.0 - S) * EDGE * 0.8 * halo(max(dMedCore, 0.0), 0.14 + 0.08 * p_warmth));
  vec3 medC = mix(c0, c1, smoothstep(medR * 1.15, medR * 0.2, r));
  col = astralMatOver(vec4(medC, clamp(medA, 0.0, 1.0)), col);

  // Keep ink outline crisp along the mat silhouette on outlined themes, without crushing thin bands.
  float inkD = dBox * max(1.0, 0.06 / max(rimW, max(px, 1e-4)));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * A luminous astral silhouette: distinct floating head, neck, graceful meditative shoulders and gently draped arms,
 * tapering ethereal spirit tail, subtle crown halo arc, and a radiant chest anchor star where the silver cord attaches.
 */
export const astralForm = defineShape({
  name: 'astral-form',
  about:
    'A hovering luminous astral silhouette: c0 main spirit body, c1 bright chest anchor and crown glow, ' +
    'c2 ethereal outer veil and lower wisp. Pass solid: 1 on flat themes.',
  params: {
    /** Breadth and intensity of the inner luminous core and chest star (0.2..1). */
    warmth: 0.65,
    /** Gentle wave phase along the ethereal wisp tail, in turns. */
    phase: 0,
    /** Strength of the subtle sideways curl at the tail tip (-1..1). */
    curl: 0,
    /** 1 draws an opaque inked silhouette for flat themes; 0 draws soft layered spirit glow. */
    solid: 0,
  },
  glsl: `
float astralSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float astralSdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 astralFormOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float W = clamp(p_warmth, 0.1, 1.2);
  float breath = 0.5 + 0.5 * sin(p_phase * TURN);

  // Subtle flowing bend on the lower ethereal tail so the silhouette feels buoyant.
  float tailT = clamp((0.02 - uv.y) / 0.74, 0.0, 1.0);
  float wave = (0.045 * sin(uv.y * 8.0 - p_phase * TURN) + 0.10 * p_curl) * tailT * tailT;
  vec2 p = vec2(uv.x - wave, uv.y);

  // 1. Distinct floating head near the top (clearly separated from shoulders by a slender neck).
  vec2 hp = (p - vec2(0.0, 0.50)) / vec2(0.155, 0.17);
  float dHead = (length(hp) - 1.0) * 0.155;

  // Slender neck bridge.
  float dNeck = astralSdCap(p, vec2(0.0, 0.34), vec2(0.0, 0.23), 0.055);

  // 2. Graceful meditative shoulders & softly floating arms (symmetric via abs(p.x)).
  vec2 sp = vec2(abs(p.x), p.y);
  float dChest = astralSdCap(p, vec2(0.0, 0.21), vec2(0.0, -0.06), 0.17);
  float dUpperArm = astralSdCap(sp, vec2(0.14, 0.21), vec2(0.36, 0.06 + 0.025 * breath), 0.075);
  float dForeArm = astralSdCap(sp, vec2(0.36, 0.06 + 0.025 * breath), vec2(0.47, -0.10 + 0.03 * breath), 0.055);
  float dArms = astralSmin(dUpperArm, dForeArm, 0.06);

  // 3. Tapering ethereal wisp torso / spirit robe trailing downward to y = -0.56 (leaves open air for the silver cord).
  float ty = clamp((0.06 - p.y) / 0.62, 0.0, 1.0);
  float halfW = mix(0.20, 0.032, pow(ty, 0.85));
  float dTailX = abs(p.x) - halfW;
  float dTailY = max(p.y - 0.08, -0.56 - p.y);
  float dTail = length(max(vec2(dTailX, dTailY), 0.0)) + min(max(dTailX, dTailY), 0.0) - 0.025;

  // Combine into an unmistakable luminous floating human silhouette.
  float dTorso = astralSmin(astralSmin(dChest, dArms, 0.07), dTail, 0.09);
  float dHeadNeck = astralSmin(dHead, dNeck, 0.035);
  float dBody = astralSmin(dHeadNeck, dTorso, 0.055);

  // Outer ethereal veil band in c2 (frames the silhouette with psychic aura).
  float veilPad = 0.055 + 0.025 * breath;
  float dVeil = dBody - veilPad;
  float veilA = max(fill(dVeil) * mix(0.58, 1.0, S), (1.0 - S) * EDGE * 0.78 * halo(max(dVeil, 0.0), 0.17 + 0.09 * W));
  vec4 col = vec4(c2, clamp(veilA, 0.0, 1.0));

  // Main spirit silhouette body in c0, shading smoothly toward c2 at the lower robe tail and fingertips.
  float bodyCov = fill(dBody);
  float tailShade = (1.0 - smoothstep(-0.56, -0.14, p.y)) * 0.55;
  vec3 bodyC = mix(c0, c2, tailShade);
  col = astralFormOver(vec4(bodyC, clamp(bodyCov * mix(0.94, 1.0, S), 0.0, 1.0)), col);

  // Radiant chest heart / cord anchor star + luminous spine core in c1 (scaled cleanly by warmth).
  vec2 cp = p - vec2(0.0, 0.11);
  float coreR = 0.085 + 0.125 * W + 0.015 * breath;
  float dStar = (abs(cp.x) * 1.1 + abs(cp.y) * 0.85) * 0.7071 - coreR;
  float dSpine = astralSdCap(p, vec2(0.0, 0.44), vec2(0.0, -0.22), 0.032 + 0.042 * W);
  float dHeart = min(dStar, dSpine);
  float heartA = max(fillw(dHeart, coreR * 1.4), (1.0 - S) * EDGE * 0.9 * halo(max(dHeart, 0.0), 0.13 + 0.11 * W));
  heartA *= mix(1.0, step(dBody, 0.01), S);
  col = astralFormOver(vec4(c1, clamp(heartA, 0.0, 1.0)), col);

  // Delicate crown halo arc above the head in c1/c0.
  vec2 ap = p - vec2(0.0, 0.51);
  float haloR = 0.245 + 0.025 * W;
  float haloW = max(0.024 + 0.014 * W, 0.85 * PIXEL);
  float dHaloArc = abs(length(ap) - haloR) - haloW * 0.5;
  float topMask = smoothstep(0.02, 0.14, ap.y);
  float haloA = max(fillw(dHaloArc, 0.08), (1.0 - S) * EDGE * 0.65 * halo(max(dHaloArc, 0.0), 0.07)) * topMask;
  col = astralFormOver(vec4(mix(c0, c1, 0.7), clamp(haloA, 0.0, 1.0)), col);

  // Crisp ink outline along the outer veil contour on flat/outlined themes.
  return vec4(inked(col.rgb, dVeil), clamp(col.a, 0.0, 1.0));
}`,
});
