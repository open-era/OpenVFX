import { defineShape } from '../core/define.ts';

export const groundSilk = defineShape({
  name: 'mist-web-silk',
  about: 'Tensioned spokes with scalloped silk stretched between them and dew at the crossings.',
  params: { rays: 9, rows: 4, sag: 0.2, width: 0.017, phase: 0, seed: 0, surge: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv)*1.16;
    float a = atan(uv.y, uv.x + 0.00001);
    float angle = a + 0.033*sin(3.0*a+p_seed) + 0.019*cos(5.0*a-p_seed);
    float span = 6.2831853/p_rays;
    float t = abs(fract(angle/span + 0.5)-0.5);
    float ray = r*sin(t*span);
    float tension = 1.0 + 0.053*sin(3.0*a-p_seed) + 0.034*cos(2.0*a+p_seed);
    float bow = 1.0 - p_sag*4.0*t*(1.0-t);
    float reach = tension*bow;
    float gap = 0.76/p_rows;
    float row = clamp(floor(r/(reach*gap)+0.5),1.0,p_rows);
    float arc = abs(r - row*gap*reach);
    float spoke = max(ray, r-0.895*tension);
    float ripple = 0.5+0.5*cos(p_phase-5.4*r);
    float light = mix(0.48,ripple,p_surge);
    float thread = p_width*(0.75+0.55*light);
    float bead = length(vec2(ray, r-row*gap*tension));
    float knot = mix(1.3,2.5,light)*thread;
    float dist = min(min(spoke-0.64*thread,arc-0.5*thread),bead-knot);
    float body = stroke(spoke,1.28*thread);
    body = max(body,stroke(arc,thread));
    body = max(body,fillw(bead-max(knot,0.64*PIXEL),0.036));
    body = max(body,fillw(r-2.8*thread,0.07));
    vec3 silk = mix(c0,c1,0.28+0.72*light);
    silk = mix(silk,c2,0.92*fillw(bead-knot*0.72,0.025));
    silk = mix(silk,c2,fillw(r-2.0*thread,0.05));
    if (EDGE < 0.2) return vec4(silk,body);
    float bloom = halo(max(dist,0.0),thread*4.8)*(0.21+0.39*light);
    return vec4(mix(c0,silk,body),max(bloom,body));
  }`,
});

export const silkBreath = defineShape({
  name: 'mist-web-breath',
  about: 'A low, curling veil of vapour with a denser folded edge and a torn crown.',
  params: { seed: 1, phase: 0, swell: 0.7, curl: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
    float h = (uv.y+0.14)/(0.54+0.62*p_swell);
    vec2 orbit = vec2(cos(p_phase),sin(p_phase));
    float drift = sin(h*5.8+p_seed+0.9*orbit.x);
    vec2 q = vec2(uv.x-p_curl*h*drift, h);
    float fold = fbm(q*vec2(3.3,2.6) + vec2(p_seed,1.3) + orbit*0.6);
    float eddy = vnoise(q*vec2(6.0,4.0)+fold*2.6-orbit.yx+p_seed);
    float x = q.x + (fold-0.5)*0.48 + 0.14*sin(10.0*h+orbit.y+p_seed);
    float width = (0.3+0.28*p_swell)*(0.63+0.36*h);
    float d = length(vec2(x/max(0.08,width), (h-0.38)*2.17))-0.82;
    d = d*0.38 + (0.52-fold)*0.63 + (0.5-eddy)*0.24;
    d = max(d, max(abs(uv.x),abs(uv.y))-0.94);
    float lip = abs(x - 0.17*cos(h*6.0+p_seed) - 0.11*orbit.y);
    vec3 fog = mix(c0,c1,smoothstep(0.08,0.75,h+0.31*fold));
    fog = mix(fog,c2,0.63*fillw(lip-0.065,0.12));
    if (EDGE < 0.2) {
      float edge = d+0.045;
      vec3 band = mix(c0,c1,step(0.25,h+0.23*eddy));
      band = mix(band,c2,fillw(lip-0.078,0.13));
      return vec4(inked(band,edge*1.7),fillw(edge,0.1));
    }
    float density = fillw(d,0.52)*(0.3+0.65*eddy);
    return vec4(fog,density*(0.46+0.54*p_swell));
  }`,
});
