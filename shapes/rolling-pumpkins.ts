import { defineShape } from '../core/define.ts';

export const rollingPumpkin = defineShape({
  name: 'rolling-pumpkin',
  about: 'A squat ribbed pumpkin with a crooked stalk, deep longitude creases and a warm upper-left highlight.',
  params: { ribs: 1, stem: 1, blush: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv;
    // Squat scalloped body, wider than it is tall.
    vec2 p = vec2(q.x / 0.98, q.y / 0.82);
    float r = length(p);
    float th = atan(p.y, p.x);
    float lob = 0.072 * cos(th * 5.0);
    float body = (r - (0.86 + lob)) * 0.80;
    // Crooked stalk rising out of the crown dimple.
    float sy = clamp((q.y - 0.58) / 0.38, 0.0, 1.0);
    float stx = 0.16 * sy * sy - 0.05 * sy;
    float stw = (0.110 - 0.050 * sy) * p_stem;
    float stem = max(abs(q.x - stx) - stw, max(0.58 - q.y, q.y - 0.985)) * 0.9;
    float d = min(body, stem);
    // Longitude ribs across the face of the squash.
    float lon = asin(clamp(p.x / max(0.86 + lob, 0.2), -1.0, 1.0));
    float ridge = cos(lon * 5.0);
    float crease = smoothstep(-0.10, 0.95, -ridge) * p_ribs;
    // Warm light from the upper left, cooling toward the ground.
    float lit = clamp(0.44 + 0.40 * (q.y * 0.9 - q.x * 0.7), 0.0, 1.0);
    vec3 skin = mix(c1 * 0.72, c0, lit);
    skin = mix(skin, c1 * 0.34, crease * 0.80);
    skin = mix(skin, c2, 0.14 * smoothstep(0.55, 1.0, ridge) * p_ribs);
    skin = mix(skin, c1 * 0.82, 0.42 * (1.0 - smoothstep(-0.62, 0.05, q.y)));
    skin *= 0.84 + 0.16 * smoothstep(-0.70, 0.12, q.y);
    // Glossy shoulder highlight and a low bounce rim.
    float gleam = length(vec2((q.x + 0.30) * 1.35, (q.y - 0.30) * 2.65)) - 0.24;
    skin = mix(skin, c2, (0.46 + 0.38 * p_blush) * fillw(gleam, 0.09));
    float bounce = length(vec2((q.x - 0.36) * 1.8, (q.y + 0.34) * 2.9)) - 0.15;
    skin = mix(skin, c2, 0.24 * fillw(bounce, 0.08));
    // Fibrous stalk.
    vec3 stalk = mix(c1 * 0.45, c1, smoothstep(-0.18, 0.16, q.y - 0.58 + q.x - stx));
    stalk = mix(stalk, c2, 0.34 * fillw(abs(q.x - stx + 0.022) - 0.018, 0.04) * p_stem);
    float inStem = smoothstep(0.57, 0.68, q.y) * (1.0 - smoothstep(stw - 0.02, stw + 0.025, abs(q.x - stx)));
    vec3 paint = mix(skin, stalk, inStem);
    return vec4(inked(paint, d), fill(d));
  }`,
});

export const castShadow = defineShape({
  name: 'cast-shadow',
  about: 'A broad splashed cast shadow: a soft oval, a smear dragged behind it and scattered droplets.',
  params: { stretch: 0.6, tear: 0.3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.12;
    float t = p_stretch;
    float k = p_tear;
    // Broad oval of the cast shadow.
    float ry = 0.36 + 0.03 * t;
    float d = (length(vec2((q.x - 0.16) / (0.42 + 0.07 * t), q.y / ry)) - 1.0) * ry;
    // Smear dragged behind it.
    float sy = 0.22 + 0.04 * t;
    float smear = (length(vec2((q.x + 0.28 + 0.04 * t) / (0.34 + 0.10 * t), q.y / sy)) - 1.0) * sy;
    d = min(d, smear);
    // Scattered droplets flung clear.
    for (int i = 0; i < 4; i++) {
      float a = p_phase + float(i) * 1.63 + 0.4;
      float reach = 0.40 + 0.26 * k;
      vec2 c = vec2(cos(a) * reach * 0.94 - 0.02, sin(a) * reach * 0.60);
      float rad = (0.115 - 0.012 * float(i)) * (1.0 - 0.22 * k);
      float e = (length((q - c) / vec2(1.25, 1.0)) - rad) * 0.60;
      d = min(d, e);
    }
    // Ragged penumbra.
    float ang = atan(q.y, q.x);
    d += (0.010 + 0.014 * k) * sin(ang * 7.0 + p_phase * 3.0) + 0.007 * sin(ang * 13.0 - p_phase);
    float body = fill(d);
    float cover = max(body, EDGE * 0.32 * halo(max(d, 0.0), 0.11));
    // Warm penumbra fringe, deep umbra core, and a thin cast glint along the lit side.
    float deep = smoothstep(0.0, 0.13, -d);
    vec3 col = mix(c1, c0, deep);
    col = mix(col, col * 0.58, smoothstep(0.18, 0.36, -d));
    col = mix(col, c2, 0.16 * fillw(abs(d + 0.07) - 0.012, 0.035));
    return vec4(col, cover);
  }`,
});
