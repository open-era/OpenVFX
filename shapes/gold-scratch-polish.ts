import { defineShape } from '../core/define.ts';

/** All four passes share the same contact line in plate coordinates. */
export const goldBuff = defineShape({
  name: 'gold-scratch-polish',
  about: 'Bevelled bullion, paired gouge edges, a folded buffing cloth and reflected stars.',
  params: { pass: 0, travel: 0, tilt: 0.16, grain: 0.5, count: 7, depth: 0.015, pad: 0.18, shine: 0.8, finish: 0, rub: 0 },
  glsl: `float buffStar(vec2 q, float r) {
  vec2 a = abs(q);
  return fillw(sqrt(a.x) + sqrt(a.y) - sqrt(max(0.0, r)), 0.12) * step(0.001, r);
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.035);
  vec2 a = abs(q);
  float plane = max(max(a.x - 0.87, a.y - 0.62), (a.x + a.y - 1.35) * 0.7071);
  float wall = max(max(a.x - 0.92, abs(q.y + 0.055) - 0.72), (a.x + abs(q.y + 0.055) - 1.5) * 0.7071);
  float edge = q.x - p_tilt * q.y + 0.045 * q.y * q.y;
  float front = mix(-1.25, 1.25, p_travel);
  float contact = edge - front;
  float clean = 1.0 - smoothstep(-0.035, 0.035, contact);
  if (p_pass < 0.5 || p_pass > 3.5) {
    // A high window appears in the metal as the roughness is buffed away.
    float ray = q.x - 0.34 * q.y + 0.09 * q.y * q.y + 0.18 * p_travel - 0.29 * p_finish;
    float windowBand = 1.0 - smoothstep(0.095, 0.18, abs(ray + 0.22));
    float strip = 1.0 - smoothstep(0.014, 0.045, abs(ray - 0.045));
    float reflected = 0.48 + 0.35 * sin(6.8 * ray - 1.3) + 0.14 * q.y;
    if (p_pass > 3.5) {
      float grain = vnoise(vec2(q.x * 6.0, q.y * 94.0 + p_grain * 9.0));
      vec3 satin = mix(c0 * 0.64, c1, 0.23 + 0.19 * q.y + 0.17 * grain);
      return vec4(satin, fillw(plane + 0.011, 0.025) * (1.0 - clean));
    }
    vec3 mirror = mix(c1 * 0.42, c0, 0.32 + 0.68 * reflected);
    mirror = mix(mirror, c2, p_shine * (0.72 * windowBand + 0.91 * strip));
    mirror += c0 * (0.12 + 0.16 * p_shine);
    vec3 top = mirror;
    float side = step(0.87 - a.x, 0.62 - a.y);
    float facet = mix(step(0.0, q.y), step(q.x, 0.0), side);
    vec3 bevel = mix(c1 * 0.31, c0, 0.36 + 0.57 * facet);
    bevel = mix(bevel, c2, 0.54 * windowBand + 0.32 * facet);
    vec3 base = mix(c1 * 0.23, c0, 0.12 + 0.34 * windowBand + 0.13 * sin(8.0 * ray));
    vec3 metal = mix(base, bevel, fillw(plane - 0.047, 0.03));
    metal = mix(metal, top, fillw(plane, 0.025));
    metal = mix(metal, c2, 0.7 * stroke(plane + 0.014, 0.009));
    return vec4(inked(metal, wall * 2.1), fillw(wall, 0.1));
  }
  if (p_pass < 1.5) {
    float cut = 0.0;
    float lip = 0.0;
    for (int i = 0; i < 8; i++) {
      float n = float(i);
      float h = hash21(vec2(n + 3.3, p_grain * 7.0));
      float j = hash21(vec2(p_grain * 8.0, n + 1.8));
      vec2 mid = vec2((mod(n * 3.0, 8.0) - 3.5) * 0.18, (j - 0.5) * 0.77);
      vec2 v = q - mid;
      float halfLen = 0.15 + 0.25 * h;
      float t = v.x / halfLen;
      float taper = max(0.0, 1.0 - abs(t));
      float notch = v.y - (h - 0.48) * 2.35 * v.x + 0.026 * abs(t + j - 0.5);
      float width = max(p_depth * (1.45 + j), PIXEL * 0.85) * sqrt(taper);
      float activeCut = step(n + 0.5, p_count) * step(0.001, taper);
      float line = min(abs(notch), abs(notch - 0.057) + 0.67 * width + 0.08 * max(0.0, abs(t + 0.18) - 0.38));
      cut = max(cut, activeCut * fillw(line - width, 0.022));
      lip = max(lip, activeCut * fillw(abs(notch + 1.38 * width) - 0.72 * width, 0.012));
    }
    float mask = fillw(plane + 0.042, 0.02) * smoothstep(-0.015, 0.06, contact);
    return vec4(mix(c2, mix(c1, c0, 0.26) * 0.23, cut), max(cut, lip) * mask);
  }
  if (p_pass < 2.5) {
    float lift = smoothstep(0.105, 0.215, p_travel) * (1.0 - smoothstep(0.785, 0.895, p_travel));
    float grip = clamp(front, -0.61, 0.61);
    vec2 w = vec2((edge - grip) / p_pad, q.y - p_rub);
    w.y += 0.062 * w.x + 0.045 * cos(4.1 * w.x + 0.5);
    w.x += 0.10 * sin(5.0 * w.y + p_rub * 7.0);
    vec2 d = abs(w) - vec2(0.66 + 0.10 * cos(7.0 * w.y), 0.58) * lift;
    float hem = (length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - 0.2 * lift) * p_pad;
    float fold = w.x + 0.15 * sin(w.y * 4.4) - 0.13;
    float piping = 1.0 - smoothstep(0.025, 0.065, abs(w.y + 0.55 * lift));
    vec3 fabric = mix(c1 * 0.48, c0, 0.3 + 0.6 * smoothstep(-0.77, 0.36, fold));
    fabric = mix(fabric, c2, 0.75 * smoothstep(-0.12, -0.07, fold) + 0.2 * piping);
    float corner = w.y + 0.21 * w.x - 0.41 * lift;
    fabric = mix(fabric, mix(c0, c2, 0.36), smoothstep(0.0, 0.024, corner));
    fabric *= 1.0 - 0.38 * exp(-18.0 * abs(fold + 0.15)) - 0.21 * piping - 0.36 * exp(-29.0 * abs(corner));
    return vec4(inked(fabric, hem * 3.0), fillw(hem, 0.029) * step(0.01, lift));
  }
  vec2 s = vec2(q.x * ASPECT, q.y);
  float r = sin(3.14159 * p_finish) * p_shine;
  float nearStar = buffStar(s - vec2(-0.55 * ASPECT, 0.59), 0.39 * r);
  float farStar = buffStar(s - vec2(0.65 * ASPECT, -0.38), 0.26 * r * r);
  return vec4(mix(c0, c2, 0.76 + nearStar * 0.24), max(nearStar, farStar));
}`,
});
