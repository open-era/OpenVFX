// Shapes for explosion.cast-removal-confetti-burst: a woven hallway doormat on tiled flooring and a sweeping
// doorway breeze / footstep ripple that lifts confetti off the mat toward the stairs.
import { defineShape } from '../core/define.ts';

const MAT_HELPERS = `
vec4 overMat(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

export const welcomeMat = defineShape({
  name: 'welcome-mat',
  about:
    'A woven coir doormat resting on tiled hallway flooring: c0 woven mat body, c1 trim border and tile lines, c2 corner weave accents.',
  params: {
    ripple: 0,
    solid: 0,
    phase: 0,
  },
  thin: '',
  glsl: `${MAT_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Subtle hallway tile grid peeking around the doormat boundary so the hallway tiles read clearly.
  vec2 tileBox = abs(uv) - vec2(0.94, 0.86);
  float dFloor = length(max(tileBox, 0.0)) + min(max(tileBox.x, tileBox.y), 0.0) - 0.04;
  float floorMask = fill(dFloor) * (1.0 - S * 0.45);
  vec2 gTile = abs(fract(uv * vec2(3.5, 2.5) + 0.5) - 0.5);
  float grout = 1.0 - smoothstep(0.025, 0.085, min(gTile.x, gTile.y));

  // Perspective-tapered woven rectangular doormat sitting on the tiles.
  vec2 mp = uv;
  mp.x /= max(0.75, 1.0 - uv.y * 0.14);
  vec2 matQ = abs(mp) - vec2(0.78, 0.52);
  float dMat = length(max(matQ, 0.0)) + min(max(matQ.x, matQ.y), 0.0) - 0.04;
  float matA = fill(dMat);

  // Inner woven border inset inside the doormat.
  vec2 inQ = abs(mp) - vec2(0.63, 0.37);
  float dBorder = abs(length(max(inQ, 0.0)) + min(max(inQ.x, inQ.y), 0.0)) - 0.038;
  float borderA = fill(dBorder) * matA;

  // Coarse coir weave texture across the mat face with subtle diagonal welcome stripes.
  vec2 wv = mp * vec2(20.0, 13.0) + vec2(p_phase * 5.0, p_phase * 3.0);
  float weave = 0.5 + 0.5 * sin(wv.x) * sin(wv.y);
  float weaveAmt = mix(smoothstep(0.22, 0.84, weave) * 0.48, step(0.54, weave) * 0.42, S);

  // Subtle footstep impact ripple expanding across the mat when the first step lands.
  float stepR = length((mp - vec2(-0.08, 0.0)) * vec2(0.9, 1.35));
  float ripD = abs(stepR - p_ripple * 0.95) - 0.06;
  float ripA = stroke(ripD, max(0.048, px)) * matA * (1.0 - smoothstep(0.55, 1.0, p_ripple));

  // Corner weave chevrons painted in c2 (accent) so the mat carries rich three-tone craft detail.
  float cornerBand = step(0.45, abs(mp.x)) * step(0.21, abs(mp.y)) * matA;

  // Tile floor underlayer (soft translucent in neon, crisp light tile trim in flat themes).
  vec4 col = vec4(mix(c0, c1, grout * 0.62), floorMask * mix(0.32 + 0.28 * grout, 0.0, S));

  // Woven doormat body: c0 (secondary) textured with c1 (primary) weave and c2 (accent) corners + ripple.
  vec3 matRgb = mix(c0, c1, weaveAmt * 0.58);
  matRgb = mix(matRgb, c1, borderA * 0.76);
  matRgb = mix(matRgb, c2, clamp(cornerBand * 0.68 + ripA * 0.78, 0.0, 0.92));
  col = overMat(vec4(inked(matRgb, dMat), matA * mix(0.94, 1.0, S)), col);

  return vec4(col.rgb, clamp(col.a, 0.0, 1.0));
}`,
});

export const doorSweepWave = defineShape({
  name: 'door-sweep-wave',
  about:
    'A footstep puff ring paired with a forward doorway draught arc sweeping across the hallway floor: c0 ring, c1 hot crest, c2 breeze arc.',
  params: {
    radius: 0.6,
    width: 0.12,
    sweep: 0.5,
    solid: 0,
  },
  thin: 'width',
  glsl: `${MAT_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, mix(1e-4, 0.9 * px, S));
  // Cut cleanly in flat themes before the band narrows into a hairline ink thread.
  float on = step(mix(0.002, max(0.032, 0.9 * px), S), p_width);

  // Elliptical ground-hugging puff ring around the footstep, framed well inside the quad for unclipped glow.
  vec2 ep = uv * vec2(1.12, 1.72);
  float r = length(ep);
  float dRing = abs(r - p_radius) - w * 0.5;
  float edgeGuard = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float ringA = max(fill(dRing), (1.0 - S) * EDGE * 0.65 * halo(max(dRing, 0.0), w * 1.9 + 0.025)) * on * edgeGuard;

  // Forward-sweeping doorway breeze crescent fanning toward +x (toward the stairs).
  vec2 sp = uv - vec2(-0.24 + p_sweep * 0.26, 0.02);
  float sr = length(sp * vec2(1.05, 1.38));
  float ang = atan(sp.y, sp.x);
  float arcSector = (1.0 - smoothstep(0.42, 1.12, abs(ang)));
  float dArc = abs(sr - (0.24 + p_sweep * 0.38)) - w * 0.42;
  float arcA = max(fill(dArc), (1.0 - S) * EDGE * 0.55 * halo(max(dArc, 0.0), w * 1.7 + 0.025)) * arcSector * on * edgeGuard;

  vec3 ringRgb = mix(c0, c1, clamp(1.0 - abs(r - p_radius) / max(w * 0.5, 0.001), 0.0, 1.0) * 0.72);
  vec4 col = vec4(ringRgb, clamp(ringA, 0.0, 1.0));

  vec3 arcRgb = mix(c2, c1, 0.42);
  col = overMat(vec4(arcRgb, clamp(arcA * mix(0.85, 1.0, S), 0.0, 1.0)), col);

  float inkD = min(dRing, dArc) * max(1.0, 0.14 / max(w, 1e-4));
  return vec4(S > 0.5 && w > 0.045 ? inked(col.rgb, inkD) : col.rgb, clamp(col.a, 0.0, 1.0));
}`,
});
