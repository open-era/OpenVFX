import { defineShape } from '../core/define.ts';

/**
 * Waisted ashwood acoustic soundboard frame whose fine wood-grain ridges rise and fall in travelling
 * resonance waves, catching bright trough light as the sympathetic tone sweeps outward.
 * All geometry stays inside [-0.72, 0.72] of UV so the quad never clips.
 */
export const ashwoodBoard = defineShape({
  name: 'ashwood-board',
  about:
    'Acoustic ashwood soundboard with carved bridge, rosette sound-hole and fine parallel wood grain ' +
    'rippling under travelling sympathetic waves (c0 board face, c1 grain ridges & bevel, c2 luminous trough light).',
  params: {
    rippleSpeed: 2.2,
    grainDepth: 1,
    flat: 0,
  },
  glsl: `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec4 shape(vec2 uv) {
  float rise = 1.0 - pow(1.0 - clamp(U / 0.16, 0.0, 1.0), 2.0);
  float decay = 1.0 - smoothstep(0.64, 1.0, U);
  float waveAmp = sin(clamp(U, 0.0, 1.0) * 3.14159265);

  // Subtle acoustic waisted ashwood soundboard silhouette (wider horizontally, gentle violin-like waist)
  float waist = 0.045 * cos(uv.x * 5.2);
  vec2 p = vec2(uv.x, uv.y * (1.0 + waist));
  float scale = 0.72 + 0.28 * rise;
  float flatShut = 1.0 - smoothstep(0.74, 0.94, U);
  if (p_flat > 0.5) {
    scale *= flatShut;
  }
  vec2 sp = p / max(scale, 0.08);

  // Outer rounded ashwood soundboard & recessed inner bevel
  float dBoard = sdRoundBox(sp, vec2(0.64, 0.43), 0.12) * scale;
  float safeD = length(uv) - 0.72;
  float d = max(dBoard, safeD);

  // Sound-hole rosette centred slightly left-of-center, carved wooden bridge to its right
  float rHole = length(sp - vec2(-0.1, 0.0));
  float holeMask = 1.0 - smoothstep(0.11, 0.135, rHole);
  float rosetteRing = exp(-abs(rHole - 0.155) * 38.0);
  float dBridge = sdRoundBox(sp - vec2(0.24, 0.0), vec2(0.036, 0.27), 0.014);
  float bridgeMask = 1.0 - smoothstep(-0.005, 0.012, dBridge);

  // Travelling resonance wave sweeping across the soundboard from the bridge/sound-hole
  float distFromSource = length((sp - vec2(0.06, 0.0)) * vec2(0.85, 1.15));
  float phase = distFromSource * 16.5 - U * p_rippleSpeed * 6.2831853;
  float wave = 0.5 + 0.5 * cos(phase);
  float waveEnvelope = exp(-distFromSource * 0.95) * (0.3 + 0.7 * waveAmp);
  float travellingCrest = pow(wave, 2.2) * waveEnvelope;

  // Fine horizontal ashwood grain ridges bent subtly around the sound-hole and lifted by the wave
  float grainWarp = 0.036 * sin(sp.x * 7.5 + sp.y * 4.0) + 0.034 * p_grainDepth * sin(phase) * waveEnvelope;
  float grainCoord = (sp.y + grainWarp) * 28.0 + sin(sp.x * 3.8) * 1.25;
  float grainWave = 0.5 + 0.5 * sin(grainCoord);
  float ridge = smoothstep(0.42, 0.85, grainWave);
  float trough = (1.0 - smoothstep(0.10, 0.56, grainWave));

  // Troughs catch bright resonance light whenever the travelling wave passes over them
  float troughLight = trough * travellingCrest * clamp(p_grainDepth, 0.3, 2.0) * 1.25;
  float bevel = smoothstep(-0.075, -0.01, dBoard);

  if (p_flat > 0.5) {
    float a = fill(d) * step(0.16, flatShut);
    vec3 cel = mix(c0, c1, step(0.50, ridge * 0.74 + bevel * 0.65));
    cel = mix(cel, c2, step(0.30, troughLight * 0.95 + rosetteRing * 0.68));
    cel = mix(cel, c1 * 0.52, step(0.5, holeMask));
    cel = mix(cel, c2, step(0.5, bridgeMask) * 0.8);
    return vec4(inked(cel, d), a);
  }

  float body = fill(d);
  vec3 wood = mix(c0, c1, clamp(ridge * 0.64 * clamp(p_grainDepth, 0.3, 1.8) + bevel * 0.58, 0.0, 0.94));
  // Darken hollow acoustic sound-hole while lighting its inner rim
  wood = mix(wood, c1 * 0.28, holeMask * 0.88);
  // Bright luminous resonance catching inside the ashwood grain troughs + rosette + bridge highlight
  float glowMix = clamp(troughLight * 1.1 + rosetteRing * (0.45 + 0.52 * waveAmp) + bridgeMask * (0.35 + 0.45 * waveAmp), 0.0, 1.0);
  vec3 col = mix(wood, c2, glowMix);
  // Subtle resonant halo around outer edge
  float halo = exp(-max(d, 0.0) * 16.0) * (1.0 - smoothstep(0.66, 0.75, length(uv))) * 0.35 * waveAmp;
  float alpha = clamp(body * (0.86 * decay) + halo * decay, 0.0, 1.0);
  return vec4(inked(col, d), alpha);
}
`,
});
