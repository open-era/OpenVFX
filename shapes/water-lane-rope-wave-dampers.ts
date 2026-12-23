// Custom WGSL-portable shapes for water.lane-rope-wave-dampers:
// poolside anchor posts, row of spinning wave-damper discs, standing-wave tension hum filaments, and damped pool ripples.
import { defineShape } from '../core/define.ts';

/** A poolside steel anchor bollard with water collar, cap finial and inward-facing rope clip lug. */
export const laneAnchorPost = defineShape({
  name: 'lane-anchor-post',
  about: 'Poolside anchor bollard with water collar, domed cap and inward rope clip lug.',
  params: { side: -1, tension: 0.65, sheen: 1.0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float inwardX = -uv.x * p_side;
  float py = clamp(uv.y, -0.40, 0.40);
  float dShaft = length(vec2(inwardX, uv.y - py)) - 0.19;
  vec2 qCollar = vec2(inwardX / 0.52, (uv.y + 0.44) / 0.16);
  float dCollar = (length(qCollar) - 1.0) * 0.16;
  float lx = clamp(inwardX, 0.11, 0.40);
  float dLug = length(vec2(inwardX - lx, uv.y - 0.03)) - 0.105;
  float dCap = length(vec2(inwardX, uv.y - 0.47)) - 0.21;
  float dBody = min(min(dShaft, dCap), min(dCollar, dLug));

  float edgeFade = 1.0 - smoothstep(0.76, 0.94, length(uv));
  float a = fill(dBody) * edgeFade;
  float g = EDGE * (0.20 + 0.18 * p_tension) * clamp(p_sheen, 0.3, 1.6) * halo(max(dLug, 0.0), 0.18) * edgeFade;
  float cover = max(a, g);

  float isHardware = 1.0 - smoothstep(-0.02, 0.02, min(dCollar, dLug) - min(dShaft, dCap));
  float specStripe = (1.0 - smoothstep(0.0, 0.11, abs(inwardX - 0.055))) * smoothstep(-0.38, 0.46, uv.y);
  float capShine = smoothstep(0.32, 0.58, uv.y) * (1.0 - smoothstep(0.0, 0.19, abs(inwardX)));
  float hi = clamp((specStripe * 0.38 + capShine * 0.44) * clamp(p_sheen, 0.25, 1.7), 0.0, 0.80);

  vec3 base = mix(c0, c1, isHardware);
  base = mix(base, c2, hi);
  vec3 col = inked(base, dBody * 1.25);
  return vec4(mix(c1, col, clamp(a / max(cover, 0.0001), 0.0, 1.0)), cover);
}`,
});

/** Row of floating competition-pool wave-damper discs drawn in one O(1) pass per parity along the rope curve. */
export const laneDamperRow = defineShape({
  name: 'lane-damper-row',
  about: 'Row of spinning wave-damper float discs seated along a sagging, vibrating lane rope.',
  params: {
    count: 9.0, parity: 0.0, radius: 0.19, halfSpan: 1.5, sag: 0.25, surge: 1.0,
    modes: 2.0, cycles: 4.0, vibAmp: 0.04, turns: 1.0, sheen: 1.0, tension: 0.62, phase: 0.0, humPhase: 0.0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 pos = uv * SIZE;
  float n = max(p_count, 1.0);
  float p = p_parity;
  float maxK = floor((n - 1.0 - p) * 0.5);
  float onFlag = step(0.004, p_radius) * step(0.0, maxK);

  float sRaw = (pos.x / max(p_halfSpan, 0.001)) * 0.5 + 0.5;
  float k = clamp(floor((sRaw * (n + 1.0) - 1.0 - p) * 0.5 + 0.5), 0.0, max(maxK, 0.0));
  float idx = p + k * 2.0;
  float s = (idx + 1.0) / (n + 1.0);
  float cx = mix(-p_halfSpan, p_halfSpan, s);

  float env = 4.0 * s * (1.0 - s);
  float breathe = p_surge * (0.5 - 0.5 * cos(U * 6.2831853));
  float curSag = p_sag * (1.0 - 0.52 * breathe);
  float vib = p_vibAmp * sin((U * p_cycles + p_humPhase) * 6.2831853) * sin(s * 3.14159265 * max(p_modes, 1.0)) * env;
  float cy = -curSag * env + vib;

  float rad = max(p_radius, 0.001);
  vec2 local = (pos - vec2(cx, cy)) / rad;
  vec2 q = vec2(local.x * 1.15, local.y * 0.90);
  float r = length(q);

  float ang = atan(q.y, q.x) - (U * p_turns + p_phase + idx * 0.17) * 6.2831853;
  float vaneWave = cos(ang * 6.0);
  float inVane = smoothstep(0.24, 0.34, r) * (1.0 - smoothstep(0.84, 0.96, r));
  float vaneMask = smoothstep(-0.10, 0.34, vaneWave) * inVane;

  float rimBand = smoothstep(0.68, 0.88, r) * (1.0 - smoothstep(0.92, 1.02, r));
  float topArc = smoothstep(0.22, 0.85, local.y);
  float sheenAmt = clamp((rimBand * topArc * 0.65 + topArc * 0.16) * clamp(p_sheen, 0.2, 1.6), 0.0, 0.78);
  float hubFill = 1.0 - smoothstep(0.24, 0.34, r);

  vec3 body = mix(c0, c2, vaneMask * 0.76);
  body = mix(body, c1, max(sheenAmt, hubFill * 0.65));

  float uvScale = rad / max(SIZE.y, 0.001);
  float dUv = (r - 1.0) * uvScale;
  float edgeClip = (1.0 - smoothstep(0.82, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.96, abs(uv.y)));

  float a = fillw(dUv, max(uvScale * 1.4, 0.04)) * edgeClip * onFlag;
  float g = EDGE * (0.16 + 0.14 * p_tension) * clamp(p_sheen, 0.25, 1.5)
    * halo(max(dUv, 0.0), max(uvScale * 0.24, 0.02)) * edgeClip * onFlag;
  float cover = max(a, g);

  vec3 col = inked(body, (r - 1.0) * 0.20);
  return vec4(mix(c0, col, clamp(a / max(cover, 0.0001), 0.0, 1.0)), cover);
}`,
});

/** Acoustic standing-wave tension hum filaments oscillating clearly above and below the taut lane rope. */
export const laneTensionHum = defineShape({
  name: 'lane-tension-hum',
  about: 'Standing-wave acoustic tension hum lobes radiating symmetrically above and below a taut rope.',
  params: { modes: 2.0, cycles: 4.0, tension: 0.65, sagUv: 0.15, sheen: 1.0, width: 0.055, phase: 0.0, surge: 1.0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(uv.x * 0.5 + 0.5, 0.0, 1.0);
  float env = 4.0 * s * (1.0 - s);
  float breathe = p_surge * (0.5 - 0.5 * cos(U * 6.2831853));
  float curSagUv = p_sagUv * (1.0 - 0.52 * breathe);
  float yRope = curSagUv * (0.5 - env);

  float rawMode = abs(sin(s * 3.14159265 * max(p_modes, 1.0)));
  float modeEnv = pow(max(rawMode, 0.0), 0.85);
  float tPhase = (U * p_cycles + p_phase) * 6.2831853;
  float osc1 = 0.68 + 0.32 * abs(sin(tPhase));
  float osc2 = 0.65 + 0.35 * abs(cos(tPhase));
  float boost = 0.80 + 0.30 * breathe;

  float shapeEnv = pow(max(env, 0.0), 0.45);
  float amp1 = (0.26 + 0.24 * p_tension) * boost * osc1 * modeEnv * shapeEnv;
  float amp2 = (0.44 + 0.26 * p_tension) * boost * osc2 * modeEnv * pow(max(env, 0.0), 0.52);

  float dy = abs(uv.y - yRope);
  float w = max(p_width, 0.0);
  float onFlag = step(0.001, w);
  float minW = PIXEL > 0.0 ? max(w, PIXEL * 1.15) : w;
  float w1 = minW * (0.54 + 0.26 * p_tension) * (0.40 + 0.60 * modeEnv);
  float w2 = minW * (0.38 + 0.18 * p_tension) * (0.40 + 0.60 * modeEnv);

  float d1 = abs(dy - amp1) - w1 * 0.5;
  float d2 = abs(dy - amp2) - w2 * 0.5;

  float clipX = smoothstep(0.03, 0.11, s) * smoothstep(0.03, 0.11, 1.0 - s);
  float clipY = 1.0 - smoothstep(0.80, 0.95, abs(uv.y));
  float lobeGate = EDGE < 0.2 ? step(0.22, modeEnv * shapeEnv) : smoothstep(0.08, 0.28, modeEnv * shapeEnv);
  float mask = onFlag * clipX * clipY * lobeGate;

  float f1 = fillw(d1, max(w1 * 2.4, 0.065)) * mask;
  float f2 = fillw(d2, max(w2 * 2.4, 0.055)) * mask * (EDGE < 0.2 ? 1.0 : 0.72);
  float solid = max(f1, f2);

  float glowBand = EDGE * (0.28 + 0.22 * p_tension) * clamp(p_sheen, 0.3, 1.6)
    * halo(max(min(d1, d2), 0.0), minW * 2.2 + 0.035) * mask;
  float cover = clamp(max(solid, glowBand), 0.0, 1.0);

  vec3 innerCol = mix(c0, c1, clamp(modeEnv * 0.45 * clamp(p_sheen, 0.3, 1.5), 0.0, 0.75));
  vec3 outerCol = mix(c2, c0, 0.45);
  vec3 col = mix(outerCol, innerCol, clamp(f1 / max(solid, 0.0001), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/** Pool water surface wave bands approaching the lane rope and damping into calmer horizontal streaks. */
export const lanePoolDamp = defineShape({
  name: 'lane-pool-damp',
  about: 'Horizontal pool water wave bands that flatten out as they cross the wave-damper lane rope.',
  params: { flow: 1.0, sagUv: 0.18, sheen: 1.0, tension: 0.65, width: 0.072, phase: 0.0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(uv.x * 0.5 + 0.5, 0.0, 1.0);
  float env = 4.0 * s * (1.0 - s);
  float bend = -p_sagUv * 0.24 * env;
  float taper = smoothstep(0.02, 0.16, s) * smoothstep(0.02, 0.16, 1.0 - s);
  float w = max(p_width, 0.0);
  float onFlag = step(0.001, w);
  float minW = PIXEL > 0.0 ? max(w, PIXEL * 1.15) : w;

  float t = (U * p_flow + p_phase) * 6.2831853;
  float y0 = 0.54 + bend + 0.088 * sin(uv.x * 4.8 + t);
  float y1 = 0.16 + bend + 0.058 * sin(uv.x * 5.4 - t + 1.4);
  float y2 = -0.22 + bend + 0.028 * sin(uv.x * 4.2 + t + 2.8);
  float y3 = -0.58 + bend + 0.012 * sin(uv.x * 3.5 - t + 4.1);

  float bw0 = minW * 0.46 * taper;
  float bw1 = minW * 0.52 * taper;
  float bw2 = minW * 0.40 * taper;
  float bw3 = minW * 0.30 * taper;

  float d0 = abs(uv.y - y0) - bw0;
  float d1 = abs(uv.y - y1) - bw1;
  float d2 = abs(uv.y - y2) - bw2;
  float d3 = abs(uv.y - y3) - bw3;

  float clipY = 1.0 - smoothstep(0.80, 0.95, abs(uv.y));
  float mask = onFlag * clipY * (EDGE < 0.2 ? step(0.24, taper) : taper);

  float f0 = fillw(d0, max(bw0 * 2.2, 0.055)) * mask;
  float f1 = fillw(d1, max(bw1 * 2.2, 0.065)) * mask;
  float f2 = fillw(d2, max(bw2 * 2.2, 0.055)) * mask;
  float f3 = fillw(d3, max(bw3 * 2.2, 0.048)) * mask;

  float upper = max(f0, f1);
  float lower = max(f2, f3);
  float solid = max(upper, lower);
  float dMin = min(min(d0, d1), min(d2, d3));

  float glint = pow(0.5 + 0.5 * cos(uv.x * 7.2 + t * 2.0), 3.0) * clamp(p_sheen * 0.45, 0.12, 0.72);
  float haloAmt = EDGE * (0.22 + 0.18 * p_sheen) * halo(max(dMin, 0.0), minW * 1.8 + 0.045) * mask;
  float cover = clamp(max(solid, haloAmt), 0.0, 1.0);

  vec3 base = mix(c0, c1, clamp(upper / max(solid, 0.0001), 0.0, 1.0));
  vec3 col = mix(base, c2, glint * (0.50 + 0.32 * p_tension));
  return vec4(col, cover);
}`,
});
