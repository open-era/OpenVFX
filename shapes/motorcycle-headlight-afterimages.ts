import { defineShape } from '../core/define.ts';

/**
 * Side profile of a sport motorcycle and rider facing +x, in bike-local units scaled by `radius`:
 * one round headlamp at the nose, optional forward beam cone, and an outline-only echo mode.
 * Quad local coordinate l = uv.x * SIZE.x + cx, uv.y * SIZE.x + cy (world units from the bike origin).
 */
export const headlightBike = defineShape({
  name: 'headlight-bike',
  about: 'Motorcycle and crouched rider in side view with one round headlamp, an optional beam and an outline ghost mode.',
  params: { radius: 1, beam: 0, spread: 0.55, pitch: 0.085, cx: 0, cy: 0.13, spin: 0, lamp: 1, hollow: 0 },
  glsl: `float capsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0)) - r;
}
float rbox(vec2 p, vec2 c, vec2 h, float r) {
  vec2 d = abs(p - c) - h + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float inv = 1.0 / max(SIZE.x, 0.001);
  vec2 l = uv * SIZE.x + vec2(p_cx, p_cy);
  float R = max(p_radius, 0.02);
  vec2 b = l / R;
  vec2 rw = b - vec2(-0.50, -0.34);
  vec2 fw = b - vec2(0.52, -0.34);
  float rr = length(rw);
  float fr = length(fw);
  float tyreR = abs(rr - 0.235) - 0.055;
  float tyreF = abs(fr - 0.235) - 0.055;
  float tyre = min(tyreR, tyreF);
  float wheelRim = min(abs(rr - 0.155) - 0.015, abs(fr - 0.155) - 0.015);
  float hub = min(rr, fr) - 0.05;
  float spokes = min(abs(sin(2.5 * (atan(rw.y, rw.x + 1e-4) - p_spin))) * rr,
                     abs(sin(2.5 * (atan(fw.y, fw.x + 1e-4) - p_spin))) * fr) - 0.012;
  spokes = max(spokes, min(rr - 0.165, fr - 0.165));
  float body = capsule(b, vec2(-0.26, 0.15), vec2(0.14, 0.24), 0.125);
  body = min(body, capsule(b, vec2(-0.56, 0.15), vec2(-0.28, 0.20), 0.07));
  body = min(body, capsule(b, vec2(-0.62, 0.17), vec2(-0.83, 0.27), 0.05));
  body = min(body, rbox(b, vec2(-0.10, -0.07), vec2(0.20, 0.13), 0.055));
  body = min(body, capsule(b, vec2(-0.16, -0.17), vec2(-0.60, -0.13), 0.042));
  body = min(body, capsule(b, vec2(-0.60, -0.13), vec2(-0.85, -0.09), 0.058));
  body = min(body, capsule(b, vec2(0.22, 0.25), vec2(0.52, -0.62), 0.04));
  body = min(body, capsule(b, vec2(0.18, 0.27), vec2(0.48, 0.20), 0.105));
  body = min(body, capsule(b, vec2(0.12, 0.45), vec2(0.36, 0.49), 0.032));
  body = min(body, capsule(b, vec2(0.22, 0.45), vec2(0.26, 0.27), 0.036));
  float rider = capsule(b, vec2(-0.30, 0.34), vec2(0.16, 0.70), 0.15);
  rider = min(rider, length(b - vec2(0.30, 0.74)) - 0.145);
  rider = min(rider, capsule(b, vec2(0.20, 0.62), vec2(0.38, 0.49), 0.058));
  rider = min(rider, capsule(b, vec2(-0.34, 0.24), vec2(0.02, 0.02), 0.088));
  rider = min(rider, capsule(b, vec2(0.02, 0.02), vec2(-0.04, -0.22), 0.07));
  rider = min(rider, capsule(b, vec2(-0.04, -0.22), vec2(0.07, -0.25), 0.06));
  vec2 lp = b - vec2(0.555, 0.19);
  float lens = length(lp) - 0.085;
  float bezel = abs(length(lp) - 0.10) - 0.018;
  float visor = length((b - vec2(0.345, 0.755)) / vec2(0.085, 0.055)) - 1.0;
  visor *= 0.055;
  float dB = min(min(body, rider), min(tyre, hub));
  float du = dB * R * inv;
  float wheelMetal = min(wheelRim, spokes);
  float tyreMask = fillw(tyre * R * inv, 0.18);
  float riderMask = fillw(rider * R * inv, 0.25);
  float visorMask = fillw(visor * R * inv, 0.18);
  float lampMask = fillw(lens * R * inv, 0.22);
  float metalMask = fillw(wheelMetal * R * inv, 0.12);
  float hubMask = fillw(hub * R * inv, 0.10);
  float bezelMask = fillw(bezel * R * inv, 0.12);
  float cov = fillw(du, 0.25);
  float lampL = clamp(p_lamp, 0.0, 1.0);
  float soft = step(0.2, EDGE);
  float rimBand = max(dB, -dB - 0.07);
  float open = min(rimBand, min(wheelRim, min(bezel, visor)));
  open = min(open, lens);
  float mask = fillw(open * R * inv, 0.18);
  float grad = clamp(0.34 + 0.42 * (b.y + 0.64) / 1.53 - 0.22 * b.x, 0.0, 1.0);
  vec3 paint = mix(c1, c0, grad);
  vec3 gear = mix(c1, c2, 0.78);
  gear = mix(gear, c0, clamp(0.15 + 0.45 * (b.y - 0.35), 0.0, 0.55));
  paint = mix(paint, gear, riderMask);
  paint = mix(paint, mix(c1, c0, 0.12) * 0.56, tyreMask);
  paint = mix(paint, mix(c2, c0, 0.25), max(metalMask * 0.9, hubMask * 0.85));
  paint = mix(paint, mix(c2, c1, 0.35), visorMask * 0.9);
  paint = mix(paint, c0, bezelMask * 0.85);
  paint = mix(paint, mix(c2, c0, 0.35 + 0.65 * lampL), lampMask);
  paint = inked(paint, du);
  vec3 ghost = mix(c1, c0, clamp(0.44 + 0.46 * mask, 0.0, 1.0));
  ghost = mix(ghost, c2, visorMask * 0.55);
  ghost = mix(ghost, c0, clamp(mask * 0.35 + lampMask * 0.55, 0.0, 1.0));
  float bloomD = max(length(lp) * R - 0.07 * R, 0.0);
  float bloom = soft > 0.5 ? lampL * halo(bloomD, 0.26 * R) : 0.0;
  vec3 colBike;
  float aBike;
  if (p_hollow > 0.5) {
    float inside = soft > 0.5 ? mix(0.16, 1.0, mask) : mask;
    colBike = mix(ghost, mix(c2, c0, 0.72), clamp(bloom * 0.8, 0.0, 1.0));
    aBike = clamp(cov * inside + bloom * 0.75, 0.0, 1.0);
  } else {
    colBike = mix(paint, mix(c2, c0, 0.72), clamp(bloom * 0.8, 0.0, 1.0));
    aBike = clamp(cov + bloom * 0.8 * (1.0 - cov), 0.0, 1.0);
  }
  vec2 lampW = vec2(0.555, 0.19) * R;
  vec2 q = rot2(p_pitch) * (l - lampW);
  float beamCov = 0.0;
  vec3 beamCol = c1;
  if (p_beam > 0.01) {
    float len = max(p_beam, 0.02);
    float t = clamp(q.x / len, 0.0, 1.0);
    float hw = p_spread * 0.5 * len * (0.04 + 0.96 * smoothstep(0.0, 0.70, t)) + 0.02 * R;
    float dBeam = max(abs(q.y) - hw, q.x - len * 0.97);
    dBeam = max(dBeam, -q.x - 0.01 * R);
    float dbu = dBeam * inv;
    float centre = exp(-abs(q.y) / max(0.028 * R, hw * 0.34));
    beamCol = mix(c1, c0, clamp(centre * 1.25 + 0.18, 0.0, 1.0));
    beamCol = mix(beamCol, c2, smoothstep(0.45, 1.0, abs(q.y) / max(hw, 0.03)) * 0.55);
    if (soft > 0.5) {
      float along = smoothstep(0.0, 0.05, q.x / len) * (1.0 - smoothstep(0.68, 0.97, q.x / len));
      float rays = 0.88 + 0.12 * cos(atan(q.y, q.x / len + 0.1) * 12.0 + PLAY * 6.28);
      beamCov = fillw(dbu, 0.45) * along * (0.4 + 0.6 * centre) * rays * (0.12 + 0.88 * lampL);
    } else {
      beamCov = fillw(dbu, 0.4) * step(0.012 * R, q.x);
    }
  }
  float aOut = aBike + beamCov * (1.0 - aBike);
  vec3 premul = colBike * aBike * (1.0 - beamCov) + beamCol * beamCov;
  vec3 colOut = aOut > 0.002 ? premul / aOut : colBike;
  return vec4(colOut, clamp(aOut, 0.0, 1.0));
}`,
});

/** One forward headlamp cone: hot along the axis, feathered at the far end and rounded at the tip. */
export const headlightBeam = defineShape({
  name: 'headlight-beam',
  about: 'A forward headlamp beam cone with a hot axis, a bright fan and a soft tapered tip.',
  params: { reach: 1, spread: 0.55, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = (uv.x + 1.0) * 0.5;
  float endX = clamp(p_reach, 0.05, 1.0) * 0.92;
  float len = max(endX, 0.02);
  float taper = 1.0 - smoothstep(0.74 * len, endX, x);
  float hw = p_spread * 0.92 * smoothstep(0.0, 0.70, x / len) * (0.06 + 0.94 * taper) + 0.015;
  float side = abs(uv.y) - hw;
  float d = max(max(side, x - endX), -x * 2.0 - 0.01);
  float centre = exp(-abs(uv.y) / max(0.022, hw * 0.36));
  vec3 col = mix(c1, c0, clamp(centre * 1.05 + 0.12, 0.0, 1.0));
  col = mix(col, c2, smoothstep(0.45, 1.0, abs(uv.y) / max(hw, 0.03)) * 0.55);
  if (EDGE > 0.2) {
    float along = smoothstep(0.0, 0.05, x) * (1.0 - smoothstep(0.72 * endX, endX, x));
    float rays = 0.82 + 0.18 * cos(atan(uv.y, x + 0.04) * 13.0 + PLAY * 6.28);
    float a = fillw(d, 0.5) * along * (0.30 + 0.70 * centre) * rays * p_power;
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  col = mix(c1, col, clamp(p_power, 0.0, 1.0));
  return vec4(col, fillw(d, 0.45) * step(0.015, x) * step(0.06, p_power));
}`,
});

/** An anamorphic round headlamp flare: hot core, horizontal streak, faint cross spikes. */
export const headlampGlare = defineShape({
  name: 'headlamp-glare',
  about: 'A bright headlamp flare with a hot core, a horizontal streak and soft star spikes.',
  params: { flare: 0.62, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float win = 1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y)));
  float lit = clamp(p_power, 0.0, 1.0);
  if (EDGE <= 0.2) {
    float coreD = r - 0.30;
    float bar = max(abs(uv.y) - 0.085, abs(uv.x) - (0.32 + 0.50 * p_flare));
    float d = min(coreD, bar);
    vec3 col = mix(c1, c0, fillw(coreD, 0.25));
    col = mix(col, c2, fillw(bar, 0.2) * (1.0 - fillw(coreD, 0.25)) * 0.6);
    col = mix(c1, col, clamp(lit * 1.25, 0.0, 1.0));
    return vec4(col, fillw(d, 0.3) * step(0.05, lit));
  }
  float core = exp(-r * r * 13.0);
  float haloA = halo(r, 0.85) * 0.55;
  float streakX = exp(-abs(uv.y) * 16.0) * exp(-abs(uv.x) / max(0.08, 0.30 + 0.55 * p_flare));
  float spikeY = exp(-abs(uv.x) * 20.0) * exp(-abs(uv.y) * 5.5) * 0.32;
  float diag = (exp(-abs(uv.x - uv.y) * 15.0) + exp(-abs(uv.x + uv.y) * 15.0)) * exp(-r * 4.6) * 0.24;
  float a = clamp((core * 1.35 + haloA + streakX * 0.85 + spikeY + diag) * win * lit, 0.0, 1.0);
  vec3 col = mix(c1, c2, clamp(streakX * 0.8 + 0.15, 0.0, 1.0));
  col = mix(col, c0, clamp(core * 1.25, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** A pool of headlamp light spilled on the road, hotter toward the front of the quad. */
export const roadSpill = defineShape({
  name: 'road-spill',
  about: 'A flat pool of light spilled on the ground, with a hot patch toward the front and a feathered rim.',
  params: { hot: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(vec2(uv.x * 1.04, uv.y * 1.08));
  float outerD = r - 0.80;
  vec2 hc = vec2(0.14, 0.0);
  float hotD = length((uv - hc) * vec2(1.15, 2.3)) - 0.52;
  float h = clamp(p_hot, 0.0, 1.0);
  if (EDGE <= 0.2) {
    float body = fillw(outerD, 0.5);
    float hotMask = fillw(hotD, 0.35) * (0.45 + 0.55 * h);
    vec3 col = mix(c1, c0, hotMask);
    col = mix(col, c2, smoothstep(-0.6, 0.8, uv.x) * 0.28);
    return vec4(col, body);
  }
  float base = fillw(outerD, 0.9);
  float glow = halo(max(outerD, 0.0), 0.22) * 0.45;
  float hot = exp(-dot(uv - hc, uv - hc) * 4.8) * (0.35 + 0.65 * h);
  float grain = 0.86 + 0.14 * vnoise(vec2(uv.x * 11.0, uv.y * 3.5) + PLAY * 9.0);
  vec3 col = mix(c2, c1, clamp(hot * 1.15 + 0.25, 0.0, 1.0));
  col = mix(col, c0, clamp(hot * 1.35 - 0.42, 0.0, 1.0));
  float a = clamp(base * (0.42 + 0.58 * hot) * grain + glow * 0.4, 0.0, 1.0);
  return vec4(col, a);
}`,
});
