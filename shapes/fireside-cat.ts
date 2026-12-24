import { defineShape } from '../core/define.ts';

export const curledTabby = defineShape({
  name: 'curled-tabby',
  about: 'A resting tabby with its cheek on its paws, a tucked striped tail and a rising rib cage, split into its painted layers.',
  params: { breath: 0.05, ear: 0.2, stripe: 1, tip: 0.02, heat: 0.8, part: 0 },
  glsl: `float oval(vec2 q, vec2 r) {
    return (length(q/r)-1.0)*min(r.x,r.y);
  }
  float lineCat(vec2 p, vec2 a, vec2 b) {
    vec2 v=b-a;
    return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.0,1.0));
  }
  float earCat(vec2 q, float h) {
    float x=q.x-q.y*0.32;
    return max(-q.y, (abs(x)+q.y*0.50-h*0.50)*0.89)-0.013;
  }
  vec4 shape(vec2 uv) {
    // Scale the ribs about the floor so that the paws stay planted.
    vec2 b=uv-vec2(0.312,-0.325);
    b.y/=1.0+p_breath*1.65;
    b.y-=0.305;
    float body=oval(b,vec2(0.535,0.333));
    float chest=oval(b+vec2(0.265,0.045),vec2(0.327,0.29));
    float flank=min(body,chest);
    float rib=b.x+0.6*b.y*b.y+0.05*b.y;
    float taper=clamp((b.y+0.045)*3.3,0.0,1.0);
    float stripes=min(abs(rib+0.168),min(abs(rib-0.012),abs(rib-0.194)));
    float bars=fillw(stripes-0.053*p_stripe*taper,0.09)*smoothstep(-0.035,0.10,b.y);
    vec3 shade=c1*0.62;
    vec3 coal=mix(c0,c1,0.55)*0.105;
    vec3 coat=mix(shade,c0,0.34+0.5*smoothstep(-0.18,0.26,b.y));
    coat=mix(coat,shade,0.84*bars);
    float rim=fillw(-flank-0.028,0.07)*smoothstep(-0.05,0.29,b.y);
    coat=mix(coat,c2,p_heat*(rim*0.6+0.26)*(1.0-smoothstep(-0.18,0.48,b.x)));
    float haunch=oval(b-vec2(0.21,-0.136),vec2(0.244,0.266));
    coat=mix(coat,shade,0.62*stroke(haunch,0.017)*(1.0-smoothstep(0.03,0.25,b.x)));

    // The banded tail follows the haunch, curling up slightly at its free end.
    float tx=clamp(uv.x,0.045,0.632);
    float ty=-0.283+0.20*(tx-0.37)*(tx-0.37)+p_tip*(1.0-smoothstep(0.05,0.38,tx));
    float tail=length(uv-vec2(tx,ty))-0.103;
    vec2 curl=uv-vec2(0.619,-0.076);
    float turn=length(vec2(min(curl.x,0.0),max(curl.y,0.0)));
    tail=min(tail,length(vec2(length(curl)-0.19,turn))-0.102);
    float bands=cos(32.0*(uv.x+0.27*uv.y+0.83*max(uv.y+0.22,0.0)));
    vec3 tuft=mix(c0*0.78,shade,0.87*fillw(bands*0.035+0.011,0.08));
    tuft=mix(tuft,c2*0.94,fillw(uv.x+0.2*uv.y-0.060,0.08));
    vec3 tailCoat=mix(coal,tuft,fillw(tail+0.016,0.08));

    float paw=min(oval(uv+vec2(0.42,0.294),vec2(0.159,0.085)),oval(uv+vec2(0.152,0.302),vec2(0.14,0.076)));
    float toes=min(abs(uv.x+0.495),abs(uv.x+0.447));
    vec3 socks=mix(c2,c0,0.35+0.23*uv.x);
    socks=mix(socks,coal,fillw(toes-0.007,0.05)*smoothstep(0.32,0.36,-uv.y));
    vec3 pawCoat=mix(coal,socks,fillw(paw+0.013,0.08));

    vec2 h=uv-vec2(-0.24,-0.054+0.16*p_breath);
    h=vec2(0.992*h.x+0.126*h.y,0.992*h.y-0.126*h.x);
    vec2 a=vec2(abs(h.x),h.y);
    vec2 e=a-vec2(0.185,0.087);
    float ear=earCat(e,p_ear);
    float face=oval(h,vec2(0.309,0.244));
    float head=min(ear,face);
    vec3 fur=mix(c0,shade,smoothstep(-0.23,0.4,h.x)*0.70);
    fur=mix(fur,c2,p_heat*(0.49+0.50*fillw(-head-0.058,0.07))*(1.0-smoothstep(-0.20,0.09,h.x)));
    float inner=earCat(e-vec2(0.007,0.019),p_ear-0.072);
    fur=mix(fur,c2*0.72,fillw(inner,0.08)*fillw(-face-0.005,0.08));
    float blaze=min(a.x-0.19*(a.y-0.069),abs(a.x-0.076-0.30*a.y)-0.17*(a.y-0.095));
    fur=mix(fur,shade,0.88*fillw(blaze*p_stripe-0.009,0.08)*smoothstep(0.064,0.114,a.y));
    float cheek=oval(a-vec2(0.051,-0.126),vec2(0.081,0.061));
    fur=mix(fur,mix(c2,c0,0.22),fillw(cheek,0.10));
    float lid=abs(a.y+0.021-4.9*(a.x-0.14)*(a.x-0.14));
    float eyes=max(lid-max(0.013,PIXEL*0.53),abs(a.x-0.14)-0.074);
    float nose=max(abs(a.y+0.089)-0.022,a.x-0.032-0.57*(a.y+0.09));
    float smile=max(abs(length(a-vec2(0.036,-0.107))-0.036)-0.006,a.y+0.109);
    float marks=min(eyes,min(nose,smile));
    fur=mix(fur,coal,fillw(marks,0.042));
    vec3 headCoat=mix(coal,fur,fillw(head+0.015,0.08));
    float w=min(lineCat(a,vec2(0.185,-0.092),vec2(0.352,-0.063)),lineCat(a,vec2(0.186,-0.117),vec2(0.339,-0.143)));
    float whiskers=stroke(w,0.010);

    // Each painted layer is drawn on its own, so the hearth can stand the tabby's parts at different depths.
    if (p_part < 0.5) {
      coat=mix(coal,coat,fillw(flank+0.014,0.08));
      return vec4(inked(coat,flank*2.8),fillw(flank,0.14));
    }
    if (p_part < 1.5) {
      tailCoat=mix(coal,tailCoat,fillw(tail+0.014,0.08));
      return vec4(inked(tailCoat,tail*2.8),fillw(tail,0.14));
    }
    if (p_part < 2.5) {
      pawCoat=mix(coal,pawCoat,fillw(paw+0.014,0.08));
      return vec4(inked(pawCoat,paw*2.8),fillw(paw,0.14));
    }
    headCoat=mix(coal,headCoat,fillw(head+0.014,0.08));
    return vec4(mix(inked(headCoat,head*2.8),c2,whiskers),max(fillw(head,0.14),whiskers));
  }`,
});

export const hearthTongues = defineShape({
  name: 'hearth-tongues',
  about: 'Three tongues split from one ember bed with a hot lower heart.',
  params: { sway: 0, heat: 0.8, height: 1, tint: 0 },
  glsl: `float lickCat(vec2 p, float h, float width, float lean) {
    float t=clamp(p.y/h,0.0,1.0);
    p.x-=lean*t*t+(0.038+p_sway)*sin(6.0*t)*t;
    return length(vec2(p.x,p.y-t*h)) - width*(1.0-t*t)*(1.0+0.18*sin(7.0*t));
  }
  vec4 shape(vec2 uv) {
    // Centred on the tongues so an upright fire volume can fill the same box as the drawn fallback.
    vec2 q=vec2(0.0,0.25)+uv*vec2(0.32,0.68);
    float h=p_height*(0.38+0.25*p_heat);
    float tongues=lickCat(q,h,0.086,-0.03+p_sway);
    tongues=min(tongues,lickCat(q-vec2(0.067,0.012),h*0.59,0.062,0.036-p_sway));
    tongues=min(tongues,lickCat(q+vec2(0.07,0.011),h*0.45,0.052,-0.047));
    float hot=lickCat(q,h*0.65,0.064,-0.028);
    vec3 base=mix(c1,c0,0.7*p_tint);
    vec3 fire=mix(base,c0,0.2*(1.0-fillw(hot,0.16)));
    fire=mix(fire,c1,p_tint*fillw(-tongues-0.024,0.08));
    fire=mix(fire,mix(base,c2,0.58),fillw(hot+0.019,0.09));
    float coals=min(length(q+vec2(0.087,0.081))-0.056,length(q+vec2(0.004,0.094))-0.048);
    coals=min(coals,length(q-vec2(0.085,-0.08))-0.06);
    vec3 crust=mix(base*0.23,base,p_heat*fillw(coals+0.018,0.05));
    fire=mix(fire,crust,fillw(coals,0.08));
    float d=min(tongues,coals);
    return vec4(inked(fire,d*3.8),fillw(d,0.14));
  }`,
});

export const hearthWash = defineShape({
  name: 'hearth-wash',
  about: 'A fan of firelight reflected on the floor in diminishing streaks.',
  params: { pool: 1, heat: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q=vec2(uv.x+0.02,uv.y*0.45);
    float d=length(q/vec2(0.966,0.145*p_pool))-1.0;
    float reflection=length((q+vec2(0.626,0.055))/vec2(0.285,0.039*p_pool))-1.0;
    float lip=length((q+vec2(0.41,0.12))/vec2(0.31,0.014*p_pool))-1.0;
    vec3 col=mix(c0*0.53,c1*0.67,p_heat*(1.0-smoothstep(-0.8,0.33,uv.x)));
    col=mix(col,mix(c1,c2,0.27),p_heat*fillw(min(reflection,lip),0.2));
    return vec4(col,fillw(min(d,lip)*0.11,0.25));
  }`,
});
