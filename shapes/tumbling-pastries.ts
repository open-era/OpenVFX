import { defineShape } from '../core/index.ts';

/** A plump golden crescent roll with folded lobes, toasted edges and a dusting of powdered sugar. */
export const tumblingPastry = defineShape({
  name: 'tumbling-pastry',
  about: 'A plump crescent roll with folded flaky lobes, toasted edges and specks of powdered sugar on its top face.',
  params: { seed: 1, folds: 1, sugar: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
    // Keep the whole roll inside its quad with room for the ink and soft edge.
    vec2 p = uv * 1.18;
    // Unroll the crescent: a thick middle that tapers to two pointed tips.
    vec2 q = p + vec2(0.0, 0.66);
    float ang = atan(q.x, q.y);
    float s = ang / 1.30;
    float rad = length(q) - 0.86;
    float taper = sqrt(max(0.0, 1.0 - s * s));
    float halfW = 0.37 * pow(taper, 0.60) + 0.015;
    float fold = cos(s * 7.4 * p_folds + rad * 1.6 + p_seed * 2.0);
    float d = abs(rad) - halfW * (0.94 + 0.07 * fold);
    d = max(d, (abs(s) - 1.0) * 0.86);
    // Round shading across the roll and between the folded lobes.
    float across = rad / max(halfW, 0.05);
    float light = dot(p, vec2(-0.36, 0.93));
    float shade = 0.52 + 0.34 * light - 0.20 * across * across + 0.13 * fold;
    float valley = smoothstep(0.40, 0.98, -fold);
    float crest = smoothstep(0.25, 0.95, fold);
    vec3 crust = mix(c1, c0, clamp(shade, 0.0, 1.0));
    crust = mix(crust, c1, 0.5 * valley);
    crust = mix(crust, c2, 0.16 * crest);
    // Toasted rim and fine flaky cracks over the surface.
    float flake = vnoise(p * 13.0 + p_seed * 5.0);
    float toasted = 0.5 * smoothstep(0.78, 1.0, abs(across)) + 0.18 * smoothstep(0.62, 0.9, flake);
    crust = mix(crust, c1, clamp(toasted, 0.0, 0.66));
    // Powdered sugar: fine specks thickest over the lit top face.
    vec2 cell = floor((p + vec2(0.31, 0.07)) * 27.0);
    float speck = hash21(cell + p_seed * 3.0);
    float dusting = smoothstep(0.58 - 0.36 * p_sugar, 0.86 - 0.28 * p_sugar, speck);
    float face = smoothstep(-0.35, 0.55, light - 0.5 * across);
    crust = mix(crust, c2, 0.9 * p_sugar * dusting * (0.5 + 0.5 * face));
    return vec4(inked(crust, d * 1.5), fillw(d, 0.22));
  }`,
});

/** A ragged splash of spilled powder lying on the floor. */
export const powderPatch = defineShape({
  name: 'powder-patch',
  about: 'A ragged, grainy patch of spilled powder with a brighter heap near its centre.',
  params: { seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float n = fbm(uv * 2.3 + p_seed * 4.7);
    float grain = vnoise(uv * 7.0 - p_seed * 3.1);
    float r = length(uv * vec2(1.28, 2.25));
    float edge = 0.62 + 0.30 * n + 0.08 * grain;
    float d = r - edge;
    vec3 tint = mix(c1, c0, clamp(0.35 + 1.1 * n - 0.55 * r, 0.0, 1.0));
    tint = mix(tint, c2, 0.55 * smoothstep(0.62, 0.86, grain) * (1.0 - r * 0.7));
    return vec4(tint, fillw(d, 0.4));
  }`,
});

/** A soft contact shadow lying on the floor beneath a pastry. */
export const pastryShadow = defineShape({
  name: 'pastry-shadow',
  about: 'A flat oval of contact shade beneath a pastry.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    float d = length(uv * vec2(1.24, 2.3)) - 0.86;
    return vec4(c0, fillw(d, 0.45));
  }`,
});
