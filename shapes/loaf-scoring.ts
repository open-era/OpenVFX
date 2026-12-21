import { defineShape } from '../core/define.ts';

export const loafDome = defineShape({
  name: 'loaf-scoring-dome',
  about: 'A round crusty boule seen from the front, with a flattened baked foot, flour dusting, toasted blisters and a ground shadow.',
  params: { flour: 0.7, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 shq = (uv - vec2(0.0, -0.76)) / vec2(0.84, 0.12);
  float sd = length(shq) - 1.0;
  float shadow = EDGE > 0.2 ? halo(max(sd, 0.0), 0.10) : fillw(sd, 0.22);
  vec2 q = vec2(uv.x / 0.88, (uv.y - 0.08) / 0.70);
  float e = pow(pow(abs(q.x), 2.3) + pow(abs(q.y), 2.3), 0.4348);
  float dome = (e - 1.0) * 0.70;
  float d = max(dome, -(uv.y + 0.55));
  float cov = fillw(d, 0.65);
  float lit = smoothstep(-0.56, 0.52, uv.y + 0.16 * uv.x);
  vec3 crust = mix(c1, c0, lit);
  crust = mix(crust, c2, 0.15 * smoothstep(0.34, 0.74, uv.y + 0.10 * uv.x));
  float mott = fbm(uv * vec2(3.4, 2.6) + p_grain * 0.8 + 7.0);
  crust = mix(crust, c1 * 0.72, 0.55 * smoothstep(0.42, 0.62, mott));
  crust = mix(crust, c2, 0.16 * smoothstep(0.58, 0.74, 1.0 - mott) * smoothstep(-0.10, 0.50, uv.y));
  crust = mix(crust, c1 * 0.62, 0.72 * (1.0 - smoothstep(-0.56, -0.26, uv.y)));
  vec2 gg = uv * vec2(9.0, 6.0) + p_grain;
  float spot = length(fract(gg) - 0.5);
  float toast = hash21(floor(gg) + 4.7);
  crust *= 1.0 - 0.34 * step(0.70, toast) * fillw(spot - 0.23, 0.20);
  float fn = fbm(uv * vec2(5.0, 4.0) + p_grain * 1.3);
  float top = smoothstep(0.0, 0.40, uv.y + 0.22 * uv.x);
  float grainful = 0.55 + 0.45 * smoothstep(0.35, 0.65, vnoise(uv * 16.0 + p_grain));
  float dust = smoothstep(0.42, 0.60, fn) * grainful * top * p_flour;
  crust = mix(crust, c2, 0.78 * clamp(dust, 0.0, 1.0));
  vec2 sg = uv * vec2(24.0, 16.0) + p_grain * 2.0;
  float speck = fillw(length(fract(sg) - 0.5) - 0.17, 0.10) * step(0.55, hash21(floor(sg) + 3.1)) * top * p_flour;
  crust = mix(crust, c2, 0.90 * clamp(speck, 0.0, 1.0));
  vec3 body = inked(crust, d);
  vec3 col = mix(c1 * 0.34, body, cov);
  float shA = EDGE > 0.2 ? 0.55 : 1.0;
  float a = cov + (1.0 - cov) * shadow * shA;
  return vec4(col, a);
}`,
});

export const scoreSlit = defineShape({
  name: 'loaf-scoring-slit',
  about: 'A shallow crescent score across the crust that opens behind the blade tip into pale crumb, toasted walls and a raised lip.',
  params: { tip: 0, depth: 0, curve: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float ux = uv.x / 0.88;
  float s = clamp((ux + 1.0) * 0.5, 0.0, 1.0);
  float cut = p_tip - s;
  float y0 = p_curve * (ux * ux - 0.38);
  float y = uv.y - y0;
  float ay = abs(y);
  float prof = pow(max(sin(3.14159265 * s), 0.0), 0.40);
  float exists = smoothstep(0.0, 0.05, cut);
  float reveal = smoothstep(0.0, 0.06, cut);
  float w = p_depth * prof * reveal;
  float lipAmt = exists * smoothstep(0.0, 0.05, min(s, 1.0 - s));
  float lip = (0.42 * w + 0.075) * lipAmt;
  float rim = (0.14 * w + 0.040) * lipAmt;
  float edge = w + lip + rim;
  float a = fillw(ay - edge, 0.22) * exists;
  a *= smoothstep(0.0, 0.02, s) * smoothstep(0.0, 0.02, 1.0 - s);
  vec3 col = c0 * 0.40;
  vec3 lipCol = mix(c0, c2, 0.15);
  col = mix(col, lipCol, fillw(ay - (w + lip), 0.20) * exists);
  vec3 wall = mix(c0, c0 * 0.55, smoothstep(0.55 * w, w + 0.001, ay));
  col = mix(col, wall, fillw(ay - w, 0.16) * exists);
  vec3 crumb = mix(c1, c0, 0.30 * smoothstep(0.15, 0.56, ay / max(w, 0.0001)));
  col = mix(col, crumb, fillw(ay - w * 0.50, 0.13) * exists);
  return vec4(col, a);
}`,
});

export const scoringBlade = defineShape({
  name: 'loaf-scoring-blade',
  about: 'A slim curved scoring blade on a short wooden handle, its cutting tip leading to the right with a gleam that travels along the steel.',
  params: { sweep: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float bx = uv.x;
  float yb = uv.y - 0.04 - 0.10 * bx * bx;
  float bh = 0.150 * smoothstep(-0.36, -0.14, bx) * (1.0 - 0.72 * smoothstep(0.20, 0.88, bx));
  float bladeD = max(abs(yb) - bh, max(-0.40 - bx, bx - 0.88));
  vec2 hb = vec2(clamp(bx, -0.86, -0.22), yb);
  float handleD = length(vec2(bx - hb.x, yb)) - 0.185;
  handleD = max(handleD, max(-0.92 - bx, bx + 0.16));
  float dBody = min(bladeD, handleD);
  float isHandle = fillw(handleD + 0.015, 0.30);
  float spine = fillw(abs(yb + bh * 0.54) - (bh * 0.28 + 0.005), 0.26);
  float edgeLine = fillw(yb - bh + 0.032, 0.16);
  vec3 metal = mix(c0 * 0.62, c0, smoothstep(-0.11, 0.09, yb));
  metal = mix(metal, c2, 0.66 * spine * fillw(bladeD, 0.3));
  metal = mix(metal, c2, 0.45 * edgeLine * fillw(bladeD, 0.3));
  float gl = clamp((bx + 0.24) / 1.04, 0.0, 1.0);
  float dv = (gl - p_sweep) * 4.2;
  float sweep = exp(-dv * dv);
  metal = mix(metal, c2, 0.70 * sweep * fillw(bladeD, 0.3));
  float grain = 0.5 + 0.5 * sin(bx * 26.0 + yb * 14.0 + 1.3);
  vec3 wood = mix(c1 * 0.62, c1, smoothstep(0.0, 0.14, abs(yb)));
  wood = mix(wood, c1 * 0.50, 0.35 * grain);
  wood = mix(wood, c2, 0.58 * fillw(abs(bx + 0.27) - 0.052, 0.22));
  wood = mix(wood, c2, 0.58 * fillw(length(vec2(bx + 0.68, yb)) - 0.040, 0.14));
  vec3 col = mix(metal, wood, isHandle);
  col = inked(col, dBody);
  return vec4(col, fillw(dBody, 0.75));
}`,
});
