import { defineShape } from '../core/define.ts';

// A clinker has an irregular rim and a few deep seams. As the water reaches it,
// the exposed edges go dark before the last pockets inside the cracks.
export const clinker = defineShape({
  name: 'ember-douse-clinker',
  about: 'A fractured coal with hot seams cooling under a wet crust.',
  params: { heat: 1, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
    // Evaluate both banks on the same ground tile, with a jagged shared edge.
    float split = uv.y + 0.11 * uv.x + 0.09 * sin(p_grain);
    float bank = split < 0.0 ? -1.0 : 1.0;
    vec2 local = vec2(uv.x * 1.28 + bank * 0.23, abs(split) * 1.97 - 0.66);
    vec2 q = local + 0.09 * vec2(vnoise(local * 4.0 + p_grain), vnoise(local * 5.0 - p_grain)) - 0.045;
    vec2 a = abs(q);
    float d = max(max(a.x, a.y * 1.12), max(abs(q.x + 0.77*q.y), abs(q.y - 0.84*q.x)) * 0.81) - 0.69;
    vec2 cell = q * 2.4 + p_grain;
    float fleck = vnoise(cell * 3.0);
    vec2 f = rot2(p_grain + bank) * q + 0.15 * vec2(sin(p_grain), cos(p_grain));
    float cut = min(abs(f.y - 0.34*f.x + 0.13), abs(f.x + 0.32*f.y - 0.16));
    cut = min(cut, max(abs(f.y + 0.69*f.x - 0.1), f.x + 0.1));
    float seam = min(cut, abs(d + 0.09)) + 0.12 * (fleck - 0.5);
    float fire = p_heat * (0.83 + 0.31 * vnoise(cell));
    float hot = (1.0 - smoothstep(0.01, 0.032 + 0.17 * fire, seam)) * fire;
    vec3 crust = c0 * (0.23 + 0.34 * fleck + 0.23 * max(q.y, 0.0));
    vec3 coal = mix(crust, mix(c1, c2, smoothstep(0.5, 0.99, hot)), clamp(hot * 1.5, 0.0, 1.0));
    float bloom = EDGE * fire * halo(max(d, 0.0), 0.26);
    return vec4(mix(c1, inked(coal, d), fill(d)), max(fill(d), 0.48 * bloom));
  }`,
});
