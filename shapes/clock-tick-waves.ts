import { defineShape } from '../core/define.ts';

export const tickWave = defineShape({
  name: 'clock-tick-wave',
  about: 'An expanding ring of light with a hot leading crest, a fluted trailing wake and a soft outer glow.',
  params: { radius: 0.3, width: 0.03, wake: 0.24, rays: 12, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float d = r - p_radius;
  float w = p_width;
  float span = max(p_radius * p_wake, 0.001);
  float flute = 0.68 + 0.32 * cos(ang * p_rays + p_turn);
  float depth = clamp(-d / span, 0.0, 1.0);
  float trail = d <= 0.0 ? 1.0 - depth : 0.0;
  vec3 wakeCol = mix(c0, c1, smoothstep(0.18, 1.0, depth));
  vec3 hotCol = mix(wakeCol, c2, 1.0 - smoothstep(0.0, max(w * 0.58, 0.001), abs(d)));
  if (EDGE <= 0.2) {
    float band = max(w * 2.55, PIXEL * 1.2);
    float crest = abs(d) - band * 0.5;
    float arc = abs(r - (p_radius - span * 0.45)) - max(band * 0.38, PIXEL * 0.55);
    float cut = min(crest, max(arc, 0.58 - flute));
    float shade = 1.0 - smoothstep(0.0, band * 0.55, abs(d));
    return vec4(mix(wakeCol, c2, shade), fillw(cut, 0.22));
  }
  float crest = abs(d) - w * 0.5;
  float body = max(fillw(crest, 0.2), 0.52 * trail * flute);
  float glowA = halo(abs(d), w * 2.2 + 0.03) * (0.26 + 0.4 * flute);
  return vec4(hotCol, clamp(max(body, glowA), 0.0, 1.0));
}`,
});

export const tickDial = defineShape({
  name: 'clock-tick-dial',
  about: 'A round clock bezel with twelve hour bars, quarter markers and a lit central collar that flares on each tick.',
  params: { weight: 1, lit: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float wt = p_weight;
  float cell = 6.2831853 / 12.0;
  float minorA = mod(ang + cell * 0.5, cell) - cell * 0.5;
  float minor = max(abs(sin(minorA)) * r - 0.021 * wt, max(0.55 - r, r - 0.715));
  float qCell = 1.5707963;
  float qA = mod(ang + qCell * 0.5, qCell) - qCell * 0.5;
  float major = max(abs(sin(qA)) * r - 0.04 * wt, max(0.47 - r, r - 0.735));
  float rim = abs(r - 0.86) - 0.068 * wt * (1.0 + 0.16 * p_lit);
  float innerRim = abs(r - 0.755) - 0.015 * wt;
  float bead = r - (0.072 * wt + 0.032 * p_lit);
  float collar = abs(r - 0.132 * wt) - 0.03 * wt;
  float frame = min(rim, innerRim);
  float marks = min(min(minor, major), min(bead, collar));
  float d = min(frame, marks);
  vec3 frameCol = mix(c1, c0, p_lit);
  vec3 markCol = mix(c2, c0, p_lit * 0.65);
  vec3 rgb = mix(frameCol, markCol, step(marks, frame));
  float haloA = EDGE * (0.14 + 0.36 * p_lit) * halo(abs(r - 0.86), 0.08);
  return vec4(inked(rgb, d * 4.0), max(fillw(d, 0.2), haloA));
}`,
});

export const tickHand = defineShape({
  name: 'clock-tick-hand',
  about: 'A tapered minute hand, a short hour hand and a studded hub that steps round with each tick.',
  params: { angle: 0.5, hour: -1.1, weight: 1, beat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 m = vec2(cos(p_angle), sin(p_angle));
  vec2 h = vec2(cos(p_hour), sin(p_hour));
  float am = dot(uv, m);
  float bm = abs(dot(uv, vec2(-m.y, m.x)));
  float ah = dot(uv, h);
  float bh = abs(dot(uv, vec2(-h.y, h.x)));
  float wt = p_weight;
  float minute = max(bm - max((0.048 - 0.042 * am) * wt, PIXEL * 0.6), abs(am - 0.25) - 0.39);
  float hour = max(bh - max((0.07 - 0.07 * ah) * wt, PIXEL * 0.66), abs(ah - 0.15) - 0.25);
  float hub = length(uv) - (0.08 + 0.03 * p_beat) * wt;
  float tail = length(uv + m * 0.17) - 0.045 * wt;
  float d = min(min(minute, hour), min(hub, tail));
  vec3 rgb = minute < hour ? c0 : c1;
  if (min(hub, tail) < min(minute, hour)) rgb = c2;
  return vec4(inked(rgb, d * 4.0), fillw(d, 0.2));
}`,
});

export const tickFlare = defineShape({
  name: 'clock-tick-flare',
  about: 'A pointed light burst with a white-hot heart and a soft halo that flashes at each tick.',
  params: { radius: 0.86, spikes: 8, inner: 0.2, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001) + p_turn;
  float cell = 6.2831853 / max(p_spikes, 1.0);
  float a = mod(ang + cell * 0.5, cell) - cell * 0.5;
  float ray = 1.0 - abs(a) / (cell * 0.5);
  float reach = mix(p_inner, 1.0, pow(clamp(ray, 0.0, 1.0), 2.2)) * p_radius;
  float d = r - reach;
  float t = 1.0 - clamp(r / max(p_radius, 0.01), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.05, 0.55, t));
  rgb = mix(rgb, c2, smoothstep(0.55, 0.95, t));
  if (EDGE <= 0.2) return vec4(inked(rgb, d * 2.2), fillw(d, 0.22));
  float rim = halo(max(d, 0.0), 0.18) * 0.5;
  float pool = halo(max(r - p_inner * p_radius, 0.0), 0.55) * 0.3;
  float edgeCut = 1.0 - smoothstep(0.84, 1.0, r);
  return vec4(rgb, clamp(max(fillw(d, 0.3), max(rim, pool)) * edgeCut, 0.0, 1.0));
}`,
});
