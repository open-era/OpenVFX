import { defineShape } from '../core/define.ts';

// A two-row cluster of six keycaps with printed letters, and the slanted sunbeam that crosses them.
// Both shapes share the same physical coordinates (uv * SIZE), so the letter bleach and the beam line up.
export const keyboardKeys = defineShape({
  name: 'keyboard-sun-keys',
  about: 'Six bevelled keycaps in a staggered cluster with printed letters that bleach behind a passing sunlight line.',
  params: { front: -2.9, slant: 0.42, band: 0.92, bleach: 0.95, sweep: 1 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 v = abs(p) - b + r;
  return length(max(v, vec2(0.0))) + min(max(v.x, v.y), 0.0) - r;
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
float glyphDist(float idx, vec2 g) {
  float d = 1e3;
  if (idx < 0.5) {
    d = min(d, segDist(g, vec2(-0.33, -0.46), vec2(0.0, 0.46)));
    d = min(d, segDist(g, vec2(0.0, 0.46), vec2(0.33, -0.46)));
    d = min(d, segDist(g, vec2(-0.21, -0.12), vec2(0.21, -0.12)));
  } else if (idx < 1.5) {
    d = min(d, segDist(g, vec2(0.27, 0.44), vec2(-0.25, 0.44)));
    d = min(d, segDist(g, vec2(-0.27, 0.40), vec2(-0.27, 0.05)));
    d = min(d, segDist(g, vec2(-0.24, 0.0), vec2(0.24, 0.0)));
    d = min(d, segDist(g, vec2(0.27, -0.05), vec2(0.27, -0.40)));
    d = min(d, segDist(g, vec2(0.25, -0.44), vec2(-0.27, -0.44)));
  } else if (idx < 2.5) {
    d = min(d, segDist(g, vec2(-0.27, -0.46), vec2(-0.27, 0.46)));
    d = min(d, segDist(g, vec2(-0.27, 0.46), vec2(0.02, 0.46)));
    d = min(d, segDist(g, vec2(-0.27, -0.46), vec2(0.02, -0.46)));
    d = min(d, segDist(g, vec2(0.02, 0.46), vec2(0.30, 0.23)));
    d = min(d, segDist(g, vec2(0.30, 0.23), vec2(0.30, -0.23)));
    d = min(d, segDist(g, vec2(0.30, -0.23), vec2(0.02, -0.46)));
  } else if (idx < 3.5) {
    vec2 c = g - vec2(0.0, 0.02);
    d = min(d, abs(length(c * vec2(1.0, 0.96)) - 0.34));
    d = min(d, segDist(g, vec2(0.06, -0.12), vec2(0.32, -0.46)));
  } else if (idx < 4.5) {
    d = min(d, segDist(g, vec2(-0.37, 0.46), vec2(-0.18, -0.46)));
    d = min(d, segDist(g, vec2(-0.18, -0.46), vec2(0.0, 0.08)));
    d = min(d, segDist(g, vec2(0.0, 0.08), vec2(0.18, -0.46)));
    d = min(d, segDist(g, vec2(0.18, -0.46), vec2(0.37, 0.46)));
  } else {
    d = min(d, segDist(g, vec2(-0.27, -0.46), vec2(-0.27, 0.46)));
    d = min(d, segDist(g, vec2(-0.27, 0.46), vec2(0.29, 0.46)));
    d = min(d, segDist(g, vec2(-0.27, 0.0), vec2(0.17, 0.0)));
    d = min(d, segDist(g, vec2(-0.27, -0.46), vec2(0.29, -0.46)));
  }
  return d;
}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float hh = max(0.82 * SIZE.y, 0.001);
  vec2 q = w / hh;
  float row = q.y > 0.0 ? 1.0 : 0.0;
  float rowY = q.y > 0.0 ? 0.42 : -0.42;
  float offset = q.y > 0.0 ? 0.15 : -0.15;
  float col = clamp(floor((q.x - offset) / 0.94 + 1.5), 0.0, 2.0);
  float cx = offset + (col - 1.0) * 0.94;
  vec2 local = vec2(q.x - cx, q.y - rowY);

  float beamX = p_front - p_slant * w.y;
  float dx = (w.x - beamX) / hh;
  float behind = -dx;
  float spatial = smoothstep(-0.10, 0.36, behind);
  float uniformFade = smoothstep(0.14, 0.72, U);
  float passed = mix(uniformFade, spatial, p_sweep);
  float bw = max(p_band / hh, 0.06);
  float band = exp(-dx * dx / (bw * bw));
  float sunlit = clamp(0.78 * band + 0.42 * passed, 0.0, 1.0);
  float inkFade = clamp(passed * p_bleach, 0.0, 1.0);

  float dDeck = sdRoundBox(q, vec2(1.68, 0.94), 0.17);
  float dSkirt = sdRoundBox(local - vec2(0.0, -0.035), vec2(0.42, 0.355), 0.115);
  float dTop = sdRoundBox(local - vec2(0.0, 0.025), vec2(0.385, 0.305), 0.105);

  vec3 topShade = mix(c0, c1, 0.30) * 0.74;
  vec3 topSun = mix(c0, c2, 0.16) * 1.18;
  vec3 topCol = mix(topShade, topSun, sunlit);
  topCol = mix(topCol, topCol * 1.26, smoothstep(-0.11, 0.0, dTop) * 0.55);
  topCol *= 0.90 + 0.10 * smoothstep(-0.31, -0.05, local.y);

  vec3 sideCol = mix(c1, c0, 0.12) * (0.46 + 0.22 * sunlit);
  vec3 deckCol = mix(c1 * 0.44, c1 * 0.70, smoothstep(-0.9, 0.9, q.y));
  deckCol = mix(deckCol, c0 * 0.45, 0.16 * sunlit);
  deckCol *= 0.72 + 0.28 * smoothstep(0.0, 0.16, dSkirt);

  float covDeck = fillw(dDeck, 0.20);
  float covSkirt = fillw(dSkirt, 0.14);
  float covTop = fillw(dTop, 0.14);

  vec2 g = (local - vec2(0.0, 0.025)) / 0.44;
  float gd = glyphDist(row * 3.0 + col, g) - 0.092;
  float inkCover = fillw(gd, 0.07) * covTop;
  vec3 inkCol = mix(c2, c1, 0.08);
  inkCol = mix(inkCol, topCol, inkFade * 0.94);

  vec3 body = inked(deckCol, dDeck);
  vec3 keyCol = mix(sideCol, topCol, covTop);
  keyCol = inked(keyCol, dSkirt);
  keyCol = mix(keyCol, inkCol, inkCover);
  body = mix(body, keyCol, covSkirt);
  float alpha = max(covDeck, covSkirt);
  return vec4(body, alpha);
}`,
});

export const sunBeam = defineShape({
  name: 'keyboard-sun-beam',
  about: 'A slanted shaft of sunlight with a bright core and two thin side rays, crossing a keyboard.',
  params: { width: 0.92, slant: 0.42, front: -2.9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.0001);
  float beamX = p_front - p_slant * w.y;
  float dx = w.x - beamX;
  float hw = max(p_width, 0.03);
  float across = abs(dx) / hw;
  float body = exp(-across * across * 1.8);
  float core = exp(-across * across * 7.0);
  float rayA = exp(-pow(abs((abs(dx) - hw * 1.38) / (hw * 0.15)), 2.0)) * 0.8;
  float ripple = 0.84 + 0.16 * sin(w.y * 4.6 + PLAY * 6.283 + across * 2.2);
  float cov = clamp((0.62 * body + 0.22 * core) * ripple + 0.42 * rayA, 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(across * 0.55, 0.0, 1.0) * 0.22);
  col = col * (0.95 + 0.70 * core + 0.22 * body);
  return vec4(col, cov);
}`,
});
