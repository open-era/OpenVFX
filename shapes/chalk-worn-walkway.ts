import { defineShape } from '../core/define.ts';

// Shared ragged edge profile and gentle hand-drawn meander: chalk wears away unevenly along both edges.
const edgeProfile = `
float centerAt(float x, float salt) {
  return p_bw * (0.40 * sin(x * 1.25 + salt * 0.35) + 0.16 * sin(x * 2.6 - salt * 0.2));
}
float edgeAt(float x, float salt) {
  float n1 = vnoise(vec2(x * 2.1 + salt, 2.7));
  float n2 = vnoise(vec2(x * 6.8 - salt * 0.7, 5.1));
  float n3 = fbm(vec2(x * 17.0 + salt * 1.3, 8.4));
  float e = p_bw * (1.0 - p_fray * (0.46 * n1 + 0.26 * n2 + 0.14 * n3));
  return max(e, p_bw * 0.16);
}
float headAt(float y, float salt) {
  return p_head - p_bw * p_fray * (1.05 * vnoise(vec2(y * 8.0 + salt, 1.4)) + 0.14);
}
float tailAt(float x, float y, float salt) {
  return p_tail + 0.04 + p_bw * p_fray * (1.0 * fbm(vec2(y * 5.5 + salt, 3.3)) + 0.10)
    + 0.32 * fbm(vec2(x * 1.8 - salt * 0.4, y * 2.4 + 1.2)) + 0.14 * fbm(vec2(x * 5.2 + salt * 0.3, 2.1));
}`;

export const chalkWalkway = defineShape({
  name: 'chalk-worn-walkway',
  about: 'A chalk walkway band on the ground, gently meandering, worn through in patches, its edges ragged and grainy.',
  params: { bw: 0.34, wear: 0.45, fray: 0.55, grain: 0.6, erode: 0, head: 2.1, tail: -2.1 },
  glsl: `${edgeProfile}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float x = q.x;
  float salt = PLAY * 17.0;
  float y = q.y - centerAt(x, salt);
  float yUv = max(SIZE.y, 0.001);
  float edge = edgeAt(x, salt);
  float dBand = abs(y) - edge;
  float dX = max(tailAt(x, y, salt) - x, x - headAt(y, salt));
  // Worn-through patches, more likely along the thin edge of the band, and more as the chalk wears away.
  float patchA = fbm(vec2(x * 2.5 + salt * 0.4, y * 3.4 + 1.9));
  float patchB = vnoise(vec2(x * 7.2 - salt * 0.6, y * 7.6 + 4.2));
  float patchC = vnoise(vec2(x * 3.1 + salt * 0.2, y * 2.2 + 0.7));
  float thinEdge = smoothstep(0.35, 1.0, abs(y) / max(edge, 0.001));
  float thresh = mix(0.94, 0.22, p_wear) - 0.12 * p_wear * thinEdge + 0.52 * p_erode;
  float holeField = patchA * 0.48 + patchB * 0.32 + patchC * 0.20;
  float dHole = (holeField - thresh) * 0.42;
  // Grain nibbles along the edge so the rim breaks into chalk crumbs.
  float nib = (vnoise(vec2(x * 31.0 + salt, y * 29.0 - salt)) - 0.5) * p_grain * 0.16;
  float dW = max(max(dBand + nib, dX), dHole);
  float dUv = dW / yUv;
  // Chalk body: primary drag streaks, core dry highlights, secondary scuffs and worn tone.
  float fine = vnoise(vec2(x * 29.0 + salt * 2.0, y * 29.0 - salt));
  float drag = smoothstep(0.48, 0.76, fbm(vec2(x * 3.4 + salt, y * 21.0)));
  float scuff = smoothstep(0.40, 0.68, fbm(vec2(x * 6.4 - salt * 0.5, y * 9.5 + 3.1)));
  float wearTint = clamp(p_wear * (0.30 + 0.55 * thinEdge), 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(drag * (0.45 + 0.40 * p_grain) + fine * p_grain * 0.18, 0.0, 1.0));
  col = mix(col, c1, clamp(scuff * (0.35 + 0.50 * p_wear) + wearTint * 0.35, 0.0, 1.0));
  float rim = smoothstep(edge * (1.0 - 0.40 * p_fray) - 0.0001, edge, abs(y));
  col = mix(col, c2, rim * 0.28 * p_fray);
  float a = fill(dUv);
  return vec4(inked(col, dUv), a);
}`,
});

export const chalkFringe = defineShape({
  name: 'chalk-fringe',
  about: 'Powdery pale chalk fringe spilling off both edges of the walkway in loose, broken strands.',
  params: { bw: 0.34, fray: 0.55, erode: 0, head: 2.1, tail: -2.1 },
  glsl: `${edgeProfile}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float x = q.x;
  float salt = PLAY * 17.0;
  float y = q.y - centerAt(x, salt);
  float yUv = max(SIZE.y, 0.001);
  float edge = edgeAt(x, salt);
  float room = max(SIZE.y - p_bw, 0.01);
  float e = abs(y) - edge;
  // Comb-like strands reaching out from the edge, broken into crumbs by density noise.
  float comb = vnoise(vec2(x * 18.0 + salt * 3.0, 1.7)) * 0.58 + fbm(vec2(x * 6.2 + salt, y * 4.2)) * 0.42;
  float len = room * (0.18 + 0.82 * p_fray) * (0.12 + 0.88 * comb);
  float dOut = e - len;
  float density = fbm(vec2(x * 12.0 + salt, y * 11.0 + 2.4)) * 0.52 + vnoise(vec2(x * 33.0 - salt, y * 31.0)) * 0.48;
  float radial = clamp(e / max(len, 0.01), 0.0, 1.0);
  float dSparse = (0.26 + 0.42 * radial + 0.40 * p_erode - density) * (room * 1.05);
  float dX = max(tailAt(x, y, salt) - x, x - headAt(y, salt));
  float dW = max(max(dOut, dSparse), dX);
  float dUv = dW / yUv;
  vec3 col = mix(c0, c1, smoothstep(0.45, 0.80, density));
  col = mix(col, c2, (1.0 - smoothstep(0.05, 0.5, density)) * 0.5 * (1.0 - radial));
  return vec4(col, fill(dUv));
}`,
});
