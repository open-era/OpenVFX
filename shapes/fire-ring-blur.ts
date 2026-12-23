// Shapes for fire.ring-blur: a blazing hoop that defocuses the scene visible behind it.
// The ring stands upright on the floor with its centre `radius` units above the effect origin; the
// blur window is centred on that same point so the sharp flames frame a softly out-of-focus opening.
import { defineShape } from '../core/define.ts';

/**
 * Scene warp: defocuses whatever is behind the ring of fire. Sixteen symmetric taps spread along a swirl that
 * turns with radius, angle, position and time, so the opening floods with soft out-of-focus movement while the
 * rim stays sharp. Sizes are effect units measured from the effect origin; `cy` is the hoop centre.
 */
export const ringBlur = defineShape({
  name: 'ring-blur',
  about: 'Swirling out-of-focus blur of the scene behind a ring of fire; the rim area stays sharp.',
  params: { cx: 0, cy: 1.15, radius: 1.15, feather: 0.18, strength: 0.5, ripple: 0.5, phase: 0 },
  warp: true, taps: 16, symmetric: true,
  glsl: `vec2 warp(vec2 uv) {
  float open = smoothstep(0.0, 0.5, T);
  if (open <= 0.001) return vec2(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001) - vec2(p_cx, p_cy);
  float R = max(p_radius, 0.05);
  float r = length(q) / R;
  float edge = 1.0 + max(p_feather, 0.01) / R;
  float mask = (1.0 - smoothstep(0.8, edge, r)) * open;
  if (mask <= 0.001) return vec2(0.0);
  float ang = atan(q.y, q.x);
  float cyc = 3.14159265 * T;
  // Frosted direction field: eddies of tap directions make the opening read as blur, not a pinwheel.
  vec2 nq = q / R * 2.6 + vec2(p_phase * 17.0, -T * 0.22);
  float turn = 6.2831853 * (0.72 * vnoise(nq) + 0.28 * vnoise(nq * 2.3 + vec2(4.1, 1.7))) + 0.35 * cyc + ang * 0.35;
  float breathe = 1.0 + 0.14 * p_ripple * sin(cyc * 2.0 + r * 4.5 - p_phase * 6.2831853);
  vec2 dir = vec2(cos(turn), sin(turn));
  return dir * (p_strength * mask * breathe) * UNIT * 0.5;
}`,
});

/**
 * Fallback for hosts without a scene image: a frosted defocus window stood where the real blur would be.
 * Soft themes draw a translucent wash with drifting cloud, rising heat bands and out-of-focus bokeh orbs;
 * flat themes draw a solid shaded pane with solid heat waves and inked bokeh circles.
 */
export const blurVeil = defineShape({
  name: 'blur-veil',
  about: 'A frosted defocused window: drifting haze, rising heat waves and soft out-of-focus bokeh orbs.',
  params: { window: 0.4545, feather: 0.13, strength: 1, ripple: 0.5, phase: 0, gate: 1, drift: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float w = 3.14159265 * T * p_drift;
  float gate = clamp(p_gate, 0.0, 1.0) * smoothstep(0.0, 0.5, T);
  if (gate <= 0.002) return vec4(0.0);
  float R = max(p_window, 0.05);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float hard = step(0.5, PIXEL);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float str = clamp(p_strength, 0.0, 1.5);

  // ---- Soft themes: frosted wash, drifting cloud, rising heat bands and out-of-focus bokeh orbs.
  float rn = r / R;
  float edge = 1.0 + max(p_feather, 0.01) / R;
  float mask = 1.0 - smoothstep(0.78, edge, rn);
  float cloud = 0.6 * vnoise(uv * 3.1 + vec2(p_phase * 13.0, -T * p_drift * 0.34)) + 0.4 * vnoise(uv * 6.4 + vec2(3.7, -T * p_drift * 0.52));
  float waves = sin(rn * 13.0 - w * 2.0 + 1.15 * sin(ang * 3.0 + w + p_phase * 6.2831853));
  float rip = smoothstep(0.4, 0.95, waves) * clamp(p_ripple, 0.0, 1.0);
  float orb = 0.0;
  float orbCore = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float a0 = fi * 1.2566 + p_phase * 6.2831853 + 0.28 * sin(w + fi * 1.7);
    float rr = 0.26 + 0.36 * fract(fi * 0.618 + p_phase);
    vec2 oc = vec2(cos(a0), sin(a0)) * rr * vec2(1.0, 0.86) * R;
    float orad = (0.11 + 0.09 * fract(fi * 0.37 + p_phase * 2.3)) * R;
    float dd = length(uv - oc);
    float dO = (dd - orad) / R;
    float softO = exp(-max(dO, 0.0) * 9.0) * (0.45 + 0.55 * (1.0 - smoothstep(-0.07, 0.05, dO)));
    float rimO = exp(-pow(abs((dd - orad) / (0.024 * R)), 2.0)) * 0.5;
    orb = max(orb, softO * 0.7 + rimO);
    orbCore = max(orbCore, softO * (0.55 + 0.45 * fract(fi * 0.71 + p_phase)));
  }
  float softA = mask * gate * clamp(0.12 + 0.2 * str + 0.14 * cloud + rip * 0.34 + orb * (0.28 + 0.18 * str), 0.0, 0.68);
  vec3 softCol = mix(c0, c1, clamp(0.3 + 0.5 * cloud, 0.0, 1.0));
  softCol = mix(softCol, c2, clamp(rip * 0.7 + orbCore * 0.55, 0.0, 1.0));
  softCol = mix(softCol, c0, clamp(orb * 0.45, 0.0, 1.0));

  // ---- Flat themes: a solid frosted pane: shaded disc, glass crescent, heat stroke and inked bokeh orbs.
  float scl = max(gate, 0.02);
  float Rs = R * scl;
  float df = r - Rs * 0.92;
  float mWin = fillw(df, 0.25);
  vec3 flatCol = inked(c0, df * max(1.0, 0.16 / max(Rs, 0.05)));
  // A single wavy heat stroke across the lower pane (heat 0 leaves none).
  float un = uv.x / max(Rs, 0.05);
  float env = max(0.0, 1.0 - un * un);
  float wavY = uv.y / max(Rs, 0.05) - 0.2 + 0.32 * sin(un * 3.2 + w * 2.0 + p_phase * 6.2831853) * env;
  float dW = abs(wavY) - 0.09 * env * (0.6 + 0.4 * clamp(p_ripple, 0.0, 1.0)) - 0.002;
  flatCol = mix(flatCol, c1, fillw(dW * Rs, 0.14) * mWin * step(0.01, p_ripple) * smoothstep(0.06, 0.25, env));
  // Crescent glass gleam on the upper left of the pane.
  vec2 hq = uv - vec2(-0.16, 0.14) * Rs;
  float hd = abs(length(hq) - 0.56 * Rs) - 0.055 * Rs;
  float hang = atan(hq.y, hq.x);
  float hm = smoothstep(1.7, 2.15, hang) * (1.0 - smoothstep(3.25, 3.8, hang));
  flatCol = mix(flatCol, c1, fillw(hd, 0.14) * hm * mWin * 0.95);
  // Three asymmetric out-of-focus bokeh orbs: big accent, medium bright, small accent.
  float mut = 0.4 + 0.6 * clamp(p_ripple, 0.0, 1.0);
  float wobA = 0.03 * Rs * sin(w + p_phase * 6.2831853) * mut;
  float dA = length(uv - vec2(0.34, -0.26) * Rs - vec2(wobA, 0.0)) - 0.3 * Rs;
  flatCol = mix(flatCol, inked(c2, dA * 2.6), fillw(dA, 0.12) * mWin);
  float wobB = 0.03 * Rs * sin(w + 2.1 + p_phase * 6.2831853) * mut;
  float dB = length(uv - vec2(-0.36, -0.1) * Rs - vec2(0.0, wobB)) - 0.22 * Rs;
  flatCol = mix(flatCol, inked(c1, dB * 2.6), fillw(dB, 0.12) * mWin);
  float wobC = 0.03 * Rs * sin(w + 4.2 + p_phase * 6.2831853) * mut;
  float dC = length(uv - vec2(0.16, 0.42) * Rs - vec2(wobC, 0.0)) - 0.16 * Rs;
  flatCol = mix(flatCol, inked(c2, dC * 2.6), fillw(dC, 0.12) * mWin);

  float celMix = clamp(cel, 0.0, 1.0);
  float a = mix(softA, mWin, celMix);
  if (a <= 0.003) return vec4(0.0);
  return vec4(mix(softCol, flatCol, celMix), a);
}`,
});

/**
 * The ring of fire itself: a blazing hoop with tall flame tongues licking upward and outward, a white-hot inner
 * rim and cooler wisps at the tips. It opens by swelling from a small ember ring; `gate` scales it shut.
 */
export const ringFlames = defineShape({
  name: 'ring-flames',
  about: 'A blazing ring of fire with licking flame tongues, a white-hot inner rim and cooler outer wisps.',
  params: { ring: 0.4545, thick: 0.0682, tongues: 12, flicker: 0.55, phase: 0, gate: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float w = 3.14159265 * T;
  float open = smoothstep(0.0, 0.5, T) * clamp(p_gate, 0.0, 1.0);
  if (open <= 0.001) return vec4(0.0);
  float shrink = 0.55 + 0.45 * open;
  float R = p_ring * shrink;
  float th = p_thick * shrink;
  // One broad pointed tongue per angular cell, tallest in the middle, each with its own height and flicker.
  float n = max(1.0, floor(p_tongues + 0.5));
  // Tongues sway and lean a little as they rise from the band.
  float lean = ang + 0.16 * (r / max(R, 0.05) - 1.0) * sin(ang * 2.0 + w * 2.0 + p_phase * 6.2831853);
  float cc = (lean / 6.2831853 + 0.5) * n;
  float cell0 = floor(cc);
  float rndO = hash21(vec2(mod(cell0, n) + 11.1, fract(p_phase) * 19.0 + 5.0));
  float cc2 = cc + (rndO - 0.5) * 0.32;
  float cell = floor(cc2);
  float f = fract(cc2);
  float rnd = hash21(vec2(mod(cell, n), fract(p_phase) * 53.0));
  float rnd2 = hash21(vec2(mod(cell, n) + 7.3, fract(p_phase) * 31.0 + 3.0));
  float peak = pow(max(0.0, 1.0 - abs(f - 0.5) * 2.0), mix(0.85, 1.9, rnd));
  float lick = 0.5 + 0.5 * sin(w * (1.0 + floor(rnd * 2.0)) + rnd * 6.2831853 + f * 1.8 + ang * 0.5);
  float sway = 0.35 * sin(w * 2.0 + ang * 3.0 + rnd * 4.0) + 0.15 * rnd2;
  float up = 0.06 + 0.94 * smoothstep(-0.65, 0.8, uv.y / max(r, 0.0001) + 0.2 * sin(ang * 2.0 + w + p_phase * 6.2831853));
  float tongue = peak * (0.35 + 0.65 * lick) * up * (0.3 + 0.7 * rnd2);
  // Outer and inner edges of the flame band; tips stay inside the quad.
  float reach = th * (1.0 + p_flicker * 2.71 * tongue * (1.0 + 0.35 * sin(ang * 19.0 + w * 2.0 + sway * 5.0)));
  float outer = min(R + max(reach, th * 0.85), 0.76);
  float inner = R - th * (0.78 + 0.22 * sin(ang * 4.0 + w * 2.0 + rnd * 5.0));
  float d = max(r - outer, inner - r);
  float edge = fillw(d, 0.2);
  float span = max(outer - inner, 0.001);
  float h = clamp((r - inner) / span, 0.0, 1.0);
  // Heat: white-hot inner edge, main-colour body, cooler wisps at the tips.
  vec3 col = mix(c0, c1, smoothstep(0.04, 0.34, h));
  col = mix(col, c2, smoothstep(0.5, 0.95, h) * (0.55 + 0.45 * tongue));
  // Bright inner rim line and darker creases between tongues.
  float rimD = r - inner - 0.16 * span - 0.018 * sin(ang * 9.0 - w * 2.0 + rnd * 4.0);
  float rimA = fillw(abs(rimD) - th * 0.2, 0.2);
  col = mix(col, c0, rimA * 0.8);
  float crease = 1.0 - smoothstep(0.0, 0.07, min(f, 1.0 - f));
  col = mix(col, c2, crease * 0.32 * smoothstep(0.35, 0.95, h));
  // Ink outline kept to a sliver of the band so thin tongues stay coloured in flat themes.
  float inkD = d * max(1.0, 0.16 / max(outer - inner, 0.02));
  vec3 lit = inked(col, inkD);
  float glowA = EDGE * 0.42 * halo(max(d, 0.0), th * 2.0 + 0.04) * open;
  float a = max(edge, glowA);
  if (a <= 0.003) return vec4(0.0);
  return vec4(mix(col, lit, clamp(edge / max(a, 0.001), 0.0, 1.0)), a);
}`,
});

/**
 * A smouldering bed of coals on the floor under the hoop: a ragged charred patch with glowing coals breathing
 * hottest at its centre and a soft heat halo around it.
 */
export const emberBed = defineShape({
  name: 'ember-bed',
  about: 'A ragged bed of smouldering coals on the floor: charred patch, glowing coals and a soft heat halo.',
  params: { ring: 0.7, width: 0.2, phase: 0, gate: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float open = smoothstep(0.0, 0.55, T) * clamp(p_gate, 0.0, 1.0);
  if (open <= 0.001) return vec4(0.0);
  float w = 3.14159265 * T;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rag = 0.06 * sin(ang * 5.0 + p_phase * 6.2831853) + 0.04 * sin(ang * 9.0 - w + p_phase * 3.7)
    + 0.03 * sin(ang * 13.0 + w * 2.0 + p_phase * 9.0);
  float rad = max((p_ring + p_width * 0.45 + rag) * open, 0.001);
  float dPatch = r - rad;
  float patchA = fillw(dPatch, 0.35);
  float core = 1.0 - smoothstep(0.1, 0.95, r / rad);
  float coal = 0.5 + 0.5 * sin(ang * 17.0 + sin(ang * 5.0 + w) * 1.5 + p_phase * 11.0 + r * 14.0 / max(rad, 0.05));
  float hot = smoothstep(0.45, 0.92, coal) * (0.5 + 0.5 * core) * (0.72 + 0.28 * sin(w * 2.0 + ang * 4.0 + p_phase * 4.0));
  vec3 col = mix(c2, c0, smoothstep(0.1, 0.55, core + 0.3 * hot));
  col = mix(col, c1, smoothstep(0.5, 0.98, hot * core) * 0.9);
  float inkD = dPatch * max(1.0, 0.14 / max(rad, 0.06));
  vec3 rgb = inked(col, inkD);
  float glowA = EDGE * 0.52 * halo(max(dPatch, 0.0), p_width * 1.6 + 0.06) * (0.55 + 0.45 * core);
  float a = max(patchA, glowA);
  if (a <= 0.003) return vec4(0.0);
  return vec4(mix(col, rgb, clamp(patchA / max(a, 0.001), 0.0, 1.0)), a);
}`,
});
