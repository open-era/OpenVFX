// Shapes for submerged sensor lights in hot water: a rippling warm basin floor with a caustic web,
// a row of sensor probes and their glowing indicator lamps, the light pools each lamp casts on the floor,
// and a soft rising steam bank for the vapour fallback.
import { defineShape } from '../core/define.ts';

/**
 * The floor of a hot-water basin seen from above or on a three.js floor: a warm wash shading from primary
 * at the centre into deep secondary at the rim, crossed by a flowing caustic net in accent and bright knots.
 * c0 main water, c1 deeper edge, c2 caustic lines and rim.
 */
export const hotBasin = defineShape({
  name: 'hot-basin',
  about: 'A warm basin floor with a rippling caustic catoptric web, concentric warm wash and a bright rim.',
  params: { cells: 3.4, cycles: 1, width: 0.04, warp: 1, radius: 0.84 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = U * 6.2831853 * floor(p_cycles + 0.5);
  float wob = 0.026 * sin(ang * 5.0 + ph + PLAY * 6.2831853) + 0.014 * sin(ang * 3.0 - ph * 0.5);
  float rr = r + wob;
  float edge = p_radius;
  float pool = fill(rr - edge);

  // Warm water body: primary in the middle, deep secondary toward the rim.
  float centre = 1.0 - smoothstep(0.03, edge, rr);
  vec3 rgb = mix(c1, c0, centre);

  // Caustic web: bright lines where two warped waves cancel, second finer net cross-cutting it.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float f = p_cells / (1.0 + 2.6 * px * p_cells);
  vec2 q = uv * f;
  q += p_warp * 0.20 * vec2(sin(q.y * 1.45 + ph + PLAY * 6.283), cos(q.x * 1.3 - ph + PLAY * 11.0));
  float a1 = q.x * 1.7 + 0.85 * sin(q.y * 1.5 + ph * 0.9) + ph * 0.4;
  float b1 = q.y * 1.7 + 0.85 * sin(q.x * 1.4 - ph * 0.8) - ph * 0.3;
  float v1 = abs(sin(a1) + sin(b1));
  vec2 q2 = rot2(0.9) * q * 1.35 + vec2(2.3, -1.7);
  float a2 = q2.x * 1.6 + 0.8 * sin(q2.y * 1.4 - ph * 0.7);
  float b2 = q2.y * 1.6 + 0.8 * sin(q2.x * 1.3 + ph * 0.6);
  float v2 = abs(sin(a2) + sin(b2));

  float wUv = max(p_width, 1.35 * px);
  float t1 = wUv * 2.4 * f;
  float t2 = wUv * 1.9 * f * 1.35;
  float hard1 = fillw(v1 - t1, 0.22);
  float soft1 = max(1.0 - smoothstep(0.0, max(t1 * 0.95, 1e-4), v1),
                    0.42 * (1.0 - smoothstep(0.0, max(t1 * 2.7, 1e-4), v1)));
  float l1 = mix(hard1, soft1, EDGE);
  float hard2 = fillw(v2 - t2, 0.22);
  float soft2 = max(1.0 - smoothstep(0.0, max(t2 * 0.95, 1e-4), v2),
                    0.36 * (1.0 - smoothstep(0.0, max(t2 * 2.7, 1e-4), v2)));
  float l2 = mix(hard2, soft2, EDGE) * 0.68;
  float line = clamp(max(l1, l2), 0.0, 1.0);
  float knot = clamp(l1 * l2 * 1.9, 0.0, 1.0);

  // Bright lip around the rim of the basin.
  float rim = stroke(rr - edge + 0.022, 0.024);
  float accentMask = clamp(max(line, rim), 0.0, 1.0);
  rgb = mix(rgb, c2, accentMask);
  rgb = mix(rgb, c0, knot * 0.8);
  return vec4(rgb, clamp(pool, 0.0, 1.0));
}`,
});

/**
 * A row of submerged sensor probes standing on the basin floor: tapered housing pillar, round base pad,
 * collar bands and a lens head socket. Drawn upright; the bottom of the quad sits on the floor.
 * c0 lit side, c1 shade, c2 trim rings and bezel.
 */
export const sensorProbes = defineShape({
  name: 'sensor-probes',
  about: 'A row of upright submerged sensor probes with tapered bodies, base pads, collar bands and lens heads.',
  params: { count: 5, span: 0.82, width: 0.17, height: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  // Nominal row extent from the params, so a closing shrink scales the whole rig about its centre.
  vec2 hs = vec2(p_span + p_width + 0.12, 0.5 * max(0.05, p_height) + 0.12);
  vec2 w = uv * hs;
  float h = max(0.05, p_height);
  float y = w.y + 0.5 * h;
  float bw = max(0.02, p_width);
  float hr = 0.54 * bw;
  // Keep the head inside the top 86% of the quad so a chunky pixel grid never reaches the quad edge.
  float hy = min(0.70 * h, 0.86 * h - hr);
  float y0 = 0.30 * bw;
  float topY = max(y0 + 0.18 * h, hy - 0.52 * hr);
  float n = max(1.0, floor(p_count + 0.5));
  float dBest = 1e5;
  float toneBest = 0.0;
  float trimBest = 0.0;
  float sockBest = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float tt = n > 1.5 ? (fi / (n - 1.0)) * 2.0 - 1.0 : 0.0;
      float s = w.x - p_span * tt;
      // Base pad: a flat ellipse resting on the floor.
      float eb = length(vec2(s / bw, (y - y0) / (0.30 * bw))) - 1.0;
      float dB = eb * 0.30 * bw;
      // Tapered pillar.
      float tY = clamp((y - y0) / max(topY - y0, 1e-3), 0.0, 1.0);
      float pw = mix(0.62 * bw, 0.42 * bw, tY);
      float dP = max(abs(s) - pw, max(y0 - y, y - topY));
      // Lens head.
      float hd = length(vec2(s, y - hy));
      float dh = hd - hr;
      float d = min(min(dB, dP), dh);
      if (d < dBest) {
        dBest = d;
        float sh = clamp(s / max(bw * 0.7, 1e-3) * 0.5 + 0.5, 0.0, 1.0);
        toneBest = mix(step(0.68, sh) * 0.58, sh, EDGE);
        float e1 = y0 + 0.32 * (topY - y0);
        float e2 = y0 + 0.66 * (topY - y0);
        float cw = max(0.014, 0.10 * bw);
        float band = max(stroke(y - e1, cw), stroke(y - e2, cw * 0.8)) * fillw(abs(s) - pw, 0.4);
        float bez = stroke(hd - 0.80 * hr, 0.14 * hr);
        trimBest = max(band, bez);
        sockBest = fillw(hd - 0.56 * hr, 0.35);
      }
    }
  }
  vec3 rgb = mix(c0, c1, toneBest);
  rgb = mix(rgb, c1, clamp(sockBest, 0.0, 1.0) * 0.85);
  rgb = mix(rgb, c2, clamp(trimBest, 0.0, 1.0));
  return vec4(inked(rgb, dBest), fill(dBest));
}`,
});

/**
 * The row of indicator lamps on the sensor heads: a hot core disc, a status ring, a scanning arc that
 * sweeps around the ring, and a soft halo in soft themes. Each lamp pulses in sequence along the row.
 * c0 hot core, c1 ring and scan arc, c2 halo wash.
 */
export const sensorLamps = defineShape({
  name: 'sensor-lamps',
  about: 'A row of indicator lamps with a pulsing hot core, status ring and a sweeping scan arc.',
  params: { count: 5, span: 0.82, lamp: 0.185, cycles: 2, depth: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hs = vec2(p_span + p_lamp * 1.8, p_lamp * 1.8);
  vec2 w = uv * hs;
  float n = max(1.0, floor(p_count + 0.5));
  float cyc = floor(p_cycles + 0.5);
  float R = max(1e-4, p_lamp);
  float dBest = 1e5;
  vec3 rgbBest = vec3(0.0);
  float aBest = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float tt = n > 1.5 ? (fi / (n - 1.0)) * 2.0 - 1.0 : 0.0;
      vec2 q = vec2(w.x - p_span * tt, w.y) / R;
      float r = length(q);
      if (r - 1.02 < dBest) {
        float ang = atan(q.y, q.x);
        float off = fi / n;
      float wave = 0.5 + 0.5 * cos(6.2831853 * (cyc * U - off) + p_phase);
      float lit = (1.0 - p_depth) + p_depth * wave;
        float coreR = 0.34 + 0.18 * lit;
        float core = fillw(r - coreR, 0.28);
        float ringW = 0.10 + 0.04 * lit;
        float ring = stroke(r - 0.72, ringW);
        float sweepA = 6.2831853 * (cyc * U + off) + p_phase;
        float da = abs(mod(ang - sweepA + 3.1415927, 6.2831853) - 3.1415927);
        float arc = fillw(max(abs(r - 0.72) - 0.18, da - 0.72), 0.30);
        float haloA = 0.25 + 0.75 * lit;
        float haloA2 = halo(max(r - coreR, 0.0), 0.46) * haloA;
        float flatA = clamp(max(core, max(ring, arc)), 0.0, 1.0);
        float softA = clamp(max(flatA, EDGE * 0.95 * haloA2), 0.0, 1.0);
        float alpha = mix(flatA, softA, EDGE);
        vec3 rgb = mix(c2, c1, clamp(max(ring, arc), 0.0, 1.0));
        rgb = mix(rgb, c0, clamp(core, 0.0, 1.0));
        dBest = r - 1.02;
        rgbBest = rgb;
        aBest = alpha;
      }
    }
  }
  return vec4(rgbBest, clamp(aBest, 0.0, 1.0));
}`,
});

/**
 * The soft light pool each sensor lamp casts on the basin floor around its probe base: a bright disc,
 * an expanding ripple ring and a soft glow wash. Pulses in step with its lamp.
 * c0 inner light, c1 outer shade, c2 ripple ring.
 */
export const sensorPools = defineShape({
  name: 'sensor-pools',
  about: 'A row of warm light pools cast on a floor, each with a bright disc, ripple ring and soft wash.',
  params: { count: 5, span: 0.82, pool: 0.52, cycles: 2, depth: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hs = vec2(p_span + p_pool * 1.5, p_pool * 1.5);
  vec2 w = uv * hs;
  float n = max(1.0, floor(p_count + 0.5));
  float cyc = floor(p_cycles + 0.5);
  float R = max(1e-4, p_pool);
  float dBest = 1e5;
  vec4 outBest = vec4(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float tt = n > 1.5 ? (fi / (n - 1.0)) * 2.0 - 1.0 : 0.0;
      vec2 q = vec2(w.x - p_span * tt, w.y) / R;
      float r = length(q);
      if (r - 1.04 < dBest) {
        float off = fi / n;
        float wave = 0.5 + 0.5 * cos(6.2831853 * (cyc * U - off) + p_phase);
        float lit = (1.0 - p_depth) + p_depth * wave;
        float softR = pow(clamp(1.0 - r, 0.0, 1.0), 1.6);
        float discR = 0.32 + 0.12 * lit;
        float disc = fillw(r - discR, 0.45);
        float ringR = 0.56 + 0.16 * lit;
        float ring = stroke(r - ringR, 0.06);
        float hard = clamp(max(disc, ring), 0.0, 1.0);
        float softA = clamp(max(softR * (0.30 + 0.70 * lit), ring * (0.55 + 0.45 * lit)), 0.0, 1.0);
        float alpha = mix(hard, softA, EDGE) * step(r, 1.02);
        vec3 rgb = mix(c1, c0, clamp(softR * (0.55 + 0.45 * lit), 0.0, 1.0));
        rgb = mix(rgb, c2, ring);
        dBest = r - 1.04;
        outBest = vec4(rgb, clamp(alpha, 0.0, 1.0));
      }
    }
  }
  return outBest;
}`,
});

/**
 * A rising bank of warm steam above the water: drifting fbm wisps in soft themes, crisp cloud banks in
 * flat themes so no translucent haze or dither is left there. Also the ordinary fallback for fx.volume.
 * c0 body, c1 bright wisp, c2 hot top.
 */
export const steamBank = defineShape({
  name: 'steam-bank',
  about: 'A soft bank of rising steam wisps with a bright top and dense base, usable as a volume fallback.',
  params: { thick: 0.85, cycles: 1, phase: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(1.0, SIZE.x / max(SIZE.y, 1e-3));
  vec2 c = vec2(uv.x * asp, uv.y);
  float y01 = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float side = 1.0 - smoothstep(0.28 * asp, 0.84 * asp, abs(c.x));
  float baseFade = smoothstep(-0.84, -0.60, uv.y);
  float topFade = 1.0 - smoothstep(0.05, 0.86, uv.y);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float ph = U * 6.2831853 * cyc + PLAY * 11.0 + p_phase;
  // Periodic squirm so the wisps breathe and billow and return exactly at the loop boundary.
  vec2 q = vec2(c.x * 1.35 + 0.5 * sin(c.y * 2.0 + ph * 0.7), c.y * 1.25);
  q += vec2(0.42 * sin(ph + c.y * 2.4), 0.34 * cos(ph + c.x * 2.1));
  float n1 = fbm(q);
  float n2 = fbm(q * 1.7 + vec2(3.7 + 0.5 * sin(ph * 0.9), -0.4 * cos(ph * 0.8)));
  float dens = n1 * 0.72 + n2 * 0.38 + 0.16 * (1.0 - y01);
  float softW = smoothstep(0.32, 0.80, dens);
  float softA = softW * side * baseFade * topFade * (0.35 + 0.68 * p_thick);
  // Flat themes: solid cloud banks instead of a translucent veil.
  float ell = (length(vec2(uv.x / 0.80, uv.y / 0.84)) - 1.0) * 0.55;
  float thr = 0.55 - 0.12 * clamp(p_thick - 0.4, 0.0, 1.0);
  float bank = fillw(max(thr - dens, ell), 0.45) * step(0.01, p_open);
  float alpha = clamp(mix(bank, softA * clamp(p_open, 0.0, 1.0), EDGE), 0.0, 1.0);
  // Material order for water: c0 core, c1 primary, c2 accent.
  vec3 rgb = mix(c2, c0, clamp(softW * 1.15, 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(topFade * softW * 0.42, 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
