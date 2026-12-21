import { defineShape } from '../core/define.ts';

// An oblique projection of a timber beam. The projected cross-deck vector
// changes in beam coordinates as the plank turns around its hinge pin.
export const boardingTimber = defineShape({
  name: 'boarding-timber',
  about: 'A foreshortened slatted gangway with iron straps and a pinned side rail.',
  params: { run: 3, dx: 0, dy: 0.4, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(p_run * 0.5 + 0.66, 0.92) + vec2(p_run * 0.5, 0.0);
    float z = (q.y - 0.12) / p_dy;
    float x = q.x - p_dx * clamp(z, 0.0, 1.0);
    float hull = max(max(-0.13 - x, x - p_run), max(-0.15 - q.y, q.y - 0.12 - p_dy));
    float pin = length(q) - 0.195;
    float edge = min(hull, pin);
    float tread = x / p_run * 9.0;
    float seam = abs(fract(tread) - 0.5);
    float grain = sin(31.0 * z + p_grain + sin(x * 4.0) + 2.0 * floor(tread));
    vec3 wood = mix(c0, c2, 0.14 + 0.09 * grain + 0.08 * sin(floor(tread) * 4.0));
    wood = mix(wood, c1, smoothstep(0.41, 0.49, seam) * 0.85);
    float strap = min(abs(x - 0.25), abs(x - p_run + 0.21));
    vec3 rail = mix(c1, c0, 0.19 + 0.1 * sin(48.0 * q.y + sin(x * 6.0)));
    vec3 paint = mix(rail, wood, smoothstep(-0.02, 0.02, q.y - 0.12));
    paint = mix(paint, c2, 1.0 - smoothstep(0.065, 0.09, strap));
    paint = mix(paint, c2, 1.0 - smoothstep(0.01, 0.032, abs(q.y - 0.11)));
    float bolt = length(vec2(strap, q.y + 0.018));
    paint = mix(paint, c1, 1.0 - smoothstep(0.025, 0.045, bolt));
    float hub = length(q);
    vec3 cap = mix(c2, c1, 1.0 - smoothstep(0.10, 0.13, hub));
    cap = mix(cap, c0, 1.0 - smoothstep(0.042, 0.062, hub));
    paint = mix(paint, cap, 1.0 - smoothstep(0.18, 0.195, hub));
    float d = edge / 0.92;
    return vec4(inked(paint, d), fillw(d, 0.32));
  }`,
});

export const boardingDeck = defineShape({
  name: 'boarding-deck',
  about: 'Staggered cut ends of deck boards with a line of nail heads.',
  params: { grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float row = floor(uv.y * 2.9 + 2.5);
    float v = fract(uv.y * 2.9 + 2.5) - 0.5;
    float x = uv.x + 0.12 * uv.y;
    float reach = 0.74 + 0.05 * sin(row * 13.0 + p_grain);
    float d = max(max(abs(v) - 0.45, (abs(x) - reach) * 2.4), (abs(uv.y) - 0.845) * 2.9);
    float grain = sin(v * 15.0 + sin(x * 6.0 + row) + p_grain);
    vec3 paint = mix(c0, c1, 0.18 + 0.1 * grain + 0.1 * cos(row * 3.0));
    float nail = length(vec2((abs(x) - 0.62) * 6.0, v));
    paint = mix(paint, c2, 1.0 - smoothstep(0.065, 0.13, nail));
    return vec4(inked(paint, d), fillw(d, 0.3));
  }`,
});
