// Shapes for liquid.paint-swell-on-clay: a handmade pressed clay slab and the thick lobed puddle of wet paint
// spreading over it. The slab shader repeats the puddle's outline so the clay darkens where the paint soaks in.
import { defineShape } from '../core/define.ts';

/**
 * A handmade slab of soft pressed clay seen from above: rounded irregular outline, coil ridges, hairline cracks,
 * pale grit and a damp darkened halo where the paint soaks into the surface. c0 lit clay, c1 shaded clay and grooves,
 * c2 pale highlight and grit. `erode` dissolves it away.
 */
export const claySlab = defineShape({
  name: 'paint-clay-slab',
  about: 'A pressed clay slab with coil ridges, hairline cracks and a damp halo where paint soaks in.',
  params: { erode: 0, rw: 1.5, rh: 1.4, front: 1, lobes: 6, turn: 0, damp: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 0.036 * (vnoise(uv * 2.1 + p_turn) - 0.5) + 0.018 * cos(ang * 3.0 + p_turn * 1.1) + 0.012 * cos(ang * 5.0 - 0.7);
  vec2 b = abs(uv) - vec2(0.72, 0.68);
  float box = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.12 + wob;
  float dn = box + p_erode * (1.38 + 0.40 * (vnoise(uv * 4.1 + 4.3) - 0.5));
  if (dn > 0.0) return vec4(0.0);
  float grain = fbm(uv * 5.2 + p_turn * 0.6);
  float fine = vnoise(uv * 19.0 + 2.7);
  float r = length(uv * vec2(1.0, 1.08));
  float coil = 0.5 + 0.5 * sin(r * 11.0 + fbm(uv * 3.4 + 1.3) * 5.2 + p_turn);
  float smudge = fbm(uv * 2.4 - 1.7 + p_turn * 0.4);
  float dir = clamp(0.52 - 0.40 * (uv.x * 0.58 - uv.y * 0.72), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(-0.10, 0.72, dir + (grain - 0.5) * 0.22 + (coil - 0.5) * 0.07 + (smudge - 0.5) * 0.14));
  float cr = abs(fbm(uv * 4.3 + 2.9 + p_turn * 0.3) - 0.5);
  float crack = (1.0 - smoothstep(0.0, 0.028, cr)) * smoothstep(0.22, 0.50, r);
  body = mix(body, c1, crack * 0.85);
  body = mix(body, c2, smoothstep(0.86, 0.97, fine) * 0.45);
  float coilHi = smoothstep(0.55, 0.85, coil) * (1.0 - crack);
  body = mix(body, c2, coilHi * 0.10);
  body = mix(body, c1, (1.0 - smoothstep(0.15, 0.45, coil)) * 0.07);
  vec2 q = uv * vec2(p_rw, p_rh);
  float qr = length(q);
  float qa = atan(q.y, q.x);
  float ln = max(p_lobes, 3.0);
  float lob = 0.70 + 0.075 * cos(qa * ln + p_turn) + 0.045 * cos(qa * 2.0 - p_turn * 1.6) + 0.025 * cos(qa * 3.0 + p_turn * 0.7);
  lob += 0.035 * (vnoise(q * 3.4 + p_turn * 0.5) - 0.5);
  float dq = qr - lob * p_front;
  float dampW = 0.035 + 0.085 * p_damp;
  float present = smoothstep(0.02, 0.2, p_front);
  float damp = smoothstep(dampW, 0.0, dq) * step(0.0, dq) * present;
  body = mix(body, c1, damp * 0.85 * clamp(p_damp * 1.4, 0.0, 1.0));
  float tide = (1.0 - smoothstep(0.0, 0.028, abs(dq - dampW * 0.92))) * step(0.0, dq) * present;
  body = mix(body, c2, tide * 0.28 * p_damp);
  float e = -box;
  float edgeLit = clamp(0.5 - 0.85 * (uv.x * 0.58 - uv.y * 0.74), 0.0, 1.0);
  float bevel = (1.0 - smoothstep(0.0, 0.16, e));
  body = mix(body, mix(c1, c2, edgeLit), bevel * 0.65);
  vec2 td = uv - vec2(-0.42, -0.30);
  vec2 td2 = uv - vec2(0.35, 0.36);
  float d1 = length(td * vec2(1.0, 1.3));
  float d2 = length(td2 * vec2(1.1, 0.9));
  float dent = (1.0 - smoothstep(0.10, 0.22, d1)) * 0.22 + (1.0 - smoothstep(0.07, 0.18, d2)) * 0.16;
  body = mix(body, c1, dent * 0.55);
  body = mix(body, c2, ((1.0 - smoothstep(0.0, 0.02, abs(d1 - 0.24))) + (1.0 - smoothstep(0.0, 0.02, abs(d2 - 0.20)))) * 0.18);
  return vec4(clamp(inked(clamp(body, 0.0, 1.0), dn), 0.0, 1.0), fill(dn));
}`,
});

/**
 * A thick lobed puddle of wet paint spreading over the clay: deep shade near its raised lip, slow ooze ridges and
 * glossy highlights. c0 paint lit, c1 deep paint shade, c2 gloss highlight. `front` opens it out from the centre and
 * `erode` dissolves it away.
 */
export const paintPool = defineShape({
  name: 'paint-pool',
  about: 'A thick lobed puddle of wet paint with a raised shaded lip and glossy highlights.',
  params: { front: 1, lobes: 6, turn: 0, gloss: 0.85, erode: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float n = max(p_lobes, 3.0);
  float lob = 0.70 + 0.075 * cos(ang * n + p_turn) + 0.045 * cos(ang * 2.0 - p_turn * 1.6) + 0.025 * cos(ang * 3.0 + p_turn * 0.7);
  lob += 0.035 * (vnoise(uv * 3.4 + p_turn * 0.5) - 0.5);
  float edge = lob * p_front;
  float d = r - edge;
  float dn = d + p_erode * (1.42 + 0.45 * (vnoise(uv * 3.9 + 1.7) - 0.5));
  if (dn > 0.0) return vec4(0.0);
  float dir = clamp(0.5 - 0.5 * ((uv.x * 0.58 - uv.y * 0.75) / max(edge, 0.12)), 0.0, 1.0);
  float rim = smoothstep(-0.16, -0.002, d);
  vec3 body = mix(c1, c0, smoothstep(0.18, 0.88, dir + 0.10 * (1.0 - rim)));
  body = mix(body, c1, rim * (0.45 + 0.45 * (1.0 - dir)));
  float ridge = 0.5 + 0.5 * sin(r * 21.0 - 2.4 + ang * 2.0 + 1.5 * vnoise(uv * 2.6 + p_turn));
  body = mix(body, mix(c0, c1, 0.5), (ridge - 0.5) * 0.18 * smoothstep(0.05, 0.35, r));
  float g = clamp(p_gloss, 0.0, 2.0);
  float pf = p_front;
  // an arc of wet highlight on the ring between the swelling mound and the pool rim
  vec2 rd = vec2(cos(2.45), sin(2.45));
  vec2 hp = uv - rd * 0.66 * pf;
  float along = dot(hp, vec2(-rd.y, rd.x));
  float across = dot(hp, rd);
  float hl = 1.0 - smoothstep(0.0, 0.030 + 0.022 * g, length(vec2(along / (0.20 + 0.04 * g), across / (0.048 + 0.012 * g))) - 1.0);
  float hd = 1.0 - smoothstep(0.0, 0.050, length((uv - vec2(cos(1.52), sin(1.52)) * 0.72 * pf) * vec2(1.0, 1.35)));
  float hd2 = 1.0 - smoothstep(0.0, 0.036, length((uv - vec2(cos(-0.92), sin(-0.92)) * 0.68 * pf) * vec2(1.0, 1.25)));
  float arc = stroke((d + 0.060) * 0.2, 0.02) * smoothstep(0.1, 0.75, cos(ang - 2.35));
  float gleam = clamp(hl * 0.9 + hd * 0.95 + hd2 * 0.6 + arc * 0.7, 0.0, 1.0) * smoothstep(0.0, 0.35, g) * (0.55 + 0.45 * min(g, 1.4));
  body = mix(body, c2, clamp(gleam, 0.0, 1.0) * 0.94);
  body = mix(body, c1, smoothstep(-0.03, 0.0, d) * 0.40);
  return vec4(clamp(inked(clamp(body, 0.0, 1.0), dn), 0.0, 1.0), fill(dn));
}`,
});

/**
 * A thick glossy lobe of paint standing on its foot, in the flat 2D view in place of the swelling mound solid:
 * c0 lit paint, c1 shaded foot and rim, c2 wet gloss highlights. `gloss` drives the wet highlight, `turn` turns it.
 */
export const paintLobe = defineShape({
  name: 'paint-lobe',
  about: 'A thick glossy lobe of paint standing on its foot, with a shaded base and wet highlights.',
  params: { gloss: 0.9, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.04);
  float ang = atan(q.y, q.x);
  float wob = 0.035 * cos(ang * 3.0 + p_turn) + 0.02 * cos(ang * 2.0 - p_turn * 1.7);
  vec2 rr = vec2(0.84 + wob, 0.76 + wob * 0.5);
  float lower = (1.0 - smoothstep(-0.55, 0.15, q.y));
  rr.x += 0.06 * lower;
  float d = (length(q / rr) - 1.0) * 0.80;
  d = max(d, -0.72 - uv.y);
  float lit = clamp(0.50 + 0.58 * ((q.y * 0.78 - q.x * 0.56) / 0.80), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.08, 0.86, lit + 0.14 * (1.0 - length(q / rr))));
  float foot = (1.0 - smoothstep(-0.72, -0.16, uv.y));
  body = mix(body, c1, foot * 0.38);
  body = mix(body, c1, smoothstep(-0.07, 0.0, d) * 0.22);
  float g = clamp(p_gloss, 0.0, 2.0);
  vec2 hp = uv - vec2(-0.28, 0.30);
  vec2 hr = vec2(hp.x * 0.82 + hp.y * 0.40, -hp.x * 0.40 + hp.y * 0.82);
  float hl = 1.0 - smoothstep(0.0, 0.14 + 0.05 * g, length(hr * vec2(1.25, 2.3)) - 0.155);
  float hd = 1.0 - smoothstep(0.0, 0.055, length((uv - vec2(-0.38, 0.44)) * vec2(1.0, 1.35)));
  float shine = clamp(hl * 0.8 + hd * 0.95, 0.0, 1.0) * smoothstep(0.0, 0.35, g) * (0.6 + 0.4 * min(g, 1.4));
  body = mix(body, c2, clamp(shine, 0.0, 1.0) * 0.9);
  float refl = 1.0 - smoothstep(0.0, 0.06, length((uv - vec2(0.40, -0.34)) * vec2(1.2, 2.4)) - 0.10);
  body = mix(body, c2, refl * 0.25 * smoothstep(0.0, 0.6, g));
  return vec4(clamp(inked(clamp(body, 0.0, 1.0), d), 0.0, 1.0), fill(d));
}`,
});

/**
 * A ring of small glossy beads of thick paint squeezed out around the swelling mound, in the flat 2D view in place
 * of the bead solids: c0 lit paint, c1 shaded base, c2 wet gloss highlights. `count` beads sit on a circle of radius
 * `ring` (in quad units), each `bead` across.
 */
export const paintBeads = defineShape({
  name: 'paint-beads',
  about: 'Small glossy beads of thick paint squeezed out in a ring around a swelling mound.',
  params: { count: 3, ring: 0.72, bead: 0.26, gloss: 0.9, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(p_count, 1.0);
  float best = 1e6;
  vec2 bq = vec2(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float a = p_turn + fi * 6.2831853 / n;
      vec2 c = vec2(cos(a), sin(a)) * p_ring;
      vec2 q = uv - c;
      float rr = length(q / vec2(1.0, 0.84)) / max(p_bead, 0.001);
      if (rr < best) { best = rr; bq = q; }
    }
  }
  float d = (best - 1.0) * p_bead;
  if (d > 0.18) return vec4(0.0);
  float lit = clamp(0.50 + 0.62 * ((bq.y * 0.78 - bq.x * 0.56) / max(p_bead * 0.85, 0.001)), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.08, 0.86, lit + 0.12 * (1.0 - best)));
  body = mix(body, c1, smoothstep(-0.35, 0.0, d) * 0.30);
  float g = clamp(p_gloss, 0.0, 2.0);
  vec2 hp = bq - vec2(-0.30, 0.30) * p_bead;
  float hl = 1.0 - smoothstep(0.0, 0.28 * p_bead, length(hp * vec2(1.0, 1.5)) - 0.18 * p_bead);
  body = mix(body, c2, clamp(hl, 0.0, 1.0) * 0.85 * smoothstep(0.0, 0.35, g));
  return vec4(clamp(inked(clamp(body, 0.0, 1.0), d), 0.0, 1.0), fill(d));
}`,
});
