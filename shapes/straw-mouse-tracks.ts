import { defineShape } from '../core/define.ts';

// A whole meandering trail of paired mouse paw prints pressed into a bed of straw, drawn on one ground quad.
// Coordinates are on the ground plane (uv * SIZE, in effect units): the quad is the floor in 3D and its projection in 2D.
// Each station along the trail carries two small paw prints, the left one a touch ahead of the right, born as the mouse
// runs past. A print appears as a stepped, dark pit with a pale crushed-straw lip, holds for a moment, then softens and
// shrinks away as the straw springs back over it.
export const mouseStrawPrints = defineShape({
  name: 'mouse-straw-prints',
  about: 'A meandering trail of paired tiny four-toed mouse paw prints pressed into straw, each with a pale lip and fading in turn.',
  params: {
    steps: 8, trail: 2.6, weave: 0.45, phase: 0, printSize: 0.17, spread: 0.24,
    walk: 1, linger: 0.5, spring: 0.78, dur: 2.8, runStart: 0.06, sunX: 0.6, sunY: 0.8,
  },
  glsl: `float pathY(float u) {
  return p_weave * sin(p_phase + u * 3.6);
}
float pathSlope(float u) {
  return p_weave * 3.6 * cos(p_phase + u * 3.6) / max(0.4, p_trail);
}
float sdPaw(vec2 rel, float grain) {
  // Rounded palm pad behind four splayed toe dabs; the paw points along +x.
  float d = length((rel - vec2(-0.26, 0.0)) * vec2(1.0, 1.2)) - 0.30;
  for (int j = 0; j < 4; j++) {
    float fj = float(j) - 1.5;
    float ang = fj * 0.40;
    vec2 tp = vec2(0.28 + 0.14 * cos(fj * 0.85), fj * 0.40);
    vec2 q = rel - tp;
    vec2 rj = vec2(q.x * cos(ang) + q.y * sin(ang), -q.x * sin(ang) + q.y * cos(ang));
    d = min(d, length(rj * vec2(0.86, 1.55)) - 0.16);
  }
  return d + grain * 0.04;
}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float n = max(2.0, floor(p_steps + 0.5));
  float last = n - 1.0;
  float len = max(0.6, p_trail);
  float halfL = 0.5 * len;
  float spacing = len / last;
  float ic = clamp(round((P.x + halfL) / spacing), 0.0, last);
  float bestEdge = 1e6;
  float bestD = 1e6;
  float bestWear = 0.0;
  float bestGrain = 0.0;
  vec2 bestRel = vec2(0.0);
  vec2 bestSun = vec2(0.0);
  float hit = 0.0;
  float uvPer = 1.0 / max(0.05, min(SIZE.x, SIZE.y));

  for (int k = -1; k <= 1; k++) {
    float idx = clamp(ic + float(k), 0.0, last);
    float t = idx / last;
    float hy = hash21(vec2(idx + 7.5, p_phase + 3.7));
    float hs = hash21(vec2(idx + 67.5, p_phase + 9.1));
    float y0 = pathY(t);
    float sl = pathSlope(t);
    float heading = atan(sl);
    float ch = cos(heading), sh = sin(heading);
    float birth = p_runStart + p_walk * t + (hy - 0.5) * 0.02;
    float age = T - birth;
    float press = 0.085;
    float hold = max(0.04, min(p_linger, p_dur - birth - press - p_spring - 0.06));
    float fadeSpan = max(0.1, p_spring);
    if (age >= 0.0 && age <= press + hold + fadeSpan) {
      float pressK = 1.0 - pow(1.0 - clamp(age / press, 0.0, 1.0), 3.0);
      float soft = clamp((age - press - hold) / fadeSpan, 0.0, 1.0);
      soft = soft * soft * (3.0 - 2.0 * soft);
      if (pressK > 0.002 && soft < 0.992) {
        float along0 = -halfL + len * t;
        for (int s = 0; s < 2; s++) {
          float fs = float(s) * 2.0 - 1.0;
          float fw = fs > 0.0 ? 0.30 : -0.06;
          vec2 c = vec2(along0, y0) + vec2(-sh, ch) * fs * p_spread + vec2(ch, sh) * fw * p_printSize;
          float ph = heading + fs * 0.24;
          float cp = cos(ph), sp = sin(ph);
          float scale = max(0.022, p_printSize * (0.94 + 0.14 * hs) * pressK * (1.0 - 0.84 * soft));
          vec2 off = P - c;
          vec2 rel = vec2(off.x * cp + off.y * sp, -off.x * sp + off.y * cp) / scale;
          float grain = vnoise(rel * 6.0 + vec2(idx * 13.1, p_phase * 7.3) + SEED * 17.0) - 0.5;
          float d = sdPaw(rel, grain);
          float rimW = (0.09 + 0.03 * grain) * (1.0 - 0.3 * soft) + 0.06 * soft;
          float edge = (d - rimW) * scale;
          if (edge < bestEdge) {
            bestEdge = edge;
            bestD = d;
            bestWear = soft;
            bestGrain = grain;
            bestRel = rel;
            bestSun = vec2(p_sunX * cp + p_sunY * sp, -p_sunX * sp + p_sunY * cp);
            hit = 1.0;
          }
        }
      }
    }
  }
  if (hit < 0.5) return vec4(0.0);
  float cov = fillw(bestEdge * uvPer, 0.08);
  if (cov <= 0.002) return vec4(0.0);
  vec2 sun = normalize(bestSun + vec2(1e-4, 0.0));
  float sd = dot(bestRel, sun);
  // c0 is the dark pressed pit, c1 its lit far wall, c2 the pale crushed-straw lip.
  float wall = clamp(0.5 - 1.5 * sd, 0.0, 1.0);
  float depth = (1.0 - smoothstep(-0.09, 0.02, bestD));
  vec3 groove = mix(c0, c1, 0.06 + 0.34 * wall * (1.0 - 0.4 * depth));
  float rim = clamp(0.5 + 1.5 * sd, 0.0, 1.0);
  vec3 lip = mix(c0, c2, 0.32 + 0.68 * rim);
  lip = mix(lip, c1, 0.22 * (1.0 - rim));
  float inside = 1.0 - smoothstep(-0.035, 0.01, bestD);
  vec3 paint = mix(lip, groove, inside);
  paint = mix(paint, mix(c1, c2, 0.5), 0.5 * bestWear);
  return vec4(paint, cov);
}`,
});

// The straw mat the mouse runs through, drawn on one ground quad. Short chunky straw stalks lie in a loose oval patch.
// Where the mouse passes, the stalks in the trail corridor are pressed flat: they shorten, widen, swing into a line along
// the trail and pale to crushed straw; once the mouse has moved on they spring back to their resting length and angle,
// closing the corridor over the paw prints. Stalks are drawn from a jittered cell grid, two per cell, with a lit
// longitudinal highlight and cut ends.
export const strawLitter = defineShape({
  name: 'straw-litter',
  about: 'A loose oval mat of short straw stalks that flatten where a small animal passes and spring back upright behind it.',
  params: {
    trail: 2.6, weave: 0.45, phase: 0, cell: 0.34, walk: 1, linger: 0.5, spring: 0.78,
    runStart: 0.06, corridor: 0.44,
  },
  glsl: `float pathY(float u) {
  return p_weave * sin(p_phase + u * 3.6);
}
float pathSlope(float u) {
  return p_weave * 3.6 * cos(p_phase + u * 3.6) / max(0.4, p_trail);
}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float cs = max(0.16, p_cell);
  float halfL = 0.5 * max(0.6, p_trail);
  vec2 cellOf = floor(P / cs);
  float bestEdge = 1e6;
  vec2 bestQ = vec2(0.0);
  float bestThick = 0.04;
  float bestLen = 0.2;
  float bestCrush = 0.0;
  float bestSeed = 0.0;
  float hit = 0.0;

  for (int i = -1; i <= 1; i++) {
    for (int j = -1; j <= 1; j++) {
      vec2 id = cellOf + vec2(float(i), float(j));
      for (int b = 0; b < 2; b++) {
        float fb = float(b);
        vec2 off = vec2(fb * 19.7, fb * 31.3);
        float h1 = hash21(id + off + vec2(p_phase * 3.1, 5.1) + SEED * 3.0);
        float h2 = hash21(id * 1.7 + off + vec2(11.4, p_phase * 4.3) + SEED * 5.0);
        float h3 = hash21(id * 0.9 + off + vec2(p_phase * 2.3, 23.3) + SEED * 7.0);
        float h4 = hash21(id * 1.3 + off + vec2(7.7, p_phase * 3.7) + SEED * 11.0);
        float h5 = hash21(id * 2.1 + off + vec2(29.0, p_phase * 1.9) + SEED * 13.0);
        vec2 C0 = (id + 0.5) * cs + (vec2(h1, h2) - 0.5) * cs * 0.5;
        vec2 inner = max(vec2(0.1), SIZE - vec2(cs * 1.05));
        float er = length(C0 / inner);
        if (er < 1.0) {
          float t = clamp((C0.x + halfL) / max(0.4, p_trail), 0.0, 1.0);
          float ty = pathY(t);
          float sl = pathSlope(t);
          float inv = 1.0 / sqrt(1.0 + sl * sl);
          float dlat = (C0.y - ty) * inv;
          float heading = atan(sl);
          float prox = 1.0 - smoothstep(p_corridor * 0.4, p_corridor, abs(dlat));
          float birth = p_runStart + p_walk * t + (h4 - 0.5) * 0.03;
          float age = T - birth;
          float press = 1.0 - pow(1.0 - clamp(age / 0.085, 0.0, 1.0), 3.0);
          float rec = clamp((age - 0.085 - p_linger) / max(0.12, p_spring), 0.0, 1.0);
          rec = rec * rec * (3.0 - 2.0 * rec);
          float c = prox * press * (1.0 - rec);
          // Resting stalk: a loose woven mat of two crossing layers of roughly aligned stalks.
          float a0 = 0.38 + (h3 - 0.5) * 1.25 + fb * 1.15;
          float L = cs * (0.36 + 0.16 * h4);
          float W = cs * (0.072 + 0.03 * h5);
          float bend = (h1 - 0.5) * 0.9;
          // Pressed flat: swung along the trail, shortened and broadened, pushed a little aside.
          float side = abs(dlat) > 0.015 ? sign(dlat) : (h2 > 0.5 ? 1.0 : -1.0);
          float ang = mix(a0, heading + side * 0.35, c);
          float Lc = L * mix(1.0, 0.34, c);
          float Wc = W * mix(1.0, 1.75, c);
          vec2 C = C0 + vec2(-sin(heading), cos(heading)) * side * (c * cs * 0.36);
          vec2 dir = vec2(cos(ang), sin(ang));
          vec2 perp = vec2(-dir.y, dir.x);
          vec2 q = vec2(dot(P - C, dir), dot(P - C, perp));
          q.y -= bend * mix(1.0, 0.3, c) * (q.x * q.x) / max(1e-4, Lc * Lc) * Lc * 0.5;
          float rr = Wc * 0.6;
          vec2 dd = abs(q) - vec2(Lc - rr, Wc - rr);
          float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rr;
          if (sd < bestEdge) {
            bestEdge = sd;
            bestQ = q;
            bestThick = Wc;
            bestLen = Lc;
            bestCrush = c;
            bestSeed = h1;
            hit = 1.0;
          }
        }
      }
    }
  }
  if (hit < 0.5) return vec4(0.0);
  float uvPer = 1.0 / max(0.05, min(SIZE.x, SIZE.y));
  float cov = fillw(bestEdge * uvPer, 0.035);
  if (cov <= 0.002) return vec4(0.0);
  float v = bestQ.y / max(1e-4, bestThick);
  float u = bestQ.x / max(1e-4, bestLen);
  // A lit ridge down the middle of each stalk, shaded flanks and pale cut ends.
  float ridge = 1.0 - smoothstep(0.0, 0.62, abs(v + 0.18));
  float flank = smoothstep(0.45, 1.0, abs(v));
  vec3 col = mix(c0, c1, 0.75 * flank + 0.16);
  col = mix(col, c2, (0.22 + 0.42 * bestSeed) * ridge);
  col = mix(col, c2, 0.34 * smoothstep(0.8, 1.0, abs(u)));
  // Crushed straw pales toward the accent role as it lies flat.
  col = mix(col, mix(c2, c0, 0.25), 0.78 * bestCrush);
  return vec4(col, cov);
}`,
});
