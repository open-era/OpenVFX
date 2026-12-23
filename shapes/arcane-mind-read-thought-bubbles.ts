// Custom shape for arcane.mind-read-thought-bubbles: an iridescent soap-film scalloped thought bubble with trailing beads.
import { defineShape } from '../core/define.ts';

/**
 * A buoyant, plump scalloped thought bubble with two small descending thought beads beneath it, soap-film rim sheen
 * (c0/c1), a glossy curved highlight crescent (c2), and a clean radial pop-burst opening (`pop` 0..1).
 */
export const thoughtCloud = defineShape({
  name: 'thought-cloud',
  about:
    'A scalloped soap-film thought bubble with trailing beads: c0 main film, c1 iridescent lower rim, c2 glossy crescent and pop burst.',
  params: {
    /** Soap-film iridescence and specular crescent strength (0.25..2). */
    sheen: 1,
    /** Gentle wobble phase in radians. */
    wobble: 0,
    /** Jelly wobble amplitude (0..2). */
    wobbleAmp: 1,
    /** Pop burst progress: 0 intact thought bubble, 0..1 radial snap open from centre, 1 gone. */
    pop: 0,
    /** Soft outer glow on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float amp = clamp(p_wobbleAmp, 0.0, 2.2) * 0.032;
  vec2 q = uv;
  q.x += sin(p_wobble + uv.y * 3.5) * amp;
  q.y += cos(p_wobble * 1.15 + uv.x * 3.0) * amp * 0.7;

  // Plump 6-lobe scalloped thought bubble (fluffy all around, top and bottom) with room below for trailing beads.
  vec2 c = q - vec2(0.04, 0.18);
  float d0 = length(c - vec2(0.0, 0.0)) - 0.34;
  float d1 = length(c - vec2(-0.34, 0.02)) - 0.25;
  float d2 = length(c - vec2(0.35, 0.01)) - 0.25;
  float d3 = length(c - vec2(-0.16, 0.24)) - 0.24;
  float d4 = length(c - vec2(0.18, 0.23)) - 0.24;
  float d5 = length(c - vec2(-0.14, -0.18)) - 0.21;
  float d6 = length(c - vec2(0.16, -0.17)) - 0.22;
  float dTop = smin(min(d1, d2), min(d3, d4), 0.07);
  float dBot = min(d5, d6);
  float dCloud = smin(d0, smin(dTop, dBot, 0.07), 0.08);

  // Two distinct descending thought-bubble beads diagonally down-left with clean separation from the cloud.
  float beadAlive = 1.0 - smoothstep(0.0, 0.35, p_pop);
  float rBead1 = max(0.098, PIXEL * 1.25) * beadAlive;
  float rBead2 = max(0.064, PIXEL * 0.95) * beadAlive;
  float dBead1 = length(q - vec2(-0.24, -0.44)) - rBead1;
  float dBead2 = length(q - vec2(-0.42, -0.66)) - rBead2;
  float dBeads = beadAlive > 0.02 ? min(dBead1, dBead2) : 1.0;

  // Radial pop-burst opening from the cloud centre: opens a clean hole so flat themes snap cleanly with zero ghosting.
  float popCut = p_pop > 0.01 ? (p_pop * 0.72 - length(c)) : -1.0;
  float dShell = p_pop > 0.01 ? max(dCloud, popCut) : dCloud;
  float dAll = min(dShell, dBeads);

  // Crisp edge coverage across both neon (via fillw) and flat themes (toon/pixel).
  float coverCloud = fillw(dShell, max(0.24, PIXEL * 1.4));
  float coverBeads = beadAlive > 0.02 ? fillw(dBeads, max(0.14, PIXEL * 1.3)) : 0.0;
  float cover = max(coverCloud, coverBeads);

  // Iridescent soap-film shading: c0 main luminous film, c1 opposite-side lower rim, c2 glossy crescent highlight.
  float sheenS = clamp(p_sheen, 0.2, 2.2);
  float rimDepth = smoothstep(-0.36, -0.02, dCloud);
  float iridGrad = clamp(0.5 + 0.5 * (c.x * 0.75 - c.y * 1.15), 0.0, 1.0);
  vec3 film = mix(c0, c1, clamp(iridGrad * 0.56 + rimDepth * (0.28 + 0.14 * sheenS), 0.0, 1.0));

  // Curved soap-film specular crescent in upper-left lobe + sparkling highlight dot.
  float dSpec = abs(length(c - vec2(-0.14, 0.14)) - 0.20) - 0.04;
  float specArc = (1.0 - smoothstep(-0.01, 0.06, dSpec)) * smoothstep(-0.08, 0.16, c.y) * (1.0 - smoothstep(-0.20, 0.06, c.x));
  float dotSpec = exp(-pow(length(c - vec2(0.20, 0.19)) * 8.5, 2.0));
  float popFlash = smoothstep(0.0, 0.25, p_pop) * (1.0 - smoothstep(0.55, 1.0, p_pop));
  float hi = clamp((specArc * 0.92 + dotSpec * 0.68) * (0.48 + 0.44 * sheenS) + popFlash * 0.55, 0.0, 1.0);
  vec3 col = mix(film, c2, hi);

  // Soft soap-film halo on soft themes only, tapered well inside quad edges.
  float haloA = EDGE * p_bloom * (0.36 + 0.15 * min(sheenS, 1.8)) * halo(max(dAll, 0.0), 0.16)
              * (1.0 - smoothstep(0.84, 1.0, length(uv))) * (1.0 - smoothstep(0.65, 1.0, p_pop));
  float a = max(cover, haloA);
  // Crisp comic outline on toon/pixel; scaled slightly on small beads so they keep their fill colour.
  float inkD = dAll * (dBeads < dShell ? 1.4 : 1.0);
  vec3 inkedCol = inked(col, inkD);
  vec3 outRgb = mix(mix(c0, c2, 0.45), inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});
