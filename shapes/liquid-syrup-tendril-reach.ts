// Custom shapes for liquid.syrup-tendril-reach (Mirewend Pool Stir):
//  - syrupPool: round jewel-like pool of glossy viscous syrup with deep caramel depth shading,
//    concentric rings spreading from the spoon's rim-tap point, and a wobbling kitchen lamp
//    reflection shimmering across the glossy skin.
//  - syrupSpoon: cozy carved wooden kitchen spoon with a chunky oval bowl and tapered handle
//    tapping the syrup pool's rim, coated in a gleaming glaze of clinging syrup.
//
// All colours come strictly from c0, c1, c2; all GLSL is WGSL-portable (no discard, loops <= 8).
import { defineShape } from '../core/define.ts';

/** Round glossy pool of thick syrup with concentric rim-tap rings and wobbling kitchen-lamp reflection. */
export const syrupPool = defineShape({
  name: 'syrup-pool',
  about:
    'Round glossy pool of viscous syrup: c0 warm translucent syrup body, c1 deep thickened pool depth ' +
    'and outer meniscus shadow, c2 wobbling reflected kitchen lamp and bright ripple crests.',
  params: {
    /** Outer pool radius as a share of the quad half-size (leaves room for organic wobble & soft edge). */
    radius: 0.76,
    /** Deepness and richness of the syrup pool shading (0.3..2.0). */
    depth: 1,
    /** Brightness and prominence of the wobbling reflected kitchen lamp (0.3..2.0). */
    gloss: 1,
    /** Whole stir-ripple cycles per period (1..4; 0 for calm reduced motion). */
    cycles: 2,
    /** Phase offset in turns (matches intro handoff). */
    phase: 0,
    /** 0 on dark backdrop, 1 on light backdrop (keeps lamp reflection bright on light backdrops). */
    lightBg: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = 6.2831853 * (p_cycles * U + p_phase);
  float seed = PLAY * 6.2831853;

  // Round, plush viscous syrup rim gently breathing with surface tension on each rim tap.
  float rimWob = 0.015 * sin(ang * 3.0 + ph + seed)
               + 0.012 * cos(ang * 2.0 - ph * 0.5 + seed * 1.3)
               + 0.008 * sin(ang * 5.0 + ph * 0.5);
  float edgeR = p_radius + rimWob * (p_cycles > 0.5 ? 1.0 : 0.35);
  float dPool = r - edgeR;
  float inside = fillw(dPool, 0.22);
  if (inside < 0.002 && EDGE <= 0.2) return vec4(0.0);

  float rn = r / max(edgeR, 0.1);

  // Concentric viscous rings spreading across the gloss from the upper-right rim tap point!
  vec2 tapPt = vec2(edgeR * 0.54, edgeR * 0.42);
  float dTap = length(uv - tapPt);
  float ringWave = sin(dTap * 15.0 - ph);
  float ringCrest = smoothstep(0.32, 0.90, ringWave) * (1.0 - smoothstep(0.12, 1.55, dTap));
  float ringStyled = mix(ringCrest, step(0.50, ringCrest) * 0.85, flatMode);

  // Deep jewel-like syrup depth: rich c1 in the deep hollow and thickened outer wall, glowing c0 dome between!
  float depthAmt = clamp((p_depth - 0.3) / 1.7, 0.0, 1.0);
  float hollow = exp(-rn * rn * 2.1) * (0.42 + 0.46 * depthAmt);
  float rimMeniscus = smoothstep(0.64, 0.98, rn) * (0.44 + 0.34 * depthAmt);
  vec3 baseSyrup = mix(c0, c1, clamp(hollow + rimMeniscus * 0.78, 0.0, 0.92));
  float subGlow = exp(-pow(abs((rn - 0.52) / 0.21), 2.0)) * (1.0 - 0.40 * depthAmt);
  baseSyrup = mix(baseSyrup, c0 * 1.16, clamp(subGlow * 0.55, 0.0, 0.6));

  // Glossy specular highlight colour: crisp c2 on dark bg, bright self-tinted gloss on light bg (100% pure recolour!).
  vec3 specCol = mix(c2, clamp(baseSyrup * 1.65 + (c0 + c1) * 0.38, 0.0, 1.0), p_lightBg);

  // Bright shimmer riding on the concentric rim-tap ripple crests.
  baseSyrup = mix(baseSyrup, specCol, clamp(ringStyled * 0.38 * min(p_gloss, 1.6), 0.0, 0.58));

  // Curved kitchen-lamp reflection wobbling fluidly as the rim-tap ripples pass underneath it!
  vec2 wobOff = vec2(
    0.074 * sin(uv.y * 8.5 + ph) + 0.038 * cos(dTap * 13.0 - ph),
    0.062 * cos(uv.x * 8.5 - ph) + 0.036 * sin(dTap * 13.0 - ph)
  ) * (p_cycles > 0.5 ? 1.0 : 0.25);
  vec2 lampUv = (uv - vec2(-0.24 * edgeR, 0.24 * edgeR)) + wobOff;
  // Curved arched kitchen lamp dome reflection + smaller separate companion glint.
  float lampArc = length(lampUv * vec2(0.92, 1.55));
  float lampMain = 1.0 - smoothstep(0.13, 0.21, lampArc);
  float lampSub = 1.0 - smoothstep(0.055, 0.10, length(lampUv - vec2(0.22, -0.17)));
  float lampHalo = exp(-lampArc * lampArc * 10.0) * 0.44;
  // Curved outer meniscus specular arc along the lower-right lip.
  float lipGlint = exp(-pow(abs((rn - 0.78) / 0.055), 2.0)) * smoothstep(-0.15, 0.85, dot(normalize(uv + vec2(1e-4)), normalize(vec2(0.55, -0.8))));

  float lampRaw = clamp((lampMain * 0.88 + lampSub * 0.72 + lampHalo + lipGlint * 0.58) * clamp(p_gloss * 0.74, 0.24, 1.25), 0.0, 0.96);
  float lampStyled = mix(lampRaw, step(0.38, lampRaw) * 0.90, flatMode);
  vec3 col = mix(baseSyrup, specCol, lampStyled);

  // Soft outer glow on glowing themes; crisp inked thick syrup puddle edge on flat themes.
  float outerHalo = EDGE * 0.28 * halo(max(dPool, 0.0), 0.14);
  float alpha = mix(max(inside, outerHalo), inside, flatMode);
  vec3 finalCol = mix(c0, inked(col, dPool), clamp(inside / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalCol, clamp(alpha, 0.0, 1.0));
}`,
});

/** Cozy chunky carved wooden kitchen spoon tapping the syrup pool rim, coated in a gleaming syrup glaze. */
export const syrupSpoon = defineShape({
  name: 'syrup-spoon',
  about:
    'Carved wooden kitchen spoon tapping a syrup pool rim: c0 warm carved wood bowl and handle, ' +
    'c1 glossy clinging syrup glaze on the bowl tip, c2 specular wet highlight.',
  params: {
    /** Glossy wet highlight strength on the dipped spoon bowl (0.3..2.0). */
    gloss: 1,
    /** Subtle pulse 0..1 peaking at each rim tap. */
    tap: 0,
  },
  glsl: `float sdSpoonSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  // Chunky cozy kitchen ladle bowl at (-0.30, -0.26) with a broad tapered wooden handle to (+0.62, +0.62).
  vec2 bowlC = vec2(-0.30, -0.26);
  vec2 neck = vec2(-0.06, -0.04);
  vec2 tail = vec2(0.62, 0.62);

  vec2 bp = rot2(-0.785398) * (uv - bowlC);
  float dBowl = length(bp * vec2(0.84, 1.24)) - 0.26;
  float dHandle = sdSpoonSeg(uv, neck, tail, 0.088, 0.128);
  float k = 0.075;
  float h = clamp(0.5 + 0.5 * (dHandle - dBowl) / k, 0.0, 1.0);
  float dSpoon = mix(dHandle, dBowl, h) - k * h * (1.0 - h);

  float cover = fillw(dSpoon, 0.22);
  if (cover < 0.002) return vec4(0.0);

  vec2 dir = normalize(tail - bowlC);
  vec2 perp = vec2(-dir.y, dir.x);
  float along = clamp(dot(uv - bowlC, dir) / max(length(tail - bowlC), 0.1), 0.0, 1.0);
  float across = dot(uv - bowlC, perp);
  float grain = vnoise(vec2(along * 4.5 + PLAY * 6.0, across * 32.0));
  float woodTex = mix(0.78 + 0.30 * grain, 0.86 + 0.20 * step(0.46, grain), flatMode);
  vec3 woodCol = c0 * woodTex;

  // Concave sculpted spoon bowl hollow + generous glossy syrup glaze coating the dipped bowl!
  float glazeMask = 1.0 - smoothstep(0.28, 0.44, along);
  glazeMask = mix(glazeMask, step(along, 0.35), flatMode);
  float bowlR = length(bp * vec2(0.84, 1.24));
  float bowlHollow = 1.0 - smoothstep(0.06, 0.21, bowlR);
  vec3 glazeCol = mix(woodCol * (0.72 + 0.16 * (1.0 - bowlHollow)), c1, 0.78 + 0.16 * bowlHollow);

  // Crisp glossy highlight on the syrup-coated bowl crest (brightens subtly on each rim tap!).
  float bowlSpec = exp(-pow(length(bp - vec2(-0.05, 0.07)) / 0.10, 2.0)) * (0.68 + 0.32 * p_tap) * clamp(p_gloss * 0.78, 0.25, 1.15);
  glazeCol = mix(glazeCol, c2, clamp(bowlSpec, 0.0, 0.88));

  vec3 col = mix(woodCol, glazeCol, glazeMask);
  float rimEdge = smoothstep(0.03, 0.09, across) * (1.0 - glazeMask);
  col = mix(col, c2, clamp(rimEdge * 0.24 * (1.0 - flatMode * 0.4), 0.0, 0.30));

  return vec4(inked(col, dSpoon), cover);
}`,
});
