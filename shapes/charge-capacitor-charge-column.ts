// Custom shapes for charge.capacitor-charge-column: upright laboratory glass capacitor tube
// with electrode end-caps, graduated tick scale and glowing base liquid pool, plus the hero falling bead.
// All colours derive strictly from c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * Narrow upright glass capacitor column with top/bottom electrode end-caps, graduated tick marks,
 * specular glass edge, and a spreading glowing liquid pool with a curved meniscus at the base.
 * c0: glowing dielectric liquid pool & meniscus (primary), c1: electrode end-caps & shaded base (secondary),
 * c2: glass specular highlight, graduated tick scale & energized rim (accent).
 */
export const capacitorColumn = defineShape({
  name: 'capacitor-glass-column',
  about: 'An upright glass capacitor tube with electrode end-caps, graduated scale ticks and a glowing base pool.',
  params: {
    fill: 0.32,
    spread: 1,
    glow: 1,
    ticks: 8,
    ripple: 0,
    seed: 0.2,
  },
  glsl: `float sdRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Narrow upright cylinder geometry inside uv (-1..1).
  float tubeW = 0.54;
  float tubeH = 0.78;
  float capW = 0.64;
  float capH = 0.09;

  float dTube = sdRBox(uv, vec2(tubeW, tubeH), 0.06);
  float dInner = sdRBox(uv, vec2(tubeW - 0.075, tubeH - 0.055), 0.04);
  float dCapTop = sdRBox(uv - vec2(0.0, tubeH + capH * 0.45), vec2(capW, capH), 0.035);
  float dCapBot = sdRBox(uv - vec2(0.0, -(tubeH + capH * 0.45)), vec2(capW, capH), 0.035);
  float dNozzle = sdRBox(uv - vec2(0.0, tubeH - 0.06), vec2(0.11, 0.07), 0.025);
  float dCaps = min(min(dCapTop, dCapBot), dNozzle);
  float dAll = min(dTube, dCaps);

  float fillAmt = clamp(p_fill, 0.0, 0.75);
  float spreadAmt = clamp(p_spread, 0.0, 1.0);
  float glowAmt = clamp(p_glow, 0.2, 2.2);
  float N = max(floor(p_ticks + 0.5), 4.0);

  // Normalized height inside the clear glass cavity (0 at floor, 1 at ceiling).
  float cavityBot = -(tubeH - 0.055);
  float cavityTop = (tubeH - 0.055);
  float yn = clamp((uv.y - cavityBot) / max(cavityTop - cavityBot, 0.01), 0.0, 1.0);

  // Spreading pool across the base of the glass column after the falling drop hits.
  float poolHalfW = mix(0.12, tubeW - 0.05, spreadAmt);
  float wave = 0.018 * p_ripple * cos(uv.x * 16.0 - p_ripple * 8.0);
  // Subtle concave capillary meniscus curving up slightly at the glass walls.
  float edgeUp = 0.028 * pow(clamp(abs(uv.x) / max(poolHalfW, 0.05), 0.0, 1.0), 2.0);
  float surfaceY = fillAmt + edgeUp + wave;
  float inPoolY = 1.0 - smoothstep(surfaceY - 0.022, surfaceY + 0.018, yn);
  float inPoolX = 1.0 - smoothstep(poolHalfW - 0.05, poolHalfW + 0.03, abs(uv.x));
  float poolMask = inPoolY * inPoolX * step(0.01, fillAmt);
  // Bright meniscus line hugging the top of the liquid pool.
  float meniscus = exp(-pow(abs((yn - surfaceY) / 0.03), 2.0)) * inPoolX * step(0.01, fillAmt);

  // Graduated horizontal charge tick marks etched along the right glass wall.
  float tickStep = fract(yn * N);
  float tickIdx = floor(yn * N);
  float isMajor = step(0.5, 1.0 - step(0.5, mod(tickIdx, 2.0)));
  float tickX0 = tubeW - 0.08 - mix(0.15, 0.25, isMajor);
  float tickMaskX = smoothstep(tickX0 - 0.02, tickX0 + 0.01, uv.x) * (1.0 - smoothstep(tubeW - 0.06, tubeW - 0.02, uv.x));
  float tickLine = (1.0 - smoothstep(0.05, 0.14, abs(tickStep - 0.5) * 2.0)) * tickMaskX * smoothstep(0.04, 0.1, yn) * (1.0 - smoothstep(0.9, 0.96, yn));
  // Lower ticks brighten when energized by the glowing base pool.
  float tickLit = 1.0 - smoothstep(fillAmt, fillAmt + 0.22, yn);

  // Crisp vertical glass specular reflection bar down the left side of the column.
  float specBar = exp(-pow(abs((uv.x + tubeW * 0.56) / 0.085), 2.0)) * smoothstep(0.06, 0.16, yn) * (1.0 - smoothstep(0.84, 0.94, yn));

  // All colours derived strictly from c0, c1, c2 so recolouring reaches 100% of caps, glass, ticks and pool.
  float cylShade = 0.72 + 0.28 * cos(clamp(uv.x / capW, -1.0, 1.0) * 1.45);
  vec3 metalDark = mix(vec3(dot(c1, VFX_LUMA)), c1, 0.65) * (0.48 * cylShade);
  vec3 capRgb = mix(metalDark, mix(c1, c0, 0.45) * cylShade, 0.45 + 0.4 * step(uv.y, 0.0) * clamp(fillAmt * 2.0, 0.0, 1.0));
  capRgb = inked(capRgb, dCaps);

  // Clear dielectric fluid cavity: subtle cool c2/c1 glass tint warmed upward by the glowing base pool.
  float upGlow = exp(-max(yn - fillAmt, 0.0) * 5.2) * clamp(fillAmt * 2.4 * glowAmt, 0.0, 1.3);
  vec3 cavityRgb = mix(mix(c1 * 0.45, c2 * 0.52, 0.55), mix(c0, c2, 0.35), clamp(upGlow * 0.55, 0.0, 0.85));

  // Glowing dielectric liquid pool: rich c1 depth near the bottom electrode, vivid c0 body, radiant meniscus top.
  float poolGrad = clamp(yn / max(fillAmt, 0.05), 0.0, 1.0);
  vec3 poolRgb = mix(mix(c1, c0, 0.55), c0 * clamp(0.88 + 0.32 * glowAmt, 0.7, 1.35), 0.35 + 0.65 * poolGrad);
  poolRgb = mix(poolRgb, mix(c0, c2, 0.48) * 1.2, meniscus * clamp(0.65 + 0.35 * glowAmt, 0.4, 1.0));

  vec3 glassRgb = mix(cavityRgb, poolRgb, poolMask);
  // Crisp glass rim walls & specular highlight streak in c2 (accent).
  float wallRim = 1.0 - fillw(dInner, 0.45);
  glassRgb = mix(glassRgb, mix(c2, c1, 0.32) * 0.95, wallRim * 0.78);
  glassRgb = mix(glassRgb, c2 * 1.12, specBar * 0.72);
  // Graduated tick marks in crisp c2, glowing brighter near the charged pool.
  glassRgb = mix(glassRgb, mix(c2, c0, tickLit * 0.45) * (0.95 + 0.25 * tickLit), tickLine * 0.92);
  glassRgb = inked(glassRgb, dTube);

  float tubeFill = fillw(dTube, 0.5);
  float capFill = fillw(dCaps, 0.45);
  float bodyFill = max(tubeFill, capFill);
  // Soft base glow radiating outward around the lower charged column (soft themes only).
  float baseBloom = EDGE * clamp(fillAmt * 2.2 * glowAmt, 0.0, 1.2) * 0.45
    * halo(max(dTube, 0.0), 0.24) * (1.0 - smoothstep(-0.2, 0.35, uv.y))
    * (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));

  // Keep glass solid on flat themes (zero translucent smudge), slightly glassy on soft themes.
  float glassAlpha = tubeFill * mix(1.0, clamp(0.56 + 0.44 * max(max(poolMask, wallRim), max(tickLine, specBar)), 0.5, 1.0), EDGE);
  float cover = max(max(glassAlpha, capFill), baseBloom);
  vec3 bodyRgb = mix(glassRgb, capRgb, capFill);
  vec3 outRgb = mix(c0, bodyRgb, clamp(max(glassAlpha, capFill) / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Hero glowing dielectric amber liquid bead: swells at the top nozzle, stretches into a crisp falling
 * teardrop as it accelerates down the glass column, and flattens as it merges into the base pool.
 * c0: bright glowing liquid body (primary), c1: rich lower refracted rim (secondary),
 * c2: crisp hot internal core & specular highlight (core).
 */
export const dielectricDrop = defineShape({
  name: 'capacitor-dielectric-drop',
  about: 'A glowing falling teardrop bead of dielectric liquid with a bright core and specular highlight.',
  params: {
    stretch: 1,
    squash: 1,
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float st = clamp(p_stretch, 0.5, 1.8);
  float sq = clamp(p_squash, 0.4, 2.2);
  // Teardrop deformation: rounded heavy bottom, tapered upper tail when falling (st > 1).
  vec2 p = vec2(uv.x / sq, uv.y / st);
  float taper = mix(1.0, 1.0 - 0.42 * clamp(p.y + 0.2, 0.0, 1.0), clamp(st - 0.7, 0.0, 1.0));
  vec2 q = vec2(p.x / max(taper, 0.32), p.y);
  float r = length(q);
  float rad = 0.38;
  float d = (r - rad) * min(sq, st);

  // Specular crescent & hot glowing heart inside the bead.
  float core = 1.0 - smoothstep(0.0, rad * 0.65, length(q - vec2(-0.06, -0.06)));
  float spec = 1.0 - smoothstep(0.0, 0.12, length(q - vec2(-0.14, 0.08)));
  float rim = smoothstep(rad * 0.45, rad, r);

  vec3 rgb = mix(c0, c1, rim * 0.55);
  rgb = mix(rgb, c2, clamp(core * 0.72 + spec * 0.85, 0.0, 1.0));
  rgb = inked(rgb, d);

  float body = fillw(d, 0.36);
  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * clamp(p_glow * 0.55, 0.0, 0.9) * halo(max(d, 0.0), 0.18) * edgeFade;
  float cover = max(body, bloom);
  vec3 outRgb = mix(c0, rgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
