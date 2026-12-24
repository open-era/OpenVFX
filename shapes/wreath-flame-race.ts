import { defineShape } from '../core/define.ts';

/** A layered blossom: rounded outer petals, a smaller turned whorl and a seeded pollen heart. */
export const wreathBloom = defineShape({
  name: 'wreath-bloom',
  about: 'A full blossom with two whorls of petals and a seeded pollen heart, shaded from throat to tips.',
  params: { petals: 5, heart: 0.22, plump: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float sector = 6.2831853 / p_petals;
  float ang = atan(uv.y, uv.x + 0.00001);
  float a = mod(ang + sector * 0.5, sector) - sector * 0.5;
  vec2 q = r * vec2(cos(a), sin(a));
  float halfw = sin(sector * 0.5);
  // outer whorl: broad rounded petal with a tiny cleft at the tip
  float t = clamp((q.x - 0.06) / 0.86, 0.0, 1.0);
  float wid = (0.09 + 0.27 * sin(3.14159 * pow(t, 0.78))) * p_plump * halfw * 1.7;
  float notch = 0.04 * (1.0 - smoothstep(0.0, 0.08, abs(q.y))) * smoothstep(0.70, 0.95, q.x);
  float px = (q.x - notch - 0.49) / 0.45;
  float py = q.y / max(wid, 0.001);
  float dPetal = (length(vec2(px, py)) - 1.0) * 0.40;
  float fold = smoothstep(-wid, wid, q.y);
  float rib = exp(-(q.y * q.y) / max(wid * wid * 0.09, 0.0001)) * (1.0 - smoothstep(0.52, 0.95, t));
  vec3 petal = mix(c1, c0, 0.20 + 0.80 * smoothstep(0.12, 0.84, q.x));
  petal = mix(petal, c0, 0.28 * fold);
  petal = mix(petal, c1, 0.45 * rib);
  // inner whorl, turned half a sector and shorter
  float a2 = mod(ang + sector, sector) - sector * 0.5;
  vec2 q2 = r * vec2(cos(a2), sin(a2));
  float t2 = clamp((q2.x - 0.05) / 0.50, 0.0, 1.0);
  float wid2 = (0.06 + 0.19 * sin(3.14159 * pow(t2, 0.82))) * p_plump * halfw * 1.45;
  float px2 = (q2.x - 0.29) / 0.26;
  float py2 = q2.y / max(wid2, 0.001);
  float dInner = (length(vec2(px2, py2)) - 1.0) * 0.25;
  vec3 inner = mix(c0, c2, 0.30 + 0.70 * t2);
  inner = mix(inner, c1, 0.32 * (1.0 - smoothstep(-wid2, wid2, q2.y)));
  // pollen heart with a ring of seed dots
  float dHeart = r - p_heart;
  float seeds = 0.5 + 0.5 * cos(ang * 7.0 + 0.5);
  vec3 heart = mix(c2, c1, 0.30 + 0.35 * seeds);
  heart = mix(heart, c0, 0.40 * smoothstep(0.85, 1.0, seeds));
  vec3 paint = petal;
  paint = mix(paint, inner, fillw(dInner, 0.42));
  paint = mix(paint, heart, fillw(dHeart, 0.34));
  float d = min(min(dPetal, dInner), dHeart);
  float alpha = max(fill(dPetal), max(fillw(dInner, 0.42), fillw(dHeart, 0.34)));
  return vec4(inked(paint, d), alpha);
}`,
});

/** An upright flame tongue: swaying pointed body, flickering belly and a hot inner heart. */
export const wreathFlame = defineShape({
  name: 'wreath-flame',
  about: 'An upright flame tongue with a swaying pointed body, a flickering belly and a hot inner heart.',
  params: { curl: 0.75, core: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float y = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float t = T * 6.2 + PLAY * 6.2831853;
  float sway = p_curl * 0.55 * y * y * (0.55 * sin(t + y * 2.3) + 0.25 * sin(t * 1.7 + y * 4.9 + 1.1));
  float cx = uv.x - sway;
  float belly = pow(max(sin(3.14159 * clamp(pow(y, 0.72), 0.0, 1.0)), 0.0), 0.9);
  float flick = 0.84 + 0.16 * sin(t * 1.4 + y * 5.5 + cx * 1.8);
  float w = 0.58 * belly * flick * smoothstep(0.0, 0.1, y);
  float dShape = max(abs(cx) - w, max(-uv.y - 0.86, uv.y - 0.9));
  float wHot = 0.32 * pow(max(sin(3.14159 * clamp(y * 1.12, 0.0, 1.0)), 0.0), 0.9) * flick * smoothstep(0.0, 0.12, y);
  float dHot = abs(cx - sway * 0.35) - wHot;
  float hot = fillw(dHot, 0.3) * (1.0 - smoothstep(0.50, 0.95, y));
  vec3 body = mix(c1, c0, smoothstep(0.04, 0.58, y));
  vec3 paint = mix(body, c2, p_core * hot);
  return vec4(inked(paint, dShape), fill(dShape));
}`,
});
