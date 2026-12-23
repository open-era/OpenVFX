import { defineShape } from '../core/define.ts';

/** A banded planet sphere: turning cloud bands and storms, lit from the upper left, with a bright rim on the lit edge. */
export const planetGlobe = defineShape({
  name: 'planet-globe',
  about: 'A banded planet sphere with turning cloud bands, bright ribbons and storms, shaded from upper left.',
  params: { spin: 0, bands: 4, spot: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.78;
  float r2 = dot(q, q);
  float r = sqrt(r2);
  float z = sqrt(max(0.0, 1.0 - r2));
  float lon = atan(q.x, z) + p_spin;
  float lat = asin(clamp(q.y, -1.0, 1.0));
  float warp = 0.16 * sin(lon * 2.0 + lat * 4.0);
  float band = sin(lat * p_bands * 3.0 + warp * 2.4 + 0.35 * sin(lon * 3.0));
  float cloud = smoothstep(-0.15, 0.65, band);
  float ribbon = smoothstep(0.38, 0.9, sin(lat * p_bands * 5.0 + 1.3 + 0.8 * sin(lon * 2.0)));
  float cell = cos(lon * 3.0 + 0.9 * sin(lat * 5.0)) * cos(lat * 4.0 + 0.7 + 0.5 * PLAY);
  float storm = smoothstep(0.8, 0.98, cell);
  // A great oval storm that turns with the planet, with a bright curled collar.
  float dlon = atan(sin(lon - 1.1), cos(lon - 1.1));
  vec2 sp = vec2(dlon * cos(lat), lat + 0.32);
  float sd = length(sp * vec2(1.0, 1.9));
  float spot = (1.0 - smoothstep(0.2, 0.30, sd)) * p_spot;
  float collar = (1.0 - smoothstep(0.26, 0.36, sd)) * smoothstep(0.14, 0.24, sd) * p_spot;
  vec3 base = mix(c1, c0, 0.18 + 0.62 * cloud);
  base = mix(base, c2, 0.42 * ribbon + 0.5 * storm + 0.55 * collar);
  base = mix(base, c1 * 0.62, 0.72 * spot);
  vec3 n = vec3(q, z);
  vec3 L = normalize(vec3(-0.42, 0.5, 0.72));
  float lit = clamp(dot(n, L) * 0.82 + 0.28, 0.0, 1.0);
  float day = smoothstep(0.1, 0.72, lit);
  vec3 col = mix(c1 * 0.30, base, day);
  float rim = pow(1.0 - z, 3.0) * smoothstep(-0.2, 0.9, dot(normalize(vec3(q, 0.001)).xy, L.xy) + 0.5);
  col = mix(col, c2, 0.85 * rim * day);
  float d = (r - 1.0) * 0.78;
  return vec4(inked(col, d), fillw(d, 0.55));
}`,
});

/** The atmosphere around the planet: soft glowing light in soft themes, a crisp solid rim band in flat themes. */
export const planetAura = defineShape({
  name: 'planet-aura',
  about: 'A planetary atmosphere: soft glow beyond the limb in soft themes, a solid rim band in flat themes.',
  params: { inner: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float inner = p_inner;
  float span = max(0.001, 1.0 - inner);
  float breath = 0.72 + 0.28 * sin(U * 6.2831853 * 2.0);
  float soft = EDGE * 0.85 * halo(max(r - inner, 0.0), span) * breath;
  float flatOn = step(EDGE, 0.21);
  float band = flatOn * fillw((r - (inner + 0.3 * span)) * span, 0.3) * fillw(((inner + 0.02 * span) - r) * span, 0.35);
  float a = max(soft, band);
  vec3 col = mix(c1, c0, clamp((r - inner) / span, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * One side of the ring of post cards: each card is a rounded panel with a header, avatar and lines of text that
 * scroll upward. The back pass draws the far cards (behind the planet); the front pass draws the near ones.
 */
export const postRing = defineShape({
  name: 'post-ring',
  about: 'A ring of scrolling post cards on a tilted orbit: rounded cards with an avatar and upward-scrolling text lines.',
  params: { count: 6, phase: 0, orbit: 1.42, tilt: 0.42, cardW: 0.42, cardH: 0.32, scroll: 0, feed: 2, side: 0, scale: 2.75 },
  glsl: `float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 w = uv * p_scale;
  float covered = 0.0;
  vec3 paint = c0;
  float best = -2.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float a = p_phase + fi * 6.2831853 / p_count;
      float sa = sin(a);
      float ca = cos(a);
      float isFront = step(sa, 0.0);
      if (abs(isFront - p_side) < 0.5) {
        float prio = -sa;
        if (prio > best) {
          float k = 1.0 - 0.16 * sa;
          float cw = p_cardW * k;
          float ch = p_cardH * k;
          vec2 center = vec2(p_orbit * ca, p_orbit * p_tilt * sa);
          vec2 lp = w - center;
          float rad = min(cw, ch) * 0.26;
          float dWorld = roundBox(lp, vec2(cw, ch), rad);
          if (dWorld < 0.08) {
            vec2 lc = lp / ch;
            float halfW = cw / ch;
            // Card body, header band, avatar disc and name bar.
            vec3 card = c0;
            float head = fillw((0.46 - lc.y) * ch, 0.4);
            card = mix(card, c1, head);
            vec2 av = lc - vec2(-halfW + 0.5, 0.68);
            float avD = (length(av) - 0.24) * ch;
            card = mix(card, c0, fillw(avD, 0.3));
            float nameD = roundBox(lc - vec2(0.1, 0.74), vec2(halfW * 0.62, 0.075), 0.05) * ch;
            card = mix(card, c2, fillw(nameD, 0.25));
            // Upward-scrolling lines of text under the header.
            float regionH = 1.06;
            float rowH = regionH / 3.0;
            float rowF = ((lc.y + 0.78) - p_scroll) / rowH;
            float row = floor(rowF);
            float inRow = fract(rowF);
            float rowId = mod(row, 3.0 * p_feed);
            float rnd = hash21(vec2(rowId + 1.0, fi + 0.5));
            float len = 0.28 + 0.68 * rnd;
            float lineW = (2.0 * halfW - 0.16) * len;
            float lineX = abs(lc.x + halfW - 0.08 - lineW * 0.5) - lineW * 0.5;
            float lineY = (abs(inRow - 0.5) - 0.17) * rowH;
            float lineD = max(lineX, lineY) * ch;
            float inBody = fillw((lc.y - 0.38) * ch, 0.4);
            card = mix(card, c2, fillw(lineD, 0.2) * inBody);
            paint = inked(card, dWorld / p_scale * 5.0);
            covered = fillw(dWorld, 0.45);
            best = prio;
          }
        }
      }
    }
  }
  return vec4(paint, covered);
}`,
});
