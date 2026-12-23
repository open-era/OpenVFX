import { defineShape } from '../core/define.ts';

// A low lantern throws a wavering warm wash up a wall panel; the courses it reveals stay put while the light breathes.
export const lanternWall = defineShape({
  name: 'lantern-wall',
  about: 'A warm lantern wash thrown up a wall panel, with optional mortar courses and a skirting ledge.',
  params: { pool: 0.76, courses: 7, aim: 0, seams: 0, grain: 0, flicker: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
    float wallY = uv.y + 0.80;
    vec2 c = vec2(uv.x - p_aim * (wallY - 0.60), wallY - 0.81);
    vec2 dd = abs(c) - vec2(p_pool, 0.81) + vec2(0.16);
    float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - 0.16;
    float wave = sin(T * 8.0 + p_grain) * 0.6 + sin(T * 21.0 + p_grain * 2.0 + wallY * 5.0) * 0.4;
    float grain = vnoise(uv * 26.0 + p_grain) - 0.5;
    float pool = max(sd + grain * 0.030 + p_flicker * 0.055 * wave, -wallY);
    vec2 l = vec2((uv.x - p_aim * (wallY - 0.60)) / (p_pool * 1.25), (wallY - 0.45) / 1.65);
    float r = length(l);
    float light = clamp(1.36 - r * 1.08 + grain * 0.09 - p_flicker * 0.06 * wave, 0.0, 1.0);
    if (EDGE < 0.2) light = floor(light * 4.0 + 0.5) * 0.25;
    if (p_seams > 0.5) {
      float rows = max(3.0, p_courses);
      float yy = wallY * rows / 1.62;
      float row = floor(yy);
      float xx = uv.x * rows / 3.30 + mod(row, 2.0) * 0.5 + p_grain;
      vec2 f = fract(vec2(xx, yy));
      float jx = min(f.x, 1.0 - f.x) * 3.30 / rows;
      float jy = min(f.y, 1.0 - f.y) * 1.62 / rows;
      float joint = min(jx, jy) - max(0.008, PIXEL * 0.42);
      float ledge = min(abs(wallY - 0.040) - 0.034, abs(wallY - 0.118) - 0.010);
      float d = max(min(joint, ledge), pool + 0.03);
      vec3 tint = mix(c2, c0, smoothstep(0.0, 0.6, light)) * 0.50;
      tint = mix(tint, c1 * 0.72, (1.0 - smoothstep(0.02, 0.12, wallY)));
      return vec4(tint, fillw(d, 0.06) * (EDGE < 0.2 ? 1.0 : 0.74 * smoothstep(0.0, 0.24, -pool)));
    }
    vec3 col = mix(c2, c1, smoothstep(0.56, 0.70, light));
    col = mix(col, c0, smoothstep(0.80, 0.94, light));
    col *= mix(0.70, 1.0, smoothstep(0.10, 0.60, light));
    float coverage = EDGE < 0.2 ? fill(pool) : fill(pool) * smoothstep(0.0, 0.16, -pool);
    return vec4(col, coverage);
  }`,
});

// The climbing hound: a lean body reared up the wall, long muzzle, two pointed ears and a sweeping tail.
export const houndCast = defineShape({
  name: 'hound-cast',
  about: 'Cast shadow silhouette of a lean hound rearing up a wall, with a long muzzle, two pointed ears and a sweeping tail.',
  params: { shift: 0, scale: 0.94, breadth: 1, lean: 0.1, aim: 0.02, phase: 0, paw: 0.13, tail: 0.22, blur: 0.04, fringe: 0, pool: 0.76, wallAim: 0 },
  glsl: `float castLine(vec2 p, vec2 a, vec2 b, float ra, float rb) {
    vec2 ab = b - a;
    float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    return length(p - a - ab * t) - mix(ra, rb, t);
  }
  float castOval(vec2 p, vec2 r) {
    return (length(p / r) - 1.0) * min(r.x, r.y);
  }
  vec4 shape(vec2 uv) {
    float S = max(p_scale, 0.25);
    float wallY = uv.y + 0.80;
    float h = (wallY - p_shift) / S;
    float lx = (uv.x - p_aim - p_lean * h * S) / (S * p_breadth);
    vec2 q = vec2(lx, h);
    float sw = sin(p_phase);
    float liftN = p_paw * (0.55 + 0.45 * sw);
    float liftF = p_paw * (0.30 - 0.18 * sw);
    float liftHN = p_paw * 0.30 * (0.5 - 0.5 * sw);
    float liftHF = p_paw * 0.30 * (0.5 + 0.5 * sw);
    // tail
    vec2 t0 = vec2(-0.26, 0.44);
    vec2 t1 = vec2(-0.43, 0.455 + 0.20 * p_tail + 0.025 * sw);
    vec2 t2 = vec2(-0.54, 0.50 + 1.15 * p_tail + 0.05 * sw);
    float d = castLine(q, t0, t1, 0.042, 0.026);
    d = min(d, castLine(q, t1, t2, 0.026, 0.007));
    // hind legs
    vec2 hk = vec2(-0.16, 0.42);
    vec2 hknee = vec2(-0.02, 0.27);
    vec2 hhock = vec2(-0.10, 0.13);
    vec2 hpaw = vec2(-0.03, 0.035 + liftHN);
    d = min(d, castLine(q, hk, hknee, 0.065, 0.043));
    d = min(d, castLine(q, hknee, hhock, 0.043, 0.033));
    d = min(d, castLine(q, hhock, hpaw, 0.033, 0.027));
    d = min(d, castOval(q - hpaw - vec2(0.018, -0.003), vec2(0.046, 0.026)));
    vec2 fk = vec2(-0.10, 0.43);
    vec2 fknee = vec2(-0.17, 0.27);
    vec2 fhock = vec2(-0.20, 0.12);
    vec2 fpaw = vec2(-0.14, 0.03 + liftHF);
    d = min(d, castLine(q, fk, fknee, 0.056, 0.038));
    d = min(d, castLine(q, fknee, fhock, 0.038, 0.030));
    d = min(d, castLine(q, fhock, fpaw, 0.030, 0.025));
    d = min(d, castOval(q - fpaw - vec2(0.015, -0.003), vec2(0.042, 0.024)));
    // torso and haunch
    d = min(d, castLine(q, vec2(-0.16, 0.42), vec2(0.11, 0.68), 0.105, 0.135));
    d = min(d, castOval(q - vec2(-0.17, 0.42), vec2(0.125, 0.125)));
    d = min(d, castOval(q - vec2(0.115, 0.685), vec2(0.135, 0.140)));
    // front legs reaching up the wall
    vec2 sn = vec2(0.17, 0.665);
    vec2 en = vec2(0.31, 0.60 + 0.28 * liftN);
    vec2 pn = vec2(0.40, 0.54 + liftN);
    d = min(d, castLine(q, sn, en, 0.052, 0.036));
    d = min(d, castLine(q, en, pn, 0.036, 0.028));
    d = min(d, castOval(q - pn - vec2(0.018, -0.004), vec2(0.046, 0.028)));
    vec2 sf = vec2(0.08, 0.665);
    vec2 ef = vec2(0.22, 0.51 + 0.25 * liftF);
    vec2 pf = vec2(0.29, 0.445 + liftF);
    d = min(d, castLine(q, sf, ef, 0.048, 0.032));
    d = min(d, castLine(q, ef, pf, 0.032, 0.026));
    d = min(d, castOval(q - pf - vec2(0.016, -0.004), vec2(0.042, 0.026)));
    // neck and skull
    d = min(d, castLine(q, vec2(0.15, 0.72), vec2(0.255, 0.83), 0.075, 0.058));
    d = min(d, castOval(q - vec2(0.29, 0.855), vec2(0.088, 0.072)));
    // two pointed ears
    d = min(d, castLine(q, vec2(0.275, 0.895), vec2(0.225, 1.0), 0.038, 0.003));
    d = min(d, castLine(q, vec2(0.315, 0.895), vec2(0.342, 0.995), 0.032, 0.003));
    // long muzzle, nose bump and slightly open jaw
    d = min(d, castLine(q, vec2(0.35, 0.862), vec2(0.515, 0.900), 0.046, 0.019));
    d = min(d, castOval(q - vec2(0.527, 0.902), vec2(0.028, 0.022)));
    d = min(d, castLine(q, vec2(0.34, 0.800), vec2(0.462, 0.826), 0.024, 0.008));
    float dUv = d * S;
    float fog = p_blur * (0.30 + 0.70 * clamp(h, 0.0, 1.0));
    // Only the lit wall carries a shadow.
    vec2 wc = vec2(uv.x - p_wallAim * (wallY - 0.60), wallY - 0.81);
    vec2 wd = abs(wc) - vec2(p_pool, 0.81) + vec2(0.16);
    float wallSd = length(max(wd, 0.0)) + min(max(wd.x, wd.y), 0.0) - 0.16;
    float wallMask = EDGE < 0.2 ? (wallSd <= 0.0 && wallY >= 0.0 ? 1.0 : 0.0) : smoothstep(0.0, 0.14, -max(wallSd, -wallY));
    if (p_fringe > 0.5) {
      float margin = EDGE < 0.2 ? fillw(dUv - fog * 0.8, 0.12) : halo(max(dUv, 0.0), fog * 2.4);
      return vec4(mix(c0, c1, 0.26) * 0.42, margin * wallMask * (EDGE < 0.2 ? 1.0 : 0.7));
    }
    vec3 shade = mix(c0, c1, 0.32 * clamp(h, 0.0, 1.0));
    shade = mix(shade, c2, 0.17 * smoothstep(-fog, 0.0, dUv));
    return vec4(inked(shade * 0.105, dUv), fillw(dUv, 0.115) * wallMask);
  }`,
});
