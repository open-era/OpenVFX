import { defineShape } from '../core/define.ts';

export const beerVatSwells = defineShape({
  name: 'beer-vat-swells',
  about: 'A round vat of beer on the ground: slow rolling swells, light sheen sliding over the crests and drifting foam rafts.',
  params: { pass: 0, radius: 0.9, waves: 3, swell: 1, clock: 0, foam: 0.6, sheen: 0.8, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_radius;
  float r = length(uv);
  float d = r - R;
  if (d > 0.08) return vec4(0.0);
  float k = p_waves * 3.14159265 / (2.0 * R);
  float c = p_clock;
  float calm = 1.0 - 0.35 * smoothstep(R * 0.70, R, r);
  float p1 = k * (uv.x + 0.34 * uv.y) - c + p_phase;
  float p2 = 1.47 * k * (0.48 * uv.x + 0.88 * uv.y) + c + 1.3 - 0.7 * p_phase;
  float p3 = 2.05 * k * (0.86 * uv.x - 0.51 * uv.y) - 2.0 * c + 0.6 + 1.3 * p_phase;
  float h  = calm * (0.74 * sin(p1) + 0.16 * sin(p2) + 0.08 * sin(p3));
  float hx = calm * k * (0.74 * cos(p1) + 1.47 * 0.16 * 0.48 * cos(p2) + 2.05 * 0.08 * 0.86 * cos(p3));
  float hy = calm * k * (0.74 * 0.34 * cos(p1) + 1.47 * 0.16 * 0.88 * cos(p2) - 2.05 * 0.08 * 0.51 * cos(p3));
  float amp = p_swell;
  float fine = 1.0 - smoothstep(0.015, 0.05, max(PIXEL, 0.0));

  if (p_pass < 0.5) {
    float lit = clamp(0.5 + 0.34 * (hx * 0.74 - hy * 0.52) * amp, 0.0, 1.0);
    float depth = smoothstep(-0.9, 0.35, h * amp);
    float tone = clamp(0.22 + 0.46 * lit + 0.38 * depth, 0.0, 1.0);
    float crest = smoothstep(0.62, 0.98, h * amp * 0.5 + 0.5) * smoothstep(0.45, 0.9, lit);
    vec3 body = mix(c0, c1, smoothstep(0.12, 0.9, tone));
    body = mix(body, c2, 0.5 * crest);
    float wall = smoothstep(R - 0.16, R - 0.01, r);
    body = mix(body, c0, 0.55 * wall);
    return vec4(inked(body, d), fillw(d, 0.07));
  }

  if (p_pass < 1.5) {
    float pw = clamp(p_sheen, 0.0, 1.6);
    float q = (0.6 * hx - 0.8 * hy) * amp;
    float ctr = 0.72 + 0.08 * pw;
    float hw = 0.10 + 0.18 * pw;
    float band = smoothstep(ctr - hw, ctr - hw * 0.4, q) * (1.0 - smoothstep(ctr + hw * 0.4, ctr + hw, q));
    float along = uv.y - 0.34 * uv.x;
    float broken = 0.55 + 0.45 * sin(along * 5.0 + c + 1.7 * sin(along * 2.3 + p2));
    float dash = smoothstep(0.15, 0.65, broken);
    float sheenMask = band * dash;
    vec2 g = uv * mix(6.0, 8.0 + 1.5 * p_waves, fine);
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    float rnd = hash21(cell + 17.0);
    float tw = 0.5 + 0.5 * sin(c * 3.0 + rnd * 6.2831853);
    float spark = step(0.94, rnd) * step(0.45, tw) * (1.0 - smoothstep(0.06, 0.32, length(f)))
      * smoothstep(0.1, 0.7, h * amp + 0.25) * smoothstep(0.2, 0.8, p_sheen);
    float t = clamp((q - (ctr - hw)) / max(2.0 * hw, 0.01), 0.0, 1.0);
    float bright = smoothstep(0.25, 0.6, t) * (1.0 - smoothstep(0.7, 0.95, t));
    float m = max(sheenMask, spark * smoothstep(0.2, 0.8, p_sheen));
    vec3 col = mix(c2, c1, smoothstep(0.05, 0.4, t));
    col = mix(col, c0, bright * (0.6 + 0.4 * dash));
    return vec4(col, fillw(d, 0.07) * clamp(m, 0.0, 1.0));
  }

  float ang = atan(uv.y, uv.x);
  vec2 drift = vec2(cos(p_clock), sin(p_clock)) * 0.22;
  float n1 = fbm(uv * mix(2.4, 4.8, fine) + drift * 0.8 + vec2(4.2, 1.7));
  float n2 = vnoise(uv * mix(6.0, 12.5, fine) - drift * 1.3 + vec2(0.5, 3.1));
  float n3 = vnoise(uv * mix(8.0, 18.0, fine) + drift * 1.8);
  float ring = smoothstep(R * 0.60, R * 0.92, r) * (0.62 + 0.38 * cos(ang - 0.55));
  float crestF = smoothstep(0.35, 0.95, h * amp * 0.5 + 0.5);
  float bias = min((ring * 0.58 + crestF * 0.18 + 0.02) * p_foam, 0.72);
  float fv = n1 * 0.52 + n2 * 0.34 + n3 * 0.14 + bias - 0.60;
  float f = smoothstep(-0.005, 0.05, fv);
  float dense = smoothstep(0.08, 0.55, fv);
  float holes = smoothstep(0.78, 0.92, n3) * smoothstep(0.04, 0.3, fv);
  f *= 1.0 - 0.95 * holes;
  vec3 fc = mix(c1, c0, smoothstep(0.1, 0.52, dense));
  fc = mix(fc, c2, 0.55 * (1.0 - smoothstep(0.0, 0.18, dense)));
  return vec4(fc, fillw(d, 0.07) * clamp(f, 0.0, 1.0));
}`,
});
