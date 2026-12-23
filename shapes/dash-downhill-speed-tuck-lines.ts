// Shapes for dash.downhill-speed-tuck-lines ("Tuck Crouch Streak Fan"):
// 1. tuckSlipstreamShell: crouched racer aerodynamic wind-sheath over helmet & tucked shoulders.
// 2. tuckStreakFan: multi-streak aerodynamic fan lengthening and thinning cleanly behind helmet and shoulders.
// 3. tuckWakeCone: swept slipstream pressure chevron for tuck entry, steady pulse, and stand-up release.
import { defineShape } from '../core/define.ts';

/**
 * Sleek aerodynamic slipstream hood hugging the crouched racer's helmet and folded shoulders.
 * Faces forward (+x) with twin wind-shear edges sweeping back (-x).
 * Paint with color 'secondary' (aero wind-sheath), color2 'primary' (helmet & shoulder slipstream ridge),
 * color3 'accent' (visor glint & leading wind-cut edge).
 * Stays cleanly inside |uv.x| <= 0.84, |uv.y| <= 0.78.
 */
export const tuckSlipstreamShell = defineShape({
  name: 'tuck-slipstream-shell',
  about: 'A low-crouch aerodynamic wind-sheath hugging a downhill racer helmet and folded shoulders.',
  params: { phase: 0, fold: 1, px: 0 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float fl = clamp(p_fold, 0.05, 1.0);
  if (abs(uv.x) > 0.86 || abs(uv.y) > 0.84) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));

  // As fold goes 0 -> 1, the silhouette drops lower & sleeker into an aggressive downhill tuck
  float squashY = mix(1.22, 0.84, fl);
  vec2 q = vec2(uv.x, uv.y / squashY);

  // Front crouched helmet dome & tucked spine arch curving cleanly back toward -x
  vec2 helmPos = vec2(0.38, 0.12);
  float dHelm = length((q - helmPos) * vec2(1.0, 1.18)) - 0.24;
  float dBack = sdSeg(q, vec2(0.28, 0.14), vec2(-0.56, -0.02)) - mix(0.18, 0.10, clamp((0.28 - q.x) / 0.86, 0.0, 1.0));
  float dChest = sdSeg(q, vec2(0.24, -0.06), vec2(-0.38, -0.24)) - mix(0.14, 0.07, clamp((0.24 - q.x) / 0.64, 0.0, 1.0));
  float dBody = min(dHelm, min(dBack, dChest));

  // Crisp aerodynamic bow-wave envelope wrapping the helmet & peeling back off the shoulders
  float bowX = 0.70 - q.x;
  float bowValid = step(0.0, bowX) * step(bowX, 1.50);
  float bowY = 0.48 * sqrt(max(bowX, 0.0) / 1.50) + 0.08;
  float dBowTop = abs(q.y - bowY);
  float dBowBot = abs(q.y + bowY * 0.84);
  float dBow = min(dBowTop, dBowBot);
  float bowW = max(mix(0.042, 0.056, cel), PIXEL * 0.85);
  float bowFade = smoothstep(0.0, 0.10, bowX) * (1.0 - smoothstep(0.88, 1.50, bowX));
  float bowLine = (1.0 - smoothstep(bowW * 0.35, bowW * 1.15, dBow)) * bowValid * bowFade;

  // Cyclic aerodynamic air-ripple running backward along the crouched silhouette (seamless at phase 0 and 1)
  float ripple = 0.5 + 0.5 * sin(uv.x * 13.0 + p_phase * 6.2831853 * 2.0);
  float bodyMask = fillw(dBody, 0.28);

  // Sharp curved goggle visor & shoulder racing stripe on the crouched silhouette
  float dVisor = sdSeg(q, vec2(0.45, 0.17), vec2(0.58, 0.05)) - max(mix(0.052, 0.062, cel), PIXEL * 0.82);
  float visorMask = fillw(dVisor, 0.22);
  float dStripe = sdSeg(q, vec2(0.24, 0.08), vec2(-0.46, -0.04)) - max(mix(0.042, 0.052, cel), PIXEL * 0.78);
  float stripeMask = fillw(dStripe, 0.24) * bodyMask;

  // Leading upper slipstream edge rim along helmet & back
  float rim = exp(-pow(abs(abs(dBody) / mix(0.062, 0.036, cel)), 2.0)) * step(-0.10, q.y);
  float softHalo = mix(halo(max(dBody, 0.0), 0.20) * 0.48, 0.0, cel);

  float a = clamp(max(max(bodyMask * mix(0.84, 1.0, cel), bowLine * 0.96), max(visorMask, softHalo)), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);

  // c0 = secondary (crouched wind-sheath body), c1 = primary (aero bow-wave & slipstream ridge), c2 = accent (visor & shoulder racing stripe)
  vec3 bodyCol = c0 * mix(0.76 + 0.22 * ripple, 0.84 + 0.14 * step(0.5, ripple), cel);
  vec3 col = mix(bodyCol, c1, clamp(rim * 0.86 + bowLine * 0.92 + softHalo * 0.42, 0.0, 1.0));
  col = mix(col, c2, clamp(visorMask * 0.96 + stripeMask * 0.85 + bowLine * smoothstep(0.0, 0.45, bowX) * (1.0 - smoothstep(0.45, 0.95, bowX)) * 0.55, 0.0, 1.0));
  if (bodyMask > 0.42) col = inked(col, dBody);
  return vec4(col, a);
}`,
});

/**
 * Fan of thin aerodynamic speed streaks peeling off the crouched shoulders and helmet,
 * lengthening and thinning smoothly until they vanish behind the figure.
 * Paint with color 'primary' (central helmet streaks), color2 'accent' (mid shoulder streaks),
 * color3 'secondary' (outer slipstream streaks).
 * Uses a 7-step paired branchless loop (<= 8 steps, no break/continue) for derivative-safe WGSL/WebGL2 rendering.
 * Stays strictly inside |uv.x| <= 0.84, |uv.y| <= 0.84.
 */
export const tuckStreakFan = defineShape({
  name: 'tuck-streak-fan',
  about: 'Thin aerodynamic speed lines fanning backward from the helmet and shoulders and tapering cleanly to nothing.',
  params: { count: 9, spread: 1, fade: 1, phase: 0, thick: 1, px: 0 },
  glsl: `vec4 evalStreak(vec2 uv, float fiIdx, float nF, float spr, float fd, float th, float phase, float cel, vec3 col0, vec3 col1, vec3 col2) {
  float onMask = step(fiIdx + 0.5, nF);
  float uIdx = (fiIdx / max(nF - 1.0, 1.0)) * 2.0 - 1.0;
  float h = fract(sin(fiIdx * 12.9898 + 4.1414) * 43758.5453);

  // Anchor along the helmet & tucked shoulder profile on the right (+x)
  float startX = 0.72 - 0.16 * abs(uIdx) - 0.05 * h;
  float startY = uIdx * (0.24 + 0.10 * spr);
  float dx = startX - uv.x;
  float inX = step(-0.02, dx);
  float dxPos = max(dx, 0.0);

  // Smoothly curving fan trajectory opening outward as it streams backward
  float fanSlope = uIdx * 0.30 * spr;
  float curveY = startY + fanSlope * dxPos * (0.78 + 0.22 * dxPos);
  float dy = abs(uv.y - curveY);

  // Cyclic pulse travelling smoothly backward (integer cycles over p_phase 0..1 -> seamless loop!)
  float wavePhase = fract(phase * 2.0 + h);
  float pulse = 0.74 + 0.26 * sin((phase + h) * 6.2831853 * 2.0);
  // Streak length reacts directly to streakFade: lower fade = longer full trails, higher fade = shorter sharper tails
  float maxLen = clamp((1.44 - 0.18 * abs(uIdx)) / mix(0.72, 1.52, (fd - 0.35) / 1.5), 0.50, 1.50);
  maxLen *= (0.88 + 0.12 * pulse);

  float along = clamp(dxPos / maxLen, 0.0, 1.0);
  float leadIn = smoothstep(0.0, 0.05, along);
  float tailDrop = pow(max(1.0 - along, 0.0), mix(0.95, 2.5, (fd - 0.35) / 1.5));
  float env = onMask * inX * leadIn * tailDrop * step(dxPos, maxLen);

  // Travelling speed glint sliding cleanly down each streak
  float dashPos = abs(along - wavePhase);
  float glint = exp(-pow(dashPos / 0.15, 2.0)) * (1.0 - along * 0.6);

  // Bold clean half-width tapering smoothly along the streak; solid un-outlined needles in toon/pixel stay bright and unbroken
  float baseW = max(mix(0.022, 0.038, cel) * th * (1.0 - 0.14 * abs(uIdx)), PIXEL * 0.94);
  float w = baseW * mix(0.32, 1.18, env) * (1.0 + 0.32 * glint);
  float lineCore = 1.0 - smoothstep(w * 0.35, w * 1.15, dy);
  float lineGlow = mix(halo(max(dy - w * 0.5, 0.0), w * 2.4) * env * 0.52, 0.0, cel);

  float sA = cel > 0.5 ? step(0.42, lineCore) * step(0.16, env) : clamp(max(lineCore * env, lineGlow), 0.0, 1.0);
  sA *= onMask * inX;

  // Balanced 3-role colour split across streaks: primary (c0), accent (c1), secondary (c2)
  float band = fiIdx - 3.0 * floor(fiIdx / 3.0);
  vec3 sCol = mix(col0, col1, step(0.5, band) * step(band, 1.5));
  sCol = mix(sCol, col2, step(1.5, band));
  sCol = mix(sCol, min(sCol * 1.38 + 0.12 * col0, vec3(1.0)), clamp(glint * 0.55 + (1.0 - along) * 0.22, 0.0, 0.72));
  return vec4(sCol, sA);
}

vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.86 || abs(uv.y) > 0.86) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float nF = clamp(floor(p_count + 0.5), 4.0, 14.0);
  float spr = clamp(p_spread, 0.35, 1.85);
  float fd = clamp(p_fade, 0.35, 1.85);
  float th = clamp(p_thick, 0.5, 1.85);

  // Soft outer safety fade so no streak glow ever clips the quad boundary
  float quadGuard = (1.0 - smoothstep(0.74, 0.85, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.85, abs(uv.y)));
  if (quadGuard <= 0.002) return vec4(0.0);

  float accA = 0.0;
  vec3 accCol = vec3(0.0);

  for (int i = 0; i < 7; i++) {
    vec4 sA = evalStreak(uv, float(i), nF, spr, fd, th, p_phase, cel, c0, c1, c2);
    float wA = sA.a * (1.0 - accA * 0.5);
    accCol += sA.rgb * wA;
    accA = clamp(accA + wA, 0.0, 1.0);

    vec4 sB = evalStreak(uv, float(i + 7), nF, spr, fd, th, p_phase, cel, c0, c1, c2);
    float wB = sB.a * (1.0 - accA * 0.5);
    accCol += sB.rgb * wB;
    accA = clamp(accA + wB, 0.0, 1.0);
  }

  float outA = accA * quadGuard;
  if (outA <= 0.002) return vec4(0.0);
  return vec4(accCol / max(accA, 0.001), outA);
}`,
});

/**
 * Swept aerodynamic slipstream wake chevron peeling off the crouched racer on entry, steady pulse, and stand-up release.
 * Paint with color 'accent' (outer pressure rim), color2 'primary' (inner slipstream arc), color3 'secondary' (trailing air sheen).
 * Stays strictly inside |uv| <= 0.84.
 */
export const tuckWakeCone = defineShape({
  name: 'tuck-wake-cone',
  about: 'A swept aerodynamic pressure chevron peeling off a crouched racer as speed builds or releases.',
  params: { prog: 0, spread: 1, thick: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pr = clamp(p_prog, 0.0, 1.0);
  if (abs(uv.x) > 0.85 || abs(uv.y) > 0.85) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float spr = clamp(p_spread, 0.4, 1.85);
  float th = clamp(p_thick, 0.5, 1.85);

  // Swept parabola apex slides backward from +0.52 to -0.18 as the pressure wave peels off
  float apexX = mix(0.52, -0.18, pr);
  float dx = apexX - uv.x;
  float maxReach = mix(0.55, 0.62, pr);
  if (dx < -0.08 || dx > maxReach + 0.08) return vec4(0.0);

  float wingY = (0.14 + 0.34 * spr) * sqrt(max(dx, 0.0) / max(maxReach, 0.1));
  float dCurve = abs(abs(uv.y) - wingY);
  // Join cleanly at the apex nose
  if (dx < 0.0) dCurve = length(vec2(dx, uv.y));

  float endFade = 1.0 - smoothstep(maxReach * 0.55, maxReach, dx);
  float w = max(mix(0.036, 0.048, cel) * th * (1.0 - 0.55 * pr), PIXEL * 0.78);
  float d = dCurve - w * (0.4 + 0.6 * endFade);
  float mask = fillw(d, 0.28) * endFade;
  float softGlow = mix(halo(max(d, 0.0), 0.14) * endFade * 0.55, 0.0, cel);

  float quadGuard = (1.0 - smoothstep(0.72, 0.84, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.84, abs(uv.y)));
  float a = clamp(max(mask, softGlow), 0.0, 1.0) * quadGuard;
  if (a <= 0.002) return vec4(0.0);

  vec3 col = mix(c1, c0, clamp(0.35 + 0.55 * (1.0 - endFade), 0.0, 1.0));
  col = mix(col, c2, clamp(softGlow * 0.5, 0.0, 0.6));
  if (mask > 0.4) col = inked(col, d);
  return vec4(col, a);
}`,
});
