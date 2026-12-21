import { defineShape } from '../core/define.ts';

export const rollerChain = defineShape({
  name: 'bike-chain-rust',
  about: 'Waisted chain plates, countersunk pins and grainy corrosion growing from each pin seat.',
  params: { links: 5, gauge: 0.36, pin: 0.155, sag: 0.24, grain: 5, cover: 0.8, front: 0, salt: 1, layer: 0, steel: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 1.78 / (p_links + 0.8);
  float x = uv.x / pitch + p_links * 0.5;
  float joint = clamp(floor(x + 0.5), 0.0, p_links);
  float jointX = (joint - p_links * 0.5) * pitch;
  vec2 q = vec2(x - joint, (uv.y - p_sag * (jointX * jointX - 0.32)) / pitch);
  float r = length(q);
  float link = clamp(floor(x), 0.0, p_links - 1.0);
  float slope = 2.0 * p_sag * (link + 0.5 - p_links * 0.5) * pitch;
  float y = (q.y - slope * q.x) / sqrt(1.0 + slope * slope);
  float inset = mod(link, 2.0);
  float waist = abs(x - link - 0.5);
  float bar = abs(y) - p_gauge * (0.62 + 0.96 * waist * waist - 0.13 * inset);
  float plate = min(r - p_gauge, max(bar, waist - 0.41));
  float d = plate * pitch;
  float body = fillw(d, pitch * 0.5);
  float pin = r - p_pin;
  float edge = max(0.008, PIXEL / pitch * 0.45);
  float seam = smoothstep(-edge, edge, r - p_gauge);
  float back = inset * seam;
  float rim = 1.0 - smoothstep(0.0, 0.045, abs(plate + 0.05));
  float lip = 1.0 - smoothstep(0.0, 0.035, abs(pin - 0.04));
  float gleam = smoothstep(-0.22, 0.18, y - q.x * 0.32);
  float bevel = clamp(0.33 + 0.44 * gleam - 0.25 * back + 0.3 * rim - 0.62 * lip, 0.0, 1.0);
  float cap = 1.0 - smoothstep(-edge, edge, pin);
  float facet = smoothstep(-0.075, 0.07, q.y + 0.45 * q.x);
  float head = (0.18 + facet * 0.79) * smoothstep(0.22, 0.42, r / p_pin);
  float lightness = mix(bevel, head, cap);
  if (p_layer < 0.5) {
    vec3 metal = mix(c1, c2, min(1.0, lightness * 1.9));
    metal = mix(metal, c0, smoothstep(0.45, 1.0, lightness));
    metal = mix(metal, vec3(dot(metal, vec3(0.3333))), p_steel * 0.72);
    metal *= 0.34 + 0.76 * lightness;
    return vec4(inked(metal, d * 4.0), body);
  }
  // Arrival depends on distance from the nearest roller seat. The grain stays fixed as the stain grows.
  vec2 st = vec2(x, y) * p_grain + vec2(p_salt, 3.7);
  float cluster = vnoise(st);
  float grit = vnoise(st * 3.8);
  float rough = 0.68 * cluster + 0.32 * grit;
  float age = p_front - joint - 1.45 * abs(pin) - 0.27 * q.x + 0.86 * (rough - 0.5);
  float crust = min(age, rough + p_cover - 1.0 - 0.24 * cap);
  float mask = body * smoothstep(-0.025, 0.025, crust) * smoothstep(0.35, 0.68, r / p_pin);
  float shade = (0.4 + 0.6 * lightness) * (1.0 - 0.52 * lip);
  if (p_layer < 1.5) {
    vec3 oxide = mix(c1, c0, smoothstep(0.16, 0.8, rough));
    oxide = mix(oxide, c2, 0.26 * smoothstep(0.62, 0.82, grit));
    return vec4(inked(oxide * shade, d * 4.0), mask);
  }
  float pits = smoothstep(0.58, 0.67, grit) * smoothstep(0.08, 0.24, age);
  float border = 1.0 - smoothstep(0.0, 0.08, crust);
  vec3 scaleColor = mix(c0, c1, smoothstep(0.65, 0.8, grit));
  return vec4(mix(scaleColor, c2, border) * shade, mask * max(pits, border));
}`,
});
