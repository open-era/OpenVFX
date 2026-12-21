import { defineShape } from '../core/define.ts';

/** A broken pothole seen from above: a deep irregular hole, a chipped bright lip and a few dark radial cracks. */
export const pothole = defineShape({
  name: 'pothole',
  about: 'A jagged hole in the road with a chipped lip and radial cracks, lying flat on the ground.',
  params: { radius: 0.6, rough: 0.14, lip: 0.16, crack: 0.28, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x) + p_turn;
  vec2 cs = vec2(cos(ang), sin(ang));
  float wob = 0.085 * sin(3.0 * ang + 1.3) + 0.050 * sin(5.0 * ang + 0.4);
  float edge = p_radius * (0.92 + wob) + p_rough * (vnoise(cs * 1.9 + 5.3) - 0.5);
  float r = length(uv);
  float dHole = r - edge;
  // Chipped lip of lifted road around the hole.
  float lipWave = 0.55 + 0.45 * sin(7.0 * ang + 0.7) * sin(7.0 * ang + 0.7);
  float lipW = p_lip * lipWave;
  float dLip = abs(r - (edge + p_lip * 0.42)) - lipW * 0.5;
  // Five short cracks running out from the lip.
  float dCrack = 1.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float a = 0.55 + fi * 1.2566 + 0.35 * sin(fi * 2.1 + 0.4) + p_turn;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 nrm = vec2(-dir.y, dir.x);
    float along = dot(uv, dir) - p_radius * 0.86;
    float side = abs(dot(uv, nrm));
    float len = p_crack * (0.55 + 0.45 * fract(sin(fi * 7.3 + 1.7) * 43758.5));
    float w = 0.045 * (1.0 - clamp(along / max(len, 0.001), 0.0, 1.0));
    float dc = max(max(-along, along - len), side - w);
    dCrack = min(dCrack, dc);
  }
  float aHole = fill(dHole);
  float aLip = fill(dLip);
  float aCrack = fill(dCrack);
  // The hollow sinks dark toward its middle; the chipped lip catches the light in two broken tones.
  vec3 holeCol = mix(c1 * 0.34, c0 * 0.72, smoothstep(0.0, 0.9, r / max(edge, 0.02)));
  vec3 lipCol = mix(c2, c0, 0.5 + 0.5 * sin(7.0 * ang + 0.7));
  vec3 col = mix(holeCol, lipCol, smoothstep(-0.05, -0.01, r - edge));
  col = mix(col, c1 * 0.38, aCrack);
  float d = min(dHole, min(dLip, dCrack));
  float a = max(max(aHole, aLip), aCrack);
  return vec4(inked(col, d), a);
}`,
});
