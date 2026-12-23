// Shapes for cosmic.planetary-ring-ice-geyser: the icy ring band an impactor strikes, the shock ripples and
// frozen sheet spreading flat along the ring plane, the upright geyser of ice erupting from the collision, and
// the fan of tumbling ice chunks drawn where the 3D shard mesh is not.
import { defineShape } from '../core/define.ts';

/**
 * The planetary ring band, lying flat across the ring plane and passing through the impact at its centre. `width`
 * is the half thickness of the band, `breach` tears a ragged gap open at the impact point, `phase` turns the
 * granular lanes and `solid` is 1 in flat themes. c0 is lit ice, c1 the deeper lane shade, c2 fresh bright fracture.
 */
export const ringBand = defineShape({
  name: 'ring-ice-band',
  about: 'A band of icy planetary ring lying flat across the ground, torn open at the impact point.',
  params: { width: 0.5, breach: 0, phase: 0, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float flatLook = step(0.5, p_solid);
  float ph = p_phase * 6.2831853;
  float along = uv.x;
  float endFade = (1.0 - smoothstep(0.78, 1.0, abs(along)));
  float cy = 0.10 * sin(along * 2.6 + ph) + 0.045 * sin(along * 6.3 - ph * 1.7);
  float n = fbm(vec2(along * 4.4 + ph * 2.0, uv.y * 3.0 + PLAY * 4.0)) - 0.5;
  float halfw = (0.20 + 0.36 * clamp(p_width, 0.0, 1.4)) * (0.80 + 0.42 * n) * endFade;
  float bn = fbm(vec2(along * 8.0 + PLAY * 3.0, uv.y * 7.0 - ph)) - 0.5;
  float gapHalf = clamp(p_breach, 0.0, 1.0) * (0.10 + 0.055 * bn);
  float bandD = abs(uv.y - cy) - halfw;
  float d = bandD;
  if (p_breach > 0.06) d = max(bandD, gapHalf - abs(along));
  float lane = (uv.y - cy) / max(halfw, 0.001);
  float rings = 0.5 + 0.5 * sin(lane * 9.0 + 1.7 * fbm(vec2(along * 2.2 + ph, lane * 2.0)));
  float grain = vnoise(vec2(along * 30.0 + PLAY * 7.0, uv.y * 46.0 + ph));
  float core = 1.0 - smoothstep(0.0, 0.36, abs(lane + 0.10));
  float edgeGlow = 1.0 - smoothstep(0.0, 0.24, abs(abs(uv.y - cy) - halfw));
  vec3 col = mix(c1, c0, clamp(0.30 + 0.44 * rings + 0.34 * (grain - 0.5), 0.0, 1.0));
  col = mix(col, c2, clamp(0.60 * core * (0.5 + 0.5 * rings) + 0.36 * edgeGlow + 0.22 * smoothstep(0.78, 1.0, grain), 0.0, 0.92));
  float fresh = clamp(p_breach, 0.0, 1.0) * (1.0 - smoothstep(0.03, 0.30 + 0.14 * bn, abs(along))) * endFade;
  col = mix(col, c2, clamp(fresh * (0.40 + 0.45 * grain), 0.0, 0.88));
  vec3 rgb = inked(col, d * max(1.0, 0.10 / max(halfw, 0.02)));
  float border = (1.0 - smoothstep(0.90, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float vis = mix(border, 1.0, flatLook);
  float body = fillw(d, 0.28) * vis;
  float glow = (1.0 - flatLook) * EDGE * 0.35 * halo(max(d, 0.0), 0.05) * border;
  return vec4(rgb, max(body, glow));
}`,
});

/**
 * Shock ripples freezing outward across the ring plane from the impact: a jagged leading crest, two trailing
 * echoes inside a torn sheet of rime, and radial fractures. `front` is the leading radius as a share of the quad,
 * `width` the crest thickness, `phase` turns the jagged edge and `solid` is 1 in flat themes. c0 is the frosted
 * sheet, c1 its deep shade, c2 the bright crests, cracks and torn rim.
 */
export const iceRipple = defineShape({
  name: 'ice-ripple',
  about: 'Jagged shock ripples and a broken band of frozen rime racing across the ring plane from an impact.',
  params: { front: 0.3, width: 0.05, phase: 0, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float flatLook = step(0.5, p_solid);
  float ph = p_phase * 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float front = clamp(p_front, 0.0, 1.0) * 0.86;
  float jag = 0.045 * (fbm(vec2(cos(ang) * 2.6 + ph * 2.0, sin(ang) * 2.6) + r * 2.2) - 0.5)
            + 0.014 * sin(ang * 11.0 + ph * 3.0);
  float w = max(p_width, 0.004);
  float r0 = max(0.02, front + jag);
  float dLead = abs(r - r0) - w;
  float dEcho1 = abs(r - r0 * 0.66) - w * 0.62;
  float dEcho2 = abs(r - r0 * 0.36) - w * 0.46;
  float patchN = fbm(vec2(ang * 2.2 + ph * 3.0, r * 3.0 + PLAY * 4.0));
  float fadeN = fbm(vec2(cos(ang) * 3.1 - ph * 2.0, sin(ang) * 3.1 + r * 3.4));
  float bandIn = r0 * (0.50 + 0.40 * patchN);
  float bandOut = r0 - w * 0.7 + 0.035 * patchN;
  float dBand = max(r - bandOut, bandIn - r);
  float d = min(min(dLead, dEcho1), min(dEcho2, dBand));
  // Shading: frosted rime body, bright jagged crests and radial fractures
  float grain = vnoise(vec2(uv.x * 17.0 + PLAY * 5.0, uv.y * 17.0 - ph));
  vec3 col = mix(c1, c0, clamp(0.34 + 0.50 * fadeN + 0.25 * (grain - 0.5), 0.0, 1.0));
  float rayMask = pow(max(0.0, sin(ang * 13.0 + ph * 4.0 + 2.6 * fadeN)), 12.0);
  float crackR = r0 * (0.22 + 0.58 * abs(sin(ang * 5.0 + ph * 2.0 + fadeN * 4.0)));
  float crack = rayMask * (1.0 - smoothstep(0.0, 0.035 + w * 0.6, abs(r - crackR))) * (1.0 - smoothstep(r0 * 0.74, r0 * 0.92, r));
  float lead = 1.0 - smoothstep(0.0, w * 1.25, abs(r - r0));
  float echo1 = (1.0 - smoothstep(0.0, w * 0.9, abs(r - r0 * 0.66))) * (0.35 + 0.65 * patchN);
  float echo2 = (1.0 - smoothstep(0.0, w * 0.75, abs(r - r0 * 0.36))) * (0.25 + 0.65 * fadeN);
  float rim = (1.0 - smoothstep(0.0, 0.045, abs(bandOut - bandIn))) * 0.45;
  col = mix(col, c2, clamp(lead * 0.92 + echo1 * 0.55 + echo2 * 0.36 + crack * 0.74 + rim * 0.7, 0.0, 0.96));
  vec3 rgb = inked(col, d * max(1.0, 0.09 / max(w, 0.008)));
  float border = (1.0 - smoothstep(0.92, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.92, 0.995, abs(uv.y)));
  float vis = mix(border, 1.0, flatLook);
  float body = fillw(d, 0.20) * vis;
  float glow = (1.0 - flatLook) * EDGE * 0.45 * halo(max(d, 0.0), 0.06) * border;
  return vec4(rgb, max(body, glow));
}`,
});

/**
 * The upright geyser of ice erupting from the collision: a leaning crystal-laced column that flares at its crown
 * into a billowing frozen spray. Drawn as the ordinary fallback of the volume and in every 2D host. `width` is the
 * column thickness, `grow` climbs it from the ground, `open` spreads the crown into a wide umbrella, `billow`,
 * `curl`, `lean` and `phase` shape its silhouette, and `solid` is 1 in flat themes. Following the ice material,
 * c0 is the bright crystal highlight (veins, throat flare and crown), c1 the frosted body, c2 the deep rim shade.
 */
export const iceGeyser = defineShape({
  name: 'ice-geyser',
  about: 'A geyser of ice erupting upward: a wavering crystal-laced column bursting into a billowing frozen crown.',
  params: { width: 0.5, grow: 0, open: 0, billow: 0.5, curl: 0.4, lean: 0, phase: 0, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float flatLook = step(0.5, p_solid);
  float ph = p_phase * 6.2831853;
  float grow = clamp(p_grow, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  float wK = clamp(p_width, 0.0, 1.4);
  float ux = uv.x * 1.25;
  float uy = uv.y * 1.08;
  float y0 = -0.86;
  float topY = -0.86 + 1.58 * (0.22 + 0.78 * grow);
  float crownY = topY - 0.30;
  float v = clamp((uy - y0) / max(crownY - y0, 0.001), 0.0, 1.0);
  float sway = p_curl * (0.09 * sin(v * 3.2 + ph) + 0.045 * sin(v * 6.4 - ph * 1.7)) * (0.25 + 0.75 * v);
  float cx = p_lean * (v - 0.15) * 0.9 + sway;
  float billow = fbm(vec2(ux * 2.6 + ph * 2.0 + PLAY * 5.0, uy * 3.0 - T * 1.2 + PLAY * 3.0)) - 0.5;
  // Wavering column: narrow throat at the vent, wider toward the crown, feathery edges.
  float wThroat = 0.09 + 0.07 * wK;
  float wMid = 0.15 + 0.14 * wK;
  float wc = mix(wThroat, wMid, smoothstep(0.0, 0.74, v));
  wc += p_billow * 0.10 * billow * (0.2 + 0.8 * v);
  wc = max(wc, 0.035);
  float dCol = max(abs(ux - cx) - wc, max(y0 - uy, uy - crownY - 0.05)) - 0.015;
  // Billowing frozen crown: a rounded lobed cap that spreads as open rises.
  float rx = (0.20 + 0.18 * wK) * (0.40 + 0.60 * open);
  float ry = (0.20 + 0.12 * wK) * (0.50 + 0.50 * open);
  vec2 cq = vec2(ux - cx - 0.05 * p_lean * open, uy - crownY);
  float ca = atan(cq.y, cq.x + 1e-6);
  float lobes = 0.24 * fbm(vec2(cos(ca) * 2.2 + ph * 2.0, sin(ca) * 2.2 + PLAY * 3.0))
              + 0.10 * cos(ca * 5.0 + ph * 3.0);
  float rmin = max(0.02, min(rx, ry));
  float crownD = (length(cq / vec2(max(rx, 0.02), max(ry, 0.02))) - 1.0 - lobes * p_billow * (0.45 + 0.55 * open)) * rmin;
  // A rising billow that buds off the crown as it opens
  float bx = cx + 0.10 * wK * open;
  vec2 bq = vec2((ux - bx) / (0.14 * wK * open + 0.01), (uy - crownY - 0.12) / 0.11);
  float bD = (length(bq) - 1.0 - 0.35 * billow * p_billow) * min(0.14 * wK * open + 0.01, 0.11);
  // Smooth union: no tight concave creases between column, crown and rising billow for the ink to fill.
  float sm = 0.07;
  float hA = clamp(0.5 + 0.5 * (crownD - dCol) / sm, 0.0, 1.0);
  float dA = mix(crownD, dCol, hA) - sm * hA * (1.0 - hA);
  float hB = clamp(0.5 + 0.5 * (bD - dA) / sm, 0.0, 1.0);
  float d = mix(bD, dA, hB) - sm * hB * (1.0 - hB);
  // Shade from the inward distance: body, rim shade, bright crystal veins, hot throat and crown.
  float inward = clamp(-d / 0.16, 0.0, 1.0);
  float heightV = clamp((uy - y0) / max(topY - y0, 0.001), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.55, inward));
  float vein = vnoise(vec2((ux - 0.35 * cx) * 9.0 + ph * 2.0, uy * 4.6 - T * 1.6 + PLAY * 6.0));
  float crystal = smoothstep(0.56, 0.86, vein) * (0.35 + 0.65 * inward);
  float hot = clamp(0.20 * inward * smoothstep(0.35, 0.95, heightV)
                  + 0.32 * (1.0 - smoothstep(0.0, 0.20, heightV))
                  + 0.34 * smoothstep(0.68, 0.98, heightV) * inward * (0.4 + 0.6 * open), 0.0, 1.0);
  col = mix(col, c0, clamp(crystal * 0.62 + hot * 0.72, 0.0, 0.92));
  vec3 rgb = inked(col, d);
  float border = (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.96, abs(uv.y)));
  float vis = mix(border, 1.0, flatLook);
  float body = fillw(d, 0.18) * vis;
  float glow = (1.0 - flatLook) * EDGE * 0.45 * halo(max(d, 0.0), 0.10) * border;
  return vec4(rgb, max(body, glow));
}`,
});

/**
 * The fan of faceted ice chunks tumbling out of the impact, drawn as one shape in 2D hosts and in place of the
 * 3D shard mesh. `spread` carries the chunks outward from the centre (0.2 close, 1 far), `width` their size,
 * `phase` turns their launch and `solid` is 1 in flat themes. c0 is the lit facet, c1 the shade, c2 the bright edge.
 */
export const iceShardFan = defineShape({
  name: 'ice-shard-fan',
  about: 'A spray of faceted ice chunks fanning upward and outward from an impact, drawn as one shape.',
  params: { spread: 0.3, width: 0.5, phase: 0, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float flatLook = step(0.5, p_solid);
  float ph = p_phase * 6.2831853;
  float carry = clamp(p_spread, 0.0, 1.2);
  float size = 0.72 + 0.55 * clamp(p_width, 0.0, 1.4);
  float best = 1.0;
  vec3 col = c1;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 3.1 + ph * 7.0, 1.7));
    float h2 = hash21(vec2(fi * 5.3 + PLAY * 11.0 + ph, 4.2));
    float a = 1.5708 + (h1 - 0.5) * 2.4;
    float dist = carry * 0.70 * (0.30 + 0.62 * h2);
    vec2 c = vec2(cos(a), sin(a) * 0.94) * dist;
    float b = ph + fi * 1.31 + h1 * 4.0;
    vec2 s = rot2(b) * (uv - c);
    float ax = 0.050 * size * (0.75 + 0.5 * h2);
    float ay = 0.112 * size * (0.75 + 0.5 * h2);
    float sd = (abs(s.x) / ax + abs(s.y) / ay - 1.0) * min(ax, ay);
    if (sd < best) {
      best = sd;
      float lit = (1.0 - smoothstep(-0.012, 0.012, s.x));
      float ridge = 1.0 - smoothstep(0.0, ax * 0.42, abs(s.x));
      col = mix(c1, c0, lit);
      col = mix(col, c2, clamp(ridge * 0.72 + 0.24 * (1.0 - smoothstep(-0.02, 0.05, sd)), 0.0, 0.92));
    }
  }
  vec3 rgb = inked(col, best);
  float border = (1.0 - smoothstep(0.88, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.99, abs(uv.y)));
  float vis = mix(border, 1.0, flatLook);
  float body = fillw(best, 0.10) * vis;
  float glow = (1.0 - flatLook) * EDGE * 0.55 * halo(max(best, 0.0), 0.06) * vis;
  return vec4(rgb, max(body, glow));
}`,
});
