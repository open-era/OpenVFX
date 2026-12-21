import { defineShape } from '../core/define.ts';

export const polishedLane = defineShape({
  name: 'polished-lane',
  about: 'A wet strip of pavement with a broken centre line and a reflection travelling under the brushes.',
  params: { front: 0, back: 0, stripes: 5, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x * 0.5 + 0.5;
    float y = abs(uv.y);
    float cap = max(p_back - x, x - p_front) * 3.0;
    float d = length(max(vec2(cap, y - 0.83) + 0.1, 0.0)) - 0.1;
    float rail = 1.0 - smoothstep(0.035, 0.051, abs(y - 0.735));
    float dash = max(y - 0.043, abs(fract(x * p_stripes) - 0.5) - 0.245);
    float distanceBack = p_front - x;
    float glancing = distanceBack + uv.y * 0.125;
    float sweep = halo(abs(glancing - 0.23), 0.105) + 0.5 * halo(abs(glancing - 0.37), 0.035);
    float polish = 0.12 + 0.25 * y + 0.16 * cos(y * 9.0) + p_shine * sweep;
    vec3 pavement = mix(c0, c1, clamp(polish, 0.0, 1.0));
    pavement = mix(pavement, c2, max(rail, fillw(dash, 0.07)));
    return vec4(inked(pavement, d), fillw(d, 0.35));
  }`,
});

export const polishStar = defineShape({
  name: 'polish-star',
  about: 'Two staggered four-point reflections, one in each wheel track.',
  params: { width: 0.6, height: 1.3, left: 0.4, right: 0.6, lag: 0.1, first: 0.3, second: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 point = uv * vec2(p_width, p_height);
    vec2 a = abs(point - vec2(-p_lag, p_left));
    vec2 b = abs(point - vec2(p_lag, -p_right));
    float da = 0.988 * p_first - length(max(vec2(0.98 * p_first) - a, 0.0));
    float db = 0.988 * p_second - length(max(vec2(0.98 * p_second) - b, 0.0));
    float edge = min(max(da, max(a.x, a.y) - 0.94 * p_first), max(db, max(b.x, b.y) - 0.94 * p_second));
    return vec4(mix(c1, c0, fillw(edge + 0.023, 0.035)), fillw(edge, 0.055));
  }`,
});

export const rotaryBristles = defineShape({
  name: 'rotary-bristles',
  about: 'Bent tufts in a scalloped skirt fixed to a three-spoke drive plate.',
  params: { teeth: 17, bend: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float a = atan(uv.y, uv.x + 0.00001);
    float swept = a + p_bend * smoothstep(0.38, 0.94, r);
    float tuft = abs(fract(swept * p_teeth / 6.2831853) - 0.5);
    float tips = 0.92 - 0.08 * tuft * tuft - 0.1 * smoothstep(0.28, 0.47, tuft);
    float d = min(r - 0.53, max(r - tips, (tuft - 0.4) * 0.32));
    float ridge = 1.0 - smoothstep(0.08, 0.24, abs(tuft - 0.15));
    float fan = 0.5 + 0.5 * cos(3.0 * swept);
    vec3 strands = mix(c0, c1, clamp(0.18 + 0.48 * ridge + 0.32 * fan, 0.0, 1.0));
    strands = mix(strands, c2, smoothstep(0.69, 0.91, r) * smoothstep(0.58, 0.9, fan));
    vec3 cap = mix(c0, c1, smoothstep(0.28, 0.46, r));
    cap = mix(cap, c2, smoothstep(0.58, 0.74, cos(3.0 * a)) * smoothstep(0.14, 0.21, r));
    cap = mix(cap, c0, stroke(r - 0.445, 0.073));
    cap = mix(cap, c2, fillw(r - 0.13, 0.14));
    return vec4(inked(mix(strands, cap, fillw(r - 0.5, 0.3)), d), fillw(d, 0.18));
  }`,
});
