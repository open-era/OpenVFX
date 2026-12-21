import { defineShape } from '../core/define.ts';

// A fan of tongues across the hearth. The bellows pump drives both height and heat, so the whole fire rises
// together on a blast and sinks back while the bellows rests. Per-tongue layout uses PLAY so it holds still
// across loop periods; the licking sway uses the stroke phase so it repeats with every blast.
export const forgeFlames = defineShape({
  name: 'bellows-forge-flames',
  about: 'A fan of flame tongues that rises and sinks with a pump curve, hot at the foot and charred at the tips.',
  params: { pump: 0.5, tongues: 4, sway: 1, stroke: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pump = clamp(p_pump, 0.0, 1.3);
  float n = clamp(p_tongues, 1.0, 6.0);
  float yl = uv.y + 0.84;
  float best = 1e5;
  float bestHeat = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < n) {
      float mid = 0.5 * (n - 1.0);
      float spread = n > 1.0 ? (fi - mid) / max(mid, 0.5) : 0.0;
      float r1 = hash21(vec2(fi * 2.7 + 1.3, PLAY * 37.0 + 4.0));
      float r2 = hash21(vec2(fi * 4.1 + 6.2, PLAY * 53.0 + 1.0));
      float cx = spread * 0.56 * (0.84 + 0.16 * r1);
      float tier = 1.0 - 0.20 * abs(spread);
      float H = (0.42 + 0.86 * pump) * tier * (0.84 + 0.26 * r1);
      float h = yl / max(H, 0.12);
      float hc = clamp(h, 0.0, 1.0);
      float ph = r2 * 6.2831853;
      float lick = sin(hc * 4.6 + ph - 2.0 * p_stroke) + 0.5 * sin(hc * 9.1 + ph * 1.7 - 3.0 * p_stroke);
      float xr = uv.x - cx;
      xr -= p_sway * hc * hc * (0.07 + 0.12 * pump) * lick;
      float taper = pow(max(0.0, 1.0 - hc), 0.62);
      float belly = 0.72 + 0.32 * sin(hc * 2.6 + 0.4);
      float edge = (0.16 + 0.085 * pump) * tier * taper * belly;
      edge *= 0.84 + 0.32 * vnoise(vec2(fi * 2.9 + 0.7, hc * 4.5 + PLAY * 13.0));
      float d = max(abs(xr) - edge, yl - H);
      d = max(d, -yl);
      float depth = max(0.0, -d);
      float heat = depth * 1.6 + 0.50 - hc * 0.70 - 0.15 * abs(xr) / max(edge, 0.02) + 0.16 * min(pump, 1.0);
      if (d < best) {
        best = d;
        bestHeat = heat;
      }
    }
  }
  float s = 0.06 + EDGE * 0.20;
  vec3 rgb = mix(c2, c0, smoothstep(0.16 - s, 0.16 + s, bestHeat));
  rgb = mix(rgb, c1, smoothstep(0.50 - s, 0.50 + s, bestHeat));
  float a = max(fillw(best, 0.44), EDGE * 0.42 * halo(max(best, 0.0), 0.13));
  return vec4(inked(rgb, best), a);
}`,
});

// A low pile of rounded coal lumps whose tops and seams glow harder as the bellows heat rises.
export const forgeCoals = defineShape({
  name: 'bellows-forge-coals',
  about: 'A heap of rounded coal lumps with glowing seams that brighten with the heat input.',
  params: { heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float pump = clamp(p_heat, 0.0, 1.25);
  vec2 p = vec2(uv.x, uv.y * 0.375);
  float best = 1e5;
  float bestFacet = 0.5;
  float bestFi = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float r1 = hash21(vec2(fi * 3.1 + 0.5, PLAY * 29.0 + 2.0));
    float r2 = hash21(vec2(fi * 5.3 + 1.7, PLAY * 41.0 + 6.0));
    float bottom = fi < 4.0 ? 1.0 : 0.0;
    float cx = mix(-0.40 + 0.40 * (fi - 4.0), -0.66 + 0.44 * fi, bottom) + (r1 - 0.5) * 0.10;
    float rad = (bottom > 0.5 ? 0.19 : 0.155) + 0.035 * r2;
    float cy = bottom > 0.5 ? -0.045 + 0.03 * r1 : 0.145 + 0.025 * r2;
    vec2 dv = p - vec2(cx, cy);
    float di = length(dv) - rad;
    di += (vnoise(vec2(p.x * 8.0 + fi * 2.0, p.y * 14.0 + PLAY * 13.0)) - 0.47) * 0.045;
    if (di < best) {
      best = di;
      bestFacet = clamp(0.5 + 0.5 * dv.y / rad, 0.0, 1.0);
      bestFi = fi;
    }
  }
  float crack = abs(vnoise(vec2(p.x * 8.0 + bestFi * 3.0, p.y * 9.0 + PLAY * 17.0)) - 0.46);
  float seam = 1.0 - smoothstep(0.025, 0.085, crack);
  float crown = clamp((p.y + 0.13) / 0.30, 0.0, 1.0);
  float glow = (0.18 + 0.82 * pump) * (0.18 + 0.82 * crown * crown);
  float hot = clamp(glow * (0.38 + 0.62 * bestFacet) + seam * crown * (0.18 + 0.66 * pump), 0.0, 1.15);
  float s = 0.05 + EDGE * 0.18;
  vec3 rgb = mix(c0 * 0.22, c0 * 0.60, bestFacet);
  rgb = mix(rgb, c1, smoothstep(0.44 - s, 0.44 + s, hot));
  rgb = mix(rgb, c2, smoothstep(0.84 - s, 0.84 + s, hot + 0.15 * seam * crown));
  return vec4(inked(rgb, best), fillw(best, 0.55));
}`,
});

// A short iron tuyere with a flared mouth pointing into the hearth; its opening glows as air is pushed through.
export const bellowsNozzle = defineShape({
  name: 'bellows-nozzle',
  about: 'A tapered iron forge nozzle with a glowing flared mouth whose heat follows the blast.',
  params: { heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float pump = clamp(p_heat, 0.0, 1.25);
  float h = mix(0.36, 0.22, smoothstep(-0.80, 0.42, uv.x)) + 0.28 * smoothstep(0.42, 0.90, uv.x);
  float d = max(abs(uv.y) - h, max(-0.94 - uv.x, uv.x - 0.94));
  float lift = clamp(0.5 + 0.5 * uv.y / max(h, 0.01), 0.0, 1.0);
  float grain = vnoise(vec2(uv.x * 5.0 + PLAY * 7.0, uv.y * 11.0));
  vec3 metal = c0 * (0.20 + 0.36 * lift + 0.12 * grain);
  float hl = smoothstep(0.60, 0.82, lift) * (1.0 - smoothstep(0.88, 1.0, lift));
  vec3 rgb = mix(metal, c1 * 0.88, hl * 0.55);
  float band = (1.0 - smoothstep(0.022, 0.07, abs(uv.x + 0.58))) + (1.0 - smoothstep(0.018, 0.06, abs(uv.x - 0.02)));
  rgb = mix(rgb, c1 * 0.70, clamp(band, 0.0, 1.0) * 0.32);
  float mr = length(vec2((uv.x - 0.80) / 0.13, uv.y / 0.34));
  float lip = (1.0 - smoothstep(1.04, 1.18, mr)) * smoothstep(0.84, 0.96, mr);
  rgb = mix(rgb, c1 * 0.85, lip * 0.7);
  float open = 1.0 - smoothstep(0.80, 0.90, mr);
  float coreMouth = (1.0 - smoothstep(0.15, 0.85, mr)) * (0.30 + 0.70 * pump);
  rgb = mix(rgb, mix(c1 * 0.55, c2, coreMouth), open);
  return vec4(inked(rgb, d), fillw(d, 0.55));
}`,
});
