import { defineShape } from '../core/index.ts';

// A wide timber plank in its own square field: its grain bends down into the dent,
// crushed fibres open round the rim while the dent is pressed in, and warm light
// leaks out through the grain and cracks as the wood heals.
export const woodDent = defineShape({
  name: 'wood-dent',
  about: 'A wooden plank whose grain sags into a dent and springs flat, with crushed rim fibres and light leaking along the grain.',
  params: { dent: 1, crater: 0.3, grain: 9, phase: 0, heat: 0.6 },
  glsl: `float plankSdf(vec2 p) {
  vec2 d = abs(p) - vec2(0.93, 0.58) + 0.085;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.085;
}
float boardD(vec2 p) {
  return plankSdf(p) + 0.006 * (vnoise(p * 17.0 + p_phase * 11.0) - 0.5);
}
vec4 shape(vec2 uv) {
  // The board is seen slightly from above, so round things on it are wider than they are tall.
  vec2 c = vec2(uv.x, uv.y / 0.62);
  float r = length(c);
  float R = max(0.08, p_crater);
  float rr = r / R;
  float bowl = clamp(1.0 - rr * rr, 0.0, 1.0);
  float dent = p_dent;
  float dentVis = smoothstep(0.02, 0.16, abs(dent));
  // Slab silhouette and the thinner edge below it.
  float dTop = boardD(uv);
  float dLow = boardD(uv - vec2(0.0, -0.05));
  float body = fillw(dTop, 0.3);
  float under = fillw(dLow, 0.3) * (1.0 - body);
  // Grain bends down into the dent, wobbles gently and sags back as it heals.
  vec2 gs = uv + vec2(0.0, dent * 0.24 * bowl * bowl);
  vec2 bg = gs / vec2(0.93, 0.58);
  float wav = 0.055 * sin(bg.x * 2.2 + 0.7 + p_phase * 6.2832)
            + 0.028 * sin(bg.x * 4.7 - 1.1 + p_phase * 9.4)
            + 0.10 * (vnoise(vec2(bg.x * 1.7, bg.y * 1.2) + p_phase * 7.0) - 0.5);
  float grainN = clamp(p_grain, 3.0, 15.0);
  float cyc = (bg.y * 0.5 + 0.5) * grainN + wav * 1.4
            + 0.32 * (vnoise(vec2(bg.x * 2.1, bg.y * 5.0) + p_phase * 5.0) - 0.5);
  float spacing = 1.20 / grainN;
  float dline = abs(fract(cyc) - 0.5) * spacing;
  float gw = max(0.011, PIXEL * 0.55);
  float groove = PIXEL > 0.0 ? step(dline, gw) : 1.0 - smoothstep(gw, gw * 2.4, dline);
  float fine = PIXEL > 0.0 ? 0.0 : 1.0 - smoothstep(gw * 0.6, gw * 1.9, abs(fract(cyc * 2.0 + 0.5) - 0.5) * spacing * 0.5);
  float fib = vnoise(vec2(bg.x * 4.0, bg.y * 34.0) + vec2(p_phase * 12.0, 0.0));
  float band = 0.5 + 0.5 * sin(fract(cyc) * 6.2831853);
  // Wood face: light from the upper left across the board.
  float spread = clamp(0.5 + 0.5 * bg.y, 0.0, 1.0);
  vec3 wood = mix(c1, c0, clamp(0.72 + 0.26 * fib + 0.10 * spread, 0.0, 1.0));
  wood *= 0.86 + 0.17 * band + 0.16 * (fib - 0.5);
  float lit = clamp(0.62 - 0.34 * uv.x / 0.93 + 0.36 * uv.y / 0.58, 0.0, 1.35);
  wood *= 0.80 + 0.27 * lit;
  vec3 darkGrain = mix(c0, c1, 0.7) * 0.62;
  wood = mix(wood, darkGrain, groove * 0.85);
  wood = mix(wood, darkGrain, fine * 0.22);
  // Dent shading: the inner top-left wall turns from the light, the bottom-right wall catches it.
  float inside = (1.0 - smoothstep(0.90, 1.06, rr));
  float dir = (0.55 * c.x - 0.62 * c.y) / max(r, 1e-4);
  float shade = clamp(dir * clamp(2.0 * rr * dent, 0.0, 1.5) * 0.85, -1.1, 1.15) * inside;
  wood *= 1.0 + 0.72 * min(shade, 0.0);
  wood *= 1.0 - 0.28 * bowl * inside * clamp(dent, 0.0, 1.0);
  wood = mix(wood, mix(c0, c2, 0.45), max(shade, 0.0) * 0.55);
  // Raised lip around the dent: dark where it turns from the light, bright where it catches it.
  float nrm = (0.58 * c.x - 0.72 * c.y) / max(r, 1e-4);
  float lip = stroke(r - R * (1.0 + 0.045 * dent), 0.018 * (0.55 + 0.45 * dentVis));
  wood *= 1.0 - 0.32 * lip * dentVis;
  wood = mix(wood, c1 * 0.62, lip * clamp(-nrm * sign(dent), 0.0, 1.0) * 0.85 * dentVis);
  wood = mix(wood, mix(c0, c2, 0.45), lip * clamp(nrm * sign(dent), 0.0, 1.0) * 0.78 * dentVis);
  // Crushed radial fibres and small cracks around the rim while the dent is pressed in.
  float na = atan(c.y, c.x) / 6.2831853 + 0.5;
  float cn = 14.0;
  float cf = na * cn;
  float ci = floor(cf);
  float cu = fract(cf) - 0.5;
  float h1 = hash21(vec2(ci, 1.7 + p_phase * 19.0));
  float h2 = hash21(vec2(ci + 7.0, 3.1 + p_phase * 5.0));
  float on = step(0.58, h1);
  float len = R * (1.05 + 0.24 * h2);
  float cw = max(0.10, 2.8 * PIXEL / max(r, 0.12));
  float wob = 0.12 * sin((r - R) * 26.0 + ci * 2.1);
  float line = 1.0 - smoothstep(cw * 0.5, cw * 1.4, abs(cu - 0.5 * (h2 - 0.5) + wob));
  float inRad = smoothstep(R * 0.88, R * 0.96, r) * (1.0 - smoothstep(len, len + 0.03, r));
  float crack = on * inRad * line * smoothstep(0.1, 0.5, dent);
  wood = mix(wood, c1, crack * 0.5);
  wood *= 1.0 - crack * 0.55;
  // Warm light leaking out of the dent: a pool, lit grain lines and glowing cracks.
  float glow = p_heat * (0.78 * halo(r, R * 1.2) + 0.75 * groove * halo(r, R * 2.4) + 0.9 * crack);
  wood = mix(wood, mix(c0, c2, 0.75), clamp(glow, 0.0, 1.0) * 0.62);
  wood += c2 * glow * 0.22;
  // Stacked slab: top face over the darker cut edge.
  vec3 topCol = inked(wood, dTop * 1.15);
  vec3 col = mix(c1 * 0.45, topCol, body);
  float cover = max(body, under);
  return vec4(col, cover);
}`,
});
