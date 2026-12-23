import { defineShape } from '../core/define.ts';

/** Rolling mist bank: two billowing shoulders that lower, thin and part from the centre as `gap` opens. */
export const millMist = defineShape({
  name: 'mill-mist-bank',
  about: 'A rolling bank of mist whose crest lowers and parts from the middle as it thins, lit along its top edge.',
  params: { level: 0.62, billow: 1, density: 1, drift: 0, gap: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float ar = SIZE.x / max(SIZE.y, 0.001);
  float u = x * ar;
  float ph = p_phase;
  float sc = p_drift * ar;
  float bump = vnoise(vec2(u * 2.0 - sc * 0.58 + ph, 2.4 + ph * 0.33));
  float fine = vnoise(vec2(u * 4.4 - sc * 1.05 - ph, 6.3 + ph * 0.7));
  float hump = 0.64 * bump + 0.36 * fine;
  float side = abs(x);
  float cw = 0.27 + 0.39 * p_gap;
  float bw = 0.65 - 0.39 * p_gap;
  float q = (side - cw) / bw;
  float env = pow(max(0.0, 1.0 - q * q), 0.62);
  float bottom = -0.8 + 0.04 * sin(u * 1.6 + ph * 1.5);
  float top = p_level + 0.12 * (p_density - 1.0);
  float crest = bottom + max(0.0, (top - bottom) * env * (0.7 + 0.42 * (hump - 0.45) * p_billow));
  crest += (vnoise(vec2(u * 3.6 - sc * 1.7 + ph * 2.0, 9.1)) - 0.5) * 0.13 * env * p_billow;
  float n2 = fbm(vec2(u * 1.35 - sc * 0.5 + ph * 0.6, uv.y * 1.8 - ph * 0.4));
  float n3 = vnoise(vec2(u * 3.1 + sc * 0.4 + ph * 1.1, uv.y * 2.6 + ph));
  float d = max(uv.y - crest, bottom - uv.y) + (0.06 * (n2 - 0.5) + 0.03 * (n3 - 0.5)) * env;
  float span = max(crest - bottom, 0.25);
  float tdep = clamp((crest - uv.y) / span, 0.0, 1.0);
  float light = clamp(1.08 - 0.80 * tdep + 0.38 * (n2 - 0.5) + 0.16 * (n3 - 0.5), 0.0, 1.0);
  if (EDGE <= 0.2) {
    float hi = 0.72 - 0.05 * (p_density - 1.0);
    float lo = 0.44 - 0.04 * (p_density - 1.0);
    vec3 col = light > hi ? c2 : (light > lo ? c1 : c0);
    return vec4(inked(col, d * 2.5), fillw(d, 1.0));
  }
  vec3 col = mix(c0, c1, smoothstep(0.14, 0.46, light));
  col = mix(col, c2, smoothstep(0.70, 0.94, light));
  float a = fillw(d, 1.0);
  float feather = smoothstep(0.0, 0.20, crest - uv.y + 0.14 * (n2 - 0.5));
  a *= mix(0.42, 1.0, feather) * clamp(0.5 + 0.32 * p_density, 0.0, 1.15);
  a *= mix(0.25, 1.0, smoothstep(-0.84, -0.44, uv.y));
  return vec4(inked(col, d * 2.5), clamp(a, 0.0, 1.0));
}`,
});

/** Low fog pooled on the ground around the mill foot, drifting across the floor plane. */
export const millPool = defineShape({
  name: 'mill-pool-fog',
  about: 'A wispy patch of ground fog drifting over the floor, bright in the middle and feathered at its rim.',
  params: { density: 1, drift: 0, phase: 0, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.0, 0.86));
  float n = fbm(vec2(uv.x * 1.9 - p_drift * 0.85 + p_phase, uv.y * 2.1 + p_phase * 0.6));
  float n2 = vnoise(vec2(uv.x * 3.6 - p_drift * 1.6 - p_phase, uv.y * 3.8 + p_phase));
  float reach = 0.82 - 0.18 * (n - 0.45) - 0.08 * (n2 - 0.5);
  float rn = r * 1.08 + 0.12 * (n2 - 0.5) * p_spread;
  float d = rn - reach;
  float light = clamp(0.95 - 0.62 * r + 0.42 * (n - 0.45) + 0.18 * (n2 - 0.5), 0.0, 1.0);
  if (EDGE <= 0.2) {
    float hi = 0.68 - 0.05 * (p_density - 1.0);
    float lo = 0.40 - 0.04 * (p_density - 1.0);
    vec3 col = light > hi ? c0 : (light > lo ? c1 : c2);
    return vec4(inked(col, d * 2.2), fillw(d, 1.0));
  }
  vec3 col = mix(c2, c1, smoothstep(0.08, 0.40, light));
  col = mix(col, c0, smoothstep(0.66, 0.92, light));
  float cover = fillw(d, 1.0) * smoothstep(-0.18, 0.16, -d);
  float a = cover * clamp(0.34 + 0.34 * p_density, 0.0, 1.05);
  return vec4(inked(col, d * 2.2), clamp(a, 0.0, 1.0));
}`,
});

/** Soft contact shadow lying on the floor under the mill tower. */
export const millShadow = defineShape({
  name: 'mill-contact-shadow',
  about: 'A soft elliptical contact shadow that is darkest under the tower and feathered at its edge.',
  params: { radius: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float fall = 1.0 - smoothstep(p_radius * 0.18, p_radius, r);
  vec3 col = mix(c0, c1, smoothstep(0.55, 1.0, r) * 0.55);
  if (EDGE <= 0.2) {
    float d = r - p_radius * 0.82;
    return vec4(col, fillw(d, 1.0));
  }
  float a = fall * fall * clamp(1.15 - 0.35 * r, 0.0, 1.0);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The low dawn glow behind the mist: a soft radial light in soft themes, a solid inked sun disc in flat ones. */
export const millDawn = defineShape({
  name: 'mill-dawn-glow',
  about: 'A warm pool of backlight behind the mist that fades toward its rim, hard-edged in flat styles.',
  params: { radius: 0.82, power: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.05);
  if (EDGE <= 0.2) {
    float dd = r - rad * 0.58;
    vec3 col = mix(c1, c0, clamp(0.55 + 0.35 * (1.0 - r / rad), 0.0, 1.0));
    return vec4(inked(col, dd * 2.0), fillw(dd, 1.0));
  }
  float x = clamp(1.0 - r / rad, 0.0, 1.0);
  vec3 col = mix(c1, c0, x * x);
  float a = pow(x, p_power) * (1.0 - smoothstep(rad * 0.86, rad, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The four turning lattice sails on the mill hub, with a wooden spar frame over pale canvas. */
export const millSails = defineShape({
  name: 'mill-sail-wheel',
  about: 'Four tapered lattice sails on a hub, with wooden outer spars, crossbars and diagonal ribs over folded canvas.',
  params: { angle: 0, span: 0.88, width: 0.2, rib: 0.6, hub: 0.115 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 qq = uv + vec2(1e-4);
  float quarter = 1.5707963;
  float ang = atan(qq.y, qq.x) - p_angle;
  float k = floor((ang + quarter * 0.5) / quarter);
  float axis = k * quarter + p_angle;
  float along = uv.x * cos(axis) + uv.y * sin(axis);
  float across = -uv.x * sin(axis) + uv.y * cos(axis);
  float aa = abs(across);
  float hubR = p_hub;
  float outer = p_span;
  float t = clamp((along - hubR) / max(outer - hubR, 0.01), 0.0, 1.0);
  float halfW = p_width * (0.42 + 0.58 * smoothstep(0.0, 0.82, t));
  float dBlade = max(max(hubR - along, along - outer), aa - halfW);
  float dHub = r - hubR;
  float d = min(dBlade, dHub);
  float inBlade = fillw(dBlade, 0.9);
  float sparW = max(0.015, 0.02 * p_width);
  float spar = fillw((halfW - sparW) - aa, 0.09) * inBlade;
  float pitch = (outer - hubR) / 4.0;
  float barD = abs(mod(along - hubR + pitch * 0.5, pitch) - pitch * 0.5) - sparW * 1.1;
  float bars = fillw(barD, 0.07) * inBlade;
  float cell = 0.125;
  float l1 = abs(mod(along + across * 1.15, cell) - cell * 0.5) - 0.009;
  float l2 = abs(mod(along - across * 1.15, cell) - cell * 0.5) - 0.009;
  float ribs = max(fillw(l1, 0.06), fillw(l2, 0.06)) * fillw(dBlade, 0.75);
  float ribMask = clamp(ribs * p_rib, 0.0, 1.0);
  float fold = 0.5 + 0.5 * sin(along * 15.0 - across * 7.0 + p_angle * 2.0 + t * 4.0);
  vec3 cloth = mix(c0, mix(c0, c1, 0.35), 0.20 + 0.28 * fold + 0.16 * t);
  cloth = mix(cloth, c0, (1.0 - smoothstep(0.0, 0.35, aa / max(halfW, 0.001))) * 0.16);
  vec3 wood = mix(c1, c2, 0.42 + 0.22 * fold);
  float grip = clamp(max(spar, bars) + ribMask * 0.85, 0.0, 1.0);
  vec3 rgb = mix(cloth, wood, grip);
  rgb = mix(rgb, c2, clamp(fillw(dHub, 0.5), 0.0, 1.0) * 0.7);
  rgb = mix(rgb, c0, fillw(r - hubR * 0.34, 0.35) * 0.8);
  float cover = fillw(d, 0.7);
  return vec4(inked(rgb, d * 2.6), cover);
}`,
});
