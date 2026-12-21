import { defineShape } from '../core/define.ts';

/** A golden bicycle bell on a handlebar clamp: struck dome, top bolt, rolled rim and a flicked thumb lever. */
export const goldenBikeBell = defineShape({
  name: 'golden-bike-bell',
  about: 'A golden bicycle bell on a handlebar clamp: struck dome with rolled rim, top bolt and a flicked thumb lever.',
  params: { lever: 0, vib: 0, ring: 1.5 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  // The struck dome quivers sideways after the lever taps it.
  float shiver = p_vib * 0.032 * sin(T * 78.0);
  vec2 du = uv - vec2(shiver, 0.0);

  // Shallow dome, rolled rim bar and top bolt.
  float dome = length(vec2(du.x, max(du.y - 0.10, 0.0) * 1.18)) - 0.55;
  dome = max(dome, -(du.y + 0.24));
  float lip = length(vec2(abs(du.x) - 0.55, du.y + 0.225)) - 0.066;
  float rimBar = max(abs(du.y + 0.225) - 0.050, abs(du.x) - 0.60) - 0.010;
  float stem = max(abs(du.x) - 0.048, abs(du.y - 0.64) - 0.050);
  float nut = length(du - vec2(0.0, 0.705)) - 0.088;
  float dBell = min(min(dome, min(lip, rimBar)), min(stem, nut));

  // Handlebar bracket, clamp band and tube.
  float bt = clamp((-uv.y - 0.24) / 0.30, 0.0, 1.0);
  float bhw = 0.17 + 0.09 * bt;
  float bracket = max(abs(uv.x) - bhw, abs(uv.y + 0.40) - 0.165);
  float band = max(abs(uv.x) - 0.235, abs(uv.y + 0.63) - 0.085) - 0.020;
  float bar = length(vec2(max(abs(uv.x) - 0.66, 0.0), uv.y + 0.64)) - 0.105;
  float dBar = min(min(bracket, band), bar);

  // Thumb lever swinging up around its bolt to strike the rim.
  vec2 lp = rot2(p_lever) * (uv - vec2(0.24, -0.40));
  float arm = segDist(lp, vec2(0.0, 0.0), vec2(0.33, 0.03)) - 0.070;
  float pad = length(vec2((lp.x - 0.40) / 1.18, lp.y - 0.095)) - 0.110;
  float dLever = min(arm, pad);
  float bolt = length(uv - vec2(0.24, -0.40)) - 0.064;

  float d = min(min(dBell, dBar), min(dLever, bolt));

  // Golden metal: highlight on the upper left, shade on the right, rim glint and a surface groove.
  float nx = du.x / 0.55;
  float shine = 1.0 - smoothstep(0.045, 0.235, abs(nx + 0.40 + 0.62 * max(du.y - 0.12, 0.0)));
  float shade = smoothstep(0.02, 0.66, nx) * (1.0 - smoothstep(0.72, 0.97, nx));
  float groove = 1.0 - smoothstep(0.011, 0.022, abs(du.y - 0.015 + 0.035 * nx * nx));
  vec3 metal = mix(c0, c1 * 0.42, 0.76 * max(shade, groove));
  metal *= 0.80 + 0.20 * smoothstep(-0.22, 0.22, du.y);
  metal = mix(metal, c2, 0.74 * shine * smoothstep(-0.24, -0.05, du.y));
  metal = mix(metal, c2, 0.68 * (1.0 - smoothstep(0.006, 0.046, abs(du.y + 0.225))));
  metal = mix(metal, c1 * 0.52, 0.70 * fillw(nut, 0.30));
  metal = mix(metal, c2, 0.60 * fillw(length(du - vec2(-0.028, 0.735)) - 0.030, 0.18));

  // Strike ripple spreading over the dome from the rim contact point.
  float ringOn = 1.0 - smoothstep(0.0, 1.0, clamp(p_ring, 0.0, 1.5));
  float waveR = 0.06 + clamp(p_ring, 0.0, 1.0) * 1.02;
  float ripple = (1.0 - smoothstep(0.0, 0.085, abs(length(uv - vec2(0.50, -0.17)) - waveR))) * ringOn;
  metal = mix(metal, c2, 0.72 * ripple * fillw(dome, 0.45));

  vec3 leverCol = mix(c1 * 0.64, c0, 0.62 + 0.28 * smoothstep(0.0, 0.10, lp.y));
  leverCol = mix(leverCol, c2, 0.58 * (1.0 - smoothstep(0.010, 0.036, abs(lp.y - 0.085 - 0.08 * lp.x))));
  float grip = length(vec2((lp.x - 0.42) / 0.60, (lp.y - 0.098) / 0.40)) - 0.055;
  leverCol = mix(leverCol, c1 * 0.46, 0.75 * fillw(grip, 0.22));
  vec3 barCol = mix(c1 * 0.58, c0, 0.35);
  barCol = mix(barCol, c2, 0.45 * (1.0 - smoothstep(0.012, 0.045, abs(uv.y + 0.675))));

  vec3 rgb = metal;
  rgb = mix(rgb, barCol, fillw(dBar, 0.45));
  rgb = mix(rgb, leverCol, fillw(dLever, 0.35));
  rgb = mix(rgb, c1 * 0.50, fillw(bolt, 0.22));
  return vec4(inked(rgb, d), fillw(d, 0.55));
}`,
});

/** An expanding golden sound front with a bright leading rim and thin trailing echoes. */
export const bellWave = defineShape({
  name: 'bell-wave',
  about: 'An expanding golden sound front with a bright leading rim and thin trailing ripples.',
  params: { radius: 0.8, width: 0.1, echoes: 2, lobes: 0.05, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + SEED * 6.2831853;
  float scallop = 1.0 + p_lobes * cos(ang * 6.0);
  float rr = r / max(scallop, 0.55);
  float w = max(p_width, 0.001);
  float flatMode = step(0.5, p_flat);
  float front = rr - p_radius;
  float dFront = abs(front) - w * 0.5;
  float edgeT = clamp(front / w + 0.5, 0.0, 1.0);
  vec3 frontCol = mix(c0, c2, smoothstep(0.62, 1.0, edgeT));
  frontCol = mix(frontCol, c0, flatMode);

  // Thin echoes trailing inside the leading front.
  float dEcho = 10.0;
  float echoW = w * 0.46;
  vec3 echoTint = c1;
  for (int i = 1; i <= 3; i++) {
    float k = float(i);
    float on = step(k, p_echoes + 0.01);
    float rrk = p_radius - k * max(w * 2.1, 0.07);
    float hw = w * (0.46 - 0.05 * k);
    float dk = abs(rr - rrk) - hw;
    dk = mix(10.0, dk, on * step(0.10, rrk));
    if (dk < dEcho) {
      dEcho = dk;
      echoW = hw;
      echoTint = mix(c2, c1, step(1.5, k) * (1.0 - step(2.5, k)));
    }
  }

  float aFront = fillw(dFront, max(w * 1.6, 0.10));
  float aEcho = fillw(dEcho, max(echoW * 2.2, 0.08));
  vec3 echoCol = mix(c1, c0, 0.22);
  echoCol = mix(echoCol, echoTint, flatMode);
  vec3 col = mix(echoCol, frontCol, fillw(dFront, max(w * 1.8, 0.10)));
  float bloom = EDGE * 0.42 * halo(max(dFront, 0.0), w * 1.9 + 0.02);
  float inkD = min(dFront, dEcho) * max(1.0, 0.14 / max(min(w, echoW), 0.001));
  return vec4(inked(col, inkD), max(max(aFront, aEcho), bloom));
}`,
});
