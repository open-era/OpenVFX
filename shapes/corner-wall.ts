import { defineShape } from '../core/define.ts';

/**
 * Architectural wall-and-floor corner junction for wind, debris and drift effects.
 * Draws a floor edge meeting a vertical wall at (p_cx, p_cy) with a receding perspective
 * corner seam, shaded with c0 (secondary), c1 (primary) and c2 (accent).
 */
export const cornerWall = defineShape({
  name: 'corner-wall',
  about: 'An architectural corner where a floor meets two walls, for leaves, snow or dust to gather against.',
  params: {
    cx: 0.62,
    cy: -0.58,
    thick: 0.12,
    seam: 0.72,
    bloom: 0.6,
  },
  thin: '',
  glsl: `float sdBox2(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float sdTaperSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float r = mix(r0, r1, h);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  vec2 v = vec2(p_cx, p_cy);
  float t = max(p_thick, PIXEL * 2.2);

  // Horizontal floor slab extending left from the corner vertex.
  float floorLeft = -0.94;
  float floorRight = v.x + t;
  vec2 floorCenter = vec2((floorLeft + floorRight) * 0.5, v.y - t * 0.5);
  vec2 floorHalf = vec2((floorRight - floorLeft) * 0.5, t * 0.5);
  float dFloor = sdBox2(uv - floorCenter, floorHalf);

  // Vertical right wall rising from the corner vertex.
  float wallBot = v.y - t;
  float wallTop = 0.92;
  vec2 wallCenter = vec2(v.x + t * 0.5, (wallBot + wallTop) * 0.5);
  vec2 wallHalf = vec2(t * 0.5, (wallTop - wallBot) * 0.5);
  float dWall = sdBox2(uv - wallCenter, wallHalf);

  // Receding perspective corner crease where the back wall meets the side wall and floor.
  vec2 seamDir = normalize(vec2(-0.74, 0.67));
  vec2 seamEnd = v + seamDir * p_seam;
  float dSeam = sdTaperSeg(uv, v, seamEnd, t * 0.44, t * 0.24);

  // Back baseboard line running horizontally left from the inner corner crease.
  vec2 backEnd = seamEnd + vec2(-0.85, 0.0);
  float dBack = sdTaperSeg(uv, seamEnd, backEnd, t * 0.24, t * 0.1);

  float cornerDist = length(uv - v);
  float dMain = min(dFloor, dWall);
  float dPersp = min(dSeam, dBack);
  float d = min(dMain, dPersp);

  // Colour shading: deeper secondary along outer spans, primary toward the corner, accent on the inner seam.
  float nearCorner = (1.0 - smoothstep(0.06, 1.25, cornerDist));
  float onPersp = (1.0 - smoothstep(-0.02, 0.05, dPersp)) * smoothstep(-0.02, 0.03, dMain);
  float innerRim = (1.0 - smoothstep(-0.01, 0.05, abs(dMain))) * nearCorner * 0.55;
  vec3 col = mix(c0, c1, nearCorner * 0.75);
  col = mix(col, c2, clamp(onPersp * 0.92 + innerRim, 0.0, 1.0));

  // Scale ink distance on the thinner perspective lines so toon keeps crisp coloured edges instead of all ink.
  float inkScale = dPersp < dMain ? 1.8 : 1.0;
  float body = fill(d);
  float glowA = EDGE > 0.2 ? EDGE * 0.34 * p_bloom * halo(max(d, 0.0), 0.11) : 0.0;
  float a = max(body, glowA);
  return vec4(inked(col, d * inkScale), a);
}`,
});
