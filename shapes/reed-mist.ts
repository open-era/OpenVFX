import { defineShape } from '../core/define.ts';

// The two banks meet in the distance. Below the horizon, let the fog follow
// the widening floor rather than stretching the entire cloud into a cone.
export const reedMist = defineShape({
  name: 'reed-mist',
  about: 'Drifting ground mist that fans out from a bright, distant hollow.',
  params: { drift: 0, haze: 1, spread: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv - vec2(0.0, 0.21);
    float depth = clamp(-p.y, 0.0, 1.0);
    float n = vnoise(vec2(3.2*p.x + PLAY*8.0 + p_drift, p.y*9.0));
    float f = vnoise(vec2(6.0*p.x - p_drift, p.y*23.0 + PLAY*5.0));
    float roll = (n-0.5)*0.14 + (f-0.5)*0.065;
    float span = 0.18 + depth*p_spread + 0.08*p_haze;
    float floorD = max(abs(p.x) - span - roll, abs(p.y+0.43) - 0.5 + roll);
    float bankD = length(p*vec2(1.1, 0.82)) - 0.34*p_haze + roll;
    float d = min(bankD, floorD);
    float light = 1.0-smoothstep(0.02, 0.69,length(p*vec2(1.2,0.95)) + roll);
    vec3 col = mix(mix(c0,c1,0.2+0.7*n),c2,light);
    float edge = 1.0 - smoothstep(0.64,0.98,length(uv*vec2(0.94,1.0)));
    float a = halo(max(0.0,d+0.13),0.3) * edge * (0.4+0.34*n+0.25*f);
    if (EDGE < 0.2) {
      float swale = p.y + 0.045*sin(6.0*p.x + p_drift) + 0.03*(f-0.5);
      float folds = abs(fract((swale + 0.03)*4.3)-0.5);
      float gaps = 0.21*(0.1 + depth*0.085 + 0.14*(n-0.5) - folds);
      float cut = max(d+0.1, -uv.y-0.68+roll);
      cut = max(cut, min(gaps, -p.y-0.24));
      col = mix(col,c1,0.35*smoothstep(0.25,0.5,folds));
      return vec4(inked(col,cut*8.0),fillw(cut,0.06));
    }
    return vec4(col,a);
  }`,
});
