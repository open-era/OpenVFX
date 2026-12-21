import { defineShape } from '../core/define.ts';

// Use the same cloth coordinates on both sides of the waterline. Only the
// submerged image samples the cloth through the travelling wave slopes.
export const cloakImage = defineShape({
  name: 'cloak-image',
  about: 'A hood, shoulder cape and fluted hem mirrored in broken bands of water.',
  params: { mirror: 0, phase: 0, flare: 0.5, sway: 0.12, chop: 0.06, waves: 7, depth: 0.88, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float t = U * p_motion * 6.2831853 + p_phase;
    float m = p_mirror;
    float z = uv.y * (1.0 - 2.0*m) / mix(1.0, p_depth, m);
    float wave = z*p_waves*6.2831853 - 2.0*t + 1.3*sin(5.0*uv.x + t + 7.0*z);
    float slope = sin(wave) + 0.46*sin(1.72*z*p_waves*6.2831853 + t - uv.x*4.0);
    // Preserve the outline of the narrow hood even on rough water.
    float bend = m*p_chop*(0.28 + 0.85*clamp(z,0.0,1.0))*(1.0-0.46*smoothstep(0.52,0.81,z));
    float y = z + bend*0.22*cos(wave);
    float skirt = clamp(1.0-y/0.7,0.0,1.0);
    float billow = p_sway*skirt*skirt*(0.62 + 0.38*sin(t + 5.0*y));
    float x = uv.x + bend*slope - billow;
    float span = 0.195 + (p_flare-0.195)*pow(skirt,1.35);
    float fold = x/span + 0.055*sin(t + 5.0*y);
    float flutes = cos(fold*11.0 + 0.55*sin(t + 2.0*fold));
    float hem = 0.033 + 0.018*flutes + 0.026*fold*fold + 0.014*sin(5.0*fold-t);
    float cloth = max(abs(x)-span, max(hem-y, y-0.697+0.95*x*x));
    float crown = clamp((y-0.69)/0.255,0.0,1.0);
    float hx = x + 0.071*crown*crown;
    float hood = max(abs(hx)-0.145*sqrt(max(0.0,1.0-crown*crown)), max(y-0.945,0.637-y));
    float cape = max(abs(x)-0.225+0.35*(y-0.55), max(y-0.733+0.53*abs(x), 0.515+0.32*abs(x)-y));
    float d = min(hood,min(cape,cloth));
    float bright = smoothstep(-0.8,0.95,flutes)*0.68 + 0.16*(1.0-fold);
    vec3 dye = mix(c1,c0,clamp(bright,0.0,1.0));
    float slit = abs(fold+0.04*sin(9.0*y+t)) - 0.19*skirt;
    dye = mix(dye,c2,fillw(abs(y-hem-0.048)-0.022,0.045));
    dye = mix(dye,c2,fillw(slit-0.074,0.07));
    dye = mix(dye,c1*0.53,fillw(slit,0.06));
    float collar = 0.515+0.32*abs(x);
    vec3 mantle = mix(c0,c1,smoothstep(-0.12,0.13,x));
    mantle = mix(mantle,c2,fillw(abs(y-collar-0.018)-0.013,0.05));
    dye = mix(dye,mantle,fillw(cape,0.12));
    vec3 silk = mix(c0,c1,smoothstep(-0.12,0.06,hx+0.026*sin(y*21.0)));
    silk = mix(silk,c2,fillw(abs(y-0.65-0.27*abs(x))-0.013,0.04));
    float opening = length(vec2(hx-0.018,(y-0.762)*0.92))-0.091;
    silk = mix(silk,c2,fillw(opening-0.013,0.06));
    silk = mix(silk,c1*0.38,fillw(opening,0.06));
    dye = mix(dye,silk,fillw(max(hood,0.636+0.27*abs(x)-y),0.12));
    dye = mix(dye,c2,fillw(length(vec2(x,y-0.601))-0.033,0.04));
    float seam = cos(wave)+0.17*sin(13.0*uv.x+z*17.0+t);
    float tear = m*smoothstep(0.86,0.94,seam)*smoothstep(0.0,0.19,z);
    dye = mix(dye,c1,m*(0.2+0.16*sin(wave)));
    float a = fillw(d,0.16)*(1.0-tear)*smoothstep(0.0,0.016,z);
    return vec4(inked(dye,2.8*d), a);
  }`,
});

export const cloakWake = defineShape({
  name: 'cloak-wake',
  about: 'Broken elliptical wave fronts with narrow flashes on their near edges.',
  params: { phase: 0, spread: 0.84, thickness: 0.012, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float t = U*p_motion*6.2831853 + p_phase;
    vec2 q = vec2(uv.x/p_spread, (uv.y+0.02)*5.4);
    float r = length(q);
    float fronts = 3.0*r - U*p_motion + 0.036*sin(10.0*q.x+t);
    float crest = abs(fract(fronts)-0.5)/3.0;
    float cut = sin(11.0*q.x+2.0*q.y+t) + 0.42*sin(23.0*q.x-2.0*t);
    float w = max(PIXEL*0.55,p_thickness*(1.0+0.38*sin(t+q.x*9.0)));
    float a = stroke(crest*0.24,w)*smoothstep(0.08,0.27,r)*(1.0-smoothstep(0.77,0.99,r));
    a *= smoothstep(-0.68,-0.38,cut) * (1.0-smoothstep(0.01,0.085,uv.y));
    return vec4(mix(c0,c1,smoothstep(-0.35,0.87,cut)),a);
  }`,
});
