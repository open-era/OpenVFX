import { defineShape } from '../core/index.ts';

// A rolling sea surface on the floor. uv.y = +1 is the far horizon edge, -1 is the near edge.
// c0: lit water, c1: deep water, c2: crests, scan wash and the broken reflection under the head.
export const oceanScan = defineShape({
  name: 'ocean-scan',
  about: 'Sea surface with rolling wave rows, lit crests and a broken reflection tracking a travelling scan.',
  params: { front: 0, rows: 11, swell: 0.03, phase: 0, trail: 0.55, glow: 0.85, open: 1, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y * 1.12766; // sea coordinates: +1 at the horizon, -1 at the near bottom
  float depth = 0.5 * (1.0 - y);
  float t = p_phase + (0.2 + 1.6 * p_motion) * T;
  float slope = sin(6.5 * x + 7.0 * depth + t) + 0.42 * sin(15.0 * x - 5.5 * depth - 1.3 * t);
  float h = depth + p_swell * slope;
  float row = h * p_rows;
  float cell = floor(row);
  float a = hash21(vec2(cell + 3.0, SEED * 37.0));
  float wave = fract(row) - 0.5;
  float flick = sin(12.0 * x + 25.0 * a + t) + 0.5 * sin(21.0 * x + 11.0 * depth - t);

  // deep water near the viewer rising to a brighter band at the far horizon
  float lift = smoothstep(-0.15, 1.0, y);
  vec3 water = mix(c1, c0, 0.16 + 0.58 * lift);
  water *= 0.72 + 0.20 * a + 0.08 * sin(6.2832 * wave);

  // crest lines catching the accent colour
  float crest = abs(wave - 0.05 * flick) - 0.10 - 0.06 * flick;
  water = mix(water, c2, (0.10 + 0.40 * p_motion) * fillw(crest * 2.0 / p_rows, 0.06));

  // scanned segment along the rim: 0 behind the tail of the glow, 1 near the head
  float back = max((p_front - x) / max(p_trail, 0.04), 0.0);
  float ahead = smoothstep(p_front, p_front + 0.07, x);
  float seg = max(0.0, 1.0 - back) * (1.0 - ahead);
  seg = seg * seg * (3.0 - 2.0 * seg);

  // broad wash of scan light spreading over the water near the head
  float wx = (x - p_front) * 0.99;
  float wy = (1.0 - y) * 0.47;
  float wash = halo(length(vec2(wx * 0.55, wy)), 0.62) * p_glow * p_open;
  water = mix(water, c2, clamp(0.56 * wash, 0.0, 1.0));

  // broken pillar of reflection under the head, widening toward the viewer
  float lean = 0.10 * slope * depth;
  float colW = 0.05 + 0.24 * depth;
  float dx = (x - p_front - lean) / colW;
  float col = clamp(1.0 - abs(dx), 0.0, 1.0);
  col = col * col;
  float dash = fillw((0.20 - abs(wave + 0.16)) * 2.0 / p_rows, 0.05);
  float shimmer = 0.40 + 0.60 * (0.5 + 0.5 * sin(23.0 * depth + 3.0 * a + 2.0 * t));
  float refl = col * shimmer * max(dash, 0.22) * (0.55 + 0.55 * p_glow) * p_open;
  water = mix(water, c2, clamp(1.0 * refl, 0.0, 1.0));
  water = mix(water, c0, 0.55 * refl * refl);

  // scattered sparkles on the water near the head
  float speck = fillw((0.05 - abs(wave - 0.36 * (a - 0.5))) * 2.0 / p_rows, 0.03)
              * step(0.82, hash21(vec2(floor(x * 42.0), cell + 5.0 + SEED * 17.0)))
              * p_open * p_motion;
  water = mix(water, c2, clamp(0.72 * speck * (0.35 + 0.65 * wash), 0.0, 1.0));

  // lit far rim along the scanned stretch
  float rim = smoothstep(0.68, 1.0, y);
  water = mix(water, c2, clamp(rim * (0.30 + 0.65 * seg) * p_glow * p_open, 0.0, 1.0));

  float d = max(abs(x) - 0.955, abs(y) - 1.0);
  return vec4(inked(water, d * 2.0), fillw(d, 0.12));
}`,
});

// Thin band on the floor straddling the far horizon. uv.y = 0 is the horizon line.
// c0: faint base rim, c1: glowing trail, c2: hot core and head flare.
export const horizonScan = defineShape({
  name: 'horizon-scan',
  about: 'A faint horizon line, a bright glowing trail behind a scan head and its hot flare.',
  params: { front: 0, trail: 0.55, beam: 0.09, glow: 0.85, open: 1, phase: 0, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float nx = uv.x * 0.99;
  float ny = uv.y * 0.30;
  float t = p_phase + (0.45 + 1.35 * p_motion) * T;
  float live = 0.35 + 0.65 * p_open;
  float back = max((p_front - uv.x) / max(p_trail, 0.04), 0.0);
  float ahead = smoothstep(p_front, p_front + 0.05, uv.x);
  float seg = max(0.0, 1.0 - back) * (1.0 - ahead);
  seg = seg * seg * (3.0 - 2.0 * seg);
  float power = seg * p_glow * live;
  float pulse = 0.86 + 0.14 * sin(6.0 * t);

  float headR = (0.05 + 0.30 * p_beam) * live;
  float hx = nx - p_front * 0.99;
  float fl = length(vec2(hx / 1.35, ny)) / max(headR, 0.01);
  float head = fillw(fl - 1.0, 0.32);
  float hot = fillw(fl - 0.42, 0.20);

  float rim = fillw(abs(ny) - 0.008, 0.02);
  float bandW = (0.016 + 0.34 * p_beam * (0.40 + 0.60 * power)) * live;
  float band = fillw(abs(ny) - bandW, 0.14);
  float core = fillw(abs(ny) - (0.008 + 0.14 * p_beam * power) * live, 0.06);

  float hotZone = clamp(1.0 - back * 1.6, 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.25 + 0.75 * power, 0.0, 1.0));
  col = mix(col, c1, clamp(0.85 * power + 0.55 * head, 0.0, 1.0));
  col = mix(col, c2, clamp(0.90 * core * power + 0.95 * hot + 0.75 * head * hotZone + 0.55 * band * hotZone * hotZone, 0.0, 1.0));

  float a;
  if (EDGE > 0.2) {
    float soft = smoothstep(0.2, 0.9, EDGE);
    float glowA = max(halo(abs(ny), 0.22) * power * 0.85,
                      halo(length(vec2(hx * 1.8, ny)), headR * 2.4) * (0.25 + 0.50 * power) * pulse * live);
    a = max(max(rim * 0.36 * live, band * (0.36 + 0.64 * power)), max(core * power, max(head * (0.55 + 0.45 * power), hot)));
    a = max(a, glowA * soft);
  } else {
    float liveF = step(0.12, p_open);
    a = max(max(rim * liveF, band * step(0.12, power)), max(core * step(0.12, power),
           max(head * liveF, hot * liveF)));
  }
  float dMask = max(abs(uv.x) - 0.955, abs(ny) - 0.26);
  a *= fillw(dMask, 0.10);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// Upright glint standing on the far horizon at the scan head: a slim upward spike over a bright core.
// c0: hot core, c1: accent halo and spike, c2: primary body.
export const scanBeam = defineShape({
  name: 'scan-beam',
  about: 'An upright glint rising from the scan head: a slim spike of light above a hot core.',
  params: { spread: 0.55, phase: 0, open: 1, glow: 0.85, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float tx = uv.x * 0.09;
  float ty = 0.16 + uv.y * 0.21;
  float t = p_phase + (0.45 + 1.35 * p_motion) * T;
  float pulse = 0.86 + 0.14 * sin(6.0 * t);
  float live = 0.40 + 0.60 * p_open;
  float spread = 0.55 + 0.45 * p_spread;

  float h = 0.33 * live;
  float sw = (0.016 - 0.010 * clamp(ty / h, 0.0, 1.0)) * spread * live;
  float dS = max(abs(tx) - max(sw, 0.004), ty - h);
  dS = max(dS, -ty - 0.004);
  float spike = fillw(dS, 0.10);

  float dC = length(vec2(tx / (0.75 + 0.35 * spread), ty - 0.004)) - (0.036 + 0.026 * p_spread) * (0.55 + 0.45 * pulse) * live;
  float core = fillw(dC, 0.20);
  float hot = fillw(dC + 0.018, 0.12);

  vec3 col = mix(c2, c1, clamp(0.35 + 0.75 * spike, 0.0, 1.0));
  col = mix(col, c0, clamp(1.0 * core + 0.55 * hot, 0.0, 1.0));

  float a;
  if (EDGE > 0.2) {
    float soft = smoothstep(0.2, 0.9, EDGE);
    a = max(spike * 0.82, core);
    a = max(a, halo(length(vec2(tx * 2.4, ty * 1.25)), 0.19 * live) * 0.72 * soft);
    a = max(a, halo(length(vec2(tx * 2.4, (ty - 0.004) * 3.2)), 0.16 * live) * 0.85 * soft);
  } else {
    a = max(spike, core);
  }
  a *= fillw(max(abs(uv.x) - 0.94, abs(uv.y) - 0.94), 0.10);
  a *= fillw(-ty - 0.004, 0.12);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
