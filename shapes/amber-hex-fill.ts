import { defineShape } from '../core/define.ts';

// Pointy-top honeycomb on a ground plane. Pass 0 draws the hollow amber rims, pass 1 the faces as they fill
// with light one after another, ring by ring from the centre. Each cell fills from its bottom vertex upward.
export const amberHexFill = defineShape({
  name: 'amber-hex-fill',
  about: 'A honeycomb of hexagons whose faces fill with light in sequence while their hollow rims glow.',
  params: { rings: 2, rim: 0.17, fill: 0.17, spread: 0.32, start: 0.1, jitter: 0.14, halo: 0.85, angle: 0, seed: 0, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float span = (p_rings + 0.5) * 1.7320508 + 0.42;
  vec2 pt = uv * span;
  // Nearest centre of the pointy-top hex lattice: Voronoi cell of two interleaved rectangular columns.
  vec2 g = vec2(1.7320508, 3.0);
  vec2 a = mod(pt + g * 0.5, g) - g * 0.5;
  vec2 pb = pt - vec2(0.8660254, 1.5);
  vec2 b = mod(pb + g * 0.5, g) - g * 0.5;
  vec2 h = dot(a, a) < dot(b, b) ? a : b;
  vec2 c = pt - h;
  float rq = c.y / 1.5;
  float qq = c.x / 1.7320508 - rq * 0.5;
  float ring = max(max(abs(qq), abs(rq)), abs(qq + rq));
  float inside = step(ring, p_rings + 0.5);
  // hexd: 0 at the centre, 0.8660254 on the rim and beyond
  float hexd = max(abs(h.x), 0.5 * abs(h.x) + 0.8660254 * abs(h.y));
  float depth = 0.8660254 - hexd;
  float key = hash21(c * 0.73 + vec2(p_seed * 1.31 + 4.7, p_seed * 0.57 + 1.9));
  // sequence: ring by ring, each cell one after another clockwise from a seeded bearing
  float total = 1.0 + 3.0 * p_rings * (p_rings + 1.0);
  float base = ring < 0.5 ? 0.0 : 1.0 + 3.0 * (ring - 1.0) * ring;
  float ang = ring < 0.5 ? 0.0 : fract(atan(c.x, c.y + 0.0001) / 6.2831853 + p_angle + (key - 0.5) * p_jitter);
  float ord = ring < 0.5 ? 0.0 : (base + ang * 6.0 * ring) / total;
  float dur = p_fill * (0.78 + 0.44 * key);
  float t0 = p_start + ord * p_spread;
  float prog = clamp((U - t0) / max(dur, 0.001), 0.0, 1.0);
  if (p_pass < 0.5) {
    // Hollow honeycomb rims: a bright outline on each cell edge, with a little bevel wash inside.
    float line = stroke((hexd - 0.8660254) / span, 0.5 * p_rim / span);
    float lit = smoothstep(0.0, 0.28, prog);
    float hot = lit * (1.0 - smoothstep(0.68, 1.0, prog));
    float done = smoothstep(0.84, 1.0, prog);
    vec3 rim = mix(c1, c0, 0.9 + 0.08 * key);
    rim = mix(rim, c2, clamp(hot * 0.62 + done * 0.16, 0.0, 1.0));
    rim *= 0.94 + 0.06 * sin(T * 2.6 + key * 6.2831853);
    float haze = EDGE * 0.44 * p_halo * halo(abs(hexd - 0.8660254), 0.12 + 0.1 * hot);
    float wash = EDGE * 0.3 * p_halo * halo(depth, 0.26) * (0.2 + 0.5 * lit);
    float cover = inside * max(line, haze);
    vec3 col = mix(rim, c0, clamp(haze * 0.4, 0.0, 1.0));
    return vec4(col, max(cover, inside * wash));
  }
  // Filled faces: light rises from the bottom vertex to the top, a hot front leading it.
  if (prog <= 0.0005) return vec4(0.0);
  float levelY = -1.0 + 2.0 * prog;
  float dFace = max(hexd - 0.8660254, h.y - levelY);
  float cover = inside * fillw(dFace / span, 0.18);
  float t = clamp((h.y + 1.0) / max(levelY + 1.0, 1e-3), 0.0, 1.0);
  vec3 deep = mix(c1, c0, 0.08 + 0.22 * key);
  vec3 body = mix(deep, c0, smoothstep(0.08, 0.66, t));
  body = mix(body, c2, smoothstep(0.68, 1.0, t) * 0.34);
  float front = (1.0 - smoothstep(0.82, 1.0, prog)) * halo(levelY - h.y, 0.2 + 0.08 * key);
  vec3 col = mix(body, c2, clamp(front * 0.85, 0.0, 1.0));
  float bevel = smoothstep(0.0, 0.17, depth);
  col = mix(mix(c1, deep, 0.45), col, 0.55 + 0.45 * bevel);
  float settle = 0.88 + 0.12 * (0.5 + 0.5 * sin(T * 2.2 + key * 6.2831853));
  col *= mix(1.0, settle, smoothstep(0.88, 1.0, prog));
  col = inked(col, dFace / span);
  float glow = EDGE * 0.5 * p_halo * halo(max(dFace, 0.0), 0.36) * inside * smoothstep(0.0, 0.06, prog);
  return vec4(col, max(cover, glow));
}`,
});

// A pool of ground light under the comb: soft falloff in glowing themes, a solid banded disc in flat themes.
export const amberHexGlow = defineShape({
  name: 'amber-hex-glow',
  about: 'A pool of warm ground light under the comb, soft on glowing themes and a banded solid disc on flat ones.',
  params: { radius: 0.94, power: 1.9, strength: 1, hot: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = step(0.2, EDGE);
  float rad = max(p_radius, 0.05);
  float x = clamp(1.0 - r / rad, 0.0, 1.0);
  float fall = pow(x, max(p_power, 0.2));
  vec3 sc = mix(c1, c0, smoothstep(0.0, 0.34, fall));
  sc = mix(sc, c2, smoothstep(0.52, 0.96, fall) * (0.3 + 0.35 * p_hot));
  float sa = clamp(fall * p_strength * 0.62, 0.0, 1.0);
  // Flat themes: a solid disc, deep outer band, bright middle and a hot centre, inked rim.
  float d = r - rad * 0.86;
  float band = 1.0 - r / max(rad * 0.86, 1e-3);
  vec3 fc = mix(c1, c0, step(0.32, band));
  fc = mix(fc, c2, step(0.68, band) * (0.42 + 0.3 * p_hot));
  fc *= 0.44 + 0.32 * p_strength;
  return soft > 0.5 ? vec4(sc, sa) : vec4(inked(fc, d), fill(d));
}`,
});
