import { defineShape } from '../core/define.ts';

// Both halves share the same rolled edge. Only the lid carries the heart inlay.
export const roseCase = defineShape({
  name: 'rose-locket-case',
  about: 'An oval enamel well with a beaded metal lip and an optional engraved heart.',
  params: { lid: 0, bevel: 0.15, sweep: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float d = r - 0.91;
    float a = atan(uv.y, uv.x + 0.00001);
    float light = 0.5 + 0.5 * cos(a * 2.0 - 1.9);
    float shine = smoothstep(0.81, 1.0, cos(a * 3.0 - p_sweep));
    float band = (r - 0.91 + p_bevel) / p_bevel;
    vec3 metal = c0 * (0.43 + 0.47 * light + 0.12 * sin(band * 15.0));
    metal = mix(metal, c2, (0.34 * light + 0.55 * shine) * smoothstep(0.25, 0.7, band));
    vec2 stud = vec2(fract(a * 5.72958 + 0.5) - 0.5, band - 0.37);
    metal = mix(metal, c2, 0.78 * fillw((length(stud) - 0.155) * p_bevel, 0.08));
    vec3 enamel = c1 * (0.16 + 0.47 * r + 0.14 * uv.y);
    if (p_lid > 0.5) {
      vec2 q = uv + vec2(0.0, 0.07);
      q.y -= 0.33 * sqrt(abs(q.x));
      float heart = length(q * vec2(1.0, 1.12)) - 0.355;
      enamel = mix(enamel, c0 * (0.63 + 0.32 * uv.y), fillw(heart, 0.45));
      enamel = mix(enamel, c2, stroke(heart, 0.035));
      enamel = mix(enamel, c0, stroke(r - 0.55 - 0.048 * cos(8.0 * a), 0.023));
    }
    vec3 col = mix(enamel, metal, smoothstep(-0.055, 0.02, band));
    return vec4(inked(col, d * 2.0), fillw(d, 0.25));
  }`,
});

export const roseBail = defineShape({
  name: 'rose-locket-bail',
  about: 'A fluted suspension loop threaded with two short runs of oval links.',
  params: { span: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(abs(uv.x), uv.y + 0.49);
    float loopD = abs(length(q * vec2(1.18, 1.0)) - 0.31) - 0.083;
    vec2 axis = normalize(vec2(p_span, 1.0));
    vec2 v = q - vec2(0.055, 0.25);
    float t = dot(v, axis);
    float along = t - 0.27 * clamp(floor(t / 0.27 + 0.5), 0.0, 3.0);
    float crossD = dot(v, vec2(axis.y, -axis.x));
    float link = abs(length(vec2(crossD * 1.7, along)) - 0.155) - 0.046;
    float d = min(link, loopD);
    vec3 col = mix(c0, c1, smoothstep(-0.05, 0.045, crossD) * 0.72);
    return vec4(inked(col, d * 2.8), fillw(d, 0.12));
  }`,
});

export const roseWhorl = defineShape({
  name: 'rose-locket-whorl',
  about: 'Overlapping velvet petals curling around the bud with a rolled satin edge.',
  params: { petals: 5, curl: 1, open: 1, phase: 0, brightGround: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float a = atan(uv.y, uv.x + 0.00001) + p_phase + p_curl * (1.0 - r) * (1.65 - p_open);
    float turns = a * p_petals * 0.15915494;
    float f = fract(turns);
    float arch = sin(f * 3.14159265);
    float fold = 0.5 + 0.5 * sin(6.2831853 * f - 0.9);
    float rim = 0.69 + (0.12 + 0.09 * p_open) * arch + 0.05 * sin(a * 3.0 + 0.3);
    float d = r - rim;
    float lap = min(f, 1.0 - f) * r;
    float shadow = smoothstep(0.0, 0.095, lap);
    float lip = smoothstep(-0.16, -0.02, d) * (0.25 + 0.75 * fold);
    vec3 petal = mix(c2 * 0.68, c0, 0.24 + 0.62 * r);
    petal *= (0.41 + 0.52 * shadow) * (0.52 + 0.48 * r);
    vec3 edgeTone = mix(c1, c0 * 1.46 + c1 * 0.23, p_brightGround);
    petal = mix(petal, edgeTone, lip * 0.75);
    petal = mix(petal, edgeTone, stroke(d + 0.035, 0.03) * 0.7);
    return vec4(inked(petal, d * 2.2), fillw(d, 0.15));
  }`,
});
