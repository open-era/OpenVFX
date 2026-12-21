import { defineShape } from '../core/define.ts';

// The two leaves move behind the jambs. The paper and lattice share the same cutout.
export const slipPaper = defineShape({
  name: 'slip-paper',
  about: 'Fibrous paper lit from behind, with a strip of light along each sliding edge.',
  params: { gap: 0, lamp: 0, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    float edge = max(q.x - 0.91, q.y - 0.8);
    float seam = q.x - p_gap;
    vec2 paper = vec2(seam, uv.y) + p_grain;
    float fibres = vnoise(paper * vec2(34.0, 115.0)) - 0.5;
    float cloud = vnoise(paper * 6.0) - 0.5;
    float lamp = length((uv - vec2(p_lamp, 0.32)) * vec2(0.64, 0.83));
    float light = clamp(1.0 - lamp + cloud * 0.16 + fibres * 0.2, 0.0, 1.0);
    vec3 dye = mix(c1, c0, 0.37 + 0.63 * light);
    dye = mix(dye, c2, light * light * 0.65);
    dye = mix(dye, c2, 0.6 * halo(abs(seam), 0.085));
    dye = mix(dye, c2, 1.0 - fillw(-seam, 0.05));
    return vec4(inked(dye, edge), fillw(edge, 0.12));
  }`,
});

export const slipLattice = defineShape({
  name: 'slip-lattice',
  about: 'Paired sliding door leaves with inset rails, narrow crosspieces and circular finger pulls.',
  params: { gap: 0, rows: 6, bar: 0.011 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    float x = q.x - p_gap;
    float border = max(q.x - 0.94, q.y - 0.84);
    float jamb = max(q.x - 0.885, q.y - 0.78);
    float stepY = 1.56 / p_rows;
    float crossbar = abs(mod(uv.y + 0.78 + stepY * 0.5, stepY) - stepY * 0.5);
    float upright = abs(mod(x + 0.15, 0.30) - 0.15);
    float bars = min(crossbar, upright) - max(p_bar, PIXEL * 0.48);
    float stile = abs(x - 0.022) - 0.027;
    float pull = length(vec2(x - 0.101, uv.y + 0.095));
    float grid = min(min(stile, bars), pull - 0.047);
    float cut = max(border, min(-jamb, max(-x, grid)));
    float trim = fillw(min(min(-jamb, stile), pull - 0.047), 0.04);
    vec3 wood = mix(c0, c1, mix(0.75, 0.24 + 0.11 * uv.y, trim));
    wood = mix(wood, c1, 0.62 * fillw(abs(jamb - 0.009) - 0.006, 0.03));
    float rim = abs(pull - 0.036) - 0.008;
    float inlay = mix(rim, pull - 0.019, smoothstep(0.009, 0.024, PIXEL));
    wood = mix(wood, c2, 0.86 * fillw(min(inlay, abs(x - 0.01) - 0.005), 0.025));
    return vec4(wood, fillw(cut, 0.035));
  }`,
});

export const slipShadow = defineShape({
  name: 'slip-shadow',
  about: 'A leaning profile with tied hair, a loose sleeve and a coat flaring behind each step.',
  params: { x: 0, stride: 0, swing: 0, height: 1, breadth: 1, focus: 0.04, tilt: 0.1 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b, float r, float endR) {
    vec2 axis = b - a;
    float f = clamp(dot(p - a, axis) / dot(axis, axis), 0.0, 1.0);
    return length(p - a - axis * f) - mix(r, endR, f);
  }
  vec4 shape(vec2 uv) {
    float gait = p_stride;
    float lift = 0.026 * (1.0 - gait * gait);
    vec2 p = vec2((uv.x - p_x) / p_breadth, (uv.y + 0.75) / p_height - 0.75);
    float legs = 1.0;
    for (int i = 0; i < 2; ++i) {
      float side = float(i) * 2.0 - 1.0;
      float s = gait * side;
      float stepLift = max(0.0, -side * p_swing);
      vec2 knee = vec2(0.075 + 0.15 * s + 0.06 * stepLift, -0.448 + 0.048 * s);
      vec2 ankle = vec2(0.275 * s - 0.03, -0.706 + 0.101 * stepLift);
      float leg = limb(p, vec2(-0.035, -0.19), knee, 0.109, 0.076);
      leg = min(leg, limb(p, knee, ankle, 0.077, 0.043));
      legs = min(legs, min(leg, limb(p, ankle, ankle + vec2(0.112, -0.026), 0.046, 0.026)));
    }
    p.y -= lift;
    p.x -= p_tilt * (p.y + 0.23);
    vec2 head = p - vec2(0.046, 0.432);
    float skull = length(head * vec2(1.07, 0.91)) - 0.131;
    float bun = length(head - vec2(-0.119, 0.069)) - 0.063;
    float face = limb(head, vec2(0.079, 0.024), vec2(0.146, -0.024), 0.042, 0.01);
    face = min(face, limb(head, vec2(0.065, -0.04), vec2(0.087, -0.11), 0.055, 0.043));
    float neck = limb(p, vec2(0.02, 0.34), vec2(-0.012, 0.178), 0.073, 0.103);
    float body = limb(p, vec2(0.0, 0.15), vec2(-0.03, -0.155), 0.158, 0.128);
    float hem = clamp((-p.y - 0.075) / 0.34, 0.0, 1.0);
    float coat = abs(p.x + 0.028 + hem * hem * 0.129) - (0.124 + 0.151 * hem);
    coat = max(coat, max(p.y + 0.058, -0.384 - p.y - 0.166 * p.x + 0.025 * gait));
    vec2 elbow = vec2(0.166 - 0.07 * gait, -0.047);
    vec2 wrist = vec2(0.333 - 0.086 * gait, 0.078 - 0.069 * gait);
    float arm = limb(p, vec2(0.022, 0.147), elbow, 0.114, 0.085);
    arm = min(arm, limb(p, elbow, wrist, 0.089, 0.037));
    arm = min(arm, limb(p, wrist, wrist + vec2(0.048, 0.063), 0.041, 0.025));
    float d = min(min(min(skull, bun), min(face, neck)), min(min(body, coat), min(legs, arm)));
    float panel = max(abs(uv.x) - 0.905, abs(uv.y) - 0.779);
    float penumbra = p_focus * (0.62 + 0.88 * min(abs(p_x), 1.0));
    float shade = 1.0 - smoothstep(-penumbra, penumbra, d);
    vec3 tone = mix(c0, c1, 0.22 * smoothstep(-0.09, 0.02, d));
    return vec4(tone, fillw(panel, 0.06) * mix(fillw(d, 0.14), shade, smoothstep(0.1, 0.45, EDGE)));
  }`,
});
