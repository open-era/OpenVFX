import { defineShape } from '../core/index.ts';

/** A hanging bronze bell: rounded shoulders, flaring skirt, lip collar, crown loop and a swinging clapper. */
export const tolledBronzeBell = defineShape({
  name: 'tolled-bronze-bell',
  about: 'A hanging bronze bell with a flared lip, crown loop and swinging clapper, with a struck glint.',
  params: { lean: 0, clap: 0, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // The bell swings from its crown: points lower down travel further sideways.
  q.x -= p_lean * (q.y - 0.96);
  float x = q.x;
  float y = q.y;
  // Domed shoulder widening into a flaring skirt.
  float t = clamp((0.58 - y) / 1.04, 0.0, 1.0);
  float halfW = 0.17 + 0.40 * pow(t, 0.55) + 0.18 * pow(t, 6.0);
  float body = max(abs(x) - halfW, max(y - 0.58, -0.46 - y));
  float dome = length(vec2(x, y - 0.60)) - 0.16;
  // Flared lip collar: a rounded band around the mouth.
  float lx = max(abs(x) - 0.72, 0.0);
  float ly = max(abs(y + 0.47) - 0.02, 0.0);
  float lip = length(vec2(lx, ly)) - 0.06;
  // Crown loop and knob on top.
  float loopD = abs(length(vec2(x, y - 0.84)) - 0.095) - 0.04;
  // Clapper hanging below the mouth, swinging on its own.
  float cx = p_clap * 0.55;
  float clapD = length(vec2(x - cx, y + 0.74)) - 0.105;
  float stemD = max(abs(x - cx * 0.5) - 0.03, max(y + 0.5, -0.7 - y));
  float solid = min(min(body, dome), lip);
  float thin = min(loopD, min(clapD, stemD));
  float d = min(solid, thin);
  float a = fillw(d, 0.3);
  // Bronze shading: lit from the upper left, deeper on the right.
  float lit = 1.0 - smoothstep(-0.7, 0.8, x);
  vec3 col = mix(c1, c0, 0.52 + 0.48 * lit);
  // Vertical sheen down the left of the body, stronger when struck.
  float sheen = exp(-pow(abs((x + 0.17) / 0.14), 2.0)) * smoothstep(-0.42, 0.56, y);
  float strike = clamp(p_glint, 0.0, 1.6);
  col = mix(col, c2, clamp(0.5 * sheen * (0.5 + 0.75 * strike), 0.0, 0.9));
  // Two cast bands around the waist.
  float band = (1.0 - smoothstep(0.007, 0.024, abs(y + 0.06))) + (1.0 - smoothstep(0.007, 0.024, abs(y - 0.26)));
  col = mix(col, c1, 0.38 * clamp(band, 0.0, 1.0));
  // Darker toward the mouth, with a bright lip edge.
  col = mix(col, c1, 0.22 * (1.0 - smoothstep(-0.46, 0.3, y)));
  col = mix(col, c2, 0.45 * (1.0 - smoothstep(0.0, 0.018, abs(y + 0.395))) * step(abs(x), 0.74));
  // Struck flash across the body.
  float flash = smoothstep(0.12, 0.72, strike) * (1.0 - smoothstep(0.05, 0.7, length(vec2(x * 0.9, y - 0.06))));
  col = mix(col, c2, 0.4 * flash);
  vec3 outCol = thin < solid ? col : inked(col, solid);
  return vec4(outCol, a);
}`,
});

/**
 * A bronze web: radial spokes, scalloped rings, a bright outer rim at the current reach, and glinting beads at the
 * junctions of a named layer. `reach` 0..1 draws the whole web in toward its hub; 0 draws nothing.
 */
export const retractingBronzeWeb = defineShape({
  name: 'retracting-bronze-web',
  about: 'A metal web of radial spokes, scalloped rings, a contracting rim and glinting junction beads.',
  params: { rays: 12, rings: 5, thick: 0.05, sag: 0.3, twist: 0.12, spin: 0, layer: 0, gleam: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  float rr = length(uv);
  // Spiral twist bends the spokes as they run outward.
  float ang = atan(uv.y, uv.x) + PLAY * tau - p_spin + p_twist * 2.4 * rr * rr;
  float sector = tau / max(p_rays, 1.0);
  float f = ang / sector;
  float cell = mod(floor(f), p_rays);
  float s = fract(f);
  float side = min(s, 1.0 - s);
  float tangent = rr * sin(side * sector);
  float Ruv = 0.90;
  float hub = 0.17 * Ruv;
  float w = p_thick * 0.5;
  vec3 col = vec3(0.0);
  float a = 0.0;
  if (p_layer < 0.5) {
    // Radial spokes and the hub ring that ties them.
    float spoke = stroke(tangent, w) * step(hub, rr) * step(rr, Ruv);
    float hubLine = fillw(abs(rr - hub) - w * 1.45, w * 3.0);
    float inner = smoothstep(hub, Ruv, rr);
    col = mix(c1, c0, inner);
    col = mix(col, c2, 0.6 * smoothstep(0.78, 1.0, rr / max(Ruv, 1e-3)));
    a = max(spoke, hubLine);
  } else if (p_layer < 1.5) {
    // Scalloped rings and the bright rim at the current reach.
    float pitch = Ruv / (p_rings + 0.4);
    float depth = p_sag * (0.3 + 0.7 * clamp(rr / max(Ruv, 1e-3), 0.0, 1.0));
    float bow = 1.0 - depth * 4.0 * s * (1.0 - s);
    float row = clamp(floor(rr / max(pitch * bow, 1e-4) + 0.5), 1.0, p_rings);
    float ringR = row * pitch * bow;
    float across = abs(rr - ringR);
    float rw = w * (0.85 + 0.4 * hash21(vec2(row, cell) + PLAY * 13.0));
    float ringLine = stroke(across, rw) * step(hub * 0.55, rr);
    float rimW = w * (1.35 + 0.3 * sin(T * 7.0));
    float rim = stroke(abs(rr - Ruv), max(rimW, w * 1.1));
    float rowT = smoothstep(0.1, 0.95, row / max(p_rings, 1.0));
    col = mix(c1, c0, 0.25 + 0.5 * rowT);
    col = mix(col, c2, 0.35 + 0.45 * smoothstep(0.55, 1.0, rr / max(Ruv, 1e-3)));
    col = mix(col, c2, 0.55 * clamp(p_gleam, 0.0, 2.0) * step(0.65 * Ruv, rr));
    a = max(ringLine, rim);
  } else {
    // Glinting beads where each spoke crosses a ring.
    float pitch = Ruv / (p_rings + 0.4);
    float row = clamp(floor(rr / pitch + 0.5), 1.0, p_rings);
    float spokeId = mod(floor(f + 0.5), p_rays);
    vec2 id = vec2(spokeId + PLAY * 17.0, row);
    float h = hash21(id + vec2(4.1, 2.7));
    float jd = length(vec2(tangent, rr - row * pitch));
    float twinkle = 0.72 + 0.28 * sin(T * 5.5 + h * 24.0);
    float rad = w * (1.2 + 0.9 * h) * clamp(p_gleam, 0.25, 2.0) * twinkle;
    rad = max(rad, PIXEL * 0.62);
    float bead = fillw(jd - rad, rad * 2.0) * step(hub * 1.02, rr) * step(rr - rad, Ruv);
    float flare = EDGE > 0.2 ? halo(max(jd - rad, 0.0), rad * 2.6) * 0.35 * clamp(p_gleam, 0.0, 1.6) : 0.0;
    col = mix(c1, c0, 1.0 - clamp(jd / max(rad * 1.4, 1e-4), 0.0, 1.0));
    col = mix(col, c2, 0.45 * h);
    a = max(bead, flare);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
