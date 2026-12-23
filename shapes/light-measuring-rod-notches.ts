// Shapes for light.measuring-rod-notches: woven linen cloth bolt, notched hornbeam ell measuring rod with catching notch flashes, and crisp riding notch flare.
import { defineShape } from '../core/define.ts';

/** Woven bolt of linen lying flat on the stall counter beneath the ell rod, with selvedge stripes, weave grain and a moving lamplight pool. */
export const linenBoltCloth = defineShape({
  name: 'linen-bolt-cloth',
  about: 'A flat bolt of woven linen with selvedge borders, rolled end pleats, cross-weave texture and a moving sheen pool.',
  params: { span: 0.8, halfH: 0.52, sweep: 0.5, glowAmt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hw = max(0.001, p_span);
  float hh = max(0.001, p_halfH);
  float on = smoothstep(0.05, 0.14, hw) * smoothstep(0.05, 0.14, hh);

  vec2 q = abs(uv) - vec2(hw - 0.04, hh - 0.04);
  float dCloth = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.04;
  // Woven selvedge stripe near the lower hem and rolled bolt crease ribs on the right end.
  float selv = (1.0 - smoothstep(0.01, 0.048, abs(uv.y + hh * 0.66)));
  float fold1 = (1.0 - smoothstep(0.008, 0.045, abs(uv.x - (hw - 0.14))));
  float fold2 = (1.0 - smoothstep(0.008, 0.045, abs(uv.x - (hw - 0.25))));
  float weaveX = 0.5 + 0.5 * sin(uv.x * 42.0 + PLAY * 6.2831853);
  float weaveY = 0.5 + 0.5 * sin(uv.y * 34.0 - PLAY * 4.1);
  float weave = 0.5 * (weaveX + weaveY);

  // Warm pool of reflected notch light gliding across the linen right under the active notch.
  float lx = mix(-hw * 0.82, hw * 0.82, clamp(p_sweep, 0.0, 1.0));
  float lightDist = length(vec2((uv.x - lx) * 1.15, (uv.y - hh * 0.45) * 1.45));
  float lightPool = (1.0 - smoothstep(0.0, 0.55, lightDist)) * clamp(p_glowAmt, 0.35, 1.5) * 0.72;

  float aCloth = fillw(dCloth, 0.28);
  // Rich secondary cloth body so the brighter primary hornbeam rod pops cleanly against it in every theme.
  vec3 base = mix(c0, c1, clamp(0.14 + 0.18 * weave + selv * 0.65 + (fold1 + fold2) * 0.48, 0.0, 1.0));
  vec3 col = inked(mix(base, c2, clamp(lightPool, 0.0, 0.82)), dCloth);

  float edgeMask = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * 0.16 * halo(max(dCloth, 0.0), 0.08);
  return vec4(col, on * edgeMask * max(aCloth, haloA));
}`,
});

/** Hornbeam wood ell measuring rod with proud brass end caps and deeply carved upper edge notches that catch warm light one by one and go dark behind it. */
export const hornbeamEllRod = defineShape({
  name: 'hornbeam-ell-rod',
  about: 'A notched hornbeam ell measuring rod with brass end caps whose carved edge notches catch warm light in turn and dim behind it.',
  params: { span: 0.82, halfH: 0.26, notches: 7, sweep: 0.5, glowAmt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hw = max(0.001, p_span);
  float hh = max(0.001, p_halfH);
  float on = smoothstep(0.05, 0.14, hw) * smoothstep(0.03, 0.08, hh);

  // Offset rod slightly below center (y = -0.14) so the carved upper notches and catching light flares have room above it.
  vec2 p = uv - vec2(0.0, -0.14);
  vec2 rq = abs(p) - vec2(hw - 0.025, hh - 0.025);
  float dRod = length(max(rq, 0.0)) + min(max(rq.x, rq.y), 0.0) - 0.025;

  // Deeply carved V-notches evenly spaced along the open top skyline edge of the hornbeam rod.
  float n = max(3.0, floor(p_notches + 0.5));
  float markSpan = hw * 0.8;
  float dx = (2.0 * markSpan) / max(1.0, n - 1.0);
  float idx = clamp(floor((p.x + markSpan) / dx + 0.5), 0.0, n - 1.0);
  float nx = -markSpan + idx * dx;
  float notchDistX = abs(p.x - nx);
  float vDepth = hh * 0.72;
  // Crisp V-groove cut down into the upper rod skyline.
  float dVNotch = max(p.y - hh - 0.03, (hh - vDepth) - p.y + notchDistX * 1.15);
  // Carved measurement tick bar extending down into the rod face from each notch.
  float dTick = max(notchDistX - 0.022, max(p.y - (hh - vDepth * 0.15), -p.y - hh * 0.52));

  // Asymmetric flash envelope per notch: catches a bright warm light for a moment and goes dark behind the sweep.
  float notchU = idx / max(1.0, n - 1.0);
  float behind = p_sweep - notchU;
  float litAhead = smoothstep(-0.14, 0.0, behind);
  float litDecay = (1.0 - smoothstep(0.0, 0.26, behind));
  float notchLit = litAhead * litDecay * step(-0.14, behind) * step(behind, 0.26);

  // Brass end ferrules capping both ends of the ell rod.
  float ferrule = smoothstep(hw * 0.84, hw * 0.89, abs(p.x));
  float grain = 0.5 + 0.5 * sin(p.y * 30.0 + sin(p.x * 8.0 + PLAY * 6.2831853) * 1.1);
  float underShade = smoothstep(0.02, -hh, p.y) * 0.55;

  float dCarved = max(dRod, -dVNotch);
  float aRod = fillw(dCarved, 0.24);

  // Bright warm diamond flash rising cleanly out of the active catching notch!
  float flashS = (0.095 + 0.08 * clamp(p_glowAmt, 0.35, 1.6)) * notchLit;
  vec2 fq = p - vec2(nx, hh - vDepth * 0.15);
  float dFlash = (abs(fq.x) * 1.25 + abs(fq.y) * 0.85) - flashS;
  float aFlash = smoothstep(0.06, 0.22, notchLit) * fillw(dFlash, 0.18);
  float aTick = fillw(dTick, 0.18) * aRod;

  // Color assignment: hornbeam primary face + secondary bevel/ferrules/dark unlit notches + bright accent active notch flash.
  vec3 wood = mix(c0, c1, clamp(underShade + grain * 0.16 + ferrule * 0.72, 0.0, 1.0));
  vec3 tickCol = mix(c1, c2, clamp(notchLit * 1.5 * clamp(p_glowAmt, 0.4, 1.6), 0.0, 1.0));
  wood = mix(wood, tickCol, clamp(aTick * 0.9, 0.0, 1.0));
  float sx = mix(-markSpan, markSpan, clamp(p_sweep, 0.0, 1.0));
  float bevelSheen = (1.0 - smoothstep(0.0, 0.24, abs(p.x - sx))) * smoothstep(-hh * 0.4, hh, p.y) * 0.58;
  wood = mix(wood, c2, clamp(bevelSheen + ferrule * notchLit * 0.5, 0.0, 0.9));

  vec3 rodCol = inked(wood, dCarved);
  vec3 flashCol = inked(c2, dFlash);
  vec3 col = mix(rodCol, flashCol, clamp(aFlash, 0.0, 1.0));
  float aOut = max(aRod, aFlash);

  float haloA = EDGE * (0.2 + 0.62 * notchLit * clamp(p_glowAmt, 0.35, 1.5)) * halo(max(dFlash, 0.0), 0.18);
  float edgeMask = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  return vec4(col, on * edgeMask * max(aOut, haloA));
}`,
});

/** Bold 4-point warm specular star glint riding along the open notched top skyline of the ell rod. */
export const notchFlare = defineShape({
  name: 'notch-flare',
  about: 'A warm four-point specular light star that pulses sharply as each measuring notch catches the light.',
  params: { size: 0.72, pulse: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(0.001, p_size * (0.48 + 0.52 * clamp(p_pulse, 0.0, 1.0)));
  float on = smoothstep(0.04, 0.12, s);
  vec2 a = abs(uv);
  float armH = max(a.y - s * 0.13 * max(0.0, 1.0 - a.x / max(s, 0.05)), a.x - s);
  float armV = max(a.x - s * 0.14 * max(0.0, 1.0 - a.y / max(s * 0.9, 0.05)), a.y - s * 0.9);
  float dCore = length(uv) - s * 0.28;
  float dStar = min(dCore, min(armH, armV));

  float aStar = fillw(dStar, 0.22);
  float r = length(uv);
  float coreT = smoothstep(s * 0.48, 0.0, r);
  vec3 col = inked(mix(c2, mix(c1, c0, coreT), 0.35 + 0.65 * coreT), dStar);
  float haloA = EDGE * 0.58 * clamp(p_pulse, 0.0, 1.0) * halo(max(dStar, 0.0), 0.16);
  float edgeMask = (1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y))));
  return vec4(col, on * edgeMask * max(aStar, haloA));
}`,
});
