import { defineShape } from '../core/define.ts';

/** The upright shaft of sunlight rising out of the opened manhole: a hot core fading into a dusty halo. */
export const manholeShaft = defineShape({
  name: 'manhole-shaft',
  about: 'A widening upright shaft of sunlight with a hot dusty core, tapering as it climbs.',
  params: { taper: 0.32, core: 0.62, mottle: 0.8, flicker: 0.35, rays: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float h = uv.y * 0.5 + 0.5;
  float x = uv.x;
  float w = max(1.0 - p_taper * h, 0.0001);
  float q = abs(x) / w;
  float wave = 0.62 * sin(T * 3.6 + SEED * 6.2832) + 0.38 * sin(T * 7.1 + SEED * 12.566);
  float breath = 1.0 - p_flicker * (0.2 + 0.2 * wave);
  float vertical = smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(0.74, 1.0, h));
  float mott = 0.5 + 0.5 * fbm(vec2(x * 2.4 + PLAY * 3.0, h * 2.8 - T * 0.35));
  float drift = 0.5 + 0.5 * sin(6.2831853 * (U + h * 0.6 + x * 0.7));
  float dust = 1.0 + p_mottle * (0.36 * (mott - 0.5) + 0.1 * (drift - 0.5));
  float rays = 1.0 + p_rays * 0.14 * cos(6.2831853 * (x * 2.6 + PLAY) + h * 1.2);
  vec3 col;
  float a;
  if (EDGE > 0.2) {
    float lat = 1.0 - smoothstep(0.5, 1.05, q);
    float hot = exp(-1.6 * q * q);
    float haloA = halo(max(q - 0.7, 0.0) * w, 0.5 * w);
    a = (lat * (0.62 + 0.38 * hot) + 0.22 * haloA) * vertical * dust * rays * p_core * breath;
    col = mix(c2, c1, clamp(0.45 + 0.55 * (1.0 - q), 0.0, 1.0));
    col = mix(col, c0, clamp(hot * 1.05, 0.0, 1.0));
    a *= 1.0 - smoothstep(0.94, 1.0, max(abs(uv.x), abs(uv.y)));
  } else {
    float vD = max((0.03 - h) * 2.0, (h - 0.92) * 2.0);
    float d = max((q - 0.9) * w, vD);
    a = fill(d);
    col = mix(c2, c1, clamp(1.0 - smoothstep(0.0, 0.95, q), 0.0, 1.0));
    col = mix(col, c0, (1.0 - smoothstep(0.22, 0.58, q)) * 0.9);
    return vec4(inked(col, d), a);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The round splash of sunlight on the floor around the opening: bright core, streaked halo and hot inner rim. */
export const manholePool = defineShape({
  name: 'manhole-pool',
  about: 'A round pool of sunlight spilling over the floor, brightest at its heart with streaked edges.',
  params: { hot: 0.52, rim: 0.72, rays: 0.5, flicker: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wave = 0.62 * sin(T * 3.1 + SEED * 6.2832) + 0.38 * sin(T * 6.4 + SEED * 12.566);
  float breath = 1.0 - p_flicker * (0.18 + 0.18 * wave);
  float streak = 0.5 + 0.5 * cos(ang * 11.0 + 2.0 * sin(ang * 3.0 + PLAY * 6.2832));
  float glowR = max(p_rim * 0.88, 0.08);
  vec3 col;
  float a;
  if (EDGE > 0.2) {
    float body = 1.0 - smoothstep(glowR * 0.45, 1.0, r);
    float hq = r / max(p_hot, 0.06);
    float hot = exp(-4.2 * hq * hq);
    float bands = 1.0 + p_rays * 0.34 * (streak - 0.5) * smoothstep(0.08, 0.86, r);
    a = (body * 0.86 + 0.2 * halo(max(r - glowR, 0.0), 0.32)) * bands * breath;
    col = mix(c0, c1, clamp(r / glowR, 0.0, 1.0));
    col = mix(col, c2, clamp(hot * 1.1, 0.0, 1.0));
    a *= 1.0 - smoothstep(0.95, 1.0, max(abs(uv.x), abs(uv.y)));
  } else {
    float d = r - p_rim;
    a = fill(d);
    col = mix(c0, c1, clamp(1.0 - smoothstep(0.0, 0.82, r), 0.0, 1.0));
    col = mix(col, c2, clamp(1.0 - smoothstep(p_hot * 0.5, p_hot, r), 0.0, 1.0));
    col = mix(col, c2, (1.0 - smoothstep(0.0, 0.09, abs(r - (p_rim - 0.1)))) * 0.8);
    return vec4(inked(col, d), a);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The cast-iron manhole frame lying on the ground: riveted rim ring around a dark opening with a lit inner lip. */
export const manholeRim = defineShape({
  name: 'manhole-rim',
  about: 'A riveted iron manhole frame ring on the floor with a dark round opening and a sunlit inner lip.',
  params: { hole: 0.8, lit: 0.4, wear: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float holeR = p_hole;
  float outerR = 0.97;
  float t = clamp((r - holeR) / max(outerR - holeR, 0.0001), 0.0, 1.0);
  float bolts = 0.5 + 0.5 * cos(ang * 9.0 + SEED * 6.2832);
  float notch = smoothstep(0.86, 0.99, bolts) * smoothstep(0.18, 0.42, t) * (1.0 - smoothstep(0.62, 0.86, t));
  float grain = 0.5 + 0.5 * hash21(vec2(floor(ang * 5.1 + SEED * 23.0), floor(t * 7.0)));
  float lip = 1.0 - smoothstep(0.0, 0.07, abs(r - (holeR + 0.045)));
  vec3 frameCol = mix(c1, c0, clamp(t * 0.9 + 0.16 * (grain - 0.5) * p_wear, 0.0, 1.0));
  frameCol = mix(frameCol, c0, notch * 0.65);
  frameCol = mix(frameCol, c2, lip * clamp(p_lit, 0.0, 1.0) * 0.9);
  vec3 holeCol = c0 * 0.1;
  holeCol = mix(holeCol, c1, 0.12 * exp(-3.0 * r * r / max(holeR * holeR, 0.001)));
  vec3 col = mix(holeCol, frameCol, step(holeR, r));
  float a;
  if (EDGE > 0.2) {
    a = fill(r - outerR);
  } else {
    a = fill(r - outerR);
    return vec4(inked(col, r - outerR), a);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The round cast-iron cover face, drawn flat in 2D hosts in place of the lathe solid. */
export const manholeCover = defineShape({
  name: 'manhole-cover-face',
  about: 'A round stepped cast-iron manhole cover with a tread pattern, raised hub and rim highlight.',
  params: { tread: 0.65, lit: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float bodyR = 0.94;
  float d = r - bodyR;
  float rimBand = smoothstep(0.72, 0.78, r) * (1.0 - smoothstep(0.86, 0.9, r));
  float tread = 0.5 + 0.5 * cos(ang * 16.0 + r * 6.0) * cos(r * 26.0 - ang * 4.0);
  float hub = 1.0 - smoothstep(0.16, 0.22, r);
  float shade = clamp(0.5 + 0.5 * (uv.x * 0.62 + uv.y * 0.78), 0.0, 1.0);
  vec3 col = mix(c1, c0, shade * 0.9 + 0.08);
  col = mix(col, c1, smoothstep(0.78, 0.92, r) * 0.55);
  col = mix(col, c0, hub * 0.6);
  col = mix(col, c1, rimBand * 0.2);
  col = mix(col, c1, (1.0 - tread) * p_tread * 0.3 * smoothstep(0.24, 0.34, r) * (1.0 - smoothstep(0.7, 0.78, r)));
  float glint = (1.0 - smoothstep(0.0, 0.16, abs(r - bodyR * 0.82))) * clamp(uv.x * 0.5 + uv.y * 0.86, 0.0, 1.0);
  col = mix(col, c2, glint * clamp(p_lit, 0.0, 1.0) * 0.55);
  float a;
  if (EDGE > 0.2) {
    a = 1.0 - smoothstep(bodyR - 0.02, bodyR + 0.005, r);
    col *= 0.86 + 0.14 * clamp(p_lit, 0.0, 1.0);
  } else {
    a = fill(d);
    return vec4(inked(col, d), a);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
