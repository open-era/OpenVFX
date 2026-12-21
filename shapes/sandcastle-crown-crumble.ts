import { defineShape } from '../core/define.ts';

// The lip and the bottom of the parapet follow the same shallow ellipse.
export const sandTurret = defineShape({
  name: 'sand-turret',
  about: 'Bucket-moulded sand tower with a scooped doorway and a rough exposed top.',
  params: { breadth: 1, arch: 0.19, grain: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.28;
    q.x /= p_breadth;
    float x = q.x;
    float y = q.y;
    float grit = hash21(floor(q * 62.0) + PLAY * 23.0);
    float rough = (vnoise(q * 22.0 + PLAY) - 0.5) * 0.035;
    float r = 0.61 + 0.16 * (0.43 - y);
    float foot = -0.96 + 0.115 * x * x;
    float lip = 0.39 + 0.16 * x * x;
    float wall = max(abs(x) - r, max(y - lip, foot - y));
    float mound = length(vec2(x / 1.01, (y + 0.89) / 0.16)) - 1.0;
    float roof = (length(vec2(x / 0.616, (y - 0.45) / 0.104)) - 1.0) * 0.15;
    float d = min(min(wall, roof), mound * 0.23) + rough;
    float side = smoothstep(-0.28, 0.91, x / r);
    vec3 col = mix(c0, c1, 0.12 + 0.8 * side);
    col = mix(col, c2, 0.48 * (1.0 - smoothstep(0.14, 0.55, abs(x / r + 0.52))));
    float seam = y - lip;
    col = mix(col, c1, 0.6 * fillw(abs(seam + 0.092) - 0.021, 0.1));
    col = mix(col, mix(c2, c0, 0.25 + 0.32 * x), fillw(roof, 0.12));
    vec2 door = vec2(x + 0.085, max(y + 0.56, 0.0));
    float arch = length(door) - p_arch + rough * 0.6;
    col = mix(col, c2, 0.73 * fillw(arch - 0.043, 0.16));
    col = mix(col, c1 * (0.34 + 0.26 * smoothstep(-0.2, 0.22, door.x)), fillw(arch, 0.14));
    vec2 slot = vec2(abs(x + 0.06) - 0.275, max(abs(y + 0.024) - 0.089, 0.0));
    col = mix(col, c1 * 0.45, fillw(length(slot) - 0.052, 0.08));
    float bank = -0.88 + 0.055 * sin(x * 9.0 + PLAY * 5.0) + rough;
    col = mix(col, mix(c0, c1, smoothstep(-0.92, 0.65, x)), fillw(y - bank, 0.1));
    col = mix(col, c2, 0.62 * fillw(abs(y - bank) - 0.018, 0.09));
    col *= 1.0 + p_grain * (grit - 0.5) * 2.0;
    return vec4(inked(col, d), fillw(d, 0.24));
  }`,
});

export const sandParapet = defineShape({
  name: 'sand-parapet',
  about: 'Four sand battlements splitting along uneven seams and shedding their tops in succession.',
  params: { breadth: 1, height: 0.36, grain: 0.1, phase: 0, sweep: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(0.94, 0.58) + vec2(0.0, 0.76);
    q.x /= p_breadth;
    float x = q.x;
    float rough = vnoise(q * 33.0 + PLAY) - 0.5;
    float foot = 0.365 + 0.16 * x * x;
    float y = q.y - foot;
    float idx = clamp(floor(2.0 + x / 0.34 + rough * 0.12), 0.0, 3.0);
    float order = mix(3.0 - idx, idx, 0.5 + 0.5 * p_sweep);
    float t = clamp(p_phase - order, 0.0, 1.0);
    float local = x - (idx - 1.5) * 0.34;
    float dx = abs(local - (idx - 1.5) * t * y * 0.26);
    float rim = max(abs(x) - 0.68, y - 0.218);
    float tooth = max(dx - 0.131 + 0.026 * y, y - 0.218 - p_height);
    float erosion = y - (0.29 + p_height) * (1.0 - t) + t * (rough * 0.28 + 0.1);
    float split = dx - 0.174 + 0.062 * smoothstep(0.0, 0.55, t);
    float d = max(max(min(rim, tooth), -y), max(split, erosion)) + rough * 0.023;
    vec3 col = mix(c0, c1, smoothstep(-0.32, 0.68, x) * 0.83);
    col = mix(col, c1, 0.68 * smoothstep(0.035, 0.075, local));
    col = mix(col, c2, 0.86 * fillw(-max(min(rim, tooth) + 0.047, erosion + 0.026), 0.08));
    col *= 1.0 + p_grain * (hash21(floor(q * 62.0) + PLAY * 23.0) - 0.5) * 2.0;
    return vec4(inked(col, d), fillw(d, 0.14));
  }`,
});
