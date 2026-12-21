import { defineShape } from '../core/define.ts';

/** A side-on hound at rest. Both the cast and its narrow penumbra use this contour. */
export const sleepingDog = defineShape({
  name: 'sleeping-dog',
  about: 'A low chin on two outstretched paws, folded ear, swelling ribs and a trailing brush tail.',
  params: { breath: 0, ear: 1, reach: 1, curl: 0, rim: 0, softness: 0.022, tone: 1 },
  glsl: `float ovalDog(vec2 p, vec2 r) {
  return (length(p/r)-1.0)*min(r.x,r.y);
}
float dogLimb(vec2 p, vec2 a, vec2 b, float r, float endR) {
  vec2 v=b-a;
  float t=clamp(dot(p-a,v)/dot(v,v),0.0,1.0);
  return length(p-a-v*t)-mix(r,endR,t);
}
float joinDog(float a, float b, float k) {
  float h=max(k-abs(a-b),0.0)/k;
  return min(a,b)-h*h*k*0.25;
}
vec4 shape(vec2 uv) {
  vec2 q=uv;
  float b=p_breath;
  // The back stretches above the rib cage, not beneath the supporting leg.
  vec2 thorax=q;
  thorax.y-=b*smoothstep(-0.18,0.17,q.y)*(1.0-smoothstep(0.05,0.51,q.x));
  float ribs=ovalDog(thorax-vec2(0.053,-0.005),vec2(0.399,0.227));
  float hip=ovalDog(q-vec2(0.382,-0.009),vec2(0.285,0.231));
  float trunk=joinDog(ribs,hip,0.115);
  float neck=dogLimb(q,vec2(-0.39,-0.007),vec2(-0.143,0.01+b*0.55),0.125,0.183);
  trunk=joinDog(trunk,neck,0.076);
  float knee=ovalDog(q-vec2(0.317,-0.102),vec2(0.215,0.147));
  float hock=dogLimb(q,vec2(0.322,-0.181),vec2(0.036,-0.22),0.079,0.046);
  float leg=joinDog(knee,hock,0.042);
  float tx=clamp((q.x-0.51)/0.415,0.0,1.0);
  vec2 tailPt=vec2(0.51+0.415*tx,-0.064-0.171*sin(2.04*tx)+p_curl*tx*tx);
  float tail=length(q-tailPt)-mix(0.082,0.009,tx*tx);
  float body=joinDog(min(leg,trunk),tail,0.034);
  float toe=-0.804*p_reach;
  float paw=dogLimb(q,vec2(-0.214,-0.168),vec2(toe+0.14,-0.222),0.088,0.046);
  paw=joinDog(paw,ovalDog(q-vec2(toe+0.117,-0.221),vec2(0.091,0.056)),0.022);
  float farPaw=dogLimb(q,vec2(-0.36,-0.134),vec2(toe,-0.177),0.071,0.045);
  farPaw=min(farPaw,ovalDog(q-vec2(toe,-0.177),vec2(0.071,0.051)));
  body=joinDog(body,min(paw,farPaw),0.045);
  vec2 face=q-vec2(0.0,b*0.075);
  float skull=ovalDog(face-vec2(-0.501,0.038),vec2(0.19,0.194));
  float muzzle=dogLimb(face,vec2(-0.568,-0.075),vec2(-0.785,-0.079),0.107,0.071);
  float nose=ovalDog(face-vec2(-0.81,-0.044),vec2(0.056,0.046));
  float head=min(joinDog(skull,muzzle,0.039),nose);
  float ear=dogLimb(face,vec2(-0.435,0.122),vec2(-0.333,0.1-0.196*p_ear),0.084,0.101);
  float d=joinDog(body,min(head,ear),0.022);
  if (p_rim>0.5) {
    float band=abs(d+0.004)-max(p_softness,PIXEL*1.15)*0.5;
    vec3 tint=mix(c0,c1,smoothstep(-0.2,0.23,q.y));
    float a=fillw(band,0.045);
    return vec4(tint*mix(0.39,0.84,smoothstep(-0.22,0.1,q.y)),a);
  }
  float inHead=fillw(head,0.15);
  float inEar=fillw(ear,0.1);
  // Light wraps around the lifted ribs and picks out the folded haunch below.
  float wrap=smoothstep(-0.1,0.19,thorax.y+0.045*sin(7.0*q.x));
  vec3 shade=mix(c1,mix(c0,c2,0.62),wrap*0.85);
  shade=mix(shade,mix(c0,c2,0.58)*0.65,fillw(leg,0.15));
  shade=mix(shade,c1*0.67,fillw(farPaw,0.09));
  shade=mix(shade,c0*0.69,fillw(paw,0.09));
  shade=mix(shade,mix(c0,c1,0.36),inHead);
  shade=mix(shade,c1*0.48,inEar);
  shade=mix(shade,c1*0.23,fillw(nose,0.066));
  vec2 eye=face-vec2(-0.604,0.018);
  float lid=length(vec2(max(abs(eye.x)-0.037,0.0),eye.y-9.0*eye.x*eye.x));
  float seam=abs(ear+0.006);
  float fold=stroke(seam,0.012)*smoothstep(-0.1,0.02,0.01-face.y);
  float glint=ovalDog(face-vec2(-0.825,-0.025),vec2(0.018,0.009));
  float light=max(max(stroke(lid,0.016),fold*0.57),fillw(glint,0.03));
  return vec4(inked(mix(shade*p_tone,c2,light),d*3.0),fillw(d,0.19));
}`,
});

export const dogContact = defineShape({
  name: 'dog-contact',
  about: 'A flattened pool of penumbra below the resting paws.',
  params: { depth: 0.08, width: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float d=(length((uv-vec2(0.0,-0.238))/vec2(p_width,p_depth))-1.0)*p_depth;
  return vec4(inked(mix(c0,c1,smoothstep(-p_depth,0.0,d))*0.34,d*4.0),fillw(d,0.18));
}`,
});
