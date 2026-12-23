// Heavy, opaque stone spikes erupting in a line along +x and the jagged ground crack that splits ahead of them.
// Both shapes render solid matte rock (no glow halo or translucency) with faceted bevel shading, comic ink outlines
// in toon themes, and snapped hard edges in pixel themes.
import { defineShape } from '../core/define.ts';

/**
 * A jagged fracture line tearing along +x on the floor (space: 'ground').
 * c0 is the upturned rock lip, c1 its lighter grit edge, c2 the dark crevice interior.
 */
export const groundCrack = defineShape({
  name: 'earth-spikes-ground-crack',
  about: 'A jagged earth fissure splitting along +x on the floor, with upturned rocky lips around a dark crevice.',
  params: {
    /** How far along the line the crack has torn open, 0..1. */
    progress: 1,
    /** How far from the far tip the crack has closed back up, 0..1. */
    recede: 0,
    /** Overall width scale of the fissure, 0..1. */
    open: 1,
    /** Jaggedness amplitude of the fault line. */
    jag: 0.24,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x0 = -0.82;
  float x1 = 0.82;
  float s = (uv.x - x0) / (x1 - x0);
  float head = clamp(p_progress, 0.0, 1.0);
  float tail = clamp(1.0 - p_recede, 0.0, 1.0);
  float endCap = min(head, tail);
  float open = clamp(p_open, 0.0, 1.0);

  // Piecewise jagged fault path seeded per play so repeated casts never look stamped.
  float n1 = vnoise(vec2(s * 7.5 + PLAY * 13.7, 1.9)) - 0.5;
  float n2 = vnoise(vec2(s * 18.0 + PLAY * 5.3, 6.4)) - 0.5;
  float pathY = (n1 * 0.72 + n2 * 0.28) * p_jag * 2.0 * smoothstep(-0.02, 0.08, s) * (1.0 - smoothstep(0.9, 1.02, s));

  // Longitudinal envelope: starts sharp at origin, widest along the active span, tapers to a point at the tip.
  float inStart = smoothstep(-0.02, 0.05, s);
  float inTip = smoothstep(endCap + 0.03, max(endCap - 0.14, 0.0), s);
  float env = inStart * inTip * open;

  // Width grows gently toward the larger end of the spike line.
  float baseW = (0.13 + 0.08 * clamp(s, 0.0, 1.0)) * env;
  float dy = abs(uv.y - pathY);

  // Side fractures branching off the main fault line.
  float b1x = s - 0.32;
  float b1y = (uv.y - pathY) - b1x * 1.45;
  float dB1 = max(abs(b1y) - baseW * 0.45, max(-b1x, b1x - 0.15));
  float b2x = s - 0.66;
  float b2y = (uv.y - pathY) + b2x * 1.35;
  float dB2 = max(abs(b2y) - baseW * 0.5, max(-b2x, b2x - 0.17));

  float dMain = max(dy - baseW, max(x0 - uv.x, uv.x - mix(x0, x1, endCap)));
  float dCrevice = min(dMain, min(dB1, dB2));
  float dLip = dCrevice - baseW * 0.78;

  // Guard against touching the quad border.
  float quadGuard = (1.0 - smoothstep(0.86, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.75, 0.94, abs(uv.y)));
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float visible = step(px * 0.8, baseW);

  float lipA = fillw(dLip, 0.35) * visible * quadGuard;
  float coreA = fillw(dCrevice, 0.25) * visible * quadGuard;

  // Rocky upturned lip (c0/c1) surrounding the deep dark fissure (c2).
  float grit = vnoise(vec2(uv.x * 14.0 + PLAY * 3.0, uv.y * 10.0));
  vec3 lipCol = mix(c0, c1, 0.28 + 0.34 * grit);
  vec3 col = mix(lipCol, c2, clamp(coreA / max(lipA, 0.001), 0.0, 1.0));
  vec3 rgb = inked(col, dLip * 2.2);

  return vec4(rgb, lipA);
}`,
});

/**
 * A row of 3..8 heavy, opaque, faceted stone spikes punching up sequentially along +x,
 * holding, and sinking back into the ground in reverse order.
 * c0 is main stone colour, c1 lighter bevel/highlight stone, c2 deep rock shadow.
 */
export const rockSpikes = defineShape({
  name: 'rock-spikes',
  about: 'A row of heavy, opaque faceted rock spikes erupting in order along +x, holding, and sinking back into the ground in reverse order.',
  params: {
    /** Number of spikes along the line (3..8). */
    count: 5,
    /** Total line length along +x in effect units. */
    len: 3.8,
    /** Height of the final largest spike in effect units. */
    height: 2.2,
    /** Base width multiplier for the rock pillars. */
    thick: 1.1,
    /** Delay in seconds between successive spikes erupting. */
    stagger: 0.05,
    /** Seconds the full line holds before reverse-order sink-back starts. */
    hold: 0.5,
    /** Delay in seconds between successive spikes sinking back (reverse order). */
    sinkStep: 0.048,
    /** Duration in seconds for one spike to sink back into the ground. */
    sinkDur: 0.22,
    /** Quad centre x in effect units. */
    cx: 2.05,
    /** Quad centre y in effect units. */
    cy: 1.14,
    /** Forward lean of the rock spikes along +x. */
    lean: 0.14,
    /** Reduced-motion flag (0 normal snappy slam, 1 gentle rise). */
    calm: 0,
  },
  glsl: `vec4 esOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

// Signed distance to one chiseled, faceted stone monolith in local spike coordinates (sx, sy), clipped at ground gy = 0.
float esMonolith(float sx, float sy, float gy, float h, float baseW, float emerge, float seedA, float seedB) {
  float v = clamp(sy / max(h, 0.01), 0.0, 1.0);
  // Angular stepped rock profile: broad chunky base with sharp fractured shoulder ledges converging cleanly to a bold stone apex.
  float taper = pow(max(1.0 - v, 0.0), 0.72);
  float ledgeL = 1.0 - smoothstep(0.40, 0.47, v) * 0.22 * (0.4 + seedA);
  float ledgeR = 1.0 - smoothstep(0.26, 0.33, v) * 0.20 * (0.4 + seedB);
  float jagL = (vnoise(vec2(v * 4.5 + seedA * 17.0, 1.7)) - 0.5) * 0.24;
  float jagR = (vnoise(vec2(v * 4.5 + seedB * 19.0, 5.1)) - 0.5) * 0.24;
  float wL = -baseW * taper * clamp(ledgeL + jagL, 0.58, 1.24);
  float wR = baseW * taper * clamp(ledgeR + jagR, 0.58, 1.24);

  float dSide = max(wL - sx, sx - wR);
  float dTop = sy - h;
  float dGround = -gy - 0.035 * h * emerge;
  return max(max(dSide, dTop), dGround);
}

vec4 shape(vec2 uv) {
  vec2 pos = uv * SIZE;
  float gx = pos.x + p_cx;
  float gy = pos.y + p_cy;
  float count = clamp(floor(p_count + 0.5), 1.0, 8.0);
  float riseDur = mix(0.10, 0.22, p_calm);
  float tLand = 0.04 + (count - 1.0) * p_stagger + riseDur;
  float tSinkBase = tLand + p_hold;
  float quadGuard = (1.0 - smoothstep(0.91, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.91, 0.98, abs(uv.y)));
  float invScale = 1.0 / max(SIZE.y, 0.15);

  vec4 acc = vec4(c0, 0.0);

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float isOn = step(fi + 0.5, count);
    float frac = count > 1.5 ? fi / (count - 1.0) : 1.0;
    float isLast = step(count - 1.5, fi);

    // Per-spike deterministic variation from PLAY so every cast has distinct craggy rocks.
    float r1 = hash21(vec2(fi + 1.3, floor(PLAY * 97.0)));
    float r2 = hash21(vec2(fi + 7.9, floor(PLAY * 53.0)));
    float r3 = hash21(vec2(fi + 15.1, floor(PLAY * 71.0)));

    // Position along +x: evenly stepped with slight natural rock jitter on interior spikes.
    float jitterX = (r1 - 0.5) * 0.05 * p_len * (1.0 - isLast) * step(0.5, fi);
    float xPos = mix(p_len * 0.10, p_len * 0.94, frac) + jitterX;

    // Height grows along the line, with the final spike clearly the tallest and heaviest monolith.
    float hScale = mix(0.42, 0.74, frac) + isLast * 0.26;
    float h = p_height * hScale;
    float baseW = h * (0.28 + 0.06 * r2) * p_thick;

    // Sequential punch-up (0.05 s apart), hold, and reverse-order sink-back into the ground.
    float tUp0 = 0.04 + fi * p_stagger;
    float uUp = clamp((T - tUp0) / max(riseDur, 0.02), 0.0, 1.0);
    float rise = 1.0 - pow(1.0 - uUp, 3.0);

    float revIdx = (count - 1.0) - fi;
    float tDown0 = tSinkBase + revIdx * p_sinkStep;
    float uDown = clamp((T - tDown0) / max(p_sinkDur, 0.04), 0.0, 1.0);
    float sink = uDown * uDown;
    float emerge = clamp(rise * (1.0 - sink), 0.0, 1.0) * isOn;

    // Shift spike vertically through the ground plane gy = 0 as it rises and sinks back down.
    float sy = gy + (1.0 - emerge) * h;
    float lean = p_lean * (0.55 + 0.85 * frac + (r3 - 0.5) * 0.55);
    float sx = (gx - xPos) - lean * max(sy, 0.0);

    float dRock = esMonolith(sx, sy, gy, h, baseW, emerge, r1 + fi * 0.19, r2 + fi * 0.31);

    // Add a jagged side rock buttress on the larger outer spikes (especially the towering final spike).
    float hasSpur = step(0.55, frac);
    float spurSide = isLast > 0.5 ? -1.0 : 1.0;
    float spurH = h * (0.48 + 0.12 * isLast);
    float spurSy = gy + (1.0 - emerge) * spurH;
    float spurSx = (gx - (xPos + spurSide * baseW * 0.65)) - (lean + spurSide * 0.22) * max(spurSy, 0.0);
    float dSpur = esMonolith(spurSx, spurSy, gy, spurH, baseW * 0.56, emerge, r3 + 0.4, r1 + 0.7);
    dRock = mix(dRock, min(dRock, dSpur), hasSpur);

    float dUv = dRock * invScale;
    float cov = fillw(dUv, 0.12) * step(0.03, emerge) * quadGuard;

    // Faceted matte stone shading: lit left bevel, deep shadowed right flank, chiseled spine, rock strata, ground AO.
    float v = clamp(sy / max(h, 0.01), 0.0, 1.0);
    float ridge = baseW * pow(max(1.0 - v, 0.0), 0.72) * (-0.08 + 0.30 * (vnoise(vec2(v * 3.0 + fi * 4.7, PLAY * 9.0)) - 0.5));
    float litFace = 1.0 - smoothstep(-0.035 * baseW, 0.035 * baseW, sx - ridge);
    float strata = vnoise(vec2(sx * 3.6 + fi * 5.3, sy * 6.2 + PLAY * 13.0));
    float crackLine = smoothstep(0.72, 0.86, vnoise(vec2(sx * 7.0 + fi * 2.1, sy * 8.5 + PLAY * 5.0)));
    float groundAo = 0.66 + 0.34 * smoothstep(0.0, h * 0.30, gy);

    // Opaque heavy stone tones from c0 (body), c1 (lit bevel), and c2 (deep shadow & surface crevices).
    vec3 litCol = mix(c0, c1, 0.38 + 0.40 * v);
    vec3 darkCol = mix(c2 * 0.72, c0 * 0.78, 0.18);
    vec3 faceCol = mix(darkCol, litCol, litFace);
    float spine = exp(-abs(sx - ridge) / max(baseW * 0.14, 0.02)) * (0.30 + 0.24 * v);
    faceCol = mix(faceCol, c1, clamp(spine * 0.85, 0.0, 0.68));
    faceCol = mix(faceCol, c2 * 0.52, crackLine * 0.28);
    faceCol *= (0.86 + 0.24 * strata) * groundAo;

    // Crisp comic ink outline on toon themes, scaled so narrow tips stay coloured.
    float inkScale = max(1.8, 0.09 / max(baseW * invScale, 0.015));
    vec3 col = inked(faceCol, dUv * inkScale);

    acc = esOver(vec4(col, cov), acc);
  }

  return acc;
}`,
});
