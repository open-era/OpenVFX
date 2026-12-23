import { defineShape } from '../core/define.ts';

// The tap head: a gooseneck spout entering from the right, bending over to a flared aerator nozzle
// at local (0, -0.79), with a small lever on top and a wall flange at the right end.
// c0 is the lit metal, c1 the shaded metal and fittings, c2 the bright chrome glint.
export const tapSpout = defineShape({
  name: 'faucet-tap-spout',
  about: 'A wall-mounted gooseneck faucet spout with a flared aerator nozzle, a lever handle and a wall flange.',
  params: {},
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * 1.12;
  float dPipe = segDist(p, vec2(0.80, 0.42), vec2(0.58, 0.42)) - 0.155;
  dPipe = min(dPipe, segDist(p, vec2(0.58, 0.42), vec2(0.34, 0.41)) - 0.155);
  dPipe = min(dPipe, segDist(p, vec2(0.34, 0.41), vec2(0.15, 0.30)) - 0.150);
  dPipe = min(dPipe, segDist(p, vec2(0.15, 0.30), vec2(0.045, 0.08)) - 0.148);
  dPipe = min(dPipe, segDist(p, vec2(0.045, 0.08), vec2(0.0, -0.18)) - 0.150);
  dPipe = min(dPipe, segDist(p, vec2(0.0, -0.18), vec2(0.0, -0.44)) - 0.152);
  float dBell = segDist(p, vec2(0.0, -0.44), vec2(0.0, -0.60)) - 0.200;
  float dNoz = segDist(p, vec2(0.0, -0.60), vec2(0.0, -0.775)) - 0.160;
  float dRim = segDist(p, vec2(0.0, -0.755), vec2(0.0, -0.775)) - 0.190;
  float dBoss = segDist(p, vec2(0.50, 0.42), vec2(0.50, 0.58)) - 0.080;
  float dLever = segDist(p, vec2(0.50, 0.59), vec2(0.24, 0.74)) - 0.055;
  float dKnob = length(p - vec2(0.22, 0.75)) - 0.075;
  vec2 fq = abs(p - vec2(0.865, 0.42)) - vec2(0.005, 0.17);
  float dFlange = length(max(fq, 0.0)) - 0.075;
  float dBody = min(min(min(dPipe, dBell), min(dNoz, dRim)), min(min(dBoss, dLever), min(dKnob, dFlange)));
  float lit = clamp(0.5 + 0.6 * (p.y * 0.72 - p.x * 0.28), 0.0, 1.0);
  vec3 col = mix(c0, c1, lit);
  float isFlange = fillw(dFlange, 0.35);
  float isLever = fillw(min(min(dBoss, dLever), dKnob), 0.35);
  col = mix(col, mix(c1, c0, 0.28), isFlange * 0.85);
  col = mix(col, mix(c1, c0, 0.42), isLever * 0.7);
  float band = (1.0 - smoothstep(0.0, 0.03, abs(p.y + 0.72))) * fillw(dNoz, 0.4);
  col = mix(col, mix(c0, c1, 0.7), band * 0.85);
  float hl = (1.0 - smoothstep(0.0, 0.045, abs(p.y - 0.505))) * step(0.32, p.x) * step(p.x, 0.78);
  hl = max(hl, (1.0 - smoothstep(0.0, 0.040, abs(p.x + 0.055))) * step(-0.44, p.y) * step(p.y, -0.06));
  hl = max(hl, (1.0 - smoothstep(0.0, 0.030, abs(length(p - vec2(0.20, 0.775)) - 0.022))) * 0.9);
  col = mix(col, c2, clamp(hl, 0.0, 1.0) * 0.85);
  return vec4(inked(col, dBody), fillw(dBody, 0.45));
}`,
});

// The underwater dye cloud: a fan of rolling round lobes that breathe and lean, warped by two periodic
// noise fields so the outline billows and the pigment folds into marbled bands.
// c0 is the main pigment, c1 the deeper folds, c2 the bright marbled streaks.
export const dyePlume = defineShape({
  name: 'faucet-dye-plume',
  about: 'A billowing cloud of dye spreading beneath a jet, built from rolling lobes with marbled colour folds.',
  params: { lobes: 5, curl: 1, time: 0, spread: 1, shift: 0, motion: 1 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (1.0 - uv.y) * 0.5);
  float ph = p_time * 6.2831853 + p_shift;
  float sd = PLAY * 6.2831853;
  vec2 drift = vec2(cos(ph), sin(ph));
  float wob = p_motion;
  q.x += 0.045 * wob * sin(ph + q.y * 4.5 + sd) * smoothstep(0.0, 0.6, q.y);
  float d = 1e3;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_lobes);
    float un = fi / max(p_lobes - 1.0, 1.0);
    float side = un * 2.0 - 1.0;
    float fan = side * 0.92 + 0.11 * p_curl * wob * sin(ph + fi * 1.7 + sd);
    float sag = 1.0 - 0.20 * side * side;
    float reach = p_spread * sag * (0.37 + 0.075 * wob * sin(ph + fi * 2.3 + sd) + 0.045 * wob * cos(2.0 * ph + fi * 1.1));
    vec2 c = vec2(sin(fan) * 1.12, cos(fan)) * reach;
    c.y += 0.02 + 0.24 * side * side;
    float rad = 0.20 + 0.06 * wob * sin(ph + fi * 1.3 + 0.6) + 0.032 * cos(fi * 2.4 + sd);
    vec2 v = q - c;
    float turn = p_curl * wob * (0.55 * sin(ph + fi * 1.9 + sd) + 0.75 * sin(fi * 0.7 + sd));
    v = rot2(turn) * v;
    float di = length(v) - rad;
    d = min(d, mix(1e3, di, on));
  }
  float dNeck = segDist(q, vec2(0.0, 0.11), vec2(0.0, 0.32)) - (0.15 + 0.02 * wob * sin(ph + sd));
  d = min(d, dNeck);
  float n1 = fbm(q * 3.0 + sd + 0.55 * drift) - 0.5;
  float n2 = fbm(q * 6.2 - 0.5 * drift + sd * 1.7) - 0.5;
  d += 0.12 * n1 * (0.55 + 0.45 * p_curl) + 0.032 * n2;
  float deep = smoothstep(0.0, 0.85, q.y);
  float fold = sin(d * 16.0 - ph + 4.5 * n1 + 3.0 * n2);
  float band = 0.5 + 0.5 * fold;
  float t = clamp(0.55 + 0.36 * fold + 0.42 * n1 - 0.30 * deep, 0.0, 1.0);
  vec3 col = mix(c1, c0, t);
  col = mix(col, c2, smoothstep(0.76, 0.98, band) * (0.38 + 0.26 * deep));
  col = mix(col, c2, smoothstep(-0.05, 0.0, d) * 0.16);
  float fade = smoothstep(0.02, 0.11, q.y);
  float solid = fillw(d, 0.42);
  float wash = 1.0 - smoothstep(-0.06, 0.08, d);
  float body = EDGE > 0.2 ? wash * fade : solid * step(0.5, fade);
  return vec4(inked(col, d), body);
}`,
});

// One comma-shaped roll of dye, wound from root radius inward to tip radius over `turns` turns.
// `spin` rotates the whole arm; `width` is its half-thickness at the thickest point of the arm.
export const dyeCurl = defineShape({
  name: 'faucet-dye-curl',
  about: 'A curled roll of dye winding inward like a breaking wave, thick in the middle and tapering at both ends.',
  params: { spin: 0, turns: 0.9, root: 0.72, tip: 0.17, width: 0.115 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float sweep = max(p_turns, 0.2) * 6.2831853;
  float ang = atan(uv.y, uv.x);
  float aa = mod(ang + p_spin, 6.2831853);
  float r = max(length(uv), 1e-4);
  float dr = (p_tip - p_root) / sweep;
  float g = r / sqrt(r * r + dr * dr);
  float d = 1e3;
  float w = 1e-4;
  float depth = 0.0;
  for (int pass = 0; pass < 2; pass++) {
    float a = aa + float(pass) * 6.2831853;
    float xn = a / sweep;
    float on = step(0.0, xn) * step(xn, 1.0);
    float xc = clamp(xn, 0.0, 1.0);
    float rr = mix(p_root, p_tip, smoothstep(0.0, 1.0, xc));
    float env = pow(max(sin(3.14159 * xc), 0.0), 0.55);
    float ww = p_width * env * (1.15 - 0.35 * xc);
    float di = abs(r - rr) * g - ww;
    float take = on * step(di, d);
    d = mix(d, di, take);
    w = mix(w, ww, take);
    depth = mix(depth, 1.0 - xc, take);
  }
  float depthCol = smoothstep(0.02, 0.7, depth);
  vec3 col = mix(c1, c0, depthCol);
  col = mix(col, c2, smoothstep(0.36, 0.86, depth) * 0.55);
  float solid = fillw(d, 0.32);
  float wash = 1.0 - smoothstep(-0.03, 0.05, d);
  float body = EDGE > 0.2 ? wash : solid;
  float inkD = d * max(1.0, 0.22 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), body);
}`,
});

// A flattened ripple ring spreading across the water surface, with a bright crest and a scalloped edge.
// c0 is the inner ripple, c1 the bright crest, c2 the accent flecks of foam.
export const impactRing = defineShape({
  name: 'faucet-impact-ring',
  about: 'A flattened elliptical ripple ring skimming a water surface with a bright crest and a scalloped edge.',
  params: { radius: 0.6, width: 0.14, aspect: 0.27, wobble: 0.055, phase: 0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float a = max(p_aspect, 0.1);
  vec2 q = vec2(uv.x, uv.y / a);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float rr = p_radius * (1.0 + p_wobble * sin(ang * 6.0 + p_phase * 6.2831853));
  float cs = cos(ang), sn = sin(ang);
  float g = sqrt(cs * cs + (sn * sn) / (a * a));
  float w = max(p_width, 0.0);
  float d = abs(r - rr) / g - w * 0.5;
  float t = clamp(0.5 + (r - rr) / max(w * g, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c1, t);
  float foam = smoothstep(0.72, 1.0, sin(ang * 9.0 + p_phase * 6.2831853)) * (1.0 - smoothstep(0.0, 0.28, abs(t - 0.55)));
  col = mix(col, c2, foam * 0.7);
  float solid = fillw(d, 0.3);
  float wash = 1.0 - smoothstep(-0.025, 0.045, d);
  float body = EDGE > 0.2 ? wash : solid;
  float inkD = d * max(1.0, 0.16 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), body);
}`,
});
