// Shapes for fire.lantern-hall-night-practice: timber dojo ceiling rafters with hanging lantern cords, a row of
// ribbed paper lanterns igniting one after another from the entrance end to the far wall and settling at unique
// warm brightnesses, and glowing floor pools opening beneath each lit lamp.
//
// All colours come strictly from c0, c1, c2 and inked(). Loops are strictly 7 steps (<= 8) with no break or
// continue statements, 100% WGSL-portable.
import { defineShape } from '../core/define.ts';

/** Timber ceiling rafter beam, carved corbel brackets, brass hooks, and vertical lantern hanging cords. */
export const hallRafters = defineShape({
  name: 'hall-rafters',
  about: 'Horizontal timber hall rafter beam, carved end corbels, brass hooks and hanging cords lit from below as lanterns ignite: c0 timber beam, c1 warm underside bounce light, c2 brass hooks and joinery.',
  params: {
    /** Number of hanging lanterns along the beam (3..7). Rounded. */
    count: 5,
    /** Horizontal span multiplier (0.65..1.45). */
    rowWidth: 1,
    /** Hanging cord drop length multiplier (0.55..1.5). */
    hangDrop: 1,
    /** Delay factor between lantern ignitions (0.35..1.75). */
    igniteGap: 1,
    /** Per-play seed offset for wood grain. */
    phase: 0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
float hrBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 hrOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float N = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float rw = clamp(p_rowWidth, 0.65, 1.45);
  float hd = clamp(p_hangDrop, 0.55, 1.5);

  float W = 1.38 * rw;
  float H = 1.06;
  vec2 p = uv * vec2(W, H);

  // Horizontal heavy timber ceiling rafter at y = +0.62.
  float dBeam = hrBox(p - vec2(0.0, 0.62), vec2(W * 0.94, 0.105), 0.028);
  // Carved timber corbel brackets at left (entrance) and right (far wall) ends.
  float dCorbelL = hrBox(p - vec2(-W * 0.84, 0.48), vec2(0.085, 0.12), 0.022);
  float dCorbelR = hrBox(p - vec2(W * 0.84, 0.48), vec2(0.085, 0.12), 0.022);
  float dTimber = min(dBeam, min(dCorbelL, dCorbelR));

  // Brass hanging hooks, iron joinery straps, and taut cords down to each lantern cap.
  float span = 1.96 * rw;
  float cordLen = 0.24 * hd;
  float dCords = 10.0;
  float dBrass = min(
    hrBox(p - vec2(-W * 0.84, 0.62), vec2(0.045, 0.118), 0.014),
    hrBox(p - vec2(W * 0.84, 0.62), vec2(0.045, 0.118), 0.014)
  );
  float litGlow = 0.0;

  for (int i = 0; i < 7; i++) {
    float idx = float(i);
    float onLamp = step(idx + 0.5, N);
    float frac = (idx + 0.5) / N;
    float lx = (frac - 0.5) * span;
    float cordMidY = 0.52 - cordLen * 0.5;
    float dCord = hrBox(p - vec2(lx, cordMidY), vec2(0.016, cordLen * 0.52), 0.008) + (1.0 - onLamp) * 5.0;
    float dHook = (length(p - vec2(lx, 0.52)) - 0.042) + (1.0 - onLamp) * 5.0;
    dCords = min(dCords, dCord);
    dBrass = min(dBrass, dHook);

    // Warm upward light reflecting onto the timber beam underside once lantern i has ignited.
    float tIgn = 0.08 + (idx / max(N - 1.0, 1.0)) * 0.34 * p_igniteGap;
    float lit = smoothstep(tIgn, tIgn + 0.10, U) * onLamp;
    litGlow = max(litGlow, lit * (1.0 - smoothstep(0.0, 0.48, abs(p.x - lx))));
  }

  float dTimberN = dTimber / H;
  float timberA = fillw(dTimberN, 0.25);
  float grain = vnoise(vec2(p.x * 3.5 + p_phase * 6.0, p.y * 18.0 + p_phase * 4.0));
  float underBounce = (1.0 - smoothstep(0.50, 0.68, p.y)) * litGlow;
  vec3 woodCol = mix(c0, c1, clamp(0.14 * mix(grain, step(0.55, grain), S) + underBounce * 0.52, 0.0, 0.72));

  vec4 col = vec4(inked(c2, dCords / H), fillw(dCords / H, 0.28));
  col = hrOver(vec4(inked(woodCol, dTimberN), timberA), col);
  col = hrOver(vec4(inked(mix(c2, c1, underBounce * 0.35), dBrass / H), fillw(dBrass / H, 0.26)), col);
  return col;
}`,
});

/** Row of ribbed paper lanterns igniting sequentially left-to-right into soft warm blooms with unique brightnesses. */
export const hallLanterns = defineShape({
  name: 'hall-lanterns',
  about: 'Row of ribbed paper lanterns catching light one by one from left to right and settling at individual warm brightnesses: c0 glowing paper globe, c1 hot flame core, c2 warm outer tint, caps and tassels.',
  params: {
    /** Number of hanging paper lanterns (3..7). Rounded. */
    count: 5,
    /** Horizontal span multiplier (0.65..1.45). */
    rowWidth: 1,
    /** Hanging cord drop length multiplier (0.55..1.5). */
    hangDrop: 1,
    /** Delay between lantern ignitions (0.35..1.75). */
    igniteGap: 1,
    /** Richness of the warm accent tint across globes and tassels (0.25..1.85). */
    warmTint: 1,
    /** Size and reach of each lantern's warm bloom halo (0.45..1.75). */
    bloom: 1,
    /** Per-play seed offset giving each lantern its own settled brightness and sway phase. */
    phase: 0,
    /** 1 when calm (reduced motion), 0 normal. */
    calm: 0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
float hlBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 hlOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float C = clamp(p_calm, 0.0, 1.0);
  float N = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float rw = clamp(p_rowWidth, 0.65, 1.45);
  float hd = clamp(p_hangDrop, 0.55, 1.5);
  float wt = clamp(p_warmTint, 0.25, 1.85);
  float bl = clamp(p_bloom, 0.45, 1.75);

  float W = 1.38 * rw;
  float H = 1.06;
  vec2 p = uv * vec2(W, H);

  float span = 1.96 * rw;
  float stepX = span / N;
  // Cap globe width cleanly against stepX so lanterns never collide even at count=7 & rowWidth=min.
  float globeRX = min(0.172 * (0.84 + 0.16 * bl), stepX * 0.39);
  float globeRY = 0.232 * (0.86 + 0.14 * bl);
  float baseY = 0.52 - 0.24 * hd - globeRY;

  vec4 col = vec4(0.0);

  for (int i = 0; i < 7; i++) {
    float idx = float(i);
    float onLamp = step(idx + 0.5, N);
    float frac = (idx + 0.5) / N;
    float lx = (frac - 0.5) * span;

    // Subtle organic sway per lantern (zero in calm/reduced motion).
    float sway = (1.0 - C) * 0.018 * sin(U * 6.2831853 + idx * 1.4 + p_phase * 6.2831853);
    vec2 center = vec2(lx + sway, baseY);
    vec2 q = p - center;

    // Sequential ignition from entrance (idx = 0) to far wall (idx = N - 1).
    float tIgn = 0.08 + (idx / max(N - 1.0, 1.0)) * 0.34 * p_igniteGap;
    float dt = U - tIgn;
    float lit = smoothstep(0.0, 0.09, dt) * onLamp;
    // Brief bright ignition bloom flare that settles into each lantern's own individual steady brightness.
    float flare = (1.0 - C) * smoothstep(0.0, 0.04, dt) * exp(-max(dt - 0.04, 0.0) * 9.5) * onLamp;
    float ownBright = 0.72 + 0.28 * hash21(vec2(idx * 1.7 + 0.3, floor(p_phase * 67.0)));
    float lum = lit * (ownBright + 0.45 * flare);

    // Oval ribbed rice-paper lantern globe SDF.
    float dGlobe = (length(q / vec2(globeRX, globeRY)) - 1.0) * min(globeRX, globeRY);
    float dGlobeN = dGlobe / H;
    float globeA = fillw(dGlobeN, 0.22) * onLamp;

    // Horizontal bamboo lantern ribs curving subtly across the paper oval.
    float ribCurve = q.y + 0.025 * (1.0 - (q.x * q.x) / max(globeRX * globeRX, 0.01));
    float ribBand = 1.0 - smoothstep(0.0, 0.14, abs(fract(ribCurve / max(globeRY * 0.46, 0.04)) - 0.5));

    // Top and bottom lacquer caps + hanging silk tassel beneath the lantern (richly scaled by warmTint).
    float capW = globeRX * 0.68;
    float capH = 0.032 + 0.012 * wt;
    float dCapTop = hlBox(q - vec2(0.0, globeRY * 0.96), vec2(capW, capH), 0.012);
    float dCapBot = hlBox(q - vec2(0.0, -globeRY * 0.96), vec2(capW, capH), 0.012);
    float dTassel = hlBox(q - vec2(sway * 0.6, -globeRY - 0.095), vec2(0.028 * (0.72 + 0.35 * wt), 0.088), 0.014);
    float dCaps = min(min(dCapTop, dCapBot), dTassel);
    float capsA = fillw(dCaps / H, 0.25) * onLamp;

    // Pure luminous paper glow: lit body stays pure vivid c0 (no yellow+blue RGB mud in flat themes!)
    // warming cleanly to hot c1 at the inner flame core, while c2 accents the rim bloom, caps & tassels.
    float radialCore = 1.0 - smoothstep(0.0, 0.85, length(q / vec2(globeRX * 0.72, globeRY * 0.68)));
    vec3 warmBody = mix(c0, c2, (1.0 - S) * clamp(0.14 * wt * (1.0 - radialCore), 0.0, 0.35));
    // Unlit lanterns sit as a calm muted shade of c0 (pure hue preserved on recolour!).
    vec3 unlitBody = c0 * 0.38;
    vec3 paperCol = mix(unlitBody, warmBody, lit);
    paperCol = mix(paperCol, c1, clamp(radialCore * (0.58 * ownBright + 0.45 * flare) * lit, 0.0, 0.94));
    // Subtle dark-warm bamboo rib lines across the paper.
    paperCol = mix(paperCol, c0 * 0.58, ribBand * 0.34 * (0.45 + 0.55 * lit));

    // Soft warm bloom halo expanding cleanly around each lit lantern (soft themes only).
    float bloomR = (0.16 + 0.22 * bl) * (0.75 + 0.25 * ownBright + 0.35 * flare);
    float bloomA = (1.0 - S) * EDGE * (0.36 + 0.32 * bl) * lum * halo(max(dGlobeN, 0.0), bloomR) * onLamp;
    col = hlOver(vec4(mix(c0, c2, clamp(0.35 * wt, 0.0, 0.75)), bloomA), col);

    // Flat themes: crisp solid outer bloom ring in c2 (accent) around each ignited lantern!
    float ringW = 0.018 + 0.020 * bl;
    float ringOff = (0.036 + 0.024 * flare) * bl;
    float dBloomRing = abs(dGlobe - ringOff) - ringW * 0.5;
    float ringA = S * lit * step(0.55, bl) * fillw(dBloomRing / H, 0.25) * onLamp;
    col = hlOver(vec4(mix(c2, c1, 0.35), ringA), col);

    // Crisp ribbed paper globe and lacquer caps + silk tassel on top.
    col = hlOver(vec4(inked(paperCol, dGlobeN), globeA), col);
    col = hlOver(vec4(inked(mix(c2, c1, 0.20 * lit), dCaps / H), capsA), col);
  }
  return col;
}`,
});

/** Warm elliptical pools of lamplight opening one by one along the polished hall floor under each lit lantern. */
export const hallFloorPools = defineShape({
  name: 'hall-floor-pools',
  about: 'Warm elliptical pools of lamplight opening along the practice hall floor beneath each ignited lantern: c0 warm pool body, c1 bright pool centre, c2 far edge tint.',
  params: {
    /** Number of lanterns casting floor pools (3..7). Rounded. */
    count: 5,
    /** Horizontal span multiplier (0.65..1.45). */
    rowWidth: 1,
    /** Delay between ignitions (0.35..1.75). */
    igniteGap: 1,
    /** Warmth intensity multiplier (0.25..1.85). */
    warmTint: 1,
    /** Pool radius multiplier (0.45..1.75). */
    bloom: 1,
    /** Per-play seed offset matching lanterns. */
    phase: 0,
    /** 1 for flat themes (crisp solid oval floor light patches, zero translucent ghost), 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 fpOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float N = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float rw = clamp(p_rowWidth, 0.65, 1.45);
  float wt = clamp(p_warmTint, 0.25, 1.85);
  float bl = clamp(p_bloom, 0.45, 1.75);

  float W = 1.48 * rw;
  float H = 0.26;
  vec2 p = uv * vec2(W, H);

  float span = 1.96 * rw;
  float poolRX = min(0.28 * (0.68 + 0.32 * bl), (span / N) * 0.62);
  float poolRY = 0.14 * (0.72 + 0.28 * bl);
  vec4 col = vec4(0.0);

  for (int i = 0; i < 7; i++) {
    float idx = float(i);
    float onLamp = step(idx + 0.5, N);
    float frac = (idx + 0.5) / N;
    float lx = (frac - 0.5) * span;

    float tIgn = 0.08 + (idx / max(N - 1.0, 1.0)) * 0.34 * p_igniteGap;
    float lit = smoothstep(tIgn, tIgn + 0.12, U) * onLamp;
    float ownBright = 0.72 + 0.28 * hash21(vec2(idx * 1.7 + 0.3, floor(p_phase * 67.0)));

    float rGrow = max(0.02, lit);
    vec2 q = p - vec2(lx, 0.0);
    float rEll = length(q / vec2(poolRX * rGrow, poolRY * rGrow));

    // Soft themes: warm smooth elliptical floor light pool.
    float softA = (1.0 - smoothstep(0.15, 1.0, rEll)) * (0.34 + 0.20 * wt) * ownBright * lit;
    // Flat themes: crisp solid comic/pixel oval floor pool patch with bright centre.
    float dEll = (rEll - 0.82) * poolRY * rGrow;
    float flatA = fillw(dEll / H, 0.25) * step(0.12, lit);

    float a = mix(softA, flatA, S);
    vec3 poolCol = mix(c0, c2, smoothstep(0.25, 0.9, rEll) * 0.45);
    poolCol = mix(poolCol, c1, (1.0 - smoothstep(0.0, 0.48, rEll)) * (0.48 + 0.25 * ownBright));
    col = fpOver(vec4(inked(poolCol, mix(1.0, dEll / H, S)), clamp(a, 0.0, 1.0)), col);
  }
  return col;
}`,
});
