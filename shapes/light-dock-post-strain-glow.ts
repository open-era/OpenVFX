import { defineShape } from '../core/define.ts';

/** A weathered timber mooring post with a rope wound around it, for the 2D view of the effect. */
export const dockPost = defineShape({
  name: 'dock-post',
  about: 'A standing timber dock post with a rounded end-grain cap, tide stain, split grain and rope turns with a loose end.',
  params: { wrap: 0, turns: 3, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float rim = 0.82;
  float capY = 0.84;
  float body = max(abs(x) - rim, max(y - capY, -0.97 - y));
  float dome = length(vec2(x * 0.9, (y - capY) * 6.2)) - rim * 0.9;
  float d = min(body, dome);
  // weathered timber grain down the pile
  float g = p_grain * 9.0;
  float fib = vnoise(vec2(x * 6.0 + g, y * 1.7)) * 0.55 + vnoise(vec2(x * 17.0 - g, y * 3.4)) * 0.45;
  float shade = clamp(0.5 - x * 0.62 + (fib - 0.5) * 0.62, 0.0, 1.0);
  vec3 wood = mix(c0, c1, shade);
  float streak = smoothstep(0.62, 0.78, vnoise(vec2(x * 26.0 + g * 2.0, y * 1.1)));
  wood = mix(wood, c0 * 0.68, streak * 0.5);
  // tide stain creeping up the foot
  wood = mix(wood, c0 * 0.5, 1.0 - smoothstep(-0.9, -0.5, y));
  // end-grain rings on the rounded cap
  float capR = length(vec2(x, (y - capY) * 6.2)) / rim;
  float rings = 0.5 + 0.5 * sin(capR * 26.0 + 0.6);
  wood = mix(wood, mix(c1, c0, 0.5 + 0.3 * rings), fillw(dome, 0.2) * smoothstep(0.0, 0.3, capR) * (0.55 + 0.3 * rings));
  // dry split down one flank
  float split = abs(x - 0.3 - 0.06 * sin(y * 5.0 + g * 0.7)) - 0.02;
  wood = mix(wood, c0 * 0.38, fillw(split, 0.1) * (1.0 - smoothstep(capY - 0.22, capY - 0.04, y)) * smoothstep(-0.86, -0.5, y));
  // mooring line wound around the pile
  float sp = 0.115;
  float rope = 100.0;
  float braid = 0.0;
  for (int i = 0; i < 4; i++) {
    if (float(i) < p_turns) {
      float k = float(i) - (p_turns - 1.0) * 0.5;
      float ry = y - p_wrap - k * sp + 0.06 * x * x;
      float strand = abs(ry) - 0.042;
      rope = min(rope, max(strand, abs(x) - rim - 0.03));
      braid = max(braid, fillw(strand, 0.14) * (0.5 + 0.5 * sin(x * 30.0 + ry * 52.0 + float(i) * 2.1)));
    }
  }
  wood = mix(wood, mix(c0 * 0.55, mix(c0, c1, 0.65), braid), fillw(rope, 0.14));
  // loose line end hanging down the flank
  float tailX = 0.64 - 0.09 * sin((y + 0.1) * 6.0);
  float tail = max(abs(x - tailX) - 0.06, max(y - (p_wrap + 0.02), (p_wrap - 1.05) - y));
  float tailBraid = 0.5 + 0.5 * sin(y * 44.0 + x * 30.0);
  wood = mix(wood, mix(c2, c1, tailBraid * 0.55), fillw(tail, 0.14) * 0.95);
  return vec4(inked(wood, d), fill(d));
}`,
});

/** Glowing stress bands, grain splits and the hot bite of the line across the post. */
export const strainGlow = defineShape({
  name: 'strain-glow',
  about: 'Bands of hot light climbing a post from the binding, bright seams and the glowing lower edge of the rope.',
  params: { heat: 1, rise: 1, wrap: 0, bands: 4, turns: 3, throb: 0, pulse: 0.12, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float heat = p_heat;
  if (heat <= 0.002) return vec4(c0, 0.0);
  float rim = 0.82;
  float capY = 0.84;
  float body = max(abs(x) - rim, max(y - capY, -0.97 - y));
  float dome = length(vec2(x * 0.9, (y - capY) * 6.2)) - rim * 0.9;
  float dSil = min(body, dome);
  float inside = fillw(dSil, 0.16);
  float wy = p_wrap;
  float soft = step(0.2, EDGE);
  float flatStep = 1.0 - soft;
  float throb = 1.0 + p_pulse * sin(p_throb + y * 2.6 + x * 1.4);
  // glow pooling around the binding
  vec2 q = vec2(x * 0.95, (y - wy) * 1.6);
  float core = 1.0 / (1.0 + 30.0 * dot(q, q));
  float pool = 0.18 + 0.55 * core;
  // glowing strain bands climbing away from the binding, one after another
  float bands = 0.0;
  float halfN = max(1.0, ceil(p_bands * 0.5));
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_bands) {
      float side = mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0;
      float rank = floor(float(i) * 0.5) + 1.0;
      float by = wy + side * rank * (0.62 / halfN);
      float lit = mix(smoothstep(rank / halfN - 0.18, rank / halfN, p_rise), step(rank / halfN - 0.02, p_rise), flatStep);
      float bd = abs(y - by - 0.065 * x * x);
      float line = max(stroke(bd, 0.05), soft * 0.6 * halo(max(bd - 0.05, 0.0), 0.17));
      bands = max(bands, line * lit);
    }
  }
  // grain splits glowing up the flanks
  float splits = 0.0;
  for (int i = 0; i < 3; i++) {
    float cx = -0.4 + float(i) * 0.4 + 0.04 * sin(float(i) * 2.3 + p_seed);
    float sx = x - cx - 0.07 * sin(y * 5.5 + float(i) * 2.1 + p_seed);
    float sd = abs(sx);
    float reach = smoothstep(0.0, 0.35, p_rise - 0.1 * abs(float(i) - 1.0));
    float along = smoothstep(-0.95, -0.5, y) * (1.0 - smoothstep(capY - 0.2, capY + 0.02, y));
    float line = max(stroke(sd, 0.04), soft * 0.6 * halo(max(sd - 0.04, 0.0), 0.13));
    splits = max(splits, line * reach * along);
  }
  // the line bites into the heated timber: its lower edge glows
  float bite = 0.0;
  float sp = 0.115;
  for (int i = 0; i < 4; i++) {
    if (float(i) < p_turns) {
      float k = float(i) - (p_turns - 1.0) * 0.5;
      float ry = y - wy - k * sp + 0.06 * x * x;
      float lower = abs(ry - 0.055);
      float line = max(stroke(lower, 0.035), soft * 0.6 * halo(max(lower - 0.035, 0.0), 0.11));
      bite = max(bite, line);
    }
  }
  if (soft > 0.5) {
    // soft themes: a wash that blooms past the silhouette as the strain grows
    float lines = max(bands, max(splits * 0.9, bite * 1.05)) * inside;
    float hot = clamp(pool * 0.6 * inside + lines, 0.0, 1.0) * throb * heat;
    vec3 col = mix(c0, c1, smoothstep(0.08, 0.52, hot));
    col = mix(col, c2, smoothstep(0.58, 0.95, hot));
    float a = hot;
    float bleed = core * 0.4 * heat * (1.0 - inside);
    col = mix(col, c1, 0.3 * (1.0 - inside));
    return vec4(col, clamp(max(a, bleed), 0.0, 1.0));
  }
  // flat themes: crisp bands, splits and a hot core at the binding, cut cleanly as the strain dies
  if (heat < 0.08) return vec4(c0, 0.0);
  float rr = length(vec2(x * 0.95, (y - wy) * 1.55));
  float blob = fillw(rr - (0.13 + 0.22 * p_rise), 0.14);
  float lines = max(bands, max(splits, bite));
  float fhot = max(lines, blob * 0.85);
  vec3 fcol = mix(c1, c2, smoothstep(0.1, 0.72, fhot));
  float fa = inside * clamp(lines + blob * 0.95, 0.0, 1.0) * step(0.08, heat);
  return vec4(fcol, fa);
}`,
});

/** A pool of light on the dock boards, split by dark seams between the planks. */
export const strainPool = defineShape({
  name: 'strain-pool',
  about: 'A pool of light on planked dock boards split by dark seams between the planks.',
  params: { heat: 1, seams: 5, grow: 1, seed: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float heat = p_heat;
  if (heat <= 0.002) return vec4(c0, 0.0);
  float r = length(uv);
  float board = abs(fract(uv.x * p_seams + p_seed) - 0.5);
  float seam = smoothstep(0.36, 0.44, board);
  float grow = max(p_grow, 0.05);
  float pool = pow(clamp(1.0 - r / grow, 0.0, 1.0), 2.1);
  float foot = exp(-r * r * 7.0);
  if (EDGE > 0.2) {
    float hot = clamp((pool * 0.9 + foot * 0.8) * heat, 0.0, 1.0);
    vec3 col = mix(c0, c1, smoothstep(0.08, 0.55, hot));
    col = mix(col, c2, smoothstep(0.62, 0.96, hot));
    float lit = (pool * 0.95 + foot * 0.5) * (1.0 - 0.7 * seam);
    return vec4(col, clamp(lit * heat * 1.15, 0.0, 1.0) * fillw(r - 1.0, 0.1));
  }
  // flat themes: crisp painted pool split by dark board seams, shrinking as the post cools
  if (heat < 0.08) return vec4(c0, 0.0);
  float edge = 0.84 * grow;
  float boardCut = fillw(board - 0.42, 0.12);
  float disc = fillw(r - edge, 0.16) * boardCut;
  float inner = fillw(r - edge * 0.45, 0.16) * boardCut;
  vec3 fcol = mix(c0, c2, inner * 0.85);
  return vec4(fcol, disc * step(0.08, heat));
}`,
});
