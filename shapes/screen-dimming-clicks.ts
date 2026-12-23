import { defineShape } from '../core/define.ts';

/**
 * The tube face: a bowed white raster with scanlines that cools from the corners inward to a faint ember patch,
 * over smoked glass with a diagonal sheen. A relay snap lifts the raster and tears a bright horizontal seam.
 */
export const tubeRaster = defineShape({
  name: 'screen-raster',
  about: 'A CRT face whose white raster cools to a faint ember, with scanlines, corner cooling and a relay snap.',
  params: { heat: 1, rows: 14, phase: 0, aspect: 0.66, round: 0.15, focus: 0.48, snap: 0, ext: 1.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * p_aspect) * p_ext;
  float r = min(p_round, min(1.0, p_aspect) * 0.96);
  vec2 q = abs(p) - vec2(1.0 - r, p_aspect - r);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  // A bowed raster that sags toward the corners like a tube face.
  vec2 b = p * (1.0 + vec2(0.045, 0.055) * p.yx * p.yx);
  float line = (b.y / (2.0 * p_aspect) + 0.5) * p_rows + p_phase;
  float bands = 0.5 + 0.5 * cos(6.2831853 * line);
  float scan = (1.0 - smoothstep(0.25, 0.65, PIXEL * p_rows)) * bands;
  vec2 c = b / vec2(1.0, p_aspect);
  float corners = dot(c, c);
  float heat = clamp(p_heat * (1.22 - 0.24 * corners) - 0.05 * scan, 0.0, 1.0);
  float energy = pow(max(0.0, heat), 1.34) * (1.0 - 0.13 * scan);
  float reserve = exp(-dot(c, c) / (0.24 * p_focus * p_focus));
  energy += 0.26 * reserve * smoothstep(0.0, 0.22, p_heat) * (1.0 - heat);
  // Relay snap: a bright horizontal tear that also lifts the whole tube.
  float tear = exp(-pow(abs(b.y / (0.085 * p_aspect)), 2.0));
  float snap = p_snap * (0.34 + 0.66 * tear);
  float emission = clamp(energy + snap, 0.0, 1.5);
  float charge = heat + 0.30 * p_snap * (0.35 + 0.65 * tear);
  // Phosphor ramp: cool tail c2, lit body c1, hot face c0.
  vec3 phosphor = mix(c2, c1, smoothstep(0.26, 0.56, charge));
  phosphor = mix(phosphor, c0, smoothstep(0.62, 0.96, charge));
  float glow = emission * mix(0.5 + 0.5 * exp(-corners / (p_focus * p_focus + 0.7 * p_heat + 0.3)), 1.0, heat);
  // Smoked glass panel with a diagonal sheen while the tube is off or cooling.
  float sheen = smoothstep(0.18, 0.42, p.y * 0.85 - p.x * 0.55 + 0.34);
  vec3 smoked = mix(c2, c0, 0.22 + 0.20 * sheen) * (0.26 + 0.14 * sheen);
  vec3 col = mix(smoked, phosphor, clamp(glow, 0.0, 1.0));
  col += phosphor * 0.38 * clamp(glow - 1.0, 0.0, 1.0);
  if (EDGE <= 0.2) {
    // Flat themes paint solid stepped colour: no soft see-through level across the panel.
    float lv = floor(clamp(glow, 0.0, 1.0) * 4.0 + 0.5) / 4.0;
    col = mix(smoked, phosphor, lv);
  }
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});

/** The last warm patch of charge clinging to the centre of a dying tube: an oval body with a hot seam line. */
export const tubeEmber = defineShape({
  name: 'screen-ember',
  about: 'A soft oval of remaining charge with a hot horizontal seam line, used as the tube dies to an ember.',
  params: { heat: 0.5, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.0, 1.4);
  float d = length(p);
  float line = length(p * vec2(0.55, 3.4));
  float body = exp(-3.8 * d * d) + 0.42 * exp(-7.5 * line * line) * (0.55 + 0.45 * p_heat);
  body = clamp(body, 0.0, 1.0);
  vec3 tint = mix(c0, c1, smoothstep(0.1, 0.72, d));
  tint = mix(tint, c2, p_heat * exp(-6.0 * line * line));
  if (EDGE <= 0.2) {
    float lv = floor(body * 4.0 + 0.5) / 4.0;
    vec3 tone = mix(c1, tint, lv) * (0.38 + 0.62 * lv) * p_spread;
    return vec4(tone, step(0.12, body) * step(0.03, p_spread) * fillw(d - 0.95, 0.08));
  }
  return vec4(tint, body * p_spread * fillw(d - 0.96, 0.12));
}`,
});

/**
 * A run of relay snap pulses on the glass: each click throws one crisp ring, a quick horizontal tear and a hot
 * centre dot, each smaller and fainter than the one before it.
 */
export const relayClicks = defineShape({
  name: 'relay-clicks',
  about: 'A run of shrinking snap rings with horizontal tears on the glass, each click fainter than the last.',
  params: { count: 6, first: 0.06, span: 0.58, life: 0.11, fade: 0.66, size: 0.6, aspect: 0.66, round: 0.15, ext: 1.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * p_aspect) * p_ext;
  float rnd = p_round;
  float r = min(rnd, min(1.0, p_aspect) * 0.96);
  vec2 q = abs(p) - vec2(1.0 - r, p_aspect - r);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float denom = max(p_count - 1.0, 1.0);
  float total = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float k = fi / denom;
    float t0 = p_first + p_span * k;
    float dt = U - t0;
    float fired = step(fi, p_count - 1.0) * step(0.0, dt) * step(dt, p_life);
    float age = clamp(dt / max(p_life, 0.001), 0.0, 1.0);
    float amp = 1.0 - p_fade * k;
    float level = amp * pow(1.0 - age, 1.5);
    float rad = p_size * (0.1 + 0.9 * sqrt(age));
    float wide = 0.055 * (0.45 + 0.55 * amp) * (1.0 - 0.35 * age);
    float ring = 1.0 - smoothstep(wide, wide + 0.04 + 0.07 * EDGE, abs(length(p) - rad));
    float bar = (1.0 - smoothstep(0.03, 0.06 + 0.05 * EDGE, abs(p.y))) * exp(-3.2 * age);
    float dotc = (1.0 - smoothstep(0.04, 0.07 + 0.05 * EDGE, length(p))) * exp(-4.2 * age);
    total += fired * level * max(ring, max(bar * 0.62, dotc * 0.95));
  }
  float cover = fillw(d, 0.14);
  vec3 hot = mix(c2, c1, smoothstep(0.12, 0.5, total));
  hot = mix(hot, c0, smoothstep(0.55, 1.0, total));
  if (EDGE <= 0.2) {
    float lv = floor(clamp(total, 0.0, 1.0) * 3.0 + 0.5) / 3.0;
    vec3 tone = mix(c1, hot, 0.35 + 0.65 * lv) * (0.3 + 0.7 * lv);
    return vec4(tone, step(0.08, total) * cover);
  }
  return vec4(hot, clamp(total * 1.1, 0.0, 1.0) * cover);
}`,
});

/** The front face of the monitor housing: a lit bezel around a recessed glass opening, vent slots, and power lamp. */
export const screenBezel = defineShape({
  name: 'screen-bezel',
  about: 'A monitor front face with a rounded bezel, recessed glass opening, vent slots and a power lamp.',
  params: { hh: 0.7, gy: 0.57, round: 0.13, lamp: 0.3, ext: 1.06 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * p_hh) * p_ext;
  float rnd = p_round;
  float r = min(rnd, min(1.0, p_hh) * 0.96);
  vec2 q = abs(p) - vec2(1.0 - r, p_hh - r);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  // Recessed glass opening, centred 0.045 above the bezel centre.
  vec2 gc = p - vec2(0.0, 0.045);
  float gr = min(rnd * 0.94, min(0.86, p_gy) * 0.96);
  vec2 gq = abs(gc) - vec2(0.86 - gr, p_gy - gr);
  float gd = length(max(gq, 0.0)) + min(max(gq.x, gq.y), 0.0) - gr;
  float frame = fillw(d, 0.16) * (1.0 - fillw(gd, 0.1));
  if (frame <= 0.003) return vec4(0.0);
  // Front face: lit top-left, shaded bottom-right, an inner bevel catching light around the opening.
  float lit = smoothstep(-1.0, 1.0, -p.x * 0.55 + p.y * 0.75);
  vec3 face = mix(c1, c0, 0.26 + 0.62 * lit);
  face += c2 * 0.42 * (1.0 - smoothstep(0.0, 0.075, gd));
  face *= 0.72 + 0.28 * (1.0 - smoothstep(-0.09, 0.0, d));
  // Vent slots across the lower chin.
  float chinY = p.y + p_gy + 0.0425;
  float slotX = abs(mod(p.x + 0.49, 0.06) - 0.03);
  float slots = step(slotX, 0.014) * step(abs(chinY), 0.024) * step(abs(p.x + 0.46), 0.2);
  face = mix(face, c1 * 0.45 + c2 * 0.08, slots * 0.85);
  // Power lamp on the right of the chin, glowing with the tube and each click.
  vec2 lp = p - vec2(0.6, -p_gy - 0.0425);
  float lamp = 1.0 - smoothstep(0.032, 0.05, length(lp));
  float collar = 1.0 - smoothstep(0.048, 0.062, length(lp));
  face = mix(face, face * 0.5, collar * 0.7);
  face = mix(face, mix(c2, c0, p_lamp), lamp * clamp(0.25 + p_lamp, 0.0, 1.0));
  return vec4(inked(face, max(d, -gd)), frame);
}`,
});

/** A soft pool of screen light thrown onto the floor in front of the monitor, hot against the base. */
export const floorSpill = defineShape({
  name: 'screen-floor-spill',
  about: 'A soft elliptical pool of screen light on the floor, hot near the monitor and cooling outward.',
  params: { level: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.0, 1.25);
  float r = length(p);
  vec3 tint = mix(c0, c1, smoothstep(0.08, 0.78, r));
  tint = mix(tint, c2, 0.6 * exp(-r * r * 6.5));
  if (EDGE <= 0.2) {
    float band = step(r, 0.4) + step(r, 0.68) + step(r, 0.92);
    float lv = band / 3.0;
    vec3 tone = mix(c1, tint, 0.3 + 0.7 * lv) * p_level * (0.38 + 0.62 * lv);
    return vec4(tone, step(r, 0.92) * step(0.03, p_level) * fillw(r - 0.92, 0.06));
  }
  float fall = 1.0 - smoothstep(0.0, 1.0, r);
  return vec4(tint, fall * fall * p_level * fillw(r - 1.0, 0.25));
}`,
});
