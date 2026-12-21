import { defineShape } from '../core/define.ts';

export const coolantFrame = defineShape({
  name: 'coolant-frame', about: 'A recessed instrument with chamfered corners, split rails and hazard stripes.',
  params: { rim: 0.026 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv) - vec2(0.96, 0.45);
    float d = max(max(q.x, q.y), (q.x + q.y + 0.095) * 0.7071);
    float lip = fillw(-d - p_rim, 0.04);
    float rail = fillw(abs(uv.y) - 0.37, 0.04);
    float seam = fillw(abs(uv.x + 0.409) - 0.009, 0.02) * fillw(abs(uv.y - 0.06) - 0.248, 0.05);
    float stripe = step(0.52, fract((uv.x - uv.y * 0.64) * 11.0));
    float hazard = step(0.68, uv.x) * step(0.169, uv.y) * step(uv.y, 0.316) * step(uv.x, 0.885);
    float bay = fillw(uv.x + 0.41, 0.03);
    vec3 well = mix(c1, c2, bay) * (0.36 + 0.13 * (uv.y + 0.45));
    vec3 metal = mix(c0, mix(c1, c2, step(0.0, uv.y)), lip);
    vec3 face = mix(well, metal, max(lip, 1.0 - rail));
    face = mix(face, c1, seam);
    face = mix(face, c2, hazard * stripe);
    return vec4(inked(face, d * 3.0), fillw(d, 0.11));
  }`,
});

export const coolantAlarm = defineShape({
  name: 'coolant-alarm', about: 'A cutout exclamation mark in a pulsing triangular warning lamp.',
  params: { radius: 0.24, pulse: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = (uv - vec2(-0.675, 0.045)) / p_radius;
    float tri = max(-q.y - 0.72, (abs(q.x) + 0.56 * q.y - 0.56) * 0.87) + 0.035;
    float bar = max(abs(q.x) - 0.108 - 0.035 * q.y, abs(q.y - 0.11) - 0.31);
    float dotD = length(q - vec2(0.0, -0.43)) - 0.118;
    vec3 lamp = mix(c0, c1, 0.12 + p_pulse * 0.38);
    lamp = mix(lamp, c0, fillw(-tri - 0.112, 0.06));
    lamp = mix(lamp, c2 * 0.09, fillw(min(bar, dotD), 0.06));
    float a = fillw(tri, 0.18);
    return vec4(lamp, max(a, EDGE * 0.35 * p_pulse * halo(max(0.0, tri), 0.18)));
  }`,
});

export const coolantGauge = defineShape({
  name: 'coolant-gauge', about: 'A segmented pressure strip and a raised witness mark at the safe limit.',
  params: { cells: 18, level: 0.26 },
  glsl: `vec4 shape(vec2 uv) {
    float x = (uv.x + 0.884) / 1.768;
    float cell = x * p_cells;
    float h = step(floor(cell) + 0.5, p_level * p_cells);
    float y = uv.y + 0.277;
    float slit = (abs(fract(cell) - 0.5) - 0.398) * 1.768 / p_cells;
    float d = max(max(abs(uv.x) - 0.884, abs(y) - 0.046), slit);
    float pointer = max(abs(x - 0.50) - 0.012, abs(y) - 0.070);
    vec3 segment = mix(c0 * 0.43, c1, h);
    return vec4(mix(segment, c2, fillw(pointer, 0.02)), fillw(min(d, pointer), 0.025));
  }`,
});

// Five vertical tracks per glyph, with the low bit at the top. The spacing cell
// at the right of each character travels through the aperture with the strokes.
export const coolantLegend = defineShape({
  name: 'coolant-legend', about: 'A fixed COOLANT legend or a repeating LOW PRESSURE tape behind a narrow aperture.',
  params: { title: 0, travel: 0 },
  glsl: `float track(float x, float a, float b, float c, float d, float e) {
    if (x < 1.0) return a;
    if (x < 2.0) return b;
    if (x < 3.0) return c;
    if (x < 4.0) return d;
    if (x < 5.0) return e;
    return 0.0;
  }
  float legend(float i, float x) {
    if (p_title > 0.5) {
      if (i == 0.0) return track(x,62.0,65.0,65.0,65.0,34.0);
      if (i == 1.0 || i == 2.0) return track(x,62.0,65.0,65.0,65.0,62.0);
      if (i == 3.0) return track(x,127.0,64.0,64.0,64.0,64.0);
      if (i == 4.0) return track(x,126.0,9.0,9.0,9.0,126.0);
      if (i == 5.0) return track(x,127.0,2.0,12.0,16.0,127.0);
      if (i == 6.0) return track(x,1.0,1.0,127.0,1.0,1.0);
    } else {
      if (i == 0.0) return track(x,127.0,64.0,64.0,64.0,64.0);
      if (i == 1.0) return track(x,62.0,65.0,65.0,65.0,62.0);
      if (i == 2.0) return track(x,63.0,64.0,56.0,64.0,63.0);
      if (i == 4.0) return track(x,127.0,9.0,9.0,9.0,6.0);
      if (i == 5.0 || i == 10.0) return track(x,127.0,9.0,25.0,41.0,70.0);
      if (i == 6.0 || i == 11.0) return track(x,127.0,73.0,73.0,73.0,65.0);
      if (i == 7.0 || i == 8.0) return track(x,38.0,73.0,73.0,73.0,50.0);
      if (i == 9.0) return track(x,63.0,64.0,64.0,64.0,63.0);
      if (i == 13.0 || i == 14.0) return track(x,8.0,28.0,54.0,99.0,65.0);
    }
    return 0.0;
  }
  // At low resolutions fit COOLANT and LOW PSI on the art grid, without
  // sampling a fraction of a column from the full tape.
  float smallTrack(float x, float a, float b, float c) {
    if (x < 1.0) return a;
    if (x < 2.0) return b;
    if (x < 3.0) return c;
    return 0.0;
  }
  float smallLegend(float i, float x) {
    if (p_title > 0.5) {
      if (i == 0.0) return smallTrack(x,14.0,17.0,17.0);
      if (i == 1.0 || i == 2.0) return smallTrack(x,14.0,17.0,14.0);
      if (i == 3.0) return smallTrack(x,31.0,16.0,16.0);
      if (i == 4.0) return smallTrack(x,30.0,5.0,30.0);
      if (i == 5.0) return smallTrack(x,31.0,6.0,31.0);
      if (i == 6.0) return smallTrack(x,1.0,31.0,1.0);
    } else {
      if (i == 0.0) return smallTrack(x,31.0,16.0,16.0);
      if (i == 1.0) return smallTrack(x,14.0,17.0,14.0);
      if (i == 2.0) return smallTrack(x,15.0,24.0,15.0);
      if (i == 4.0) return smallTrack(x,31.0,5.0,2.0);
      if (i == 5.0) return smallTrack(x,23.0,21.0,29.0);
      if (i == 6.0) return smallTrack(x,17.0,31.0,17.0);
      if (i == 8.0 || i == 9.0) return smallTrack(x,4.0,10.0,17.0);
    }
    return 0.0;
  }
  vec4 shape(vec2 uv) {
    float pitch = mix(0.104, 0.144, p_title);
    float left = -0.348;
    float right = mix(0.898, 0.66, p_title);
    float along = (uv.x - left) / pitch + p_travel * 16.0;
    float i = floor(mod(along, 16.0));
    float col = floor(fract(along) * 6.0);
    float row = (mix(0.055, 0.319, p_title) - uv.y) / mix(0.030, 0.026, p_title);
    float bits = legend(i, col);
    float onBit = mod(floor(bits / exp2(clamp(floor(row), 0.0, 6.0))), 2.0);
    float edge = max(max(left - uv.x, uv.x - right), max(-row, row - 7.0) * 0.026);
    vec3 paint = mix(c0, c1, step(12.5, i));
    if (PIXEL > 0.016) {
      float unit = max(PIXEL, 0.032);
      float stepX = floor((uv.x - left) / unit) + floor(p_travel * 44.0 + 0.5);
      float slot = floor(mod(stepX, 44.0) * 0.25);
      float top = mix(0.055, 0.319, p_title);
      float line = floor((top - uv.y) / unit);
      float mask = smallLegend(slot, mod(stepX, 4.0));
      float lit = mod(floor(mask / exp2(clamp(line, 0.0, 4.0))), 2.0);
      float area = max(max(left - uv.x, uv.x - right), max(-line, line - 4.0) * unit - 0.001);
      paint = mix(c0, c1, step(7.5, slot));
      onBit = lit;
      edge = area;
    }
    float brightness = paint.r * 0.26 + paint.g * 0.64 + paint.b * 0.10;
    vec3 typeColor = mix(c2, paint, smoothstep(0.25, 0.53, brightness));
    return vec4(typeColor * (1.0 + EDGE * 0.28), onBit * fillw(edge, 0.02));
  }`,
});
