import { defineShape } from '../core/index.ts';

// Unroll each branch into angular distance and signed height above its stem.
// Shearing by height lets a single cell describe overlapping pointed leaves.
export const bronzeLaurel = defineShape({
  name: 'bronze-laurel',
  about: 'Paired lanceolate leaves with a chased central vein and two polished facets.',
  params: { pairs: 8, span: 0.29, breadth: 0.086, arc: 2.67, front: 0, back: 0, tinted: 0, side: 0, ox: 0, halfW: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x * p_halfW + p_ox, uv.y * 1.5);
    float sideMask = p_side == 0.0 ? 1.0 : smoothstep(-0.02, 0.0, q.x * p_side);
    if (sideMask <= 0.001) return vec4(0.0);
    float a = atan(abs(q.x) + 0.00001, -q.y);
    float h = length(q) - 1.0;
    float side = step(0.0, h);
    float pitch = (p_arc - 0.18) / p_pairs;
    float reach = pitch * mix(0.78, 0.98, side);
    float rise = p_span * mix(0.79, 1.0, side);
    float start = 0.14 + (1.0-side) * pitch * 0.22;
    float slot = (a - start - abs(h) * reach / rise) / pitch;
    float n = clamp(floor(slot + 0.5), 0.0, p_pairs - 1.0);
    float base = start + n * pitch;
    float fullness = sin(3.14159 * (n + 0.5) / p_pairs);
    float variation = 0.81 + 0.17 * fullness + 0.055 * sin(n * 7.9 + PLAY * 6.28);
    vec2 axis = vec2(reach, rise) * variation;
    vec2 v = vec2(a - base, abs(h));
    float t = dot(v, axis) / dot(axis, axis);
    float f = clamp(t, 0.0, 1.0);
    float curve = f * (1.0 - f);
    float across = dot(v, vec2(-axis.y, axis.x)) / length(axis) - curve * 0.095;
    float w = p_breadth * variation * (3.95 * curve) * (1.17 - 0.34 * f);
    float d = max(abs(across) - w, max(-t, t - 1.0) * length(axis));
    float written = base + f * reach;
    float retreat = base + (1.0 - f) * reach * 0.56;
    d = max(d, max(written - p_front, p_back - retreat));
    float facet = smoothstep(-0.007, 0.007, across);
    float sheen = pow(max(0.0, cos(a * 4.0 + f * 3.2 + side * 1.6)), 6.0);
    vec3 patina = mix(pow(max(c0, vec3(0.0)), vec3(2.35)), c0, p_tinted);
    vec3 low = mix(patina, c1, 0.29 + 0.54 * p_tinted) * (0.32 + 0.26 * f + 0.32 * p_tinted);
    vec3 high = mix(patina, c2, 0.13 + 0.46 * p_tinted) * (0.73 + 0.58 * sheen);
    vec3 metal = mix(low, high, facet);
    float vein = 1.0 - smoothstep(0.002, 0.011, abs(across));
    metal = mix(metal, c0 * 1.32, vein * (1.0 - f));
    float heat = 1.0 - smoothstep(0.0, 0.22, p_front - written);
    metal = mix(metal, c2, heat);
    return vec4(inked(metal, d * 4.0), fillw(d / 1.5, 0.055) * sideMask);
  }`,
});
