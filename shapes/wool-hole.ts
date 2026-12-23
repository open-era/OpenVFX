import { defineShape } from '../core/define.ts';

// A chunky wool sock stretched over a foot with a torn, frayed opening. Three panels share the same hole
// geometry: the knitted front, the dark inner lining behind it, and the frayed fibres around the torn rim.
export const woolSock = defineShape({
  name: 'wool-sock-hole',
  about: 'A knitted wool sock with a ragged hole, its dark lining and the frayed fibres around the rim.',
  params: { panel: 0, hole: 0.4, pull: 0, push: 0, fray: 0.5, frays: 12, knit: 8, phase: 0, span: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Shared torn opening: it shifts and stretches toward the poking toe.
  vec2 hc = vec2(0.04 + 0.05 * p_pull, 0.10 + 0.03 * p_push);
  vec2 rel = uv - hc;
  float rr = length(rel);
  float ang = atan(rel.y, rel.x);
  vec2 ad = vec2(cos(ang), sin(ang));
  float rag = vnoise(ad * 2.3 + p_phase * 3.1) - 0.5;
  float rag2 = sin(ang * 7.0 + p_phase * 11.0);
  float R = p_hole * (1.0 + 0.10 * p_pull * p_pull + 0.08 * p_push + 0.16 * rag + 0.04 * rag2);

  if (p_panel > 1.5) {
    // Panel 2: frayed wool fibres curling out of the torn rim. Drawn in the same coordinates as the sock,
    // on a wider quad so the longest fibres stay inside the shape.
    vec2 w = uv * p_span;
    vec2 fr = w - hc;
    float frR = length(fr);
    float frA = atan(fr.y, fr.x);
    float N = max(2.0, p_frays);
    float sidx = frA / 6.2831853 * N;
    float cell = floor(sidx + 0.5);
    float off = sidx - cell;
    float hs = hash21(vec2(cell + 13.0, floor(p_phase * 53.0) + 7.0));
    float hs2 = hash21(vec2(cell + 31.0, floor(p_phase * 71.0) + 3.0));
    float len = R * (0.08 + p_fray * (0.20 + 0.62 * hs));
    float inw = R * (0.03 + 0.18 * hs2);
    float along = frR - R;
    float mask = smoothstep(-inw - 0.02, -inw + 0.02, along) * (1.0 - smoothstep(len - 0.04, len, along));
    float arc = off * (6.2831853 * max(frR, R * 0.55) / N);
    float curl = 0.040 * sin(along * 46.0 + cell * 2.7 + p_phase * 6.0) * smoothstep(0.0, 0.10, along);
    float wav = 0.020 * sin(along * 27.0 + cell * 1.7 + 0.4);
    float sway = p_pull * 0.20 * max(along, 0.0);
    float trans = arc - wav - sway - curl;
    float wd = R * (0.026 + 0.026 * hs2);
    float alpha = stroke(trans, wd) * mask;
    float tip = smoothstep(0.35, 0.95, clamp(along / max(len, 0.01), 0.0, 1.0));
    vec3 fib = mix(mix(c2, c0, 0.72), c1, tip * 0.85);
    fib = mix(fib, c0, 0.30 * hs);
    return vec4(fib, alpha);
  }

  if (p_panel > 0.5) {
    // Panel 1: shadowed inner lining visible through the opening.
    float R2 = R * 1.10 + 0.03;
    float d = rr - R2;
    float ribs = 0.5 + 0.5 * sin(ang * 16.0 + rr * 6.0 + p_phase * 6.0);
    float depthT = smoothstep(0.0, R2, rr);
    vec3 inner = mix(c0, c1, 0.25 + 0.55 * ribs);
    inner *= 0.42 + 0.42 * depthT;
    inner = mix(inner, c2 * 0.45, 0.30 * smoothstep(0.55, 0.95, vnoise(uv * 18.0 + p_phase * 9.0)));
    return vec4(inked(inner, d * 1.4), fill(d));
  }

  // Panel 0: knitted front with the torn opening cut out.
  float sockR = 0.94 + 0.015 * (vnoise(uv * 2.7 + p_phase * 5.0) - 0.5);
  float sockD = length(uv * vec2(1.10, 0.98)) - sockR;
  float d = max(sockD, R - rr);

  // Knit gathered toward the rim, leaning with the toe's swing.
  float near = exp(-max(rr - R, 0.0) * 5.5);
  vec2 ks = uv + ad * (R * 0.22 * near);
  ks.x += p_pull * 0.10 * near;
  ks.y += p_push * 0.025 * near * sin(ang * 3.0 + p_phase * 4.0);

  // Rows of V-shaped knit loops, taller than wide, braided into columns.
  vec2 g = ks * vec2(p_knit, p_knit * 0.64);
  g += 0.10 * vec2(sin(g.y * 1.1 + p_phase * 6.0), sin(g.x * 1.3 + p_phase * 4.0));
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float wob = hash21(id + p_phase * 19.0);
  vec2 c = vec2(f.x, f.y * 1.56);
  float ax = abs(c.x);
  float ld = abs(ax * 0.956 - (c.y + 0.78) * 0.293);
  float along = ax * 0.293 + (c.y + 0.78) * 0.956;
  float cap = max(max(-along, along - 1.52), 0.0);
  float leg = sqrt(ld * ld + cap * cap) - 0.20;
  float ridge = 1.0 - smoothstep(-0.03, 0.14, leg);
  float groove = smoothstep(0.00, 0.18, leg);
  float twist = 0.5 + 0.5 * sin(along * 15.0 + ax * 11.0 + wob * 6.28);

  float foldA = 0.5 + 0.5 * sin(uv.x * 3.4 + uv.y * 2.2 + p_phase * 6.0);
  float foldB = sin(uv.x * 6.0 - uv.y * 3.6 + 1.7 + p_phase * 4.0);
  float bunch = sin(rr * 16.0 - 4.0 * p_push + ang * 2.0 + p_phase * 6.0) * exp(-max(rr - R, 0.0) * 3.6);
  float ao = smoothstep(R, R + 0.22, rr);
  float fuzz = vnoise(uv * p_knit * 4.5 + p_phase * 23.0);
  float lit = 0.46 + 0.18 * foldA + 0.06 * foldB + 0.07 * bunch - 0.15 * (1.0 - ao);
  lit += 0.52 * ridge * (0.62 + 0.30 * twist + 0.10 * wob);
  lit += 0.12 * (fuzz - 0.5);
  vec3 yarn = mix(c1, c0, clamp(0.16 + 0.86 * lit - 0.16 * groove, 0.0, 1.0));

  // A few coloured yarn flecks and the glossy tops of the loops.
  float fleck = step(0.88, hash21(id * 1.7 + p_phase * 13.0));
  float gloss = 0.26 * smoothstep(0.55, 0.9, ridge) * twist + 0.55 * fleck * ridge;
  yarn = mix(yarn, c2, clamp(gloss, 0.0, 1.0));
  yarn = mix(yarn, c1 * 0.60, 0.52 * groove);

  // Ribbed cuff band across the bottom of the sock.
  float cuffM = (1.0 - smoothstep(-0.66, -0.60, uv.y));
  float ribs = 0.5 + 0.5 * sin(ks.x * p_knit * 14.0 + p_phase * 3.0);
  vec3 cuffC = mix(c1 * 0.72, c0, 0.25 + 0.60 * ribs);
  cuffC = mix(cuffC, c2, 0.30 * smoothstep(0.55, 0.95, ribs));
  yarn = mix(yarn, cuffC, cuffM);
  float hem = 1.0 - smoothstep(0.015, 0.05, abs(uv.y + 0.63));
  yarn = mix(yarn, c2, 0.55 * hem);

  // Rolled trim around the sock edge.
  float trim = 1.0 - smoothstep(0.015, 0.05, -sockD);
  yarn = mix(yarn, c2, 0.55 * trim);
  return vec4(inked(yarn, d), fill(d));
}`,
});

// The plump toe squeezing out of the opening: a shaded body and a separate nail panel that share the
// same bend so the layers line up.
export const toeWiggle = defineShape({
  name: 'toe-wiggle',
  about: 'A rounded toe squeezed through a narrow neck, with a toenail panel and a soft highlight.',
  params: { panel: 0, swing: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float bend = p_swing * 0.12 * (uv.y + 0.4);
  vec2 q = uv - vec2(bend, 0.0);

  if (p_panel > 0.5) {
    // The nail sits on the upper part of the toe, with a curved base and a darker rim.
    vec2 nc = q - vec2(0.02, 0.30);
    float nx = nc.x / 0.36;
    float ny = (nc.y + 0.06 * nx * nx) / 0.27;
    vec2 ne = vec2(nx, ny);
    float nd = (length(ne) - 1.0) * 0.27;
    float top = smoothstep(-0.85, 0.55, ny);
    vec3 nailc = mix(c1, c0, 0.45 + 0.55 * top);
    float rim = smoothstep(-0.10, -0.02, nd);
    nailc = mix(nailc, c1 * 0.80, 0.55 * rim);
    float cut = smoothstep(0.50, 0.95, -ny);
    nailc = mix(nailc, c1, 0.55 * cut);
    float sh = 1.0 - smoothstep(0.04, 0.30, abs(nx + 0.42 * ny + 0.20));
    sh *= 1.0 - smoothstep(0.25, 0.95, length(ne * vec2(0.8, 1.0)));
    nailc = mix(nailc, c2, 0.70 * sh);
    return vec4(inked(nailc, nd), fill(nd));
  }

  // Body: narrower at the base where it squeezes out, round and full above.
  vec2 base = q - vec2(0.0, 0.02);
  float taper = mix(0.60, 1.0, smoothstep(-0.78, 0.22, base.y));
  vec2 e = vec2(base.x / (0.76 * taper), base.y / 0.84);
  float rr = length(e);
  float d = (rr - 1.0) * 0.74;
  float ang = atan(e.y, e.x);
  d += 0.010 * sin(ang * 5.0 + p_phase * 6.0);
  float h = sqrt(max(0.0, 1.0 - rr * rr));
  vec3 n = normalize(vec3(e.x, e.y, h * 0.85 + 0.15));
  vec3 L = normalize(vec3(-0.42, 0.60, 0.68));
  float dif = clamp(dot(n, L), 0.0, 1.0);
  vec3 skin = mix(c1, c0, clamp(0.22 + 0.92 * dif, 0.0, 1.0));
  skin = mix(skin, c1, 0.50 * pow(1.0 - clamp(n.z, 0.0, 1.0), 1.8));
  float hl = 1.0 - smoothstep(0.0, 0.40, length(e - vec2(-0.34, 0.40)));
  skin = mix(skin, c2, 0.42 * hl);
  float pinch = (1.0 - smoothstep(-0.80, -0.28, base.y));
  skin = mix(skin, c1 * 0.72, 0.50 * pinch);
  float wr = 0.5 + 0.5 * sin(base.x * 22.0 + base.y * 9.0 + p_phase * 8.0);
  skin = mix(skin, c1, 0.16 * pinch * wr);
  return vec4(inked(skin, d), fill(d));
}`,
});
