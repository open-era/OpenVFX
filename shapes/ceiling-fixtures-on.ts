import { defineShape } from '../core/index.ts';

// One set of fixture bays drives the ceiling rail, the tubes, the downlight fans and the pools on the floor.
// Every layer computes the same per-fixture ignition clock from T, so each fixture sputters on in its turn and
// stays lit; PLAY shifts each fixture's switch-on a little so two plays never match exactly.
const PRELUDE = `
float bayStep() { return p_span * 2.0 / max(p_count - 1.0, 1.0); }
float bayX(float idx) { return (idx - (p_count - 1.0) * 0.5) * bayStep(); }
float bayL() { return bayStep() * 0.46 * p_width; }
float envKeys(float x) {
  float p = 0.0;
  p = mix(p, 0.78, smoothstep(0.0, 0.09, x));
  p = mix(p, 0.06, smoothstep(0.11, 0.22, x));
  p = mix(p, 0.94, smoothstep(0.24, 0.35, x));
  p = mix(p, 0.30, smoothstep(0.38, 0.52, x));
  p = mix(p, 1.0, smoothstep(0.56, 0.70, x));
  return p;
}
float fixtureIgnite(float idx) {
  float n = max(p_count - 1.0, 1.0);
  float stepT = p_sweep / n;
  float jitter = (hash21(vec2(idx + 1.0, PLAY * 97.0)) - 0.5) * 0.6;
  float order = p_reverse > 0.5 ? (p_count - 1.0 - idx) : idx;
  return p_start + (order / n) * p_sweep + jitter * min(stepT, 0.45);
}
float fixturePower(float idx) {
  float t = T - fixtureIgnite(idx);
  if (t < 0.0) return 0.0;
  float settle = 0.34 + 0.42 * p_flick;
  float x = clamp(t / settle, 0.0, 1.0);
  float rise = smoothstep(0.0, 0.72, x);
  float p = p_calm > 0.5 ? rise : mix(rise, envKeys(x), p_flick);
  return p * clamp(p_level, 0.0, 1.0);
}
`;

const BASE = {
  count: 5, span: 2, width: 0.84, thickness: 0.17, start: 0.28, sweep: 1.7,
  flick: 0.8, reverse: 0, calm: 0, level: 1,
};

/** A ceiling rail with the metal housings, recessed lenses, ceramic end sockets and mounting bolts. */
export const ceilingRow = defineShape({
  name: 'ceiling-fixtures-row',
  about: 'A ceiling rail carrying a row of recessed light housings, each reflecting the fixture below it.',
  params: { ...BASE },
  glsl: `${PRELUDE}
vec4 shape(vec2 uv) {
  float sc = clamp(SIZE.y / max(p_thickness + 0.22, 0.001), 0.0, 1.0);
  vec2 S0 = SIZE / max(sc, 1e-4);
  vec2 q = uv * S0;
  float stepX = bayStep();
  float idx = clamp(floor(q.x / stepX + (p_count - 1.0) * 0.5 + 0.5), 0.0, p_count - 1.0);
  float cx = bayX(idx);
  vec2 l = vec2(q.x - cx, q.y);
  float L = bayL();
  float pk = fixturePower(idx);
  // Ceiling rail behind the housings, inked around its ends and top.
  float railD = max(max(p_thickness * 0.58 - q.y, q.y - (S0.y - 0.09)), abs(q.x) - (S0.x - 0.12));
  vec3 rail = mix(c0 * 0.88, c0 * 0.56, smoothstep(p_thickness * 0.58, S0.y, q.y));
  float seam = abs(fract(q.x / stepX + 0.5) - 0.5) * stepX;
  rail = mix(rail, c0 * 0.38, fillw(seam - 0.012, 0.03) * 0.8);
  float spill = exp(-(l.x * l.x) / max(0.0004, L * L * 1.8)) * pk;
  rail = mix(rail, mix(c1, c2, 0.4), spill * 0.55 * (1.0 - smoothstep(p_thickness * 0.62, p_thickness * 2.1, q.y)));
  vec3 col = inked(rail, railD * 1.4);
  float cov = fillw(railD, 0.06);
  // Mounting bolts on the rail above each housing.
  float boltD = length(vec2(abs(l.x) - L * 0.74, q.y - p_thickness * 1.14)) - 0.03;
  float boltA = fillw(boltD, 0.05);
  col = mix(col, inked(mix(c0, c2, 0.55), boltD * 1.4), boltA);
  cov = max(cov, boltA);
  // Folded metal housing tray with a soft lower lip.
  vec2 a = abs(l) - vec2(L, p_thickness);
  float trayD = max(max(a.x, a.y), (a.x + a.y) * 0.7071 - 0.055);
  vec3 metal = mix(c0 * 0.74, c0, smoothstep(-p_thickness, p_thickness, l.y));
  metal = mix(metal, c1, fillw(abs(l.y - p_thickness * 0.86) - 0.013, 0.035) * 0.85);
  metal = mix(metal, mix(c1, c2, 0.4), pk * 0.22);
  float trayA = fillw(trayD, 0.08);
  col = mix(col, inked(metal, trayD * 1.4), trayA);
  cov = max(cov, trayA);
  // Recessed lens bed behind the tubes.
  vec2 b = abs(l) - vec2(L * 0.86, p_thickness * 0.60);
  float bedD = max(b.x, b.y);
  vec3 bed = mix(c0 * 0.26, mix(c1, c2, 0.42) * 0.92, smoothstep(0.04, 0.85, pk));
  float bedA = fillw(bedD, 0.07);
  col = mix(col, bed, bedA);
  // Ceramic end sockets with ribbed faces.
  float sockX = max(abs(l.x) - L * 0.995, L * 0.79 - abs(l.x));
  float sockY = abs(l.y) - p_thickness * 0.72;
  float sockD = max(sockX, sockY);
  float rib = step(0.5, fract(l.x * 52.0));
  vec3 sock = mix(c0, c1, 0.42 + 0.34 * rib);
  float sockA = fillw(sockD, 0.07);
  col = mix(col, inked(sock, sockD * 1.4), sockA);
  cov = max(cov, sockA);
  return vec4(col, cov);
}`,
});

/** Two phosphor tubes per fixture, sputtering on with a hard glare in flat art and a soft halo in soft art. */
export const ceilingLamps = defineShape({
  name: 'ceiling-fixtures-lamps',
  about: 'Pairs of ceiling tubes that blink on one fixture at a time and hold a white-hot core.',
  params: { ...BASE, bloom: 0.6 },
  glsl: `${PRELUDE}
vec4 shape(vec2 uv) {
  float sc = clamp(SIZE.y / max(p_thickness * 0.9 + p_bloom * 0.82 + 0.04, 0.001), 0.0, 1.0);
  vec2 q = uv * (SIZE / max(sc, 1e-4));
  float r = max(p_thickness * 0.22, 0.024);
  float L = bayL();
  float hl = L * 0.88;
  float yc = p_thickness * 0.34;
  float tubeY = abs(abs(q.y) - yc);
  float core = 1.0 - smoothstep(0.0, r, tubeY);
  float bestD = 1000.0;
  float bestP = 0.0;
  float haloA = 0.0;
  float glareA = 0.0;
  for (int k = 0; k < 7; k++) {
    float fi = float(k);
    if (fi < p_count - 0.5) {
      float cx = bayX(fi);
      vec2 l = vec2(q.x - cx, q.y);
      float pw = fixturePower(fi);
      float ax = max(abs(l.x) - (hl - r), 0.0);
      float td = min(length(vec2(ax, q.y - yc)), length(vec2(ax, q.y + yc))) - r;
      if (td < bestD) { bestD = td; bestP = pw; }
      if (pw > 0.003) {
        float hx = L * 0.92 + p_bloom;
        float hy = p_thickness * 0.9 + p_bloom * 0.82;
        float hd = length(l / vec2(max(hx, 0.05), max(hy, 0.05)));
        if (EDGE < 0.2) {
          float gs = smoothstep(0.22, 0.58, pw);
          float gx = L + p_bloom * 0.08;
          float gy = p_thickness * 0.98 + p_bloom * 0.15;
          float gl = (abs(l.x) / max(gx, 0.04) + abs(l.y) / max(gy, 0.02) - (0.72 + 0.38 * gs)) * gy;
          glareA = max(glareA, fillw(gl, 0.14) * step(0.20, pw));
        } else {
          haloA = max(haloA, halo(hd, 1.0) * pw);
        }
      }
    }
  }
  float tubeA = fillw(bestD, r * 1.3);
  float g = smoothstep(0.03, 0.72, bestP);
  vec3 dim = mix(c1, c0, 0.2) * 0.34;
  vec3 lit = mix(mix(c0, c1, 0.42), c2, 0.32 + 0.68 * core);
  vec3 tubeCol = mix(dim, lit, g);
  if (EDGE < 0.2) {
    if (p_level < 0.05) return vec4(c0, 0.0);
    vec3 glareCol = mix(c1, c2, 0.5);
    vec3 col = mix(glareCol, tubeCol, tubeA);
    return vec4(col, max(glareA, tubeA));
  }
  vec3 haloCol = mix(c1, c2, 0.45);
  vec3 col = mix(haloCol, tubeCol, tubeA);
  return vec4(col, max(haloA * 0.62, tubeA));
}`,
});

/** Downlight fans from each lit fixture to its pool on the floor. */
export const lightShafts = defineShape({
  name: 'ceiling-fixtures-shafts',
  about: 'Feathered fans of ceiling light widening from each lit fixture down to the floor.',
  params: { ...BASE, height: 1.55, spread: 0.68 },
  glsl: `${PRELUDE}
vec4 shape(vec2 uv) {
  float sc = clamp(SIZE.y / max(p_height * 0.5, 0.001), 0.0, 1.0);
  vec2 q = uv * (SIZE / max(sc, 1e-4));
  float below = p_height * 0.5 - q.y;
  float reach = clamp(below / max(p_height, 0.01), 0.0, 1.0);
  if (below < -0.06 || below > p_height * 1.08) return vec4(c0, 0.0);
  float L = bayL();
  float bestA = 0.0;
  vec3 col = c0;
  for (int k = 0; k < 7; k++) {
    float fi = float(k);
    if (fi < p_count - 0.5) {
      float pw = fixturePower(fi);
      if (pw > 0.003) {
        float lx = q.x - bayX(fi);
        if (EDGE < 0.2) {
          float wf = mix(L * 0.86, p_spread, reach);
          float dx = abs(lx);
          float de = min(dx - 0.13 * wf, abs(dx - 0.63 * wf) - 0.15 * wf);
          float la = fillw(de, 0.09) * step(0.42, pw) * step(reach, 0.985) * step(p_thickness * 0.55, below);
          if (la > bestA) {
            bestA = la;
            col = mix(c2, mix(c0, c1, reach), smoothstep(0.08, 0.5, reach));
          }
        } else {
          float topFade = smoothstep(p_thickness * 0.5, p_thickness * 1.3, below);
          float w = mix(L * 0.86, p_spread, reach);
          float side = abs(lx) / max(w, 0.05);
          float fall = 1.0 - smoothstep(0.35, 1.0, side);
          float fade = (1.0 - smoothstep(0.62, 1.0, reach)) * mix(0.95, 0.6, reach);
          float rib = 0.86 + 0.14 * cos(side * 7.0 + fi * 1.7);
          float la = pw * topFade * fall * fade * rib * 0.48;
          if (la > bestA) {
            bestA = la;
            col = mix(c2, mix(c0, c1, reach), smoothstep(0.0, 0.45, reach));
          }
        }
      }
    }
  }
  if (bestA <= 0.005) return vec4(c0, 0.0);
  return vec4(col, bestA);
}`,
});

/** Elliptical pools of light lying on the floor under each lit fixture. */
export const floorPools = defineShape({
  name: 'ceiling-fixtures-pools',
  about: 'Ovals of lamplight spread on the floor beneath each ceiling fixture.',
  params: { ...BASE, spread: 0.68 },
  glsl: `${PRELUDE}
vec4 shape(vec2 uv) {
  float sc = clamp(SIZE.y / max(p_spread * 0.42 + 0.16, 0.001), 0.0, 1.0);
  vec2 q = uv * (SIZE / max(sc, 1e-4));
  float bestA = 0.0;
  vec3 col = c0;
  for (int k = 0; k < 7; k++) {
    float fi = float(k);
    if (fi < p_count - 0.5) {
      float pw = fixturePower(fi);
      if (pw > 0.003) {
        vec2 l = vec2(q.x - bayX(fi), q.y);
        float grow = 0.62 + 0.38 * smoothstep(0.06, 0.85, pw);
        float rx = p_spread * grow;
        float ry = p_spread * 0.30 * grow;
        float er = length(l / vec2(max(rx, 0.02), max(ry, 0.01)));
        if (EDGE < 0.2) {
          float fr = length(l / vec2(max(rx * 0.92, 0.02), max(ry * 0.86, 0.01)));
          float d = (fr - 1.0) * ry * 0.86;
          float la = fillw(d, 0.16) * step(0.20, pw);
          if (la > bestA) {
            bestA = la;
            col = mix(mix(c1, c0, 1.0 - smoothstep(0.0, 0.62, fr)), c2, smoothstep(0.58, 0.95, fr));
          }
        } else {
          float soft = 1.0 - smoothstep(0.22, 1.02, er);
          float la = pw * (0.62 * soft * soft + 0.32 * (1.0 - smoothstep(0.52, 1.02, er)));
          if (la > bestA) {
            bestA = la;
            col = mix(c0, mix(c1, c2, smoothstep(0.62, 1.0, er)), smoothstep(0.05, 0.75, er));
          }
        }
      }
    }
  }
  if (bestA <= 0.005) return vec4(c0, 0.0);
  return vec4(col, bestA);
}`,
});
