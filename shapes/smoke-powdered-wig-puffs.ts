// Shapes for smoke.powdered-wig-puffs: rosewood dressing box lid, scalloped hare-fur puff,
// pillowy multi-lobed powder bloom and angled lamplight shaft. All WGSL-portable.
import { defineShape } from '../core/define.ts';

/** Curved rosewood dressing box lid rim & cushioned top receiving the double tap. */
export const dressingLid = defineShape({
  name: 'dressing-lid',
  about: 'A curved oval dressing box lid with a bevelled rim, decorative inset ring and front clasp.',
  params: { open: 1, press: 0, sheen: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_open, 0.001);
  vec2 q = uv / s;
  float dip = p_press * 0.14;
  vec2 topC = vec2(0.0, 0.14 - dip);
  vec2 baseC = vec2(0.0, -0.14 - dip * 0.65);

  float dTop = (length((q - topC) / vec2(0.82, 0.42)) - 1.0) * 0.50;
  float dBase = (length((q - baseC) / vec2(0.86, 0.46)) - 1.0) * 0.50;
  float dBody = min(dTop, dBase);
  float dInset = (length((q - topC) / vec2(0.62, 0.28)) - 1.0) * 0.46;
  float dClasp = (length((q - vec2(0.0, -0.44 - dip * 0.7)) / vec2(0.14, 0.15)) - 1.0) * 0.22;

  float isTop = fillw(dTop, 0.45);
  float rimLine = stroke(dInset, max(0.028, PIXEL * 0.9));
  float clasp = fillw(dClasp, 0.24);
  float sheenBand = (1.0 - smoothstep(0.0, 0.32, abs((q.x - 0.12) * 0.72 - (q.y - topC.y) * 0.65))) * isTop * p_sheen;

  vec3 col = mix(c0, c1, isTop);
  col = mix(col, c2, clamp(max(max(rimLine * 0.85, clasp), sheenBand * 0.55), 0.0, 1.0));

  float bodyA = fill(dBody);
  float glowA = EDGE * 0.22 * halo(max(dBody, 0.0), 0.14) * (1.0 - smoothstep(0.80, 0.98, length(uv)));
  float a = max(bodyA, glowA) * step(0.03, p_open);
  return vec4(inked(col, dBody), a);
}`,
});

/** Scalloped hare-fur powder puff with a pinched satin ribbon bow handle on top. */
export const harePuff = defineShape({
  name: 'hare-puff',
  about: 'A plump scalloped hare-fur powder puff topped with a satin ribbon bow.',
  params: { scale: 1, squash: 0, fur: 0.07 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;
  float sq = clamp(p_squash, 0.0, 0.45);
  q.x /= (1.0 + sq * 0.42);
  q.y = (q.y + 0.24) / (1.0 - sq * 0.34) - 0.24;

  vec2 pf = q - vec2(0.0, -0.10);
  vec2 ef = vec2(pf.x / 0.72, pf.y / 0.48);
  float ang = atan(ef.y, ef.x);
  float ruffle = p_fur * (0.65 * sin(ang * 7.0 + SEED * 6.2831853) + 0.35 * cos(ang * 11.0 - SEED * 9.424778));
  float dPad = (length(ef) - (0.86 + ruffle)) * 0.50;

  vec2 pr = q - vec2(0.0, 0.42);
  float dLeft = (length(vec2((pr.x + 0.20) / 0.24, (pr.y - 0.04) / 0.15)) - 1.0) * 0.22;
  float dRight = (length(vec2((pr.x - 0.20) / 0.24, (pr.y - 0.04) / 0.15)) - 1.0) * 0.22;
  float dKnot = length(pr) - 0.12;
  float dRibbon = min(min(dLeft, dRight), dKnot);

  float dAll = min(dPad, dRibbon);
  float grad = clamp(pf.y * 0.95 + 0.52, 0.0, 1.0);
  vec3 furCol = mix(c2, c1, smoothstep(0.14, 0.84, grad));
  float isRib = 1.0 - smoothstep(-0.02, 0.02, dRibbon - dPad);
  vec3 col = mix(furCol, c0, isRib);

  float solidA = fill(dAll);
  float glowA = EDGE * 0.30 * halo(max(dPad, 0.0), 0.16) * (1.0 - smoothstep(0.82, 0.98, length(uv)));
  float a = max(solidA, glowA) * step(0.03, p_scale);
  return vec4(inked(col, dAll), a);
}`,
});

/** Round billowing multi-lobed powder bloom lit from upper-right, dissolving cleanly from its rim. */
export const puffBloom = defineShape({
  name: 'puff-bloom',
  about: 'A soft multi-lobed round powder cloud lit from above that swells, hangs and thins smoothly.',
  params: { swell: 0.85, flatten: 0, billow: 0.12, glow: 0.75, erode: 0 },
  thin: '',
  glsl: `float sminPuff(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float sw = max(p_swell, 0.001);
  vec2 q = uv / sw;
  float fl = clamp(p_flatten, 0.0, 0.45);
  q.x /= (1.0 + fl * 0.26);
  q.y *= (1.0 + fl * 0.22);

  float rot = (SEED - 0.5) * 0.9;
  vec2 qr = rot2(rot) * q;

  float d = length(q - vec2(0.0, 0.05)) - 0.46;
  float d1 = length(qr - vec2(-0.32, 0.16)) - 0.34;
  float d2 = length(qr - vec2(0.32, 0.18)) - 0.35;
  float d3 = length(qr - vec2(-0.34, -0.18)) - 0.31;
  float d4 = length(qr - vec2(0.34, -0.16)) - 0.32;
  float d5 = length(qr - vec2(0.02, 0.30)) - 0.30;

  d = sminPuff(d, d1, 0.20);
  d = sminPuff(d, d2, 0.20);
  d = sminPuff(d, d3, 0.18);
  d = sminPuff(d, d4, 0.18);
  d = sminPuff(d, d5, 0.18);

  float n = vnoise(q * 3.1 + vec2(fract(SEED * 13.7) * 9.0, U * 0.55));
  d += p_billow * (n - 0.48);

  float er = clamp(p_erode, 0.0, 1.0);
  float nErode = vnoise(q * 4.4 + vec2(fract(SEED * 27.3) * 11.0, 2.3));
  d += er * (0.64 + 0.18 * nErode);

  float lit = clamp(dot(q, vec2(0.46, 0.88)) * 0.78 + 0.48, 0.0, 1.0);
  float plump = smoothstep(0.0, 0.42, -d);
  vec3 col = mix(c2, c1, smoothstep(0.10, 0.62, lit));
  col = mix(col, c0, smoothstep(0.44, 0.92, lit) * (0.45 + 0.55 * plump));

  float bodyA = fill(d);
  float edgeFade = 1.0 - smoothstep(0.76, 0.98, length(uv));
  float haloA = EDGE * 0.44 * p_glow * (1.0 - er) * halo(max(d, 0.0), 0.22) * edgeFade;
  float a = max(bodyA, haloA) * step(0.03, p_swell);
  return vec4(inked(col, d), a);
}`,
});

/** Warm angled lamplight shaft slanting down across the hanging powder cloud and pooling above the lid. */
export const lampBeam = defineShape({
  name: 'smoke-powdered-wig-puffs-lamp-beam',
  about: 'An angled shaft of warm lamplight illuminating hanging powder softly in glow themes and as crisp rounded sunbeam rays in flat themes.',
  params: { width: 0.36, tilt: -0.32, strength: 0.72 },
  thin: 'width',
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  vec2 r = rot2(p_tilt) * (uv - vec2(0.05, 0.08));
  float halfW = max(p_width, 0.001) * (0.52 + 0.48 * clamp(0.5 - r.y * 0.5, 0.0, 1.0));

  // Fade cleanly above the dressing box lid (uv.y near -0.70) and before top/side quad edges.
  float topFade = 1.0 - smoothstep(0.45, 0.94, uv.y);
  float botFade = smoothstep(-0.78, -0.22, uv.y);
  float sideFade = 1.0 - smoothstep(0.62, 0.96, abs(uv.x));
  float env = topFade * botFade * sideFade;

  float spine = 1.0 - clamp(abs(r.x) / max(halfW, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c2, smoothstep(0.15, 0.68, spine));
  col = mix(col, c1, smoothstep(0.55, 0.96, spine));

  float softMain = smoothstep(halfW * 1.55, 0.0, abs(r.x));
  float softSide = 0.50 * smoothstep(halfW * 0.55, 0.0, abs(r.x - halfW * 1.42));
  float softA = clamp(max(softMain, softSide) * env * p_strength, 0.0, 1.0);

  // In flat themes (toon/pixel): two crisp rounded capsule gleam streaks framing the upper-right
  // behind the bloom crown, vanishing cleanly before thinning into a 1px hairline.
  float rad1 = halfW * 0.24;
  float rad2 = halfW * 0.16;
  float ray1 = segDist(r, vec2(-halfW * 0.28, -0.18), vec2(-halfW * 0.28, 0.56)) - rad1;
  float ray2 = segDist(r, vec2(halfW * 0.48, -0.08), vec2(halfW * 0.48, 0.44)) - rad2;
  float dFlat = min(ray1, ray2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatA = fillw(dFlat, 0.30) * step(0.08, env) * step(max(0.085, px * 2.5), halfW);

  float a = EDGE > 0.2 ? softA : flatA;
  return vec4(col, a);
}`,
});
