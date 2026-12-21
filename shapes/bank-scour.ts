import { defineShape } from '../core/define.ts';

// The cut is shared by the solid ledge and the moving water. Keeping it in
// bank coordinates leaves a scar even after the crest has passed downstream.
export const bankScour = defineShape({
  name: 'bank-scour',
  about: 'A stratified ledge and a fast inlet sharing a progressively scalloped waterline.',
  params: { land: 0, cut: 0.32, height: 0.53, depth: 0.38, phase: 0, grain: 1, froth: 0.06 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y + 0.19*x - 0.045*sin(5.0*x);
    float grit = vnoise(vec2(32.0*x, p_grain)) - 0.5;
    float rock = vnoise(vec2(12.0*x, p_grain+4.0)) - 0.5;
    float inlet = 1.0-smoothstep(0.04, 0.53, abs(x-0.025+0.05*rock));
    float lip = -0.045 + 0.052*grit + 0.085*rock + p_cut*inlet;
    float along = abs(x+0.025) + 0.07*grit;
    float side = smoothstep(0.46, 0.95, along);
    if (p_land > 0.5) {
      float top = p_height*(1.0-side) + 0.07*rock + 0.036*grit;
      float d = max(max(lip-y, y-top), along-0.81 + 0.12*abs(y-0.25));
      float strata = y + 0.034*sin(9.0*x+p_grain) + 0.024*rock + 0.01*grit;
      float bed = fract(strata*8.5);
      float seam = smoothstep(0.09,0.17,bed)*(1.0-smoothstep(0.82,0.98,bed));
      float grain = vnoise(vec2(x*44.0, y*74.0)+p_grain);
      vec3 soil = mix(c1,c0,0.23+0.42*seam+0.26*grain);
      float shelf = smoothstep(0.005,0.14,y-lip);
      soil *= (0.43+0.48*shelf)*(0.62+0.38*grain);
      float split = vnoise(vec2(x*8.0+p_grain, 1.0));
      float crack = abs(fract(4.3*x+0.14*sin(14.0*strata)+0.12*grit+split+p_grain)-0.5);
      float fissure = (1.0-smoothstep(0.003,0.048,crack))*smoothstep(0.0,0.22,top-y+0.18*split);
      soil *= 1.0-0.59*fissure;
      float turf = smoothstep(0.0,0.019,y-top+0.09+0.04*rock);
      soil = mix(soil, mix(c0,c2,0.19+0.42*grain),turf);
      return vec4(inked(soil,1.9*d),fillw(d,0.12));
    }
    float wake = x-p_phase;
    float wave = 0.024*sin(16.0*wake)+0.036*sin(8.0*wake+1.5);
    float tip = smoothstep(0.71,0.97,abs(x));
    float surface = lip + 0.036 + wave*0.42 - tip*0.15;
    float base = -p_depth + wave + 0.024*grit + tip*(p_depth-0.085);
    float d = max(max(y-surface,base-y),abs(x)-0.95);
    float crossFlow = (surface-y)/max(0.1,surface-base);
    float yFlow = y - 0.48*inlet*p_cut*(1.0-crossFlow) + 0.024*sin(11.0*wake+10.0*y);
    float lane = vnoise(vec2(4.0*wake+2.6*y, yFlow*29.0+p_grain));
    float fleck = vnoise(vec2(15.0*wake, yFlow*52.0));
    float streak = 0.77*lane+0.23*fleck;
    vec3 river = mix(c1,c0,smoothstep(0.14,0.76,streak));
    river = mix(river,c2,0.72*smoothstep(0.69,0.81,streak));
    float boil = vnoise(vec2(22.0*wake, 28.0*y+p_grain));
    float lace = (0.3 + 1.25*boil + 0.42*inlet)*p_froth;
    float white = 1.0-smoothstep(lace-0.017, lace+0.006,surface-y);
    float bubbles = smoothstep(0.62,0.75,boil)*(1.0-smoothstep(lace,3.0*lace,surface-y));
    river = mix(river,c2,max(white,bubbles));
    return vec4(inked(river,3.3*d),fillw(d,0.11));
  }`,
});
