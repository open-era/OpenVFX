import { defineShape } from '../core/define.ts';

/** A long rocky ridge lying on the ground, with a hot seam and ember patches that cool from one end to the other. */
export const ridgeLine = defineShape({
  name: 'ridge-line',
  about: 'A rocky ground ridge. Drive front from -1.2 to 1.2 to cool its glowing seam and ember patches left to right, then erode 0..1 to dissolve it.',
  params: { front: -1.2, erode: 0, relief: 0.72, spots: 7, reach: 0.84, linger: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float n1 = fbm(vec2(x * 2.9 + 11.0 * SEED, 2.3));
  float n2 = fbm(vec2(x * 7.2 + 5.0 * SEED, uv.y * 4.2 + 1.4));
  float bend = 0.06 * sin(x * 5.5 + SEED * 13.0);
  float width = (0.5 + 0.3 * n1) * (0.72 + 0.28 * p_relief);
  float taper = (1.0 - smoothstep(0.78, 1.0, abs(x)));
  float body = abs(uv.y - bend) - width * taper * (0.78 + 0.34 * n2);
  float seamD = max(abs(uv.y - bend * 0.6) - 0.1, 0.42 - (n2 * 0.62 + 0.38 * vnoise(vec2(x * 15.0 + 3.0 * SEED, uv.y * 9.0))));
  float alive = smoothstep(p_front - 0.16, p_front + 0.16, x);
  float lit = clamp(0.55 + (uv.y - bend) / max(width, 0.05) * 0.7 + (n2 - 0.5) * 0.8, 0.0, 1.0);
  vec3 rgb = mix(c0 * 0.22, c1 * 0.52, smoothstep(0.1, 0.78, lit));
  rgb = mix(rgb, c2, smoothstep(0.7, 0.95, lit) * alive * 0.85);
  rgb *= 0.45 + 0.55 * alive;
  float hot = fill(seamD) * alive;
  rgb = mix(rgb, c2 * 1.05 + c1 * 0.15, hot * 0.85);

  // One ember patch under each fire, placed evenly along the ridge and cooled as the front passes.
  float spots = max(1.0, floor(p_spots + 0.5));
  float stepX = spots > 1.5 ? (2.0 * p_reach) / (spots - 1.0) : 2.0 * p_reach;
  float kf = clamp(floor((x + p_reach) / max(stepX, 0.001) + 0.5), 0.0, spots - 1.0);
  float sx = spots > 1.5 ? -p_reach + stepX * kf : 0.0;
  vec2 cq = vec2((x - sx) * 4.2, (uv.y - bend * 0.5) * 1.3);
  float charMask = fillw(length(cq) - 0.42, 0.3);
  float flick = 0.72 + 0.28 * vnoise(vec2(x * 22.0 + SEED * 7.0, uv.y * 9.0 + U * 6.0));
  float burn = smoothstep(p_front - 0.05, p_front + 0.05, sx);
  float emberGate = smoothstep(p_front - p_linger, p_front + 0.03, sx);
  float coal = max(burn * 0.95, emberGate * 0.62 * flick);
  vec3 charRgb = mix(c0 * 0.15, c1 * 0.6, coal);
  charRgb = mix(charRgb, c2, smoothstep(0.55, 0.98, coal) * flick);
  rgb = mix(rgb, charRgb, charMask * 0.9);

  float nE = fbm(vec2(x * 5.6 + 4.0 * SEED, uv.y * 5.6 + 1.7 * SEED));
  float cut = nE - (p_erode * 1.9 - 0.65);
  float d = max(body, -cut * 0.8);
  float glow = EDGE * 0.3 * hot * halo(max(abs(uv.y - bend) - width * 0.45, 0.0), 0.5);
  return vec4(inked(rgb, d), max(fill(d), glow));
}`,
});

/** An upright flickering flame that sits on a ridge crest and fades to nothing inside its own quad. */
export const ridgeFlame = defineShape({
  name: 'ridge-flame',
  about: 'An upright flame with a hot foot. Animate width as the fuel dies down, sway for gusts, speed for flicker.',
  params: { width: 0.46, sway: 0.7, speed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = (uv.y + 0.86) * 0.52;
  float cycle = T * p_speed + SEED * 3.7;
  float t = fract(cycle);
  float b = fract(cycle + 0.5);
  float phase = cycle * 6.2831853;
  float x = uv.x - p_sway * h * (0.2 * sin(phase - 7.0 * h) + 0.08 * sin(2.0 * phase - 11.0 * h));
  vec2 q = vec2(x * 5.0 + 24.0 * SEED, h * 3.0);
  float n = mix(fbm(q - vec2(0.0, 3.3 * t)), fbm(q + vec2(9.1, -3.3 * b)), abs(2.0 * t - 1.0));
  float body = p_width * sqrt(max(0.0, 1.0 - h)) * smoothstep(-0.04, 0.16, h);
  float d = abs(x) - body * (1.0 - 0.66 * h) + (n - 0.47) * (0.34 + 0.66 * h);
  d = max(d, max(-h + 0.5 * x * x, h - 0.82 + (n - 0.47) * 0.45 + 0.5 * abs(x)));
  float heat = -d + 0.18 - h * 0.5 + (0.47 - n) * 0.2;
  float s = 0.03 + 0.16 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(-0.02 - s, 0.16 + s, heat));
  rgb = mix(rgb, c0, smoothstep(0.38 - s, 0.52 + s, heat));
  float edge = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  return vec4(inked(rgb, d), fillw(d, 0.4) * edge);
}`,
});
