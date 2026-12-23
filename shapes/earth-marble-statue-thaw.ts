// Shapes for earth.marble-statue-thaw: a classical veined marble/gypsum bust resting on a sculptor's
// workbench plinth, plus a lifted chalk dust veil hanging in a diagonal studio lamp beam before settling.
import { defineShape } from '../core/define.ts';

const MARBLE_GLSL = `
float marbleSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}
float marbleRBoxSd(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float marbleEllSd(vec2 p, vec2 r) {
  vec2 e = max(r, vec2(1e-4));
  float k0 = length(p / e);
  float k1 = length(p / (e * e));
  return k0 > 1e-3 ? k0 * (k0 - 1.0) / max(k1, 1e-4) : -min(e.x, e.y);
}
float marbleSegSd(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 marbleOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * Carved classical marble/gypsum bust (balanced classical shoulders, serene three-quarter head profile
 * facing left, draped left chest, and broad exposed right shoulder) resting on a stepped plinth and workbench.
 * Veins soften and a warm lamp-lit thaw blush awakens along the exposed right shoulder as the rasp passes.
 * c0: shaded veined stone & pedestal (secondary), c1: lit carved gypsum surface (primary), c2: warm thaw blush & lamp rim (accent).
 */
export const marbleStatueShoulder = defineShape({
  name: 'marble-statue-shoulder',
  about: 'A classical carved marble bust with exposed gypsum shoulder resting on a sculptor workbench plinth.',
  params: {
    /** Progress of the rasp stroke & marble warming across the shoulder (0..1). */
    thaw: 0.5,
    /** Strength of the carved marble veins (0.2..1.8). */
    veins: 1,
    /** Warmth of the studio lamp blush on the stone (0.25..2.0). */
    lamp: 1,
    /** Per-play seed offset for organic marble veining. */
    phase: 0,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${MARBLE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));

  // Sculptor's workbench ledge & stepped classical pedestal base centered beneath the bust at x = -0.10.
  float dBench = marbleRBoxSd(uv - vec2(0.04, -0.66), vec2(0.74, 0.055), 0.02);
  float dPlinth = marbleRBoxSd(uv - vec2(-0.10, -0.545), vec2(0.32, 0.06), 0.02);
  float dSocle = marbleRBoxSd(uv - vec2(-0.10, -0.455), vec2(0.20, 0.045), 0.02);
  float dBase = min(dBench, min(dPlinth, dSocle));

  // Balanced classical Roman bust chest & twin sculpted shoulders tapering smoothly into the socle.
  float dTorso = marbleEllSd(uv - vec2(-0.10, -0.22), vec2(0.42, 0.22));
  // Architectural classical bust bevel tapering cleanly down toward the pedestal stem.
  float lowerCut = -(uv.y + 0.42 - 0.30 * max(0.0, abs(uv.x + 0.10) - 0.14));
  dTorso = max(dTorso, lowerCut);
  // Subtle sculpted deltoid caps on both shoulders so the silhouette reads proudly symmetrical.
  float dLeftSh = marbleEllSd(uv - vec2(-0.36, -0.16), vec2(0.16, 0.125));
  float dRightSh = marbleEllSd(uv - vec2(0.18, -0.15), vec2(0.18, 0.135));
  float dChest = marbleSmin(dTorso, min(dLeftSh, dRightSh), 0.08);

  // Classical neck & noble three-quarter head profile centered gracefully above the shoulders.
  float dNeck = marbleSegSd(uv, vec2(-0.10, -0.07), vec2(-0.12, 0.12)) - 0.095;
  float dCranium = marbleEllSd(uv - vec2(-0.11, 0.31), vec2(0.155, 0.195));
  float dHair = marbleEllSd(uv - vec2(-0.04, 0.34), vec2(0.135, 0.155));
  float dJaw = marbleEllSd(uv - vec2(-0.17, 0.19), vec2(0.105, 0.095));
  float dProfile = marbleSegSd(uv, vec2(-0.27, 0.25), vec2(-0.23, 0.35)) - 0.032;
  float dHead = marbleSmin(marbleSmin(marbleSmin(dCranium, dHair, 0.07), dJaw, 0.07), dProfile, 0.045);
  float dBust = marbleSmin(dChest, marbleSmin(dNeck, dHead, 0.055), 0.075);
  float dAll = min(dBust, dBase);

  float inside = fill(dAll);
  if (inside <= 0.001 && S > 0.5) return vec4(0.0);

  // Diagonal Carrara marble veins across the stone that gently soften as p_thaw warms the shoulder.
  float n = fbm(uv * 3.6 + vec2(p_phase * 5.3, p_phase * 2.9));
  float veinWave = abs(sin((uv.x * 5.6 + uv.y * 4.2 + n * 2.5) * 3.14159));
  float veinLine = (1.0 - smoothstep(0.02, 0.16, veinWave)) * clamp(p_veins, 0.15, 1.8) * (1.0 - 0.48 * clamp(p_thaw, 0.0, 1.0));

  // Carved collarbone & classical toga drapery sash across the left chest for sculptural depth.
  float dCollar = marbleSegSd(uv, vec2(-0.20, -0.10), vec2(0.16, -0.09));
  float collarCrease = (1.0 - smoothstep(0.006, 0.035, dCollar)) * fill(dBust);
  float dDrape = marbleSegSd(uv, vec2(-0.42, -0.16), vec2(-0.04, -0.36));
  float drapeFold = (1.0 - smoothstep(0.008, 0.045, dDrape)) * fill(dBust);

  // Studio directional lighting from upper-right across the exposed right shoulder and face.
  float lightDot = clamp(0.45 + 0.62 * (uv.x + 0.08) + 0.42 * uv.y, 0.0, 1.0);
  // Warm thawing blush awakening along the rasped right shoulder arch & catching the workbench ledge.
  float shoulderZone = (1.0 - smoothstep(0.04, 0.36, length((uv - vec2(0.16, -0.11)) * vec2(0.9, 1.25))));
  float warmBlush = shoulderZone * clamp(p_thaw, 0.0, 1.0) * clamp(0.42 + 0.45 * p_lamp, 0.25, 1.25);
  float isBench = fillw(dBench, 0.05);
  float isPlinth = fillw(min(dPlinth, dSocle), 0.05);
  float benchRim = isBench * smoothstep(-0.65, -0.60, uv.y) * smoothstep(-0.18, 0.55, uv.x);

  // Soft-theme sculpted marble shading.
  vec3 stoneRgb = mix(c0, c1, 0.22 + 0.74 * lightDot);
  stoneRgb = mix(stoneRgb, c0 * 0.68, clamp(veinLine * 0.8 + collarCrease * 0.45 + drapeFold * 0.55, 0.0, 0.88));
  stoneRgb = mix(stoneRgb, c2, clamp(warmBlush * 0.82 + benchRim * 0.65, 0.0, 0.9));
  stoneRgb = mix(stoneRgb, mix(c0, c2, 0.28), isPlinth * 0.82);
  stoneRgb = mix(stoneRgb, mix(c0, c2, 0.42), isBench * 0.72);

  // Crisp subtle upper-right rim glow along the bust and workbench in soft themes.
  float rimHalo = (1.0 - S) * EDGE * 0.34 * halo(max(dAll, 0.0), 0.085) * (0.55 + 0.45 * p_thaw) * edgeFade;
  vec4 softCol = vec4(mix(c1, c2, 0.48), rimHalo);
  softCol = marbleOver(vec4(stoneRgb, inside * 0.98), softCol);

  // Flat-theme crisp cel-shaded classical bust: shadow plane (c0), lit gypsum plane (c1), warm thaw shoulder & bench accent (c2).
  vec3 flatRgb = mix(c0, c1, step(0.42, lightDot));
  float flatCarve = max(step(0.35, veinLine), max(step(0.45, collarCrease), step(0.42, drapeFold)));
  flatRgb = mix(flatRgb, c0, flatCarve * 0.9);
  flatRgb = mix(flatRgb, c2, max(step(0.30, warmBlush), max(isPlinth * step(uv.y, -0.52), isBench * step(-0.635, uv.y))));
  vec4 flatCol = vec4(inked(flatRgb, dAll), inside);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Diagonal studio lamp light shaft and airy billowy veil of lifted fine gypsum chalk dust
 * that rises off the right shoulder, hangs poised in the lamp beam, and settles slowly onto the workbench.
 * c0: lifted chalk dust veil (primary), c1: bright sunlit veil highlights (core), c2: warm studio lamp beam (accent).
 */
export const marbleDustVeil = defineShape({
  name: 'marble-dust-veil',
  about: 'A suspended veil of lifted gypsum dust hanging inside a diagonal studio lamp beam.',
  params: {
    /** Vertical lift / settle offset of the floating dust veil (-0.38..+0.34). */
    lift: 0.15,
    /** Horizontal drift offset along the studio draught (-0.15..+0.36). */
    drift: 0.1,
    /** Veil density & cloud prominence (0.3..1.85). */
    density: 1,
    /** Studio lamp shaft brightness (0.25..2.0). */
    lamp: 1,
    /** Per-play seed offset for fbm dust wisps. */
    phase: 0,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  glsl: `${MARBLE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.76, 0.95, max(abs(uv.x), abs(uv.y)));

  // Soft volumetric diagonal studio lamp shaft slanting smoothly from upper-right onto the right shoulder & workbench.
  float beamCoord = (uv.x * 0.72 - uv.y * 0.69) - 0.16;
  float beamWide = (1.0 - smoothstep(0.06, 0.34, abs(beamCoord)));
  float beamRay1 = (1.0 - smoothstep(0.015, 0.10, abs(beamCoord - 0.08)));
  float beamRay2 = (1.0 - smoothstep(0.012, 0.08, abs(beamCoord + 0.09)));
  // Smooth radial taper at upper-right so the lamp shaft never hits the quad border harshly.
  float beamEnd = (1.0 - smoothstep(0.42, 0.98, length(uv - vec2(0.14, -0.02))));
  float beamSpan = smoothstep(-0.66, 0.48, uv.y) * smoothstep(-0.14, 0.34, uv.x) * beamEnd;
  float beamSoft = (beamWide * 0.55 + (beamRay1 + beamRay2) * 0.45) * beamSpan;
  float beamA = beamSoft * clamp(0.20 + 0.24 * p_lamp, 0.1, 0.54) * edgeFade;

  // Sweeping silky gypsum dust veil positioned cleanly off the right shoulder (clear of the bust's head).
  vec2 vp = uv - vec2(0.32 + p_drift, -0.02 + p_lift);
  float wave = sin(vp.x * 5.0 + p_phase * 4.7) * 0.055;
  float wisps = fbm(vp * vec2(2.7, 4.0) + vec2(p_phase * 6.1 - p_drift * 2.2, p_phase * 3.7));
  float dens = clamp(p_density, 0.25, 1.85);

  float dRibbon1 = abs((vp.y - wave) - 0.07 * (vp.x * vp.x)) - (0.085 + 0.048 * dens);
  float span1 = smoothstep(0.42 + 0.07 * dens, 0.08, abs(vp.x));
  float sheet1 = (1.0 - smoothstep(-0.04, 0.12, dRibbon1 + (wisps - 0.5) * 0.16)) * span1;

  vec2 vp2 = vp - vec2(0.07, -0.12);
  float wave2 = cos(vp2.x * 5.6 + p_phase * 3.1) * 0.042;
  float dRibbon2 = abs((vp2.y - wave2)) - (0.058 + 0.032 * dens);
  float span2 = smoothstep(0.35 + 0.06 * dens, 0.07, abs(vp2.x));
  float sheet2 = (1.0 - smoothstep(-0.03, 0.10, dRibbon2 + (wisps - 0.5) * 0.14)) * span2;

  float veilMask = clamp(sheet1 + sheet2 * 0.78, 0.0, 1.0);
  float veilA = veilMask * clamp(0.42 + 0.34 * dens, 0.22, 0.88) * edgeFade;

  // Soft-theme composite: warm diagonal lamp shaft + luminous silky chalk veil catching bright sunlit core streaks.
  vec4 softCol = vec4(c2, beamA);
  vec3 veilRgb = mix(c0, c1, clamp(wisps * 0.72 + beamSoft * 0.55, 0.0, 1.0));
  softCol = marbleOver(vec4(veilRgb, veilA), softCol);

  // Flat-theme crisp stylized volumetric diagonal lamp shaft + billowy organic chalk dust veil cloud (no sticks/bars!).
  float dShaftSeg = marbleSegSd(uv, vec2(0.68, 0.62), vec2(0.24, 0.06));
  // Wider at upper-right lamp source, tapering slightly as it reaches the shoulder; scaled cleanly by p_lamp.
  float shaftW = (0.065 + 0.045 * clamp((uv.y + 0.1) * 1.1, 0.0, 1.0)) * (0.65 + 0.38 * clamp(p_lamp, 0.25, 2.0));
  float flatBeamD = dShaftSeg - max(shaftW, 1.2 * PIXEL);
  float flatBeamA = fill(flatBeamD) * edgeFade;

  // Organic billowy drifting chalk dust veil built from smooth-minned puffs + trailing lower chalk curl.
  float rScale = 0.78 + 0.22 * dens;
  float p1 = marbleEllSd(vp - vec2(-0.10, -0.02 + wave * 0.5), vec2(0.15, 0.095) * rScale);
  float p2 = marbleEllSd(vp - vec2(0.06, 0.04 - wave * 0.4), vec2(0.17, 0.11) * rScale);
  float p3 = marbleEllSd(vp - vec2(0.20, 0.09 + wave * 0.3), vec2(0.125, 0.08) * rScale);
  float mainVeilD = marbleSmin(marbleSmin(p1, p2, 0.08), p3, 0.075);
  float trailPuffD = marbleEllSd(vp - vec2(0.14, -0.14), vec2(0.13, 0.055) * rScale);
  float flatVeilD = min(mainVeilD, trailPuffD);
  float flatVeilA = fill(flatVeilD) * edgeFade;

  // Sunlit core highlight along the upper-right crest of the chalk veil; clean primary chalk body below.
  float crestLit = fill(flatVeilD + max(0.032, 1.0 * PIXEL)) * step(-0.04, vp.y + vp.x * 0.25);
  vec3 flatVeilRgb = mix(c0, c1, crestLit * 0.92);

  // Crisp opaque accent beam shaft behind the crisp inked chalk veil cloud (no alpha fade in flat themes).
  vec4 flatCol = vec4(c2, flatBeamA);
  flatCol = marbleOver(vec4(inked(flatVeilRgb, flatVeilD), flatVeilA), flatCol);

  return mix(softCol, flatCol, S);
}`,
});
