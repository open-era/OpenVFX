import { defineShape } from '../core/define.ts';

// A frosted glass sphere: cleaved inner planes, a caustic crescent low on the glass, a sweeping gleam band and a
// bright frosted rim. The sphere silhouette sits at uv radius 0.78, leaving room for its soft outer halo.
export const petalGlobe = defineShape({
  name: 'petal-globe',
  about: 'A frosted glass sphere with cleaved inner facets, a refraction band and a bright frosted rim.',
  params: { shell: 0.3, facet: 0, gleam: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float R = 0.78;
  float d = length(uv) - R;
  vec2 q = uv / R;
  float r = length(q);
  float rr = min(r, 1.0);
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec3 n = vec3(q, z);
  vec2 v = rot2(p_facet) * q;
  float f1 = v.y + 0.4 * v.x - 0.14;
  float f2 = v.x - 0.56 * v.y + 0.2;
  float f3 = v.y - 0.72 * v.x + 0.12;
  float cell = step(0.0, f1) + step(0.0, f2) + step(0.0, f3);
  float seam = min(abs(f1), min(abs(f2), abs(f3)));
  float diff = dot(n, normalize(vec3(-0.46, 0.56, 0.69))) * 0.5 + 0.5;
  float shade = clamp(diff * 0.86 + cell * 0.075 - 0.06, 0.0, 1.0);
  float rim = smoothstep(1.0 - p_shell, 1.0 - p_shell * 0.34, rr);
  float grain = EDGE < 0.2 ? 1.0 : 0.62 + 0.38 * vnoise(q * 7.0 + 3.0);
  float frost = rim * grain;
  vec2 gd = vec2(0.62, 0.78);
  float along = dot(q, gd);
  float band = 1.0 - smoothstep(0.02, 0.085, abs(along + 0.52));
  float sweep = 1.0 - smoothstep(0.0, 0.14, abs(along - p_gleam));
  vec2 hs = rot2(-0.62) * (q - vec2(-0.34, 0.36));
  float spot = 1.0 - smoothstep(0.0, 0.24, length(hs * vec2(1.9, 0.58)));
  float spot2 = 1.0 - smoothstep(0.0, 0.1, length((q - vec2(0.36, -0.34)) * vec2(1.0, 1.2)));
  float seamMask = fillw(seam - 0.007, 0.05) * smoothstep(0.14, 0.5, r);
  if (EDGE < 0.2) {
    shade = floor(shade * 4.0 + 0.5) / 4.0;
    rim = step(1.0 - p_shell, rr);
    band = step(0.5, band);
    sweep = step(0.9, sweep);
    spot = step(0.5, spot);
    spot2 = step(0.5, spot2);
  }
  float flatness = EDGE < 0.2 ? 1.0 : 0.0;
  vec3 body = mix(c1, c0, smoothstep(0.34, 0.94, shade + 0.1));
  body = mix(body, c2, mix(0.7, 1.0, flatness) * band);
  body = mix(body, mix(c0, c2, mix(0.58, 1.0, flatness)), mix(0.8, 1.0, flatness) * frost);
  body = mix(body, mix(c0, c2, 0.4), (1.0 - flatness) * 0.3 * smoothstep(0.6, 1.0, rr) * (0.5 + 0.5 * p_shell));
  body = mix(body, c2, mix(0.5, 1.0, flatness) * seamMask);
  body = mix(body, c2, 0.3 * sweep * (1.0 - rim));
  body = mix(body, c2, mix(0.8, 1.0, flatness) * spot);
  body = mix(body, c2, mix(0.55, 1.0, flatness) * spot2);
  float inside = fillw(d, 0.8);
  vec3 col = mix(mix(c0, c2, 0.5), inked(body, d), inside);
  float haloA = 0.0;
  if (EDGE > 0.2) {
    haloA = 0.32 * halo(max(d, 0.0), 0.19) * (0.55 + 0.5 * p_shell);
  }
  return vec4(col, max(inside, haloA));
}`,
});

// A rosette of pointed faceted ice petals. Each petal grows from the centre with its own seeded delay and length;
// p_grow runs 0 (none) to 1 (full bloom), and p_turn rotates the whole rosette.
export const petalRosette = defineShape({
  name: 'petal-rosette',
  about: 'A ring of pointed faceted ice petals growing outward from the centre one after another.',
  params: { petals: 7, breadth: 0.72, grow: 1, turn: 0, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(p_petals, 3.0);
  float sector = 6.2831853 / n;
  float r = length(uv);
  float theta = atan(uv.y, uv.x + 0.000001) - p_turn;
  float idx = floor(theta / sector + 0.5);
  float local = theta - idx * sector;
  float h = hash21(vec2(idx + 9.0, p_seed * 41.0 + 2.7));
  float delay = h * 0.32;
  float g = smoothstep(delay, delay + 0.68, p_grow);
  float L = 0.9 * (0.86 + 0.14 * h) * g;
  float s = r / max(L, 0.0001);
  float t = clamp(s, 0.0, 1.0);
  float prof = pow(max(sin(3.14159265 * t), 0.0), 0.58) * (1.15 - 0.32 * t);
  float halfAng = p_breadth * sector * 0.5 * prof;
  float y = r * sin(local);
  float dSide = (abs(local) - halfAng) * max(r, 0.001);
  float d = max(max(dSide, r - L), 0.004 - r);
  float litTone = 0.16 + 0.24 * smoothstep(0.35, 1.0, t);
  vec3 lit = mix(c0, c2, litTone);
  vec3 shade = mix(c1, c0, 0.22 + 0.2 * smoothstep(0.25, 1.0, t));
  vec3 base = local >= 0.0 ? lit : shade;
  float ridge = 1.0 - smoothstep(0.004, 0.014, abs(y));
  float ridgeMask = ridge * smoothstep(0.08, 0.5, t);
  base = mix(base, c2, 0.6 * ridgeMask);
  base = mix(base, c2, 0.34 * smoothstep(0.76, 0.98, t));
  float bevel = abs(abs(local) - halfAng * 0.52) * max(r, 0.001);
  float line = 1.0 - smoothstep(0.004, 0.012, bevel);
  base = mix(base, c2, 0.32 * line * smoothstep(0.15, 0.6, t) * (1.0 - smoothstep(0.82, 0.98, t)));
  if (EDGE < 0.2) {
    base = local >= 0.0 ? mix(c0, c2, 0.28) : mix(c1, c0, 0.18);
    base = mix(base, c2, step(0.5, ridge) * 0.72 * smoothstep(0.08, 0.5, t));
    base = mix(base, c2, 0.5 * step(0.86, t));
  }
  return vec4(inked(base, d), fillw(d, 0.32));
}`,
});
