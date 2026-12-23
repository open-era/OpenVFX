// Shapes for light.ski-race-start-lights: the vertical metal alpine start-gate lamp frame, individual igniting
// round start lamps seated in its sockets, and the spreading light bloom across the packed snow crust below.
// All three stay strictly inside their quads, scale ink outlines cleanly for flat themes, and convert to valid WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Vertical metal start-gate housing with recessed circular sockets (computed in world aspect via SIZE so sockets
 * stay perfectly round at any frameWidth/stackHeight), side visor bevels, and top/bottom gantry mounting caps.
 * c0 = secondary metal frame body, c1 = primary lit bezel rim catch, c2 = accent gantry caps & visor trim.
 */
export const startLampFrame = defineShape({
  name: 'start-lamp-frame',
  about: 'Vertical metal alpine start-gate lamp housing with recessed circular dark sockets that catch light top to bottom.',
  thin: '',
  params: {
    count: 5,
    litStart: 0.04,
    litSpan: 0.44,
    solid: 0,
  },
  glsl: `float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r, r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float riseEnv = smoothstep(0.0, 0.055, u);
  float endEnv = (1.0 - smoothstep(0.8, 0.96, u));
  float env = riseEnv * endEnv;

  // Flat themes shrink cleanly on exit instead of fading into translucent ghosts.
  float scl = p_solid > 0.5 ? (0.12 + 0.88 * env) : 1.0;
  vec2 p = uv / max(scl, 0.05);

  vec2 hs = max(SIZE, vec2(0.05, 0.05));
  vec2 wp = p * hs;
  float minS = min(hs.x, hs.y);

  // Main beveled vertical metal casing + top/bottom gantry brackets in world units.
  float boxD = sdRoundedBox(wp, vec2(hs.x * 0.78, hs.y * 0.86), minS * 0.18);
  float capW = hs.x * 0.92;
  float capH = hs.y * 0.068;
  float capTop = sdRoundedBox(wp - vec2(0.0, hs.y * 0.83), vec2(capW, capH), capH * 0.35);
  float capBot = sdRoundedBox(wp - vec2(0.0, -hs.y * 0.83), vec2(capW, capH), capH * 0.35);
  float capsD = min(capTop, capBot);
  float frameD = min(boxD, capsD);

  // Recessed circular sockets stacked from top (+0.62) to bottom (-0.62), perfectly circular in world units.
  float cnt = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float stepW = (1.24 * hs.y) / max(cnt - 1.0, 1.0);
  float rSock = min(hs.x * 0.46, stepW * 0.38);
  float sockMask = 0.0;
  float rimGlow = 0.0;
  float visorLip = 0.0;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float used = step(fi + 0.5, cnt);
    float frac = fi / max(cnt - 1.0, 1.0);
    float sy = mix(0.62, -0.62, frac) * hs.y;
    vec2 dp = wp - vec2(0.0, sy);
    float dSock = length(dp) - rSock;
    float inSock = smoothstep(minS * 0.04, -minS * 0.03, dSock) * used;
    sockMask = max(sockMask, inSock);

    // Small upper visor hood shadow arc over each recessed lamp socket.
    float hood = smoothstep(rSock * 0.25, 0.0, abs(dSock - rSock * 0.14)) * smoothstep(0.0, rSock * 0.45, dp.y) * used;
    visorLip = max(visorLip, hood);

    float lampAt = p_litStart + frac * p_litSpan;
    float lit = smoothstep(lampAt - 0.015, lampAt + 0.035, u) * used;
    float rim = smoothstep(rSock * 0.35, 0.0, abs(dSock - rSock * 0.1)) * lit;
    rimGlow = max(rimGlow, rim);
  }

  // Side visor ribs and inner housing bevel shading (all derived from theme roles, zero hardcoded colours).
  float sideRail = smoothstep(hs.x * 0.58, hs.x * 0.76, abs(wp.x));
  vec3 metalCol = c0 * (0.95 - 0.22 * sideRail);
  metalCol = mix(metalCol, c0 * 0.22, sockMask);
  metalCol = mix(metalCol, c0 * 0.52, visorLip * (1.0 - sockMask) * 0.6);
  metalCol = mix(metalCol, c1, clamp(rimGlow * 0.85, 0.0, 1.0));
  float capMask = smoothstep(minS * 0.03, -minS * 0.03, capsD);
  vec3 col = mix(metalCol, c2, capMask * 0.92);

  // Convert world SDF back to normalized UV scale for fill() / inked().
  float dUv = frameD / max(minS, 0.05);

  if (p_solid > 0.5) {
    float cut = step(0.16, env);
    float m = fill(dUv) * cut;
    float inkD = dUv * 0.85;
    return vec4(inked(col, inkD), m);
  }

  float quadSafe = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float a = (1.0 - smoothstep(-0.04, 0.08, dUv)) * env * quadSafe * 0.94;
  return vec4(col, a);
}`,
});

/**
 * Single round alpine start lamp seated cleanly inside its socket. Ignites with a crisp lens core, upper-left glass
 * specular crescent, and radial optical bloom halo scaled by p_glow.
 * c0 = primary saturated lamp lens, c1 = hot filament core / specular highlight, c2 = accent outer bloom halo.
 */
export const startLampBulb = defineShape({
  name: 'start-lamp-bulb',
  about: 'A round alpine start lamp lens seated in its socket that ignites with a hot core and radial bloom halo.',
  thin: '',
  params: {
    glow: 1,
    lens: 0.44,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  // Crisp filament ignition snap in the first 10%, steady lit hold, smooth extinguish in the final 18%.
  float ignite = smoothstep(0.0, 0.09, u);
  float popFlash = exp(-pow(abs((u - 0.06) / 0.08), 2.0));
  float ext = (1.0 - smoothstep(0.78, 0.95, u));
  float env = ignite * ext;

  float r = length(uv);
  float g = clamp(p_glow, 0.4, 1.9);
  float baseLens = clamp(p_lens, 0.18, 0.65);

  if (p_solid > 0.5) {
    float scl = (0.32 + 0.68 * env) * (1.0 + 0.08 * popFlash);
    float lensR = baseLens * scl;
    float haloR = clamp(lensR * (1.2 + 0.14 * g), lensR + 0.04, 0.88);
    float cut = step(0.18, env);

    float mHalo = fill(r - haloR) * cut;
    float mLens = fill(r - lensR) * cut;
    // Upper-left glass dome specular glint + bright inner filament ring.
    float spec = fill(length(uv - vec2(-0.32, 0.32) * lensR) - 0.24 * lensR) * mLens;
    float coreM = fill(r - 0.44 * lensR) * mLens;

    vec3 col = mix(c2, c0, mLens);
    col = mix(col, c1, clamp(max(coreM * 0.58, spec), 0.0, 1.0));
    float inkD = (r - haloR) * 1.25;
    return vec4(inked(col, inkD), mHalo);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float lens = smoothstep(baseLens + 0.07, baseLens - 0.04, r);
  float core = exp(-pow(r / max(baseLens * 0.58, 0.06), 2.0)) * (1.0 + 0.45 * popFlash);
  float halo = exp(-pow(r / max(baseLens * (1.2 + 0.65 * g), 0.15), 2.0)) * (0.62 + 0.24 * g);
  // Subtle horizontal anamorphic optical visor glint that fades cleanly inside the quad.
  float streak = exp(-abs(uv.y) / max(baseLens * 0.26, 0.04)) * exp(-abs(uv.x) / max(baseLens * (1.3 + 0.55 * g), 0.18)) * 0.44 * (0.72 + 0.28 * popFlash);

  float a = clamp((lens * 0.94 + halo * 0.78 + streak) * env * quadSafe, 0.0, 0.98);
  vec3 col = mix(c2, c0, clamp(lens * 0.85 + halo * 0.45, 0.0, 1.0));
  col = mix(col, c1, clamp(core * 0.82 + streak * 0.5, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Spreading snow-apron light pool directly below the start gantry. Expands step-by-step as each lamp ignites
 * from top to bottom, illuminating packed-snow crust ripples across the start lane.
 * c0 = primary central reflected glow, c1 = accent icy snow-crust specular ridges, c2 = secondary outer penumbra.
 */
export const snowBloomPool = defineShape({
  name: 'snow-bloom-pool',
  about: 'An elliptical light bloom spreading across packed snow below a start gate, growing as each lamp ignites.',
  thin: '',
  params: {
    litStart: 0.04,
    litSpan: 0.44,
    glow: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  // Ramp from first lamp ignition to full column lit, hold steady, then clear cleanly before end.
  float litFrac = clamp((u - p_litStart) / max(p_litSpan, 0.05), 0.0, 1.0);
  float appear = smoothstep(p_litStart, p_litStart + 0.055, u);
  float clear = (1.0 - smoothstep(0.78, 0.96, u));
  float strength = appear * clear * (0.34 + 0.66 * litFrac);

  float spread = 0.52 + 0.36 * litFrac;
  vec2 ep = vec2(uv.x / max(spread, 0.2), uv.y / max(spread * 0.92, 0.2));
  float er = length(ep);

  // Subtle packed-snow crust sheen bands catching the overhead lamps without harsh striping.
  float ridge = 0.5 + 0.5 * cos(uv.y * 14.0 + sin(uv.x * 3.8) * 0.65);
  float crustBand = smoothstep(0.55, 0.94, ridge) * (1.0 - smoothstep(0.15, 0.88, er));

  if (p_solid > 0.5) {
    float scl = appear * clear;
    float cut = step(0.18, scl);
    float outerR = 0.86 * (0.42 + 0.58 * scl);
    float midR = 0.6 * (0.42 + 0.58 * scl);
    float innerR = 0.34 * (0.42 + 0.58 * scl);

    float mOut = fill(er - outerR) * cut;
    float mMid = fill(er - midR) * cut;
    float mIn = fill(er - innerR) * cut;
    float mCrust = step(0.72, ridge) * mMid * (1.0 - mIn * 0.5);

    vec3 col = mix(c2, c0, mMid);
    col = mix(col, c1, clamp(max(mIn, mCrust * 0.85), 0.0, 1.0));
    float inkD = (er - outerR) * 1.35;
    return vec4(inked(col, inkD), mOut);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float g = clamp(p_glow, 0.4, 1.9);
  float pool = exp(-er * er * (2.5 / (0.72 + 0.28 * g)));
  float corePool = exp(-er * er * 6.8);
  float a = clamp((pool * 0.86 + crustBand * 0.14) * strength * quadSafe, 0.0, 0.94);

  vec3 col = mix(c2, c0, clamp(pool * 1.25, 0.0, 1.0));
  col = mix(col, c1, clamp(corePool * 0.68 + crustBand * 0.38, 0.0, 1.0));
  return vec4(col, a);
}`,
});
