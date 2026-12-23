// Drum-synced storm cloud shapes: the billowing cloud bank (`drumCloudBank`) used as the fallback and 2D
// projection of the cloud volumes, the internal cavity flash (`drumCloudFlash`) and in-cloud bolt
// (`drumCloudBolt`) whose power follows each drum hit, and the ground contact pulse (`drumGroundPulse`) of a
// lit pool and expanding rings on the floor. Every shape repeats seamlessly over U in 0..1 and closes to nothing
// through `open` or `power`.
import { defineShape } from '../core/define.ts';

/** Heavy churning storm cloud bank whose billows swell and ripple on each drum hit. */
export const drumCloudBank = defineShape({
  name: 'drum-cloud-bank',
  about:
    'A heavy billowing storm cloud bank in c0 with a sagging belly lit in c1 and c2, swelling and rippling on ' +
    'each drum hit (pulse) with internal flash rifts (power) and clean edge erosion via open.',
  params: {
    /** Internal flash strength 0..1: opens a bright drift through the middle of the cloud. */
    power: 0,
    /** Drum hit swell 0..1: widens the domes, drops the belly and sends a shock ripple through the cloud. */
    pulse: 0,
    /** Release openness 0..1: 1 is the full bank, 0 erodes it cleanly to nothing. */
    open: 1,
    /** Constant per-look phase offset, 0..1. */
    phase: 0,
    /** Width fullness of the bank inside its quad, 0.4..1. */
    band: 0.92,
    /** Depth of the sagging lower belly, 0..1. */
    sag: 0.5,
    /** Strength of the churning interior convection folds, 0..1. */
    churn: 0.5,
  },
  thin: '',
  glsl: `float bankJoin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float cut = 1.0 - clamp(p_open, 0.0, 1.0);
  float ph = 6.2831853 * p_phase;
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float power = clamp(p_power, 0.0, 1.0);
  float turn = 6.2831853 * U;
  float sway = sin(turn + ph);
  float spanX = 1.6 * p_band;
  float swell = 1.0 + 0.085 * pulse;

  // Six billowing cumulus domes across the bank, each a little different and breathing slowly.
  float dBank = 2.0;
  float rim = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float hv = 0.5 + 0.5 * sin(fi * 2.31 + ph * 1.7);
    float cx = ((fi + 0.5) / 6.0 - 0.5) * spanX + 0.04 * sin(fi * 1.9 + ph) + 0.025 * sway;
    float rx = (0.245 + 0.085 * hv) * p_band * swell;
    float ry = (0.36 + 0.2 * hv) * (1.0 + 0.07 * pulse);
    float cy = -0.02 + 0.19 * hv + 0.05 * sin(fi * 1.4 - ph + turn);
    vec2 q = (uv - vec2(cx, cy)) / vec2(max(rx, 0.05), max(ry, 0.05));
    float dd = (length(q) - 1.0) * min(rx, ry);
    dBank = bankJoin(dBank, dd, 0.15);
    rim = max(rim, (1.0 - smoothstep(-0.2, 0.32, dd)) * (0.4 + 0.6 * hv));
  }

  // Sagging storm belly beneath the domes, dropping further on each hit.
  float side = 1.0 - smoothstep(0.42 * p_band, 0.88 * p_band, abs(uv.x));
  float sagW = 0.16 + 0.34 * p_sag * (0.55 + 0.45 * sin(turn + ph + uv.x * 2.2)) + 0.1 * p_sag * pulse;
  float bot = -min(sagW, 0.78) * side;
  float topY = (0.14 + 0.08 * sin(turn + ph * 0.7 - uv.x * 1.7)) * side;
  float dShelf = max(max(uv.y - topY, bot - uv.y), abs(uv.x) - 0.86 * p_band);
  dBank = bankJoin(dBank, dShelf, 0.14);

  // Churning convection folds, then torn erosion on release.
  float fold = 0.5 + 0.24 * sin(uv.x * 8.5 + uv.y * 3.6 + ph + turn * 2.0) * p_churn
    + 0.16 * cos(uv.x * 15.0 - uv.y * 5.2 + ph * 1.3) * p_churn
    + 0.1 * sin(uv.x * 24.0 + uv.y * 8.0 + ph);
  dBank += cut * (0.56 + 0.4 * (1.0 - clamp(fold, 0.0, 1.0)));
  dBank = max(dBank, max(abs(uv.x) - 0.94, abs(uv.y) - 0.9));

  // Shading: deep storm body in c0, lit belly patches in c1 and c2 that flare with the hits.
  float v = clamp((uv.y - bot) / max(0.78 - bot, 0.2), 0.0, 1.0);
  float shade = mix(0.9, 0.48, smoothstep(0.1, 0.72, v));
  shade *= 0.82 + 0.28 * fold + 0.12 * rim;
  vec3 col = c0 * clamp(shade, 0.22, 1.2);
  float belly = 1.0 - smoothstep(0.0, 0.42, v);
  float patchA = smoothstep(0.26, 0.74, 0.5 + 0.32 * sin(uv.x * 6.2 - 0.4 + ph) + 0.22 * cos(uv.x * 11.0 + turn));
  float patchB = smoothstep(0.3, 0.78, 0.5 + 0.32 * cos(uv.x * 5.4 + 1.9 - turn + ph) + 0.22 * sin(uv.x * 9.0 - 0.8));
  float lit = 0.36 + 0.4 * power + 0.3 * pulse;
  col = mix(col, c1, clamp(belly * patchA * lit, 0.0, 0.92));
  col = mix(col, c2, clamp((belly * patchB * 0.8 + rim * 0.2) * lit, 0.0, 0.86));

  // A bright internal drift opened by the flash, plus the shock ripple rolling through the dome on a hit.
  float riftY = 0.07 + 0.12 * sin(uv.x * 10.0 + ph * 2.0 + turn) + 0.05 * sin(uv.x * 21.0 - ph);
  float riftX = 1.0 - smoothstep(0.34 * p_band, 0.66 * p_band, abs(uv.x));
  float riftW = (0.012 + 0.075 * power) * riftX;
  float rift = smoothstep(riftW, 0.0, abs(uv.y - riftY)) * riftX * step(0.02, power);
  col = mix(col, c2, clamp(rift * 0.92, 0.0, 1.0));
  float rr = 0.2 + 0.72 * (1.0 - pulse);
  float shock = (1.0 - smoothstep(0.0, 0.075, abs(length((uv - vec2(0.0, 0.14)) * vec2(0.82, 1.25)) - rr))) * pulse;
  col = mix(col, c1, clamp(shock * 0.55, 0.0, 1.0));

  float cov = fill(dBank);
  float softHalo = EDGE * 0.34 * halo(max(dBank, 0.0), 0.11) * (1.0 - smoothstep(0.62, 0.95, cut)) * step(0.2, EDGE);
  float a = clamp(max(cov, softHalo), 0.0, 1.0) * (1.0 - smoothstep(0.92, 0.99, cut));
  return vec4(inked(col, dBank), a);
}`,
});

/** Localized internal sheet-lightning flash inside the cloud, with a jagged vein and spiky sheet flares. */
export const drumCloudFlash = defineShape({
  name: 'drum-cloud-flash',
  about:
    'A jagged internal cloud-cavity flash: c0 hot vein, c1 backlit glow and flares, c2 outer cavity. ' +
    'Drive power 0..1 for one drum hit; the cavity opens and its sheet rays spread as the hit fades.',
  params: {
    /** Instantaneous hit strength 0..1. 0 draws nothing. */
    power: 0,
    /** Horizontal spot of the flash centre inside the quad, -0.5..0.5. */
    spot: 0,
    /** Per-look phase offset 0..1. */
    phase: 0,
    /** Reach of the jagged sheet-lightning rays around the cavity, 0..1. */
    flare: 0.8,
    /** Cragginess of the cavity and forks, 0..1. */
    jag: 0.6,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float pw = clamp(p_power, 0.0, 1.0);
  float ph = 6.2831853 * p_phase;
  float jag = clamp(p_jag, 0.0, 1.0);
  float flare = clamp(p_flare, 0.0, 1.0);
  float flatMode = 1.0 - step(0.2, EDGE);
  vec2 q = vec2((uv.x - p_spot) * 1.5, (uv.y - 0.04) * 2.05);
  float ang = atan(q.y, q.x);
  float r = length(q);
  float crag = (0.16 * sin(ang * 3.0 + ph) + 0.11 * cos(ang * 5.0 - ph * 1.7 + uv.x * 7.0)
    + 0.08 * sin(uv.x * 13.0 + uv.y * 8.0 + ph)) * (0.55 + 0.45 * jag);
  float rad = (0.1 + 0.5 * pw) * (0.85 + 0.15 * jag);
  float pocketA = length(q - vec2(-0.1 * pw, 0.04)) - rad * 0.92 + crag * pw;
  float pocketB = length(q - vec2(0.16 * pw, -0.05 * pw)) - rad * 0.74 + crag * pw * 0.8;
  float cavity = min(pocketA, pocketB);

  // Jagged channel vein with two forks; the whole flash shrinks as its hit decays.
  float zig = (0.12 * sin(q.x * 9.0 + ph * 2.0) + 0.06 * cos(q.x * 19.0 - ph * 1.4)) * (0.4 + 0.6 * jag) * (0.4 + 0.6 * pw);
  float xr = rad * 0.98;
  float veinD = abs(q.y - zig) + max(0.0, abs(q.x) - xr);
  float forkA = abs((q.y - zig) - 0.62 * (q.x - 0.1)) + max(0.0, abs(q.x - 0.16) - rad * 0.42);
  float forkB = abs((q.y - zig) + 0.5 * (q.x + 0.12)) + max(0.0, abs(q.x + 0.2) - rad * 0.34);
  float vein = min(veinD, min(forkA, forkB));
  float lineW = 0.022 + 0.034 * pw;
  float core = smoothstep(0.075 * (0.4 + 0.6 * pw), 0.0, vein) * step(0.02, pw);
  float inner = smoothstep(max(rad, 0.02), 0.0, r);

  // Jagged sheet-lightning rays bursting from the cavity into the surrounding cloud.
  float rays = pow(0.5 + 0.5 * sin(ang * 7.0 + crag * 9.0 + ph * 2.3), 3.0)
    + 0.6 * pow(0.5 + 0.5 * sin(ang * 11.0 - uv.x * 6.0 + ph * 1.3 + crag * 5.0), 4.0);
  float rayMask = smoothstep(rad * 0.5, rad * 0.9, r) * (1.0 - smoothstep(rad * 1.1, rad * (1.7 + 0.5 * flare), r));
  float sheet = clamp(rays * rayMask * flare * pw, 0.0, 1.3) * step(0.03, pw);
  float cavityOut = cavity - 0.05 * flare * pw * rays * smoothstep(rad * 0.4, rad, r);
  float sheetCol = sheet * (1.0 - 0.65 * flatMode);

  vec3 col = mix(c2, c1, clamp(inner * 1.1 + sheetCol * 0.7, 0.0, 1.0));
  col = mix(col, c0, clamp(core * 0.95 + inner * inner * 0.35 + sheetCol * 0.45, 0.0, 1.0));
  col = mix(c1, col, clamp(0.4 + 0.6 * pw, 0.0, 1.0));

  float flatA = max(fill(cavityOut + (0.07 + 0.05 * jag) * pw * flatMode),
    fill(vein - lineW * (1.0 + 0.4 * flatMode))) * step(0.02, pw);
  float softA = max(fill(cavityOut) * 0.56, halo(max(cavityOut, 0.0), 0.32) * 0.6) * clamp(pw * 1.15, 0.0, 1.0);
  softA = max(softA, sheet * 0.55);
  float a = mix(flatA, softA, step(0.2, EDGE)) * step(0.008, pw);
  float bound = (1.0 - smoothstep(0.72, 0.92, abs(uv.x))) * (1.0 - smoothstep(0.68, 0.92, abs(uv.y)));
  return vec4(col, clamp(a, 0.0, 1.0) * bound);
}`,
});

/** A forked lightning bolt running inside the cloud, flickering on a drum hit. */
export const drumCloudBolt = defineShape({
  name: 'drum-cloud-bolt',
  about:
    'A forked in-cloud lightning bolt in c0 hot core, c1 corona and c2 fading branches. Drive power 0..1 ' +
    'for one drum hit; jag, reach, tilt and width shape the strike.',
  params: {
    /** Instantaneous hit strength 0..1. 0 draws nothing. */
    power: 0,
    /** Zigzag cragginess of the channel and forks, 0..1. */
    jag: 0.6,
    /** Horizontal reach of the bolt across its quad, 0.2..1. */
    reach: 0.86,
    /** Slope of the channel across the quad, -0.4..0.4. */
    tilt: 0.08,
    /** Half-width of the main channel, 0.05..0.18. */
    width: 0.11,
    /** Per-look phase offset 0..1. */
    phase: 0,
  },
  thin: '',
  glsl: `float boltY(float x, float ph, float jag, float sd) {
  return 0.1 * jag * sin(x * 7.5 + ph + sd * 2.1)
    + 0.065 * jag * sin(x * 16.0 + 1.7 + ph * 1.9)
    + 0.03 * jag * sin(x * 31.0 + ph * 2.7 + sd);
}
vec4 shape(vec2 uv) {
  float pw = clamp(p_power, 0.0, 1.0);
  float jag = clamp(p_jag, 0.0, 1.0);
  float ph = 6.2831853 * p_phase;
  float sd = PLAY * 6.0;
  float span = clamp(p_reach, 0.2, 1.0) * 0.9;
  float x = uv.x;
  float t = clamp((x + span) / (2.0 * span), 0.0, 1.0);
  float y0 = boltY(x, ph, jag, sd) + p_tilt * x * 0.35;
  float taper = pow(max(sin(3.14159265 * t), 0.0), 0.55);
  float w = p_width * taper * pw;
  float dMain = abs(uv.y - y0) - w;

  // Two forks leaving the main channel.
  float xa = -span * 0.3;
  float ya = boltY(xa, ph, jag, sd) + p_tilt * xa * 0.35;
  float fa = span * 0.44;
  float yA = ya - (0.36 + 0.08 * sd) * (x - xa) + 0.045 * jag * sin((x - xa) * 24.0 + ph * 3.1);
  float dForkA = abs(uv.y - yA) - w * 0.62;
  float maskA = step(0.0, x - xa) * step(x - xa, fa * 0.95);
  float xb = span * 0.14;
  float yb = boltY(xb, ph, jag, sd) + p_tilt * xb * 0.35;
  float fb = span * 0.36;
  float yB = yb + 0.3 * (x - xb) + 0.04 * jag * sin((x - xb) * 27.0 - ph * 2.3 + 1.0);
  float dForkB = abs(uv.y - yB) - w * 0.55;
  float maskB = step(0.0, x - xb) * step(x - xb, fb * 0.95);

  float inside = step(abs(x), span);
  float a = fill(dMain) * inside;
  a = max(a, fill(dForkA) * maskA);
  a = max(a, fill(dForkB) * maskB);

  float coreT = 1.0 - smoothstep(0.0, w * 1.1 + 0.002, max(abs(uv.y - y0) - w * 0.35, 0.0));
  vec3 col = mix(c2, c1, clamp(0.55 + 0.45 * coreT, 0.0, 1.0));
  col = mix(col, c0, clamp(coreT * 0.9, 0.0, 1.0));
  col = mix(c2, col, clamp(0.35 + 0.65 * pw, 0.0, 1.0));

  float glowA = halo(max(dMain, 0.0), 0.24) * 0.55 * inside;
  glowA = max(glowA, halo(max(dForkA, 0.0), 0.13) * 0.4 * maskA);
  glowA = max(glowA, halo(max(dForkB, 0.0), 0.12) * 0.35 * maskB);
  float aSoft = max(a, glowA * (0.25 + 0.75 * pw));
  float edge = 1.0 - smoothstep(0.0, 0.08, abs(x) - span);
  float useA = mix(a, aSoft, step(0.2, EDGE)) * step(0.03, pw) * edge;
  return vec4(col, clamp(useA, 0.0, 1.0));
}`,
});

/** Ground contact mark of the storm: a lit pool and expanding drum ripples on the floor. */
export const drumGroundPulse = defineShape({
  name: 'drum-ground-pulse',
  about:
    'A lit pool of storm light on the floor with expanding drum ripples in c0, c1 and c2. Drive power 0..1 ' +
    'for one hit; the pool brightens and the ring pair rolls outward and fades as the hit decays.',
  params: {
    /** Instantaneous hit strength 0..1. 0 draws nothing. */
    power: 0,
    /** Outer radius of the lit pool as a share of the quad, 0.3..0.98. */
    spread: 0.82,
    /** Strength of the expanding drum rings, 0..1. */
    rings: 0.9,
    /** Strength of the lit floor pool beneath the rings, 0..1. */
    pool: 1,
    /** Half-width of each ring band, 0.04..0.1. */
    width: 0.065,
    /** Per-look phase offset 0..1. */
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float pw = clamp(p_power, 0.0, 1.0);
  float ph = 6.2831853 * p_phase;
  float spread = clamp(p_spread, 0.3, 0.98);
  float rings = clamp(p_rings, 0.0, 1.0);
  float w = clamp(p_width, 0.02, 0.16);
  float pool = clamp(p_pool, 0.0, 1.0);
  float wob = 1.0 + 0.045 * sin(atan(uv.y, uv.x) * 5.0 + ph);
  float edge = spread * wob;

  // Expanding drum rings: radius grows from the strike outward as the hit decays.
  float outR = edge * (0.18 + 0.82 * (1.0 - pw));
  float ringW = w * (0.35 + 0.65 * pw);
  float ringD = min(abs(r - outR * 0.96) - ringW, abs(r - outR * 0.58) - ringW * 0.78);
  float ring = fill(ringD) * rings * step(0.05, pw);

  // Lit pool on the floor, hot at the centre where the strike lands. In flat themes it is a drum-skin ring
  // around the ripple marks so it never reads as a solid button.
  float poolD = r - edge;
  float poolMask = mix(max(poolD, edge * 0.58 - r), poolD, step(0.2, EDGE));
  float core = 1.0 - smoothstep(0.0, 0.32 * edge + 0.02, r);
  vec3 col = mix(c0, c2, clamp(core * 0.32 + pw * 0.1, 0.0, 1.0));
  col = mix(col, c1, clamp(ring * 0.9, 0.0, 1.0));

  float flatA = max(fill(poolMask) * pool * step(0.02, pw), ring);
  float softPool = fill(poolD) * (0.13 + 0.2 * pw) * pool;
  float softRing = max(ring, halo(max(ringD, 0.0), 0.08) * 0.34 * rings * pw);
  float a = mix(flatA, max(max(softPool, softRing * 0.95), fill(poolD) * 0.1 * pool), step(0.2, EDGE));
  a *= step(0.008, pw) * (1.0 - smoothstep(0.9, 0.99, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
