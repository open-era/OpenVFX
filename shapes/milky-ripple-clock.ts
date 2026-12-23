import { defineShape } from '../core/define.ts';

// The clock group shares one dial frame: the painted dial rim sits at radius 0.80 and the ripples
// travel outward in those same units. The milky crests that cross the dial and the bending they
// cause on the hour marks and hands are therefore computed from one wave field and stay registered.
const rippleField = `
float waveClock(float u, float i) {
  float s = i * 0.21;
  return clamp((u - s) / max(0.08, 1.0 - s), 0.0, 1.0);
}
float waveEase(float q) {
  float c = clamp(q, 0.0, 1.0);
  return c * (1.35 - 0.35 * c);
}
float waveFront(float u, float i, float reach) {
  return mix(0.072, 0.80 * (1.0 + reach), waveEase(waveClock(u, i)));
}
float waveEnv(float u, float i) {
  float q = waveClock(u, i);
  float k = 1.0 - q;
  return smoothstep(0.0, 0.05, q) * pow(k, 1.1);
}
float waveThick(float u, float i, float width) {
  return max(0.80 * width * (0.72 + 0.50 * (1.0 - waveEnv(u, i))), 1e-4);
}
float rippleCloud(float ang, float r, float u, float shift) {
  return fbm(vec2(ang * 1.9 + shift + PLAY * 4.0, r * 2.9 + shift * 1.7 + PLAY * 2.0) + vec2(u * 1.3, -u * 2.1));
}
`;

const bendField = `
vec2 milkyBend(vec2 q, float u, float gain) {
  float r = length(q);
  vec2 dir = r > 1e-4 ? q / r : vec2(0.0);
  vec2 tang = vec2(-dir.y, dir.x);
  float ang = atan(q.y, q.x);
  float cloud = rippleCloud(ang, r, u, 0.0);
  float disp = 0.0;
  float side = 0.0;
  for (int i = 0; i < 3; i++) {
    if (float(i) < p_waves) {
      float fi = float(i);
      float front = waveFront(u, fi, p_reach);
      float env = waveEnv(u, fi);
      float w = waveThick(u, fi, p_width);
      float x = (r - front) / w;
      float bell = exp(-x * x);
      disp += (-x * bell) * env;
      side += bell * env;
    }
  }
  float cmod = mix(1.0, 0.35 + 1.3 * cloud, p_cloud);
  float amp = p_warp * 0.80 * gain;
  vec2 dP = dir * (disp * amp * 1.8 * cmod) + tang * (side * amp * 1.15 * (cloud - 0.4));
  return q + dP;
}
`;

export const clockDial = defineShape({
  name: 'milky-ripple-dial',
  about: 'An intact round clock dial with a low pearlescent cloud marbling and a fine minute track.',
  params: { weight: 1, cloud: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float rim = r - 0.80;
  float cloud = fbm(vec2(a * 0.9 + PLAY * 4.0, r * 2.4) + vec2(U * 0.6, PLAY * 1.7));
  float cloud2 = fbm(vec2(a * 1.7 - PLAY * 2.0, r * 4.6) - vec2(U * 0.4, 0.0) + 3.1);
  float swirl = smoothstep(0.34, 0.82, cloud * 0.65 + cloud2 * 0.45);
  float shade = smoothstep(0.10, 0.78, r);
  vec3 rgb = mix(c0, c1, shade * 0.85);
  rgb = mix(rgb, c2, swirl * 0.34 * (0.35 + 0.65 * p_cloud));
  float track = abs(r - 0.735) - max(0.008 * p_weight, PIXEL * 0.45);
  rgb = mix(rgb, mix(c0, c1, 0.55), step(track, 0.0) * 0.55);
  float shapeA = fillw(rim, 0.25);
  return vec4(inked(rgb, rim * 2.0), shapeA);
}`,
});

export const clockBezel = defineShape({
  name: 'milky-ripple-bezel',
  about: 'A raised clock bezel with a beveled lip that catches a milk-white glint as each ripple passes.',
  params: { frame: 1.3, weight: 1, waves: 2 },
  glsl: `${rippleField}
vec4 shape(vec2 uv) {
  vec2 q = uv * p_frame;
  float r = length(q);
  float a = atan(q.y, q.x);
  float band = max(0.800 - r, r - 0.945);
  float lip = abs(r - 0.915) - max(0.012 * p_weight, PIXEL * 0.5);
  float groove = abs(r - 0.836) - max(0.009 * p_weight, PIXEL * 0.45);
  float pulse = 0.0;
  for (int i = 0; i < 3; i++) {
    if (float(i) < p_waves) pulse += waveEnv(U, float(i));
  }
  pulse = clamp(pulse, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.80, 0.94, r));
  rgb = mix(rgb, c2, clamp(step(lip, 0.0) * 0.55 + step(groove, 0.0) * 0.4, 0.0, 1.0));
  float glint = pow(abs(cos(a * 0.5 - 0.7 + PLAY * 6.2831853)), 3.0) * 0.35;
  rgb = mix(rgb, c2, clamp(glint * (0.3 + 0.7 * pulse), 0.0, 1.0));
  float shapeA = fillw(band, 0.25);
  return vec4(inked(rgb, band * 2.2), shapeA);
}`,
});

export const clockMarks = defineShape({
  name: 'milky-ripple-marks',
  about: 'Twelve hour batons that bend and wobble wherever a milky ripple crest crosses them.',
  params: { frame: 1.18, reach: 1, waves: 2, width: 0.1, cloud: 0.65, warp: 0.11, weight: 1 },
  glsl: `${rippleField}${bendField}
vec4 shape(vec2 uv) {
  vec2 q = milkyBend(uv * p_frame, U, 1.0);
  float r = length(q);
  float a = atan(q.y, q.x);
  float cell = a / 6.2831853 * 12.0;
  float idx = floor(cell + 0.5);
  float m = mod(idx, 3.0);
  float major = max(step(m, 0.5), step(2.5, m));
  float off = abs(cell - idx) / 12.0 * 6.2831853;
  float rMin = mix(0.505, 0.452, major);
  float rMax = 0.735 + 0.006 * major;
  float wT = max(mix(0.024, 0.042, major) * p_weight, PIXEL * 0.75);
  float baton = max(max(rMin - r, r - rMax), r * off - wT);
  float d = max(baton, r - 0.786);
  vec3 rgb = mix(c0, c1, 0.55 + 0.45 * smoothstep(rMin, rMax, r));
  float tip = smoothstep(0.86, 1.0, (r - rMin) / max(rMax - rMin, 1e-4));
  rgb = mix(rgb, c2, tip * 0.9);
  float shapeA = fillw(d, 0.2);
  return vec4(inked(rgb, d * 2.2), shapeA);
}`,
});

export const clockHands = defineShape({
  name: 'milky-ripple-hands',
  about: 'A minute hand and an hour hand pinned to a jewelled hub, bowed out of line under each milky ripple.',
  params: { frame: 1.18, reach: 1, waves: 2, width: 0.1, cloud: 0.65, warp: 0.11, weight: 1, length: 0.86, hour: -0.8, minute: 1.1 },
  glsl: `${rippleField}${bendField}
vec4 shape(vec2 uv) {
  vec2 q = milkyBend(uv * p_frame, U, 1.15);
  float minuteL = 0.66 * p_length;
  float hourL = 0.44 * p_length;
  vec2 am = vec2(sin(p_minute), cos(p_minute));
  vec2 ah = vec2(sin(p_hour), cos(p_hour));
  float hm = dot(q, am);
  float km = dot(q, vec2(am.y, -am.x));
  float wm = max(0.050 * p_weight * (1.0 - 0.68 * clamp(hm / minuteL, 0.0, 1.0)), PIXEL * 0.55);
  float tail = 0.085 * p_weight;
  float minuteD = max(abs(km) - wm, max(-tail - hm, hm - minuteL));
  float hh = dot(q, ah);
  float kh = dot(q, vec2(ah.y, -ah.x));
  float wh = max(0.072 * p_weight * (1.0 - 0.58 * clamp(hh / hourL, 0.0, 1.0)), PIXEL * 0.55);
  float hourD = max(abs(kh) - wh, max(-tail - hh, hh - hourL));
  float r = length(q);
  float hub = r - 0.102 * p_weight;
  float jewel = r - 0.050 * p_weight;
  float d = min(min(minuteD, hourD), hub);
  vec3 rgb = minuteD < hourD ? c0 : c1;
  float tipM = smoothstep(0.82, 1.0, clamp(hm / minuteL, 0.0, 1.0));
  float tipH = smoothstep(0.82, 1.0, clamp(hh / hourL, 0.0, 1.0));
  rgb = mix(rgb, c2, max(tipM, tipH) * 0.8);
  if (hub < min(minuteD, hourD)) rgb = mix(c1, c2, 0.35 + 0.5 * (1.0 - smoothstep(0.050 * p_weight, 0.102 * p_weight, r)));
  if (jewel < 0.0) rgb = c2;
  float shapeA = fillw(d, 0.2);
  return vec4(inked(rgb, d * 2.4), shapeA);
}`,
});

export const milkyRing = defineShape({
  name: 'milky-ripple-ring',
  about: 'Milky cloudy ripple bands that swell outward from the dial hub, cross the marks and spill past the rim.',
  params: { ratio: 1.8, reach: 1, waves: 2, width: 0.1, cloud: 0.65 },
  glsl: `${rippleField}
vec4 shape(vec2 uv) {
  float rc = length(uv) * p_ratio;
  float ang = atan(uv.y, uv.x);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    if (float(i) < p_waves) {
      float fi = float(i);
      float front = waveFront(U, fi, p_reach);
      float env = waveEnv(U, fi);
      float w = waveThick(U, fi, p_width);
      float x = (rc - front) / w;
      float cloud = rippleCloud(ang, rc, U, fi * 3.7);
      float cmod = mix(1.0, 0.35 + 1.35 * cloud, p_cloud);
      if (EDGE <= 0.2) {
        float e = clamp(env * 2.4, 0.0, 1.0);
        float scallop = 0.62 + 0.55 * cloud;
        float band = abs(x + 0.12) - 0.95 * e * scallop;
        float cut = max(band * w, (0.14 - env) * 0.6 * w);
        float a = fillw(cut, 0.25);
        vec3 rgb = mix(c2, c0, smoothstep(-0.60, 0.20, x));
        rgb = mix(rgb, c1, smoothstep(-0.10, 0.55, x) * step(x, 0.72) * (0.55 + 0.45 * cloud));
        acc.rgb = mix(acc.rgb, rgb, a);
        acc.a = max(acc.a, a);
      } else {
        float cloud2 = rippleCloud(ang * 2.0, rc * 1.7, U * 1.6, fi * 5.1 + 2.3);
        float wisp = mix(1.0, 0.45 + 1.1 * cloud2, p_cloud);
        float bell = exp(-x * x * 2.0);
        float trail = x < 0.0 ? halo(-x, 2.8) * 0.65 : 0.0;
        float dens = clamp(max(bell * (0.75 + 0.35 * cloud), trail * (0.55 + 0.65 * wisp)) * (0.45 + 0.75 * cmod) * env, 0.0, 1.0);
        if (dens > 0.002) {
          vec3 rgb = mix(c2, c0, smoothstep(0.10, 0.48, dens));
          rgb = mix(rgb, c1, smoothstep(0.42, 0.95, dens) * (0.55 + 0.45 * cloud));
          acc.rgb += rgb * dens * (1.0 - acc.a);
          acc.a += dens * (1.0 - acc.a);
        }
      }
    }
  }
  if (acc.a > 0.002) acc.rgb /= acc.a;
  return acc;
}`,
});

export const milkyPool = defineShape({
  name: 'milky-ripple-pool',
  about: 'A milky spill and echoing pool rings on the floor beneath the clock, pulsing as each wave crosses.',
  params: { waves: 2, width: 0.1, cloud: 0.65 },
  glsl: `${rippleField}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float cloud = fbm(vec2(ang * 1.5 + PLAY * 3.0, r * 3.0) + vec2(U * 0.9, -U * 1.4));
  float pulse = 0.0;
  for (int i = 0; i < 3; i++) {
    if (float(i) < p_waves) pulse += waveEnv(U, float(i));
  }
  pulse = clamp(pulse, 0.0, 1.0);
  float puddle = 1.0 - smoothstep(0.20, 0.86, r);
  vec3 baseC = mix(c1, c0, (1.0 - smoothstep(0.12, 0.86, r)));
  float baseA;
  vec4 acc;
  if (EDGE <= 0.2) {
    float ringD = abs(r - 0.62) - 0.10;
    float b = fillw(ringD, 0.25);
    vec3 ringC = mix(c0, c1, smoothstep(0.52, 0.72, r));
    acc = vec4(ringC * b, b);
  } else {
    baseA = puddle * (0.26 + 0.28 * cloud) * (0.55 + 0.45 * pulse);
    acc = vec4(baseC * baseA * 0.7, baseA * 0.7);
  }
  for (int i = 0; i < 3; i++) {
    if (float(i) < p_waves) {
      float fi = float(i);
      float front = mix(0.10, 0.95, waveEase(waveClock(U, fi)));
      float env = waveEnv(U, fi);
      float w = max(0.12 * (0.65 + 0.5 * p_width) * (0.72 + 0.5 * (1.0 - env)), 1e-4);
      float x = (r - front) / w;
      float cmod = mix(1.0, 0.4 + 1.3 * cloud, p_cloud);
      if (EDGE <= 0.2) {
        float e = clamp(env * 2.4, 0.0, 1.0);
        float band = abs(x + 0.12) - 0.80 * e;
        float cut = max(band * w, (0.14 - env) * 0.55 * w);
        float a = fillw(cut, 0.25);
        vec3 rgb = mix(c1, c2, smoothstep(-0.5, 0.4, x));
        acc = mix(acc, vec4(rgb, 1.0), a);
      } else {
        float bell = exp(-x * x * 2.1);
        float a = clamp(bell * env * (0.42 + 0.72 * cmod), 0.0, 1.0) * 0.8;
        vec3 rgb = mix(c1, c2, smoothstep(0.2, 0.9, bell));
        acc.rgb = mix(acc.rgb, rgb, a);
        acc.a = max(acc.a, a);
      }
    }
  }
  return acc;
}`,
});
