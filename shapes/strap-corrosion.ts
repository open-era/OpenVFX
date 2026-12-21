import { defineShape } from '../core/define.ts';

export const strapCorrosion = defineShape({
  name: 'strap-corrosion',
  about: 'A punched strap, a creeping oxide skin and the cavities left in its wake.',
  params: { coat: 0, salt: 4, front: 0, grain: 1, bite: 0.65, gauge: 1, patina: 0 },
  glsl: `vec4 shape(vec2 uv) {
    // Work in strap half-widths so punched holes stay round on a longer belt.
    vec2 q = uv * vec2(p_gauge, 1.0) * 1.16;
    float x = uv.x * 1.16;
    float y = abs(q.y);
    float tip = (abs(x) - 0.94) * p_gauge;
    float belt = max(max(tip, y - 0.62), (tip + y - 0.41) * 0.707);
    float holeX = (mod(x + 0.042, 0.18) - 0.09) * p_gauge;
    float hole = max(length(vec2(holeX, q.y)) - 0.132, (0.14 - x) * p_gauge);
    belt = max(belt, -hole);
    float keeper = abs(x + 0.74) * p_gauge;
    float loopEdge = max(keeper - 0.33, y - 0.81);
    float loopGap = max(keeper - 0.16, y - 0.56);
    float buckle = max(loopEdge, -loopGap);
    vec2 uvGrain = q * vec2(2.6, 2.9) * p_grain + vec2(p_salt, 3.7);
    float coarse = vnoise(uvGrain);
    float fine = vnoise(uvGrain * 3.6);
    float crust = 0.64 * coarse + 0.36 * fine;
    if (p_coat < 0.5) {
      float hem = smoothstep(0.38, 0.43, y) - smoothstep(0.45, 0.49, y);
      float stitch = hem * step(0.34, fract(x * 25.0));
      float rim = 1.0 - smoothstep(0.036, 0.072, hole);
      vec3 base = mix(c0, c1, 0.18 + 0.09 * coarse + q.y * 0.10);
      base = mix(base, vec3(dot(base, vec3(0.3333))), 0.47);
      base = base * (0.49 + 0.13 * fine) + c2 * (0.32 * stitch);
      base = mix(base, c1 * (0.54 + 0.36 * q.y), rim);
      vec3 metal = mix(c0, c1, 0.45 + 0.32 * q.y + 0.17 * sin(q.x * 14.0));
      base = mix(base, metal, fillw(buckle, 0.12));
      float d = min(belt, buckle);
      return vec4(inked(base, d), fillw(d, 0.22));
    }
    // Thin tongues race along the two hems ahead of the broader, slower stain.
    float line = (x - p_front) * p_gauge + (0.54 - crust) * 2.2
      - 0.57 * smoothstep(0.2, 0.54, y) + 0.15 * sin(q.y * 10.0 + p_salt);
    float raw = max(line, (0.44 - crust - 0.14 * p_bite) * 0.78);
    float skin = max(max(belt, -buckle), raw);
    if (p_coat < 1.5) {
      float fresh = 1.0 - smoothstep(0.0, 0.33, -line);
      float flakes = smoothstep(0.37, 0.7, crust);
      float ridge = smoothstep(0.48, 0.58, coarse);
      vec3 rust = mix(c0, c1, mix(0.24 + 0.39 * flakes, 0.94 - 0.88 * ridge, p_patina));
      rust *= 0.49 + 0.38 * fine + 0.18 * coarse;
      rust = mix(rust, c2, max(0.55 * fresh, p_patina * smoothstep(0.54, 0.78, fine)));
      return vec4(rust, fillw(skin, 0.09));
    }
    float cavity = (crust - (0.29 + 0.15 * p_bite)) * 0.92;
    float pit = max(max(max(belt, -buckle), line + 0.38), cavity);
    vec3 inset = mix(c0 * 0.19, c1 * 0.66, smoothstep(-0.048, -0.008, cavity));
    return vec4(inset, fillw(pit, 0.065));
  }`,
});
