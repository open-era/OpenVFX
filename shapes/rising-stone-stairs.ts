import { defineShape } from '../core/define.ts';

// Orthographic faces of a rectangular pier. The three projected axes are
// tread width, tread run and elevation; the water cuts the solid at h = 0.
export const floodedPier = defineShape({
  name: 'flooded-pier',
  about: 'Split stone with a chipped nosing, a wet face and little tongues of runoff.',
  params: { across: 1, run: 0.7, height: 1, wet: 1, grain: 0, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = vec2(0.8, -0.264) * p_across;
    vec2 b = vec2(0.6, 0.352) * p_run;
    vec2 q = uv * SIZE + vec2(0.0, p_height * 0.5);
    vec2 corner = -0.5 * (a + b);
    vec2 f = q - corner;
    float t = (f.y - p_height - f.x * a.y / a.x) / (b.y - b.x * a.y / a.x);
    float s = (f.x - t * b.x) / a.x;
    float top = max((abs(s - 0.5) - 0.5) * p_across, (abs(t - 0.5) - 0.5) * p_run) * 0.44;
    float along = f.x / a.x;
    float h = f.y - along * a.y;
    float front = max((abs(along - 0.5) - 0.5) * a.x, abs(h - 0.5*p_height) - 0.5*p_height);
    float sideS = (f.x - a.x) / b.x;
    float sideH = f.y - a.y - sideS * b.y;
    float side = max((abs(sideS - 0.5) - 0.5) * b.x, abs(sideH - 0.5*p_height) - 0.5*p_height);
    float d = min(top, min(side, front));
    bool cap = top <= min(side,front);
    bool flank = side < front;
    float x = cap ? s : (flank ? 1.0 + sideS * p_run / p_across : along);
    float below = cap ? -t * p_run : p_height - (flank ? sideH : h);
    vec2 rock = vec2(x * p_across, below) + vec2(p_grain, 0.0);
    float pit = vnoise(rock * vec2(15.0, 24.0));
    float vein = vnoise(rock * vec2(4.0, 13.0));
    float chip = 0.035 * smoothstep(0.61, 0.88, pit);
    float wash = (0.2 + 0.6 * vein - p_reveal) * 0.65;
    d = max(d + chip, wash);
    float joint = abs(x - (0.28 + 0.38 * fract(p_grain) + 0.05 * (vein - 0.5) + 0.08 * below));
    float seam = 1.0 - smoothstep(0.003, 0.012, joint);
    float lip = 1.0 - smoothstep(0.014, 0.048, abs(below - 0.012) + chip);
    vec3 stone = cap ? mix(c0, c2, 0.42) : (flank ? 0.55*c1 : mix(c1,c0,0.2));
    stone *= (0.8 + 0.21 * floor(vein*3.0) + 0.09 * pit);
    stone *= 1.0 - 0.48 * seam;
    stone = mix(stone, c2, 0.76 * lip);
    float rivulet = vnoise(vec2(x * p_across * 8.0, p_grain));
    float drain = p_wet * (0.09 + 1.45 * pow(rivulet, 3.0));
    float film = 1.0 - smoothstep(drain - 0.04, drain, below);
    float line = 1.0 - smoothstep(0.014, 0.048, abs(below - drain + 0.025));
    float stream = smoothstep(0.55,0.72,rivulet) * smoothstep(-0.025,0.04,below);
    vec3 wetStone = mix(stone,c0,0.74 * film * p_wet);
    wetStone = mix(wetStone,c2,max(line,stream * film * 0.86) * smoothstep(0.0,0.22,p_wet));
    return vec4(inked(wetStone,d*3.0),fillw(d,0.14));
  }`,
});

export const stairPool = defineShape({
  name: 'stair-pool',
  about: 'A shallow water surface with broken foamy crests moving out from the stairs.',
  params: { phase: 0, surge: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float ripple = vnoise(uv * vec2(5.0,16.0) + vec2(p_phase,U));
    float waves = r + 0.047 * ripple + 0.017 * sin(uv.x * 19.0 + U * 8.0);
    float d = waves - 0.91;
    float band = abs(fract(4.7 * waves - p_surge) - 0.5);
    float foam = (1.0-smoothstep(0.025,0.09,band)) * smoothstep(0.35,0.62,ripple);
    float edge = 1.0-smoothstep(0.006,0.028,abs(d+0.034));
    float glint = smoothstep(0.74,0.82,vnoise(vec2(uv.x*11.0,uv.y*45.0+U*3.0)+p_phase));
    vec3 water = mix(c1,c0,clamp(0.13 + 0.7*waves + 0.16*ripple,0.0,1.0));
    water = mix(water,c2,max(foam,max(glint,edge*0.64)));
    return vec4(inked(water,d*2.2),fillw(d,0.22));
  }`,
});
