import { defineShape } from '../core/define.ts';

// Point-up prisms. The mouth lies on the working plane; the base is recessed
// away from the observer. Clip both surfaces at the same azimuth as the jaws.
export const paperCell = defineShape({
  name: 'wasp-paper-cell', about: 'A hollow six-sided paper cup with a rolled lip and striated walls.',
  params: { start: 0, sweep: 6, wall: 0.13, depth: 0.3, seed: 1, closed: 1 },
  glsl: `float hexGauge(vec2 q) {
    return max(abs(q.x)*1.15470054, abs(q.y)+abs(q.x)*0.57735027);
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv * 1.45 - vec2(0.0, 0.18);
    float phase = mod(atan(-q.x,-q.y + 0.00001)*0.95492966 - p_start + 6.0, 6.0);
    float cut = p_sweep > 5.999 ? 1.0 : 1.0-smoothstep(p_sweep-0.025,p_sweep+0.025,phase);
    float r = hexGauge(q);
    float base = hexGauge(q + vec2(0.0, p_depth));
    float outer = hexGauge(vec2(q.x, q.y + clamp(-q.y,0.0,p_depth)));
    float fiber = vnoise(q*vec2(7.0,31.0)+p_seed);
    float lip = r-1.0 + 0.021*(fiber-0.5);
    float throat = lip + p_wall;
    float d = max(outer-1.0, -max(throat,base-1.0+p_wall)-0.035);
    float lit = 0.52-0.27*sign(q.x)*step(abs(q.y)*1.732,abs(q.x)) + 0.18*q.y;
    float strata = 0.5+0.5*sin(49.0*(q.y+0.12*abs(q.x))+fiber*3.0);
    vec3 paper = mix(c1,c0,clamp(lit,0.0,1.0))*(0.55+0.17*fiber+0.15*strata);
    vec3 inside = mix(c1,c0,0.16+0.12*fiber)*(0.28+0.25*(1.0-r));
    float shelf = smoothstep(0.97-p_wall,1.0-p_wall,base);
    vec3 lining = mix(inside, paper*(0.63+0.24*q.x),shelf);
    vec3 rim = mix(c0,c2,0.40+0.33*fiber+0.2*q.y);
    rim *= 0.77+0.23*smoothstep(-p_wall,-0.35*p_wall,lip);
    vec3 face = mix(paper,rim,fillw(lip,0.16));
    float hollow = fillw(throat,0.14);
    vec3 col = mix(face,lining,hollow);
    float shell = fillw(d,0.18)*cut;
    float backing = fillw(max(outer-1.0,1.06-p_closed*1.18-outer),0.13);
    float coverage = max(shell,backing);
    return vec4(inked(col,(outer-1.0)*1.55),coverage);
  }`,
});

export const paperWasp = defineShape({
  name: 'paper-wasp-worker', about: 'A narrow-waisted striped paper wasp, bracing its legs as its wings fold.',
  params: { wing: 0.5, reach: 1, bite: 0, wingsOnly: 0 },
  glsl: `float segmentGap(vec2 p, vec2 a, vec2 b) {
    vec2 v = b-a;
    return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.0,1.0));
  }
  float ovalGap(vec2 p, vec2 scale) {
    return (length(p/scale)-1.0)*min(scale.x,scale.y);
  }
  vec4 shape(vec2 uv) {
    vec2 q = vec2(abs(uv.x),uv.y);
    vec3 shade = c1 * 0.21;
    if (p_wingsOnly > 0.5) {
      vec2 hinge = vec2(0.12,-0.29);
      vec2 axis = normalize(vec2(0.48+p_wing*0.58,0.88));
      vec2 v = q-hinge;
      float along = dot(v,axis)/p_reach;
      float crosswise = dot(v,vec2(axis.y,-axis.x));
      float w = ovalGap(vec2(crosswise,along-0.47),vec2(0.144+0.047*along,0.49));
      float vein = min(abs(crosswise-0.035),abs(crosswise+0.15-0.36*along));
      float crossVein = abs(along+crosswise*0.62-0.61);
      vec3 silk = mix(c0,c2,0.45+0.36*along);
      silk = mix(silk,c1,0.72*fillw(min(vein,crossVein)-0.011,0.055));
      silk = mix(silk,c1,0.8*smoothstep(-0.036,-0.015,w));
      return vec4(inked(silk,w*1.7),fillw(w,0.15));
    }
    float legs = 1.0;
    for (int i=0;i<3;i++) {
      float t = float(i)-1.0;
      vec2 root = vec2(0.12,-0.29+t*0.12);
      vec2 knee = vec2(0.40-0.05*t*t,-0.28+t*0.24);
      vec2 foot = vec2(0.51+0.1*t,-0.44+t*0.39+p_bite*0.04);
      legs = min(legs,min(segmentGap(q,root,knee),segmentGap(q,knee,foot))-0.026);
    }
    vec2 feeler = vec2(0.25+0.045*p_bite,-0.88);
    float ant = min(segmentGap(q,vec2(0.09,-0.67),feeler),segmentGap(q,feeler,vec2(0.39,-0.81)))-0.021;
    float waist = segmentGap(q,vec2(0.0,-0.20),vec2(0.0,0.26))-0.067;
    float abdomen = ovalGap(vec2(q.x,q.y-0.51),vec2(0.236-0.14*(q.y-0.43),0.416));
    float thorax = ovalGap(q-vec2(0.0,-0.25),vec2(0.238,0.265));
    float head = ovalGap(q-vec2(0.0,-0.61),vec2(0.246,0.192));
    float jaw = segmentGap(q,vec2(0.09,-0.73),vec2(0.036+0.021*p_bite,-0.866))-0.042;
    float body = min(min(waist,abdomen),min(head,thorax));
    float d = min(body,min(min(ant,legs),jaw));
    float band = smoothstep(0.0,0.14,sin(32.0*(q.y+0.54*q.x*q.x)-0.6));
    vec3 col = mix(shade,c0,band*fillw(abdomen,0.17));
    float mask = min(abs(q.x-0.139+0.12*(q.y+0.29))-0.033,abs(q.y+0.44)-0.038);
    col = mix(col,c0,fillw(mask,0.08)*fillw(thorax,0.16));
    col = mix(col,c0,fillw(head,0.15));
    float eye = ovalGap(q-vec2(0.16,-0.60),vec2(0.085,0.14));
    col = mix(col,shade,fillw(eye,0.09));
    col = mix(col,c2,fillw(length(q-vec2(0.157,-0.552))-0.029,0.045));
    col *= 0.80+0.20*smoothstep(-0.22,0.08,uv.x);
    return vec4(inked(col,body*1.45),fillw(d,0.085));
  }`,
});
