// Shapes for a ground-penetrating scan pulse that bends through a concrete slab: the slab deck with its
// grain, joints and lit ledges (`concreteSlab`), the refracting scan front that lags inside the slab (`bentWave`),
// and the crisp return rings that pop off the slab ledges (`echoRing`).
import { defineShape } from '../core/define.ts';

/**
 * A concrete slab lying on the ground, seen from above: grain, aggregate specks, saw-cut joints, a raised ledge
 * strip and bevels. The scan front lights a band across it; once the front has passed, joints and ledges keep a
 * fading catch-glow. `show` grows it in by noise and `erode` dissolves it away. All geometry is in effect units.
 * c0 is the lit highlight, c1 the mid concrete, c2 the deep concrete.
 */
export const concreteSlab = defineShape({
  name: 'concrete-slab',
  about: 'A concrete slab deck with grain, joints and ledges that light up as a scan front crosses it.',
  params: {
    x0: -1,
    x1: 1,
    hh: 1,
    n: 1.6,
    waveR: 0,
    band: 0.5,
    show: 1,
    erode: 0,
    joint: 0.3,
    gain: 1,
  },
  glsl: `float slabArrival(vec2 w) {
  float r = length(w);
  float xr = min(w.x, p_x1);
  float over = step(p_x0, w.x);
  float lenIn = max(xr - p_x0, 0.0) * r / max(w.x, 1e-4) * over;
  float yAt = abs(w.y) * xr / max(w.x, 1e-4);
  float through = step(yAt, p_hh) * over;
  return r + (p_n - 1.0) * lenIn * through;
}

vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float xc = 0.5 * (p_x0 + p_x1);
  float L = max(p_x1 - p_x0, 0.02);
  float rad = 0.07;
  vec2 qc = abs(w - vec2(xc, 0.0)) - vec2(0.5 * L - rad, p_hh - rad);
  float sd = length(max(qc, vec2(0.0))) + min(max(qc.x, qc.y), 0.0) - rad;
  float uu = 1.0 / max(SIZE.x, 1e-3);
  float sdU = sd * uu;
  float soft = step(0.2, EDGE);

  // ---- concrete body: coarse mottling, fine grain, pores and bright aggregate specks
  float g1 = fbm(w * 1.15 + vec2(SEED * 13.0, SEED * 5.0 + 2.0));
  float g2 = vnoise(w * 5.2 + SEED * 23.0);
  float g3 = vnoise(w * 11.5 + SEED * 3.0);
  float spk = vnoise(w * 17.0 + 7.0 + SEED * 11.0);
  vec3 body = mix(c2, c1, clamp(0.14 + 0.62 * g1 + 0.20 * (g2 - 0.5), 0.0, 1.0));
  body = mix(body, c2 * 0.62, 0.62 * smoothstep(0.54, 0.84, 1.0 - g1));
  float stain = smoothstep(0.54, 0.86, fbm(w * 1.9 + vec2(SEED * 5.0, 9.0)));
  body = mix(body, c0, 0.30 * stain * (0.45 + 0.55 * g2));
  body = mix(body, c0, 0.46 * smoothstep(0.76, 0.89, spk) * smoothstep(0.2, 0.65, g3));
  body = mix(body, c2 * 0.62, 0.6 * smoothstep(0.74, 0.92, 1.0 - spk) * smoothstep(0.25, 0.6, g3));

  // ---- saw-cut joints and the raised ledge strip near the far face
  float f1 = fract(p_joint * 1.7);
  float f2 = fract(p_joint * 2.9 + 0.5);
  float jx1 = p_x0 + L * (0.36 + 0.10 * f1);
  float jx2 = p_x0 + L * (0.70 + 0.09 * f2);
  float dj = min(abs(w.x - jx1), abs(w.x - jx2));
  float ledgeX = p_x1 - 0.20;

  float bodyMask = fillw(sdU, 0.05);
  float groove = fillw((dj - 0.020) * uu, 0.025) * bodyMask;
  float grooveLip = fillw((abs(dj - 0.055) - 0.022) * uu, 0.025) * bodyMask;
  float seam = fillw((abs(w.x - ledgeX) - 0.020) * uu, 0.025) * bodyMask;
  float lip = fillw((abs(w.x - (p_x1 - 0.045)) - 0.028) * uu, 0.025) * bodyMask;
  float edgeLip = fillw((abs(abs(w.y) - (p_hh - 0.045)) - 0.024) * uu, 0.025) * bodyMask;
  float edgeLipL = fillw((abs(w.x - (p_x0 + 0.045)) - 0.024) * uu, 0.025) * bodyMask;
  float strip = step(ledgeX, w.x) * bodyMask;

  // Jagged cracks across the concrete: they darken the deck and glow once the front has crossed them.
  float sA = SEED * 19.0;
  float cxa = p_x0 + L * (0.52 + 0.06 * f1) + 0.11 * sin(w.y * 2.6 + sA) + 0.045 * sin(w.y * 6.3 + sA * 2.0);
  float dca = abs(w.x - cxa);
  float sB = SEED * 7.0 + 1.3;
  float cyb = -0.18 * p_hh + 0.1 * sin(w.x * 3.4 + sB) + 0.04 * sin(w.x * 7.1 + sB * 1.7);
  float dcb = abs(w.y - cyb);
  float crackSpan = step(p_x0 + 0.07 * L, w.x) * step(w.x, ledgeX - 0.03);
  float crackLine = max(fillw((dca - 0.016) * uu, 0.02), fillw((dcb - 0.016) * uu, 0.02) * crackSpan) * bodyMask;
  float crackHalo = max(fillw((dca - 0.055) * uu, 0.045), fillw((dcb - 0.055) * uu, 0.045) * crackSpan) * bodyMask;
  float crackLip = max(fillw((abs(dca - 0.048) - 0.016) * uu, 0.02), fillw((abs(dcb - 0.048) - 0.016) * uu, 0.02) * crackSpan) * bodyMask;

  body = mix(body, c1, 0.38 * strip * (0.55 + 0.45 * g2));
  body = mix(body, c2 * 0.62, 0.72 * groove);
  body = mix(body, c2 * 0.62, 0.62 * seam);
  body = mix(body, c0, 0.34 * crackLip * (0.4 + 0.6 * smoothstep(0.3, 0.8, 1.0 - g1)));
  body = mix(body, c2 * 0.42, 0.88 * crackLine);
  body = mix(body, c0, 0.20 * grooveLip + 0.26 * lip + 0.16 * (edgeLip + edgeLipL));

  // ---- the scan front crossing the slab
  float d = slabArrival(w);
  float q = d - p_waveR;
  float aa = fwidth(d) * 0.75 + 0.003;
  float bw = max(p_band, 0.05);
  float frontS = 1.0 - smoothstep(-aa, aa, abs(q) - 0.05);
  float trailS = step(0.0, -q) * (1.0 - smoothstep(0.0, bw, -q));
  float litS = clamp(frontS * 0.95 + trailS * 0.55, 0.0, 1.0);
  float lineF = fillw((abs(q) - 0.055) * uu, 0.03);
  float bandF = fillw((abs(-q - bw * 0.26) - bw * 0.22) * uu, 0.06) * step(0.0, -q);
  float litF = max(lineF, bandF);
  float lit = mix(litF, litS, soft) * bodyMask;
  float passed = clamp((p_waveR - d) / 0.22, 0.0, 1.0);
  float linger = passed * exp(-max(p_waveR - d, 0.0) / 0.85);
  float feat = max(max(groove, seam), max(lip, max(edgeLip, edgeLipL)));
  float catchGlow = clamp(linger * (0.30 + 0.70 * feat) + linger * 1.45 * crackHalo, 0.0, 1.0);

  vec3 litBody = mix(body, c1, clamp(trailS * 0.45, 0.0, 1.0));
  litBody = mix(litBody, c0, clamp(lit * 0.92, 0.0, 1.0));
  body = mix(litBody, c0, clamp(catchGlow * 0.85, 0.0, 1.0));

  // ---- appear and dissolve by noise so flat themes keep hard pixels
  float vis = clamp(p_show, 0.0, 1.0) * (1.0 - clamp(p_erode, 0.0, 1.0));
  float nz = fbm(w * 2.1 + SEED * 7.0) * 0.72 + 0.06;
  float mS = 1.0 - smoothstep(vis - 0.18, vis, nz);
  float mF = step(nz, vis);
  float m = mix(mF, mS, soft);
  float cov = bodyMask * m;

  float rim = EDGE * 0.26 * halo(max(sd, 0.0) * uu, 0.035) * (0.35 + 0.65 * frontS) * m;
  float alpha = mix(cov, clamp(cov + rim * (1.0 - cov), 0.0, 1.0), soft);
  return vec4(inked(body, sdU), clamp(alpha * p_gain, 0.0, 1.0));
}`,
});

/**
 * A scan ring sweeping outward across the ground. It is a plain circle in air, but through the concrete slab
 * (`x0`..`x1`, half-height `hh`) its path slows by `n`, so the front lags and bends at every concrete edge.
 * c0 is the hot leading line, c1 the mid wave, c2 the trailing wash.
 */
export const bentWave = defineShape({
  name: 'bent-wave',
  about: 'An expanding scan ring whose front slows and bends through a concrete slab band.',
  params: {
    x0: -1,
    x1: 1,
    hh: 1,
    n: 1.6,
    radius: 1.5,
    width: 0.09,
    trail: 0.5,
    gain: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float r = length(w);
  float xr = min(w.x, p_x1);
  float over = step(p_x0, w.x);
  float lenIn = max(xr - p_x0, 0.0) * r / max(w.x, 1e-4) * over;
  float yAt = abs(w.y) * xr / max(w.x, 1e-4);
  float through = step(yAt, p_hh) * over;
  float d = r + (p_n - 1.0) * lenIn * through;
  float q = d - p_radius;
  float aa = fwidth(d) * 0.75 + 0.003;
  float hw = max(p_width * 0.5, 0.004);
  float soft = step(0.2, EDGE);
  float pxW = max(PIXEL * SIZE.x, 1e-4);

  // Soft themes: glowing line, hot core and trailing wash inside the ring.
  float lead = 1.0 - smoothstep(-aa, aa, abs(q) - hw);
  float core = 1.0 - smoothstep(-aa, aa, abs(q) - hw * 0.42);
  float lag = -q;
  float trailMix = clamp(lag / max(p_trail, 1e-3), 0.0, 1.0);
  float inTrail = step(0.0, lag) * (1.0 - trailMix);
  float softA = max(lead, pow(inTrail, 1.6) * 0.6);
  softA = max(softA, EDGE * 0.55 * halo(max(abs(q) - hw, 0.0), max(p_trail * 0.9, 0.12)));
  // Two trailing cycles of the pulse: they compress naturally inside concrete where the path gradient is steeper.
  float lam = max(p_trail * 0.85, 0.12);
  float lead2 = 1.0 - smoothstep(-aa, aa, abs(q + lam) - hw * 0.62);
  float lead3 = 1.0 - smoothstep(-aa, aa, abs(q + lam * 2.0) - hw * 0.45);
  softA = max(softA, max(lead2 * 0.5, lead3 * 0.26));
  softA = clamp(softA * p_gain, 0.0, 1.0);
  vec3 softRgb = mix(c2, c1, clamp(pow(inTrail, 0.8) * 0.85 + 0.15 * lead, 0.0, 1.0));
  softRgb = mix(softRgb, c0, clamp(lead * 0.92 + core * 0.5, 0.0, 1.0));

  // Flat themes: crisp solid bar plus a solid trailing band; both shrink with gain so they close up cleanly.
  float alive = step(0.04, p_gain);
  float hwF = hw * p_gain;
  float tF = p_trail * p_gain;
  float fLead = step(abs(q), max(hwF, 0.8 * pxW)) * alive;
  float fTrail = step(hwF, lag) * step(lag, hwF + max(0.46 * tF, 1.2 * pxW)) * step(1.2 * pxW, 0.46 * tF) * step(0.45 * pxW, tF) * alive;
  float flatA = max(fLead, fTrail);
  vec3 flatRgb = mix(c2, c1, clamp(1.0 - (lag - hwF) / max(0.46 * tF, 1e-3), 0.0, 1.0));
  flatRgb = mix(flatRgb, c0, clamp(fLead, 0.0, 1.0));

  return mix(vec4(flatRgb, flatA), vec4(softRgb, softA), soft);
}`,
});

/**
 * A crisp expanding ring for the probe ping and the echo rebounds off the slab ledges. In flat themes it is a
 * solid ring that thins away cleanly; in soft themes it glows and fades by gain. c0 is the ring core, c1 the hot
 * inner edge, c2 the fading rim.
 */
export const echoRing = defineShape({
  name: 'echo-ring',
  about: 'A crisp expanding ring that pops and thins cleanly, for scan pings and echo returns.',
  params: {
    radius: 0.6,
    width: 0.2,
    gain: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dr = abs(r - p_radius) - p_width * 0.5;
  float aa = fwidth(r) * 0.75 + 0.001;
  float soft = step(0.2, EDGE);

  // Soft themes: glowing ring painted mostly in the accent with a hot core at its centre line.
  float lead = 1.0 - smoothstep(-aa, aa, dr);
  float softA = max(lead, EDGE * 0.55 * halo(max(dr, 0.0), max(p_width * 0.9, 0.015)));
  softA = clamp(softA * p_gain, 0.0, 1.0);
  vec3 softRgb = mix(c2, c0, clamp(0.55 + 0.45 * p_gain, 0.0, 1.0));
  softRgb = mix(softRgb, c1, 0.28 * lead * p_gain);

  // Flat themes: solid ring, never thinner than one and a half art pixels, gone below that.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float wFlat = p_width * 0.5 * p_gain;
  float flatA = stroke(r - p_radius, max(wFlat, 0.75 * px)) * step(0.75 * px, wFlat) * step(0.04, p_gain);
  float centre = clamp(1.0 - abs(r - p_radius) / max(p_width * 0.5, 1e-3), 0.0, 1.0);
  vec3 flatRgb = mix(c2, c0, 0.35 + 0.65 * centre);

  return mix(vec4(flatRgb, flatA), vec4(softRgb, softA), soft);
}`,
});

/**
 * Return rings rebounding off the concrete slab's joints and far ledge, drawn as one layer. Each ring starts when
 * the scan front reaches its spot, expands and thins away; a smaller second ring follows as the rebound. All rings
 * are evaluated in world units inside one ground quad, so every spot and bounce costs no extra draw item.
 * c0 is the ring accent, c1 its hot core, c2 the fading rim.
 */
export const echoReturns = defineShape({
  name: 'echo-returns',
  about: 'Return rings that rebound off a concrete slab ledges, timed to the scan front reaching each spot.',
  params: {
    x0: -1, x1: 1, hh: 1, n: 1.6, radius: 2.9, travel: 1.2, dur: 2.6, joint: 0.3,
    count: 4, size: 0.42, width: 0.25, gain: 1,
  },
  glsl: `float echoArrive(vec2 w) {
  float r = length(w);
  float xr = min(w.x, p_x1);
  float over = step(p_x0, w.x);
  float lenIn = max(xr - p_x0, 0.0) * r / max(w.x, 1e-4) * over;
  float yAt = abs(w.y) * xr / max(w.x, 1e-4);
  float through = step(yAt, p_hh) * over;
  return r + (p_n - 1.0) * lenIn * through;
}

vec4 echoRingAt(vec2 w, vec2 c, float size, float age, float life, float wScale, float pixQ) {
  if (age < 0.0 || age >= life * 0.94) return vec4(0.0);
  float u = clamp(age / max(life, 1e-3), 0.0, 1.0);
  vec2 q = (w - c) / max(size, 1e-3);
  float r = length(q);
  float rr = 0.2 + 0.72 * (1.0 - (1.0 - u) * (1.0 - u));
  float ww = wScale * mix(1.0, 0.08, pow(u, 1.2));
  float g = min(1.0, u / 0.08) * (1.0 - smoothstep(0.56, 0.94, u));
  float soft = step(0.2, EDGE);
  float dr = abs(r - rr) - ww * 0.5;
  float aa = pixQ * 0.75 + 0.001;

  float lead = 1.0 - smoothstep(-aa, aa, dr);
  float softA = max(lead, EDGE * 0.55 * halo(max(dr, 0.0), max(ww * 1.15, 0.03)));
  softA = clamp(softA * g, 0.0, 1.0);
  vec3 softRgb = mix(c2, c0, clamp(0.55 + 0.45 * g, 0.0, 1.0));
  softRgb = mix(softRgb, c1, 0.28 * lead * g);

  float px = max(PIXEL * SIZE.x / max(size, 1e-3), pixQ);
  float wFlat = ww * 0.5 * g;
  float flatA = stroke(r - rr, max(wFlat, 0.75 * px)) * step(0.75 * px, wFlat) * step(0.04, g);
  float centre = clamp(1.0 - abs(r - rr) / max(ww * 0.5, 1e-3), 0.0, 1.0);
  vec3 flatRgb = mix(c2, c0, 0.45 + 0.55 * centre);

  return mix(vec4(flatRgb, flatA), vec4(softRgb, softA), soft);
}

void over(inout vec4 acc, vec4 top) {
  acc.rgb = top.rgb * top.a + acc.rgb * (1.0 - top.a);
  acc.a = top.a + acc.a * (1.0 - top.a);
}

vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float fw = 0.7071 * length(fwidth(w));
  vec4 acc = vec4(0.0);
  float Lx = p_x1 - p_x0;
  float j1 = p_x0 + Lx * (0.36 + 0.10 * fract(p_joint * 1.7));
  float j2 = p_x0 + Lx * (0.70 + 0.09 * fract(p_joint * 2.9 + 0.5));
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float h1 = hash21(vec2(fi * 3.17 + 1.3, SEED * 41.0 + 2.0));
      float h2 = hash21(vec2(fi * 5.71 + 4.7, SEED * 29.0 + 11.0));
      float h3 = hash21(vec2(fi * 7.33 + 2.1, SEED * 17.0 + 5.0));
      float far = step(2.5, mod(fi, 4.0));
      float jx = mod(fi, 2.0) < 0.5 ? j1 : j2;
      float bx = mix(jx, p_x1 - 0.14, far);
      float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
      float fy = 0.22 + 0.66 * fract(h2 + fi * 0.371);
      float ex = bx + (fract(h3 + fi * 0.213) - 0.5) * 0.14 * Lx;
      float ey = side * p_hh * fy;
      float dE = echoArrive(vec2(ex, ey));
      float xr = clamp(dE / max(p_radius, 1e-3), 0.0, 1.0);
      float at = max(0.06, (1.0 - sqrt(max(1.0 - xr, 0.0))) * p_travel);
      float life = clamp(min(0.72, p_dur - at - 0.08), 0.25, 0.72);
      float rsize = p_size * (0.8 + 0.4 * fract(h1 + fi * 0.61));
      float pixQ = fw / max(rsize, 1e-3);
      over(acc, echoRingAt(w, vec2(ex, ey), rsize, T - at, life, p_width, pixQ));
      over(acc, echoRingAt(w, vec2(ex, ey), rsize * 0.62, T - at - 0.13, max(0.22, life - 0.06), p_width * 0.9, pixQ));
    }
  }
  acc.a = clamp(acc.a * p_gain, 0.0, 1.0);
  return acc;
}`,
});
