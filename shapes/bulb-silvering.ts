import { defineShape } from '../core/define.ts';

// ---------------------------------------------------------------------------
// Solid geometry for the 3D bulb. Local axes are [right, away, up] as fx.mesh
// and SolidSpec expect; sizes multiply these effect-unit coordinates.

export type ProfilePoint = readonly [number, number];

/** Height the bulb's screw-base contact tip stands above the effect origin (effect units before size). */
export const BULB_BASE = 0.874;
/** Height the pane's lower edge stands above the effect origin (effect units before size). */
export const PANE_LIFT = 0.80;

/** Outer silhouette radius of the glass envelope at each height, bottom to top. */
export const ENVELOPE_PROFILE: readonly ProfilePoint[] = [
  [0.180, -0.568], [0.245, -0.530], [0.265, -0.450], [0.344, -0.320],
  [0.442, -0.220], [0.531, -0.100], [0.602, 0.100], [0.610, 0.200],
  [0.576, 0.400], [0.460, 0.600], [0.264, 0.750], [0.000, 0.810],
];

/** Lift a profile so its lowest point stands on the floor at the effect origin. */
function standing(profile: readonly ProfilePoint[], base: number): ProfilePoint[] {
  return profile.map(([r, y]) => [r, y + base] as const);
}

/** Glass envelope: a round bulb that tapers into the neck, turned about the up axis. */
export const glassEnvelope = { kind: 'lathe' as const, profile: standing(ENVELOPE_PROFILE, BULB_BASE), segments: 22 };

/** Screw base: narrower contact tip, flaring into a ridged metal socket. */
const SCREW_PROFILE: readonly ProfilePoint[] = [
  [0.076, -0.874], [0.112, -0.864], [0.123, -0.826], [0.123, -0.800], [0.170, -0.788],
  [0.240, -0.760], [0.252, -0.735], [0.226, -0.712], [0.252, -0.690], [0.226, -0.668],
  [0.252, -0.646], [0.226, -0.624], [0.252, -0.602], [0.226, -0.580], [0.245, -0.556],
  [0.235, -0.521],
];
export const screwBase = { kind: 'lathe' as const, profile: standing(SCREW_PROFILE, BULB_BASE), segments: 14 };

/** One cap-less lathe shell band around the up axis: smooth normals, no end discs. */
function shell(profile: readonly ProfilePoint[], segments: number, whole: readonly ProfilePoint[], base: number) {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const m = profile.length;
  const slopes: ProfilePoint[] = [];
  for (let j = 1; j < whole.length; j += 1) {
    const a = whole[j - 1]!;
    const b = whole[j]!;
    const dr = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dr, dy) || 1;
    slopes.push([dy / len, -dr / len]);
  }
  for (let j = 0; j < m; j += 1) {
    const [r, y] = profile[j]!;
    const idx = Math.max(0, whole.findIndex((p) => p[1] === y));
    const a = slopes[Math.max(0, idx - 1)]!;
    const b = slopes[Math.min(whole.length - 2, idx)]!;
    let nr = a[0] + b[0];
    let nu = a[1] + b[1];
    const len = Math.hypot(nr, nu) || 1;
    nr /= len;
    nu /= len;
    for (let i = 0; i < segments; i += 1) {
      const t = (i * 2 * Math.PI) / segments;
      const c = Math.cos(t);
      const s = Math.sin(t);
      positions.push(r * c, r * s, y + base);
      normals.push(c * nr, s * nr, nu);
    }
  }
  for (let i = 0; i < segments; i += 1) {
    const k = (i + 1) % segments;
    for (let j = 0; j < m - 1; j += 1) {
      const a = j * segments + i;
      const b = j * segments + k;
      const c = (j + 1) * segments + i;
      const d = (j + 1) * segments + k;
      if (profile[j]![0] > 0) indices.push(a, b, d);
      if (profile[j + 1]![0] > 0) indices.push(a, d, c);
    }
  }
  return { kind: 'custom' as const, positions, indices, normals };
}

/** Envelope points lifted slightly outward, for the silver shell bands. */
function lifted(profile: readonly ProfilePoint[]): ProfilePoint[] {
  return profile.map(([r, y]) => [r > 0 ? r + 0.012 : 0, y] as const);
}

const FILM_TOP = ENVELOPE_PROFILE.slice(8, 12);
const FILM_MID = ENVELOPE_PROFILE.slice(5, 9);
const FILM_LOW = ENVELOPE_PROFILE.slice(0, 6);

/**
 * Three shell bands of the silver deposit (bulb top, middle, neck), each carrying the
 * envelope profile it covers so its coating flow range follows the slope parameter.
 */
export const FILM_BANDS: readonly { profile: readonly ProfilePoint[]; geometry: ReturnType<typeof shell> }[] = [
  { profile: FILM_TOP, geometry: shell(lifted(FILM_TOP), 18, ENVELOPE_PROFILE, BULB_BASE) },
  { profile: FILM_MID, geometry: shell(lifted(FILM_MID), 18, ENVELOPE_PROFILE, BULB_BASE) },
  { profile: FILM_LOW, geometry: shell(lifted(FILM_LOW), 18, ENVELOPE_PROFILE, BULB_BASE) },
];

/** Rounded rectangle outline [right, up] for the solid glass pane of the imprint variant. */
function paneOutline(hw: number, hh: number, r: number, steps: number): ProfilePoint[] {
  const corners: readonly (readonly [number, number, number, number])[] = [
    [hw - r, -hh + r, -Math.PI / 2, 0],
    [hw - r, hh - r, 0, Math.PI / 2],
    [-hw + r, hh - r, Math.PI / 2, Math.PI],
    [-hw + r, -hh + r, Math.PI, (3 * Math.PI) / 2],
  ];
  const out: ProfilePoint[] = [];
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + ((a1 - a0) * i) / steps;
      out.push([cx + r * Math.cos(a), cy + PANE_LIFT + r * Math.sin(a)]);
    }
  }
  return out;
}

export const paneSlab = { kind: 'extrude' as const, outline: paneOutline(0.73, 0.80, 0.095, 4), depth: 0.16, bevel: 0.04 };

// All passes share the same glass boundary so the moving meniscus never leaves the glass.
export const silveredGlass = defineShape({
  name: 'silvered-glass',
  about: 'A glass envelope, a deposited mirror and its moving white edge, or a print on a pane.',
  params: { layer: 0, front: 0, slope: 0.38, band: 0.08, rim: 0.03, grain: 0.03,
    shift: 0, tint: 1, imprint: 0, polish: 0.5 },
  glsl: `float glassBox(vec2 q, vec2 b, float r) {
  vec2 w = abs(q) - b + r;
  return length(max(w, vec2(0.0))) + min(max(w.x, w.y), 0.0) - r;
}
vec3 glassTone(vec3 c) {
  float luminance = 0.27*c.r + 0.63*c.g + 0.10*c.b;
  return mix(vec3(luminance), c, p_tint);
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.20);
  float bulb = length(q) - 0.61;
  float neck = glassBox(uv + vec2(0.0, 0.36), vec2(0.242, 0.208), 0.065);
  float h = max(0.19 - abs(bulb - neck), 0.0);
  float shell = min(bulb, neck) - h*h / 0.76;
  float pane = glassBox(uv, vec2(0.73, 0.80), 0.095);
  float edge = mix(shell, pane, p_imprint);
  vec3 base = glassTone(c0);
  vec3 low = glassTone(c1);
  vec3 high = glassTone(c2);
  // A dark-on-light palette still needs a sky reflection against the dark mirror.
  float skyLift = (1.0 - p_tint) * (1.0 - smoothstep(0.22, 0.69, max(high.r, max(high.g, high.b))));
  if (p_layer > 0.5) high = mix(high, min(vec3(1.0), base * 2.25), skyLift);
  if (p_layer < 0.5) {
    float line = stroke(edge, p_rim);
    vec3 metal = mix(low * 0.58, base, 0.5 + 0.5*sin(uv.x*21.0 + 2.2));
    float thread = uv.y - uv.x*0.135;
    float tooth = cos(76.0*thread);
    float socket = glassBox(uv + vec2(0.0, 0.668), vec2(0.235 + 0.013*tooth, 0.147), 0.046);
    float tip = glassBox(uv + vec2(0.0, 0.811), vec2(0.123, 0.063), 0.047);
    float seat = min(socket, tip) + p_imprint;
    metal *= 0.67 + 0.33*tooth;
    metal = mix(metal, high, smoothstep(0.6, 1.0, tooth)*0.78);
    float stem = abs(abs(uv.x) - (0.087 + 0.19*(uv.y+0.34)));
    float wire = max(stem-max(0.015, 0.53*PIXEL), abs(uv.y+0.20)-0.344);
    float coil = max(abs(uv.y-0.145 + 0.035*cos(uv.x*13.0))-max(0.022, 0.58*PIXEL), abs(uv.x)-0.185);
    float filament = fillw(min(wire, coil) + p_imprint, 0.08);
    vec3 glass = mix(low, base, smoothstep(-0.22, 0.22, q.x + 0.32*q.y));
    glass = mix(glass, high, smoothstep(0.14, 0.63, q.y - q.x));
    vec3 rgb = mix(glass, inked(metal, seat*2.0), fillw(seat, 0.25));
    return vec4(rgb, max(max(line, filament), fillw(seat, 0.25)));
  }
  if (p_layer > 2.5) {
    float rail = max(abs(length(q)-0.508)-p_rim*0.85, abs(q.y-0.255)-0.162);
    float fleck = max(abs(length(q)-0.52)-p_rim*0.5, abs(q.y+0.165)-0.126);
    float arcs = min(max(rail, q.x), max(fleck, -q.x));
    float paneGlint = max(abs(uv.x - 0.47*uv.y + 0.65)-p_rim, abs(uv.y-0.45)-0.21);
    float mark = mix(arcs, paneGlint, p_imprint);
    return vec4(mix(base, high, 0.75), fillw(max(mark, edge+0.036), 0.1));
  }
  vec2 finger = vec2(uv.x - 0.19*uv.y, uv.y*0.78);
  float printEdge = length(finger) - 0.48;
  finger.y += 0.055*sin(8.0*finger.x+p_shift) + 0.12;
  float whorl = length(finger) + 0.035*sin(5.0*finger.y+1.4);
  float ridge = abs(fract(whorl*15.0)-0.5)/15.0 - max(0.019, PIXEL*0.56);
  float mask = mix(edge+0.016, max(printEdge, ridge), p_imprint);
  float mottling = vnoise(uv*16.0 + p_shift) - 0.5;
  float flow = p_slope*uv.x - q.y + 0.33*dot(q,q) + p_grain*mottling;
  float delta = flow - p_front;
  if (p_layer > 1.5) {
    float lip = max(mask, abs(delta)-p_band);
    float peak = 1.0-smoothstep(0.12*p_band, 0.64*p_band, abs(delta));
    vec3 hot = mix(base, mix(high, min(2.6*low, vec3(1.0)), skyLift), peak);
    return vec4(hot, fillw(lip, 0.16));
  }
  // A curved horizon and two long reflected windows divide the silver into bright and dark bands.
  float horizon = q.y + 0.63*q.x*q.x + 0.13*q.x + 0.045*sin(6.0*q.x+p_shift);
  float reflected = smoothstep(-0.04, 0.025, horizon);
  float sky = 0.98 - 0.92*smoothstep(0.0, 0.65, horizon);
  float ground = 0.14 + 0.79*smoothstep(0.0, 0.59, -horizon);
  float lum = mix(ground, sky, reflected);
  lum = mix(lum, 0.53 + 0.45 * lum, p_imprint);
  float window = abs(q.x - 0.31*q.y + 0.31*dot(q,q) + 0.23 - p_polish*0.18);
  float streak = 1.0-smoothstep(0.047, 0.083, window);
  streak += 0.6*(1.0-smoothstep(0.009, 0.026, abs(window-0.116)));
  vec3 coat = mix(low * (0.45 + p_tint * 0.43), base, smoothstep(0.23, 0.84, lum));
  coat = mix(coat, high, clamp(streak*0.82 + 0.25*reflected + 0.08*mottling, 0.0, 1.0));
  float d = max(mask, delta);
  return vec4(coat, fillw(d, 0.14));
}`,
});

export const silverGlint = defineShape({
  name: 'silver-glint', about: 'Four tapered rays at a specular point on the mirror.', params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = sqrt(q.x) + sqrt(q.y) - 0.93;
  return vec4(mix(c0, c1, smoothstep(0.05, 0.54, length(q))), fillw(d, 0.32));
}`,
});
