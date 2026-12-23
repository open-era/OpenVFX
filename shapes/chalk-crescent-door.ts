import { defineShape } from '../core/define.ts';

/** An arched plank door that the glowing chalk crescent is drawn on; it brightens where the mark lights it. */
export const chalkDoor = defineShape({
  name: 'chalk-door',
  about: 'An arched plank door with a moulded frame, two iron straps, rivets and a ring handle.',
  params: { planks: 5, grain: 0.7, lit: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float arch = length(vec2(uv.x, max(uv.y - 0.30, 0.0))) - 0.62;
  float dOut = max(arch, -0.90 - uv.y);
  float inner = dOut + 0.078;
  float grain = clamp(p_grain, 0.0, 1.0);
  float seed = p_seed;
  float pixF = step(0.0001, PIXEL);

  // Vertical wooden boards with grain, growth rings and dark grooves between them.
  float board = (uv.x + 0.64) / 1.28;
  float px = clamp(board, 0.0, 0.999) * p_planks;
  float pid = floor(px);
  float f = fract(px);
  float seam = min(f, 1.0 - f) * 1.28 / p_planks;
  float groove = fillw(seam - (0.010 + 0.012 * pixF), 0.018);
  float w1 = vnoise(vec2(px * 3.0 + seed * 7.0, uv.y * 2.4 + seed * 13.0));
  float w2 = vnoise(vec2(px * 9.0 + seed * 3.0, uv.y * 6.5 + pid * 2.1));
  float ring = 0.5 + 0.5 * sin((px * 2.7 + w1 * 1.8 + uv.y * 0.7) * 6.2831853);
  float tone = clamp(0.15 + (0.38 * w1 + 0.16 * w2 * (1.0 - pixF) + 0.16 * ring * (1.0 - pixF) + 0.14 * hash21(vec2(pid, 2.0 + seed))) * (0.55 + 0.6 * grain), 0.0, 1.0);
  vec3 wood = mix(c0 * 0.72, c1, tone * 0.48);
  wood *= 0.86 + 0.14 * (uv.y * 0.5 + 0.5);
  wood *= 1.0 - (0.62 + 0.2 * grain) * groove;
  wood = mix(wood, c0 * 0.50, 0.55 * stroke(inner + 0.016, 0.014));

  // Iron straps across the boards with a row of rivets, and a ring handle.
  float lowBand = fillw(max(abs(uv.y + 0.50) - 0.046, abs(uv.x) - 0.56), 0.03);
  float highBand = fillw(max(abs(uv.y - 0.62) - 0.038, abs(uv.x) - 0.48), 0.03);
  float metalMask = max(lowBand, highBand) * fillw(inner, 0.04);
  float rivet = min(min(length(uv - vec2(0.42, -0.50)), length(uv - vec2(0.14, -0.50))),
    min(length(uv - vec2(-0.14, -0.50)), length(uv - vec2(-0.42, -0.50)))) - 0.022;
  float hr = length(uv - vec2(0.40, -0.30));
  float handle = max(fillw(abs(hr - 0.075) - 0.022, 0.03), fillw(hr - 0.032, 0.03)) * fillw(inner, 0.04);
  metalMask = max(metalMask, handle);
  float mx = 0.5 + 0.5 * sin(uv.x * 19.0 + uv.y * 6.0 + seed);
  vec3 metal = mix(c0 * 0.7, c2, 0.25 + 0.55 * mx);
  metal = mix(metal, c2, 0.62 * fillw(rivet, 0.03) * fillw(inner, 0.04));
  metal = mix(metal, c2, 0.40 * fillw(hr - 0.032, 0.03) * fillw(inner, 0.04));

  // Moulded frame around the opening, with a bright chamfer line and a dark inner step.
  vec3 frame = mix(c2 * 0.62, c1, 0.25 + 0.35 * smoothstep(-0.02, 0.0, dOut + 0.05));
  frame = mix(frame, c1, 0.55 * stroke(dOut + 0.036, 0.011));
  frame *= 0.80 + 0.20 * smoothstep(-0.07, 0.0, dOut);

  vec3 slabCol = mix(wood, metal, clamp(metalMask, 0.0, 1.0));
  vec3 paint = mix(frame, slabCol, fillw(inner, 0.05));

  // Light spilling from the glowing chalk crescent onto the boards around it.
  float spill = clamp(p_lit, 0.0, 1.6) * halo(length(uv - vec2(0.0, 0.04)), 0.62);
  paint = mix(paint, mix(c1, c2, 0.55), 0.34 * spill);
  paint += 0.10 * spill * mix(c1, c2, 0.5) * smoothstep(0.2, 0.35, EDGE);
  paint = min(paint, vec3(1.0));
  return vec4(inked(paint, dOut * 1.7), fillw(dOut, 0.16));
}`,
});

/**
 * The luminous dry-chalk crescent mark, swept in from one horn to the other. Its outer circle has radius 0.52 of the
 * quad and is centred on the quad; `width` is the stroke at its belly and `span` the half-angle to each horn.
 */
export const chalkCrescent = defineShape({
  name: 'chalk-crescent',
  about: 'A dry chalk crescent with a hot inner rim, powder shoulder and loose flecks swept along its arc.',
  params: { width: 0.18, span: 1.45, grain: 0.7, sweep: 1, halo: 1, seed: 0, heat: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_sweep <= 0.001) return vec4(0.0);
  float ro = 0.52;
  float w = clamp(p_width, 0.04, 0.30);
  float span = clamp(p_span, 0.6, 1.72);
  float cs = cos(span);
  // The outer circle sits at p = 0; uv is shifted so the crescent's own box is centred on the quad.
  vec2 p = uv - vec2(ro * (1.0 + cs) * 0.5, 0.0);
  float den = ro - w - ro * cs;
  float ox = w * (2.0 * ro - w) / (2.0 * (abs(den) < 0.02 ? (den < 0.0 ? -0.02 : 0.02) : den));
  float ri = ox + ro - w;
  float r = length(p);
  float dO = r - ro;
  float dI = ri - length(p - vec2(ox, 0.0));
  float dC = max(dO, dI);
  float ang = atan(p.y + 1e-6, -p.x - 1e-6);
  float front = -span + 2.0 * span * clamp(p_sweep, 0.0, 1.0);
  float dS = (ang - front) * ro;
  float raw = max(dC, dS);
  vec2 coord = p + p_seed * vec2(3.1, 1.7);
  float tooth = vnoise(coord * 17.0);
  float grit = hash21(floor(coord * 64.0));
  float rough = p_grain * (0.034 * (tooth - 0.5) + 0.026 * (grit - 0.5));
  float d = raw + rough;

  // Dry chalk body: c0 along the outer edge, c1 across the face, c2 in the hot inner band and horn tips.
  float hot = smoothstep(-0.115, -0.015, dI);
  float rim = smoothstep(-0.075, 0.0, dO);
  float horn = (1.0 - smoothstep(-0.08, 0.0, dC));
  float heat = clamp(p_heat, 0.0, 1.5);
  vec3 chalk = mix(c1, c0, clamp(rim * 1.1 + 0.18 * (tooth - 0.35) * p_grain, 0.0, 1.0));
  chalk = mix(chalk, c2, clamp(hot * (0.55 + 0.45 * heat) + 0.35 * horn * heat, 0.0, 1.0));
  float skip = step(p_grain * 0.34, 0.62 * grit + 0.38 * tooth);
  float body = fillw(d, 0.12) * (0.55 + 0.45 * skip);

  // Loose chalk flecks just outside the outer edge, behind the swept front.
  float zone = dO - (0.022 + 0.060 * grit);
  float fleck = step(0.86 - 0.14 * p_grain, hash21(floor(coord * 96.0) + 4.0));
  float powder = step(0.0, dO) * fleck * fillw(zone + rough * 0.9, 0.03) * fillw(dS, 0.08);
  vec3 powCol = mix(c0, c1, step(0.5, grit));
  vec3 bodyCol = inked(chalk, dC * 2.4);
  float cover = body + powder * (1.0 - body);
  vec3 baseCol = (bodyCol * body + powCol * powder * (1.0 - body)) / max(cover, 1e-4);

  // Soft glow around the mark on soft themes only.
  float softF = smoothstep(0.2, 0.35, EDGE);
  float gA = softF * clamp(p_halo, 0.0, 2.0) * (0.34 + 0.30 * heat) * halo(max(raw, 0.0), 0.13 + 0.04 * p_halo);
  float a = cover + gA * (1.0 - cover);
  vec3 gCol = mix(c1, c2, clamp(1.0 - max(raw, 0.0) / 0.16, 0.0, 1.0));
  vec3 rgb = (baseCol * cover + gCol * gA * (1.0 - cover)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/** A short stub of chalk that rides the sweeping head of the mark, nib first. */
export const chalkStub = defineShape({
  name: 'chalk-stub',
  about: 'A worn chalk stick with a bright slanted nib face and dusty flanks.',
  params: { seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = uv;
  vec2 q = abs(pt - vec2(0.0, 0.16)) - vec2(0.21, 0.46);
  float body = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.12;
  float cut = -(pt.y + 0.34 + 0.50 * pt.x);
  float d = max(body, cut);
  float grain = hash21(floor((pt + p_seed) * 46.0));
  float shade = 0.5 + 0.5 * clamp(pt.x / 0.33, -1.0, 1.0);
  vec3 nub = mix(c1, c0, smoothstep(-0.08, 0.52, pt.y));
  nub *= 0.72 + 0.28 * shade;
  nub = mix(nub, c2, 0.30 * smoothstep(0.15, 0.33, abs(pt.x)));
  float face = smoothstep(-0.09, 0.0, cut);
  nub = mix(nub, mix(c1, c2, 0.30), 0.60 * face * (0.6 + 0.4 * grain));
  return vec4(inked(nub, d * 2.2), fillw(d, 0.14));
}`,
});
