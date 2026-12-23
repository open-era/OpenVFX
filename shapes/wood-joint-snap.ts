import { defineShape } from '../core/define.ts';

/** Upright timber post with a mortise socket, a wooden peg and a creeping seam that opens onto a torn tenon stub. */
export const jointPost = defineShape({
  name: 'joint-post',
  about: 'An upright oak post with a mortise socket, a dowel peg through its face, a creeping crack and a torn tenon stub.',
  params: { grain: 0.5, split: 0, seam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.855, 0.895);
  float body = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.045;
  float soft = step(0.2, EDGE);
  float across = clamp((uv.x + 0.9) / 1.8, 0.0, 1.0);
  vec3 wood = mix(c0, c1, 0.16 + 0.50 * across);
  float g1 = sin(uv.x * 16.0 + p_grain * 4.0 + 1.3 * sin(uv.y * 3.2 + p_grain * 2.0));
  float g2 = sin(uv.x * 43.0 + p_grain * 7.0 + 0.8 * sin(uv.y * 8.0));
  float gmix = 0.62 * g1 + 0.38 * g2;
  float fibre = mix(step(0.56, gmix), smoothstep(0.68, 0.97, gmix), soft);
  wood = mix(wood, c1, (0.30 + 0.20 * (1.0 - soft)) * fibre);
  vec2 kc = vec2(-0.34 - 0.22 * p_grain, -0.44 + 0.24 * p_grain);
  float kr = length((uv - kc) * vec2(1.0, 1.7));
  float knot = exp(-kr * kr * 16.0);
  wood = mix(wood, c1, (0.48 + 0.12 * (1.0 - soft)) * knot);
  wood = mix(wood, c2, 0.24 * knot * (0.5 + 0.5 * cos(kr * 36.0)));
  float lit = smoothstep(-0.9, -0.68, uv.x) * (1.0 - smoothstep(-0.68, -0.45, uv.x));
  wood = mix(wood, c2, (0.42 + 0.20 * (1.0 - soft)) * lit);
  float top = smoothstep(0.78, 0.9, uv.y) * (1.0 - smoothstep(0.905, 0.94, uv.y));
  wood = mix(wood, c2, (0.32 + 0.18 * (1.0 - soft)) * top);
  wood *= 1.0 - 0.38 * smoothstep(0.72, 0.9, uv.x);
  float cap = smoothstep(0.880, 0.905, uv.y);
  float er = length(vec2((uv.y - 0.93) * 9.0, uv.x * 1.3));
  vec3 endWood = mix(c0 * 1.15, c2, 0.22) * (0.82 + 0.16 * cos(er * 15.0 + p_grain * 5.0));
  wood = mix(wood, endWood, cap * 0.82);

  float slotD = max(abs(uv.x - 0.60) - 0.30, abs(uv.y) - 0.125) - 0.012;
  float groove = fill(abs(slotD) - 0.016) * (1.0 - p_split);
  wood = mix(wood, c1 * 0.25, groove * 0.92);

  float open = fill(slotD) * p_split;
  wood = mix(wood, c1 * 0.18, open * 0.96);
  float jag = 0.05 * sin(uv.y * 58.0 + p_grain * 5.0) + 0.03 * sin(uv.y * 25.0 + 1.3);
  float leaf = 0.50 + jag;
  float stubD = max(max(leaf - uv.x, uv.x - 0.92), abs(uv.y) - 0.106);
  float stub = fill(stubD);
  float sfib = 0.5 + 0.5 * sin(uv.y * 71.0 + p_grain * 9.0 + 2.0 * sin(uv.x * 8.0));
  vec3 stubCol = mix(c0 * 1.28, c1, 0.22 + 0.30 * sfib);
  stubCol = mix(stubCol, c2, 0.16 + 0.14 * sfib);
  stubCol *= 0.86 + 0.16 * smoothstep(-0.02, 0.02, uv.x - leaf);
  wood = mix(wood, stubCol, open * stub * 0.96);
  float lip = fill(abs(stubD) - 0.018) * (1.0 - stub);
  wood = mix(wood, c2, open * lip * 0.55);

  vec2 puv = (uv - vec2(0.585, 0.0)) / 0.086;
  float pr = length(puv);
  float peg = fill((pr - 1.0) * 0.086);
  float pegShadow = fill((pr - 1.26) * 0.086);
  vec3 pegCol = mix(c0 * 1.18, c2, 0.34) * (0.86 + 0.16 * cos(pr * 23.0 + p_grain * 6.0));
  pegCol = mix(pegCol, c1, smoothstep(0.70, 1.0, pr) * 0.75);
  wood = mix(wood, c1 * 0.38, pegShadow * 0.65);
  wood = mix(wood, pegCol, peg * (1.0 - p_split * smoothstep(0.86, 1.0, pr) * 0.45));

  float seamY1 = 0.175 + 0.045 * sin(uv.x * 11.0 + p_grain * 5.0) + 0.022 * sin(uv.x * 27.0 + 0.8);
  float seamY2 = -0.170 - 0.040 * sin(uv.x * 13.0 + p_grain * 3.0 + 1.0);
  float seamX = 0.30 - 1.22 * p_seam;
  float s1 = fill(max(abs(uv.y - seamY1) - 0.021, max(uv.x - 0.30, seamX - uv.x)));
  float s2 = fill(max(abs(uv.y - seamY2) - 0.017, max(uv.x - 0.30, seamX - uv.x))) * 0.85;
  float seam = max(s1, s2);
  wood = mix(wood, c1 * 0.06, seam * 0.96);
  float l1 = fill(max(abs(abs(uv.y - seamY1) - 0.021) - 0.030, max(uv.x - 0.30, seamX - uv.x)));
  float l2 = fill(max(abs(abs(uv.y - seamY2) - 0.017) - 0.026, max(uv.x - 0.30, seamX - uv.x))) * 0.8;
  wood = mix(wood, c2, max(l1, l2) * (1.0 - seam) * 0.44);

  return vec4(inked(wood, body), fill(body));
}`,
});

/** Horizontal timber rail with lengthwise grain, a knot and a jagged broken end after the snap. */
export const jointBeam = defineShape({
  name: 'joint-beam',
  about: 'A horizontal oak rail with lengthwise grain, end grain at the cut and a jagged torn break at the joint end.',
  params: { grain: 0.5, split: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float jag = 0.075 * sin(uv.y * 44.0 + p_grain * 6.0) + 0.045 * sin(uv.y * 19.0 + 1.7 + p_grain * 3.0);
  float left = -0.94 + p_split * (0.10 + jag);
  float cx = 0.5 * (0.92 + left);
  float hx = 0.5 * (0.92 - left);
  vec2 q = abs(uv - vec2(cx, 0.0)) - vec2(max(hx - 0.055, 0.01), 0.645);
  float dBar = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.055;
  float up = clamp((uv.y + 0.70) / 1.40, 0.0, 1.0);
  vec3 wood = mix(c1, c0, 0.20 + 0.68 * up);
  float g1 = sin(uv.y * 15.0 + p_grain * 5.0 + 1.6 * sin(uv.x * 3.4 + p_grain * 2.0));
  float g2 = sin(uv.y * 39.0 + p_grain * 8.0 + 0.8 * sin(uv.x * 7.0));
  float gmix = 0.62 * g1 + 0.38 * g2;
  float fibre = mix(step(0.56, gmix), smoothstep(0.68, 0.97, gmix), soft);
  wood = mix(wood, c1, (0.28 + 0.20 * (1.0 - soft)) * fibre);
  vec2 kc = vec2(0.30 + 0.22 * p_grain, -0.16 + 0.28 * p_grain);
  float kr = length((uv - kc) * vec2(1.0, 1.9));
  float knot = exp(-kr * kr * 15.0);
  wood = mix(wood, c1, (0.46 + 0.12 * (1.0 - soft)) * knot);
  wood = mix(wood, c2, 0.22 * knot * (0.5 + 0.5 * cos(kr * 34.0)));
  float topEdge = smoothstep(0.58, 0.695, uv.y);
  wood = mix(wood, c2, (0.42 + 0.22 * (1.0 - soft)) * topEdge);
  wood *= 0.78 + 0.22 * smoothstep(-0.70, 0.10, uv.y);
  float cap = smoothstep(0.82, 0.88, uv.x);
  float er = length(vec2((uv.x - 0.94) * 7.0, uv.y * 1.35));
  vec3 endWood = mix(c0 * 1.15, c2, 0.22) * (0.82 + 0.16 * cos(er * 14.0 + p_grain * 5.0));
  wood = mix(wood, endWood, cap * 0.88);
  wood *= 1.0 - 0.18 * fill(abs(uv.y - 0.56) - 0.018) * (1.0 - topEdge);
  float torn = p_split * (1.0 - smoothstep(left, left + 0.22, uv.x));
  float tfib = 0.5 + 0.5 * sin(uv.y * 68.0 + p_grain * 7.0 + 1.5 * sin(uv.x * 9.0));
  vec3 tornCol = mix(c0 * 1.28, c1, 0.20 + 0.30 * tfib);
  tornCol = mix(tornCol, c2, 0.14 + 0.14 * tfib);
  wood = mix(wood, tornCol, torn * 0.86);
  float blip = fill(max(abs(uv.x - left - 0.03) - 0.024, abs(uv.y) - 0.66));
  wood = mix(wood, c2, p_split * blip * (1.0 - torn) * 0.45);
  return vec4(inked(wood, dBar), fill(dBar));
}`,
});

/** A four-point flash star with shorter diagonal rays and a soft halo in soft themes. */
export const jointGlint = defineShape({
  name: 'joint-glint',
  about: 'A four-pointed glint with short diagonal rays, a hot core and a soft halo in soft themes.',
  params: { sharp: 6.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float th = r > 1e-4 ? atan(uv.y, uv.x) : 0.0;
  float c2t = abs(cos(2.0 * th));
  float s2t = abs(sin(2.0 * th));
  float reach = 0.08 + 0.64 * max(pow(c2t, p_sharp), 0.42 * pow(s2t, p_sharp * 1.15));
  float d = r - reach;
  float body = fill(d);
  float core = fill(r - 0.16);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.0, 0.50, r)));
  col = mix(col, c0, core);
  float soft = step(0.2, EDGE);
  float glowA = soft * 0.62 * halo(max(d, 0.0), 0.24);
  vec3 outCol = mix(c2, col, smoothstep(0.0, 0.40, body));
  return vec4(outCol, max(body, glowA));
}`,
});
