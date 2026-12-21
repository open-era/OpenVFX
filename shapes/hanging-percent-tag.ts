import { defineShape } from '../core/define.ts';

// A cloth sale label hanging from a twisted cord: the tag, the cord and the pin all share the same
// quiet construction, so the percentage printed on the face is the brightest thing in the picture.

export const swingTag = defineShape({
  name: 'swing-percent-tag',
  about: 'A chamfered cloth sale tag with a grommet collar, printed rules and a softly rippling hem.',
  params: { breadth: 0.88, flutter: 0.12, phase: 0, fill: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float bw = 0.86 * p_breadth;
  float top = 0.90;
  float bot = -0.84;
  // The cloth ripples from the eyelet down, so its top stays pinned to the grommet.
  float down = max(0.0, 0.66 - uv.y);
  float rip = p_flutter * down * 0.6 * sin(p_phase - 3.1 * down);
  vec2 q = vec2(uv.x - rip, uv.y);

  // Chamfered shoulders and clipped bottom corners: a die-cut sale tag silhouette.
  float cut = 0.16;
  float cutT = cut * 0.62;
  float dRect = max(abs(q.x) - bw, max(q.y - top, bot - q.y));
  float dBL = (-q.x - (q.y - bot) - (bw - cut)) * 0.7071;
  float dBR = ( q.x - (q.y - bot) - (bw - cut)) * 0.7071;
  float dTL = (-q.x + q.y - top - bw + cutT) * 0.7071;
  float dTR = ( q.x + q.y - top - bw + cutT) * 0.7071;
  float d = max(dRect, max(max(dBL, dBR), max(dTL, dTR)));

  // The eyelet is punched clean through the card so the cord behind shows in the hole.
  vec2 eye = q - vec2(0.0, 0.66);
  float rEye = length(eye);
  float dCard = max(d, -(rEye - 0.075));

  // Face with a soft fold of cloth under the print.
  float fold = 0.5 + 0.5 * sin(p_phase - 4.2 * down + q.x * 2.1);
  vec3 col = mix(c0, c1, 0.15 * fold);
  col *= 0.94 + 0.06 * fold;

  // Accent collar around the eyelet.
  float collar = fillw(max(abs(q.x) - bw, max(q.y - top, 0.44 - q.y)), 0.14);
  col = mix(col, c2, collar);

  // Reinforced grommet ring.
  float ring = max(rEye - 0.165, 0.082 - rEye);
  col = mix(col, c1, fillw(ring, 0.1));
  col = mix(col, c0, fillw(abs(rEye - 0.118) - 0.016, 0.04) * 0.85);

  // Footer band holds a small track that fills to the percentage printed on the face.
  float footer = fillw(max(abs(q.x) - bw, max(q.y + 0.62, bot - q.y)), 0.1);
  col = mix(col, c1, footer);
  float lineY = max(0.022, PIXEL * 0.85);
  float barH = max(0.055, PIXEL * 0.75);
  float barX = bw - 0.15;
  float dTrack = max(abs(q.y + 0.73) - barH, abs(q.x) - barX);
  col = mix(col, c1 * 0.62, fillw(dTrack, 0.06));
  float fillX = -barX + clamp(p_fill, 0.0, 1.0) * 2.0 * barX;
  col = mix(col, c2, fillw(max(dTrack, q.x - fillX), 0.05));
  // Two printed rules framing the percentage.
  float dRuleA = max(abs(q.y - 0.30) - lineY, abs(q.x) - bw + 0.15);
  float dRuleB = max(abs(q.y + 0.48) - lineY, abs(q.x) - bw + 0.15);
  col = mix(col, c2, fillw(min(dRuleA, dRuleB), 0.05));

  return vec4(inked(col, dCard), fillw(dCard, 0.24));
}`,
});

export const tagCord = defineShape({
  name: 'tag-cord',
  about: 'A braided hanging cord, gently bowed as it swings, with one bright crown strand.',
  params: { bow: 0, gauge: 0.045, twist: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float halfLen = max(SIZE.y, 0.0001);
  float t = clamp(0.5 - 0.5 * q.y / halfLen, 0.0, 1.0);
  float xc = p_bow * sin(3.14159265 * t);
  float dx = q.x - xc;
  float g = max(p_gauge, PIXEL * SIZE.x * 1.15 + 0.012);
  // Stop short of the quad edge so the cord is never cut off by its own box; the pin and grommet hide the ends.
  float d = max(abs(dx) - g, abs(q.y) - halfLen * 0.88);
  float braid = sin(q.y * 52.0 - dx * 34.0 + p_twist);
  vec3 col = mix(c1, c0, smoothstep(-0.7, 0.7, braid));
  float crown = fillw(abs(dx) - g * 0.34, max(0.04, g * 0.5 / max(SIZE.x, 0.0001)));
  col = mix(col, c2, crown * 0.55);
  return vec4(col, fillw(d, max(0.05, g / max(SIZE.x, 0.0001))));
}`,
});

export const tagPin = defineShape({
  name: 'tag-pin',
  about: 'A round wall tack that holds the cord, with a raised rim and a small shine.',
  params: { hub: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(0.4, min(0.86, p_hub));
  float d = r - rad;
  vec3 col = mix(c1, c0, smoothstep(rad, rad * 0.28, r));
  col = mix(col, c1, fillw(abs(r - rad * 0.76) - 0.07, 0.16));
  col = mix(col, c2, fillw(length(uv - vec2(-0.2, 0.22)) - 0.15, 0.3) * 0.85);
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});
