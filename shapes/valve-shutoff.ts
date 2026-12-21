import { defineShape } from '../core/define.ts';

export const shutoffPipe = defineShape({
  name: 'shutoff-pipe',
  about: 'A cutaway pipe with paired flanges and narrow glass reflections.',
  params: { bore: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = abs(uv.y);
  float rail = max(abs(y - p_bore - 0.026) - 0.028, x - 0.93);
  float ferrule = max(abs(x - 0.86) - 0.046, y - p_bore - 0.09);
  float joint = max(abs(x - 0.155) - 0.035, y - p_bore - 0.082);
  float d = min(rail, min(ferrule, joint));
  float stripe = stroke(y - p_bore - 0.037, 0.012);
  float ridge = stroke(abs(x - 0.86) - 0.026, 0.012);
  vec3 metal = mix(c0, c1, smoothstep(-0.16, 0.16, uv.y) * 0.72);
  metal = mix(metal, c2, max(ridge, stripe) * 0.86);
  return vec4(inked(metal, d * 4.0), fillw(d, 0.14));
}`,
});

export const arrestedStream = defineShape({
  name: 'arrested-stream',
  about: 'A rounded liquid front compresses to a flat seal and sends a crest upstream.',
  params: { bore: 0.16, front: -0.08, phase: 0, pressure: 0, seal: 0, froth: 5, ripple: 0.12, bubbles: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y / p_bore;
  float wave = sin(x * 16.0 - p_phase) + 0.45 * sin(x * 29.0 - p_phase * 1.4);
  float crest = exp(-65.0 * pow(abs(x + p_pressure), 2.0)) * p_seal;
  float level = min(1.0, 0.55 + p_ripple * wave + p_seal * 0.22 + crest * 0.28);
  float tip = p_front - (1.0 - p_seal) * p_bore * 0.74 * pow(abs(y + 0.18), 2.0);
  float d = max(max(x - tip, -0.89 - x), max(y - level, -1.0 - y) * p_bore);
  if (p_bubbles > 0.5) {
    float lane = (x - p_front) * p_froth + PLAY;
    float index = floor(lane);
    float jitter = hash21(vec2(mod(index, 16.0), PLAY));
    float offset = -0.62 + 0.67 * jitter;
    vec2 q = vec2((fract(lane) - 0.5) / p_froth, (y - offset) * p_bore);
    float r = min((0.105 + 0.105 * jitter) * p_bore, 0.32 / p_froth);
    float bead = abs(length(q) - r) - max(0.009, r * 0.36);
    float streak = max(abs(q.x) - 0.26 / p_froth, abs((y - level + 0.24) * p_bore) - 0.01);
    float detail = max(min(bead, streak), d + 0.006);
    return vec4(mix(c0, c1, fillw(streak, 0.04)), fillw(detail, 0.045));
  }
  float edge = min(tip - x, (level - y) * p_bore);
  vec3 col = mix(c1, c0, smoothstep(-1.0, 0.05, y));
  col = mix(col, c2, 0.8 * crest + 0.2 * smoothstep(-0.2, 0.6, y));
  col = mix(col, c2, 1.0 - smoothstep(0.005, 0.034, edge));
  float aura = EDGE * 0.58 * halo(max(d, 0.0), 0.11) * (1.0 - smoothstep(-0.05, 0.0, x));
  return vec4(inked(col, d * 4.5), max(fillw(d, 0.22), aura));
}`,
});

export const valveGate = defineShape({
  name: 'valve-gate',
  about: 'A sliding wedge below a packed stem and a bolted valve seat.',
  params: { bore: 0.16, shut: 0, hub: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float bottom = mix(p_bore, -p_bore - 0.022, p_shut);
  float blade = max(x - 0.066, max(bottom - y, y - p_bore - 0.07));
  float stem = max(x - 0.03, max(p_bore - y, y - p_hub));
  float seat = max(x - 0.125, abs(y + p_bore + 0.034) - 0.051);
  float cap = max(x - 0.126, abs(y - p_bore - 0.049) - 0.06);
  float gland = max(x - 0.078, abs(y - p_bore - 0.126) - 0.029);
  float d = min(min(blade, stem), min(gland, min(seat, cap)));
  float bolts = length(vec2(x - 0.083, abs(y - 0.008) - p_bore - 0.042)) - 0.017;
  vec3 col = mix(c0, c1, 0.18 + 0.68 * smoothstep(-0.05, 0.026, uv.x));
  col = mix(col, c2, max(fillw(bolts, 0.04), stroke(y - bottom - 0.023, 0.021)));
  return vec4(inked(col, d * 3.5), fillw(d, 0.12));
}`,
});

export const valveWheel = defineShape({
  name: 'valve-wheel',
  about: 'A handwheel with five spokes, an off-centre grip and a bright axle nut.',
  params: { turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) + p_turn;
  float rim = abs(r - 0.76) - 0.118;
  float spoke = max(abs(sin(2.5 * a)) * r * 0.4 - 0.089, r - 0.71);
  float grip = length(uv - 0.76 * vec2(cos(p_turn), -sin(p_turn))) - 0.176;
  float d = min(min(rim, spoke), min(grip, r - 0.266));
  vec3 col = mix(c1, c0, 0.54 + 0.44 * uv.y);
  col = mix(col, c0, fillw(rim, 0.25));
  col = mix(col, c2, max(fillw(grip + 0.06, 0.2), fillw(r - 0.13, 0.15)));
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});
