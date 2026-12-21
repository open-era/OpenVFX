import { defineShape } from '../core/define.ts';

// A wide soap film suspended in space. The surface is designed in 3D: a bowed, rippling membrane whose
// thickness varies across its face, so thin-film interference paints broad moving bands of colour. Small
// bubbles cluster on the film, and light passing through the ripples bends into bright caustic filaments.
// The same surface function drives the film, the light bent through it and the refraction warp, so the
// picture behind the sheet bends exactly where the film swells.

const SURFACE = `
float soapHeight(vec2 q, float t, float rip) {
  float ph = PLAY * 6.2831853;
  float swell = sin(q.x * 1.55 + q.y * 1.1 + t * 1.25 + ph);
  float cross = sin(q.x * 2.9 - q.y * 2.4 - t * 1.9 + 1.3 + ph * 1.7);
  float roll = sin(q.y * 3.2 + q.x * 0.6 + t * 0.85 + 2.0 + ph * 2.3);
  return rip * (0.55 * swell + 0.30 * cross + 0.22 * roll);
}
vec2 soapSlope(vec2 q, float t, float rip) {
  float e = 0.06;
  float hx = soapHeight(q + vec2(e, 0.0), t, rip) - soapHeight(q - vec2(e, 0.0), t, rip);
  float hy = soapHeight(q + vec2(0.0, e), t, rip) - soapHeight(q - vec2(0.0, e), t, rip);
  return vec2(hx, hy) / (2.0 * e);
}
// Rounded rectangular outline of the film in half-height units (y spans -1..1, x spans -aspect..aspect).
float soapSdf(vec2 q, float aspect) {
  float r = 0.10 * min(1.0, aspect * 0.5);
  vec2 h = vec2(max(aspect - 0.04 - r, 0.05), 0.95 - r);
  vec2 b = abs(q) - h;
  return length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - r;
}
`;

export const soapFilm = defineShape({
  name: 'soap-film',
  about: 'A broad bowed soap film with moving interference bands, a meniscus rim and clustered bubbles.',
  params: { bend: 1, ripple: 0.5, bands: 5, flow: 0.8, foam: 0.5, gleam: 0.55, flat: 0 },
  glsl: `${SURFACE}
vec4 shape(vec2 uv) {
  float aspect = max(SIZE.x / max(SIZE.y, 1e-4), 0.3);
  vec2 q = vec2(uv.x * aspect, uv.y);
  float sd = soapSdf(q, aspect);
  float body = fill(sd);
  if (body < 0.002) return vec4(0.0);
  float t = T * p_flow * 1.35;
  float rip = p_ripple;
  float h = soapHeight(q, t, rip);
  vec2 sl = soapSlope(q, t, rip);
  float wx = q.x / max(aspect, 1e-3);
  float wy = q.y;
  float ph = PLAY * 6.2831853;
  // Thin-film thickness: a smooth gradient across the sheet carried by the ripples, so the colour bands flow
  // as parallel contours that bend and travel instead of breaking into blobs.
  float th = p_bands * (0.42 + 0.52 * wx + 0.20 * wy + 0.10 * sin(wy * 1.9 + t * 0.8 + ph))
    + (1.45 + 0.65 * p_bend) * h;
  float b = 0.5 + 0.5 * sin(th * 3.14159265 + ph * 0.6);
  float edge = 1.0 - abs(b * 2.0 - 1.0);
  vec3 col;
  if (p_flat > 0.5) {
    col = c0;
    col = mix(col, c1, step(0.58, b));
    col = mix(col, c2, step(0.42, b) * step(b, 0.58));
  } else {
    col = mix(c0, c1, smoothstep(0.32, 0.68, b));
    col = mix(col, c2, 0.90 * smoothstep(0.70, 0.96, edge));
  }
  // Foam: cells of bubbles clustered on the surface, denser toward the edges.
  float driftT = T * p_flow * 0.5;
  vec2 drift = vec2(0.05 * sin(driftT * 0.19), 0.035 * cos(driftT * 0.15));
  vec2 g = q / 0.34 + drift + h * vec2(0.16, 0.12);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 jit = (vec2(hash21(id + 3.1), hash21(id + 7.7 + PLAY * 23.0)) - 0.5) * 0.32;
  float rad = mix(0.12, 0.24, hash21(id + 12.9 + PLAY * 31.0));
  float dist = length(f - jit);
  float edgeBias = smoothstep(0.25, 0.95, max(abs(wx), abs(wy)));
  float cluster = vnoise(q * 1.15 + vec2(0.2, 0.7) + drift * 2.0 + PLAY * 11.0);
  float chance = p_foam * (0.20 + 0.5 * edgeBias + 0.55 * cluster) - 0.06;
  float present = step(1.0 - clamp(chance, 0.0, 1.0), hash21(id + 19.3 + PLAY * 17.0));
  float inside = present * fillw(dist - rad, 0.10);
  float ring = present * stroke(dist - rad, max(0.026, rad * 0.18));
  float spot = present * fillw(dist - rad * 0.28, 0.05);
  if (p_flat > 0.5) {
    col = mix(col, c1, inside * 0.55 * (1.0 - ring));
    col = mix(col, c2, clamp(ring + spot, 0.0, 1.0));
  } else {
    float shade = present * stroke(dist - rad - 0.032, max(0.02, rad * 0.12));
    col = mix(col, c1, shade * 0.35 * (1.0 - inside));
    col = mix(col, c1, inside * 0.22);
    col = mix(col, c2, inside * 0.10 + ring * 0.85 + spot * 0.80);
  }
  // Thicker meniscus gathered along the edge of the film.
  float rim = stroke(sd + 0.06, 0.055);
  col = mix(col, mix(c1, c2, 0.62), rim * (p_flat > 0.5 ? 1.0 : 0.85));
  // Gleam where the bowed, rippling surface catches the light.
  vec3 n = normalize(vec3(-sl.x * 2.4 * rip - 0.55 * p_bend * wx, -sl.y * 2.4 * rip - 0.35 * p_bend * wy, 1.0));
  float spec = pow(max(dot(n, normalize(vec3(-0.42, 0.55, 0.72))), 0.0), 14.0) * (0.35 + 1.1 * p_gleam);
  float gl = clamp(spec, 0.0, 1.0);
  if (p_flat > 0.5) {
    col = mix(col, c2, step(0.62, spec));
  } else {
    col = mix(col, c2, gl * 0.75);
  }
  float alpha;
  if (p_flat > 0.5) {
    alpha = body;
  } else {
    alpha = body * clamp(0.46 + 0.20 * rim + 0.12 * b + 0.10 * inside + 0.30 * gl, 0.0, 0.94);
  }
  return vec4(col, alpha);
}`,
});

export const soapBentLight = defineShape({
  name: 'soap-bent-light',
  about: 'Light refracted through a rippling soap film: bent bright filaments crossing inside it.',
  params: { bend: 1, ripple: 0.5, bands: 5, flow: 0.8, flat: 0 },
  glsl: `${SURFACE}
vec4 shape(vec2 uv) {
  float aspect = max(SIZE.x / max(SIZE.y, 1e-4), 0.3);
  vec2 q = vec2(uv.x * aspect, uv.y);
  float sd = soapSdf(q, aspect);
  float mask = fillw(sd + 0.02, 0.85);
  if (mask < 0.002) return vec4(0.0);
  float t = T * p_flow * 1.35;
  float rip = p_ripple;
  float h = soapHeight(q, t, rip);
  float wx = q.x / max(aspect, 1e-3);
  float wy = q.y;
  float ph = PLAY * 6.2831853;
  float bendK = 0.45 + 0.55 * p_bend;
  // Light focuses along the film's interference contours: bright ribbons that ripple with the sheet,
  // with a colour-split fringe beside them.
  float th = p_bands * (0.42 + 0.52 * wx + 0.20 * wy + 0.10 * sin(wy * 1.9 + t * 0.8 + ph))
    + (1.45 + 0.65 * p_bend) * h;
  float f1 = abs(fract(th * 0.5 + 0.5) - 0.5) * 2.0;
  float f2 = abs(fract(th * 0.5 + 0.59) - 0.5) * 2.0;
  float gmag = max(1.0, p_bands * (0.25 + 0.5 / max(aspect, 0.8)) + (1.45 + 0.65 * p_bend) * rip * 1.5);
  float distC = f1 / gmag;
  float distA = f2 / gmag;
  float w1 = 0.016 + 0.006 * p_bend;
  float rayC = stroke(distC, w1);
  float rayA = stroke(distA, w1 * 0.85);
  // A broad refracted beam crossing the sheet, bent by the swells.
  float beamPh = q.x * 0.36 - q.y * 0.24 - 0.12 + 0.32 * bendK * h + 0.06 * sin(wy * 2.1 + t * 0.7);
  float wBeam = 0.08 + 0.03 * p_bend;
  float beam = stroke(beamPh / 0.44, wBeam);
  vec3 col;
  float alpha;
  if (p_flat > 0.5) {
    col = mix(c1, c0, rayC);
    alpha = max(max(rayC, rayA), beam) * mask;
  } else {
    float glow = stroke(distC, w1 + 0.06) * (1.0 - rayC);
    col = mix(c1, c0, clamp(rayC + rayA * 0.30 + glow * 0.25, 0.0, 1.0));
    alpha = clamp(rayC * 0.85 + rayA * 0.42 + glow * 0.18 + beam * 0.22, 0.0, 1.0) * mask;
  }
  return vec4(col, alpha);
}`,
});

export const soapBend = defineShape({
  name: 'soap-bend',
  about: 'Refraction through a wide rippling soap film: the picture behind bends and splits in colour.',
  params: { halfW: 3.4, halfH: 1.7, bend: 1, ripple: 0.5, flow: 0.8 },
  warp: true, channels: [1.14, 1.0, 0.86],
  glsl: `${SURFACE}
vec2 warp(vec2 uv) {
  vec2 r = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 p = r / max(UNIT, 1e-5);
  float asp = max(p_halfW / max(p_halfH, 1e-3), 0.3);
  float invH = 1.0 / max(p_halfH, 1e-3);
  vec2 q = vec2(p.x, p.y) * invH;
  float sd = soapSdf(q, asp);
  float mask = fillw(sd + 0.03, 0.85);
  if (mask < 0.002) return vec2(0.0);
  float t = T * p_flow * 1.35;
  float rip = p_ripple;
  vec2 sl = soapSlope(q, t, rip);
  // Ripples deflect the view along their slope; the bowed film acts as a gentle wide lens.
  vec2 shift = (sl * 0.14 + q * 0.12) * p_bend * (0.35 + 0.65 * rip) * p_halfH * mask;
  return shift * UNIT * 0.5;
}`,
});
