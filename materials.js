// materials.js: every material in the library.
// To add one, copy an entry. `glsl` writes into o: c colour (linear), h height 0-1, r roughness, m metalness, a alpha.
// `uv` runs 0-1 across one seamless tile. Every key in `params` is available in the GLSL under its own name.
// label: how a look is named on the board, with * standing for the look.
// micro: [cells per tile, slope] of the fine surface grain, if the group default does not suit.
// tile: real width of one tile in metres. view: tiles shown on a standard sample. depth: relief as a fraction of the tile.

const C = (key, label, def) => ({ key, label, type: 'color', def });
const R = (key, label, min, max, def, step = 0.01) => ({ key, label, type: 'range', min, max, def, step });
const S = (key, label, options, def = 0) => ({ key, label, type: 'select', options, def });

export const GROUPS = ['Wood', 'Stone', 'Mineral', 'Ceramic', 'Textile', 'Metal', 'Other'];

export const MATERIALS = [
/* ---------- Season of Ireland ---------- */
{ id: 'fleece', label: '* fleece', name: 'Sheep fleece', group: 'Textile', tile: 0.35, view: 1.0, depth: 0.04, micro: [200, .4], shape: 'swatch', physical: p => ({ sheen: .8, sheenRoughness: mix(.5, .3, p.damp) }),
  params: [C('c1', 'Wool', '#f1e9da'), C('c2', 'Underwool', '#c3ae8c'), R('locks', 'Lock count', 10, 40, 22, 1), R('length_', 'Length', 0, 1, .5), R('curl', 'Curl', 0, 1, .6), R('damp', 'Damp', 0, 1, 0)],
  looks: { 'Lamb': {}, 'Mountain sheep': { c1: '#e2d7c2', c2: '#8d7c65', length_: .9, curl: .35, locks: 16 }, 'Black sheep': { c1: '#3c3430', c2: '#1a1614' }, 'Jacob brown': { c1: '#8a6a4c', c2: '#4a3524' }, 'Dyed moss': { c1: '#a3b583', c2: '#5f7449' }, 'Caught in the rain': { damp: 1, c1: '#d8cdb8', c2: '#86765c', length_: .8 } },
  glsl: `float n=locks;vec2 w=vec2(gn(uv*n,vec2(n)),gn(uv*n+5.,vec2(n)))*.6;float H=0.,sh=0.;for(int l=0;l<3;l++){float fl=float(l);vec2 p=uv*n+w+fl*.37,ip=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=ip+vec2(x,y),r=h2(mod(c,n)+fl*40.),d=rot(r.x*6.28)*(p-c-r);d.x*=.62;float L=length(d);if(L<.85){float s=.5+.5*sin(d.y*mix(16.,30.,r.y)+sin(d.x*mix(3.,11.,curl)+r.y*6.)*2.2);float h=(1.-L*L*1.35)*(.55+.4*r.x)+.22*(s-.5)*(1.-L);if(h>H){H=h;sh=s;}}}}
  float f=vn(uv*280.,vec2(280.));o.h=clamp(H,0.,1.);o.c=mix(c2,c1,clamp(H*.95+.4*(sh-.5)+.15*(f-.5),0.,1.));o.c*=mix(.6,1.,ss(.1,.6,H))*mix(1.,.72,damp);o.r=mix(.95,.42,damp*(.4+.6*sh));` },

{ id: 'snow', label: '*', name: 'Snow', group: 'Other', tile: 3, view: .4, depth: 0.075, micro: [220, .03], shape: 'tile',
  params: [C('c1', 'Snow', '#e8eff6'), C('c2', 'Hollows', '#d8e3ec'), R('drift', 'Drifts', 0, 1, .5), R('powder', 'Powder', 0, 1, .5), R('spark', 'Sparkle', 0, 1, .4)],
  looks: { 'Soft snow': {}, 'Deep drifts': { drift: 1, powder: .4 }, 'Flat and fine': { drift: .12, powder: .7 }, 'Evening snow': { c1: '#e1e6f1', c2: '#c3cde2', spark: .8 } },
  glsl: `float big=gn(uv*5.+3.,vec2(5.)),mid=gn(uv*13.+5.,vec2(13.)),small=gn(uv*29.+1.,vec2(29.));float grain=gn(uv*112.,vec2(112.))+.5*gn(uv*300.+9.,vec2(300.));
  float h=.5+(big*.105+mid*.05)*drift*2.+small*.013*(.4+1.2*drift)+grain*.0072*powder*2.;
  float low=ss(.5,.2,h)*.6;o.c=mix(c1,c2,low)*(1.+.02*grain*powder);o.r=.84;
  vec2 g=uv*400.,gi=floor(g),gf=g-gi-.5;vec2 s1=h2(gi+31.),s2=h2(gi+77.);float glint=step(s1.x,spark*.03)*(1.-ss(.25,.5,length(gf)));h+=glint*dot(gf,s2-.5)*.012;o.r=mix(o.r,.08,glint);o.c=mix(o.c,vec3(.95),glint*.7);o.h=clamp(h,0.,1.);` },

{ id: 'snowtracks', label: '*', name: 'Snow, trodden and icy', group: 'Other', tile: 1.2, view: .55, depth: 0.02, micro: [200, .1], shape: 'tile', physical: p => ({ sheen: .3, sheenRoughness: .6 }),
  params: [C('c1', 'Snow', '#edf0f1'), C('c2', 'Hollows', '#cddbe6'), S('kind', 'Kind', ['Powder', 'Wind-blown', 'Trodden', 'Frozen crust'], 0), R('drift', 'Drifts', 0, 1, .5), R('crumbs', 'Crumbs', 0, 1, .45), R('spark', 'Sparkle', 0, 1, .5), R('wet', 'Wet', 0, 1, 0)],
  looks: { 'Fresh powder': {}, 'Wind-blown': { kind: 1, drift: .6, crumbs: .2 }, 'Trodden path': { kind: 2, c1: '#e8ebec', c2: '#c2d0db', crumbs: .7, spark: .25 }, 'Frozen crust': { kind: 3, c1: '#e6edf0', c2: '#b4cbd9', crumbs: .15, spark: .8 }, 'Slush': { kind: 2, drift: .8, c1: '#d3d8d9', c2: '#93a2ab', wet: .85, crumbs: .8, spark: .1 }, 'Evening snow': { c1: '#e3e6ef', c2: '#b9c4dc', spark: .8 } },
  glsl: `vec2 wv=.35*vec2(gn(uv*11.,vec2(11.)),gn(uv*11.+5.,vec2(11.)));float soft=gn(uv*8.+wv,vec2(8.))*.6+gn(uv*17.+4.,vec2(17.))*.4,fine=fb(uv*70.,vec2(70.),4),rough1=gn(uv*150.,vec2(150.))+.6*gn(uv*300.+7.,vec2(300.));
  float h=.52+soft*.5*drift+fine*.07,r=.82,ice=0.,press=0.;
  if(kind<.5){vec4 v=vo(uv*30.+wv*2.,vec2(30.),.95);h+=(.5-v.x)*.09+rough1*.018;}
  else if(kind<1.5){float ph=uv.y*15.+1.3*gn(uv*4.+2.,vec2(4.))+.55*gn(uv*12.,vec2(12.)),f=fract(ph),am=.35+.65*vn(vec2(uv.x*9.,floor(ph)+.5),vec2(9.,15.));float ridge=ss(0.,.7,f)*(1.-ss(.7,1.,f));h+=(ridge-.45)*.3*am*(.4+drift)+rough1*.012;r=.78;}
  else if(kind<2.5){h+=rough1*.03+fine*.05;vec2 bend=vec2(gn(uv*16.,vec2(16.)),gn(uv*16.+9.,vec2(16.)));for(int l=0;l<4;l++){float fl=float(l);vec2 p=uv*4.+fl*vec2(.37,.61),ip=floor(p);for(int y=-1;y<=1;y++){for(int x=-1;x<=1;x++){vec2 c=ip+vec2(float(x),float(y)),q=h2(mod(c,4.)+fl*17.+3.),t=h2(mod(c,4.)+fl*17.+60.);
    if(t.x<.85){float old=clamp(1.-fl*.36+.3*t.y+wet*.8,0.,1.);vec2 d=rot(q.x*1.1-.55+step(.5,q.y)*3.1416+fl*.7)*(p-c-.5-(vec2(q.y,t.y)-.5)*.6)*300.+bend*mix(3.,14.,old);d.x+=(t.y>.5?1.:-1.)*d.y*d.y*.0009;
     float a=min(min(length((d-vec2(0.,42.))/vec2(47.,92.)),length((d+vec2(0.,88.))/vec2(36.,50.))),length((d+vec2(0.,38.))/vec2(29.,62.)))*(1.+.12*fine),in1=1.-ss(mix(.82,.45,old),mix(1.02,1.25,old),a),rim=ss(.88,1.08,a)*(1.-ss(1.08,1.5,a))*(1.-old);
     float bar=ss(.1,.6,abs(fract(d.y/21.)-.5)*2.)*(1.-ss(.62,.84,a))*(1.-ss(.1,.5,old))*(1.-ss(.3,.62,fine+.12));
     h=mix(h,mix(.31,.38,old)+.05*t.x+bar*.09+fine*.07+rough1*.016,in1*mix(.95,.7,old))+rim*.08*(.3+1.1*vn(uv*52.,vec2(52.)));press=max(press*(1.-in1*.3),in1*(1.-old));}}}}r=.78-.12*press;}
  else{vec3 v=ve(uv*7.+wv*1.8,vec2(7.),1.);float some=ss(.05,.4,gn(uv*6.+8.,vec2(6.))+.12),cut1=(1.-ss(.004,.03,v.x))*some;vec2 t=h2(v.yz+6.);ice=ss(-.25,.35,gn(uv*10.+3.,vec2(10.))+.15);h=.5+soft*.2*drift+(t.x-.5)*.09*some+ice*.05-cut1*.12+rough1*.02*(1.-ice)+fine*.02;r=mix(.78,.26+.2*vn(uv*24.,vec2(24.)),ice);}
  vec4 cr=vo(uv*76.+wv*2.+.35*vec2(fine,rough1*.5),vec2(76.),1.);vec2 cq=h2(cr.zw+21.);float lump=(1.-ss(.05,.12+.36*cq.y*cq.y,cr.x+rough1*.05))*step(cq.x,crumbs*(.3+.35*press));h+=lump*(.03+.07*cq.y)*(1.-.5*press);
  float low=ss(.6,.24,h);vec3 c=mix(c1,c2,clamp(low*(kind<.5?.4:.75)+(-fine)*.1,0.,1.));c=mix(c,c1*.985,lump*.6);c=mix(c,c2,ice*.45);
  vec2 g=uv*430.,gi=floor(g),gf=g-gi-.5;vec2 s1=h2(mod(gi,430.)+31.),s2=h2(mod(gi,430.)+77.);float glint=step(s1.x,spark*.06)*(1.-ss(.3,.5,length(gf)));h+=glint*dot(gf,s2-.5)*.07;r=mix(r,.07,glint);
  float pool=wet*ss(.5,.3,h);c*=1.-.14*wet-.22*pool;r=mix(r,.08,clamp(pool*1.1+wet*.35,0.,1.));h=mix(h,max(h,.3),wet);
  o.c=clamp(c,0.,.93);o.h=clamp(h,0.,1.);o.r=clamp(r,.06,1.);` },

{ id: 'turf', label: '*', name: 'Synthetic grass', group: 'Other', tile: 0.51, view: .5, depth: 0.02, micro: [200, .04], shape: 'tile',
  params: [C('c1', 'Light blades', '#8fa84e'), C('c2', 'Dark blades', '#4f6e31'), C('c3', 'Thatch', '#a08a55'), S('lay', 'Lay', ['Brushed one way', 'Loose', 'Striped'], 0), S('mark', 'Marking', ['None', 'White line'], 0), R('pile', 'Pile height', 0, 1, .5), R('dense', 'Density', 0, 1, .6), R('bend', 'Trodden down', 0, 1, .35), R('thatch', 'Thatch amount', 0, 1, .55)],
  looks: { 'Shop lawn': {}, 'Match pitch': { c1: '#6f9440', c2: '#3c5f2b', lay: 2, thatch: .1, pile: .35, dense: .85, bend: .25 }, 'Pitch with line': { c1: '#6f9440', c2: '#3c5f2b', mark: 1, thatch: .1, pile: .35, dense: .85, bend: .25 }, 'Wild meadow': { c1: '#a9b56f', c2: '#6d8341', lay: 1, pile: 1, dense: .45, bend: .5, thatch: .5 }, 'Putting green': { c1: '#7fa152', c2: '#55793b', pile: 0, dense: 1, bend: .1, thatch: 0 }, 'Winter turf': { c1: '#a39a5c', c2: '#5f6638', c3: '#b39a66', thatch: .55 } },
  glsl: `float base=vn(uv*vec2(150.,60.),vec2(150.,60.));o.c=mix(c3*.16,c2*.42,.55+.35*base);o.h=.04+.08*base;o.r=.9;float H=.04+.08*base,ny=floor(mix(34.,15.,pile)+.5),wide=mix(.2,.27,dense);
  for(int i=0;i<10;i++){float fi=float(i),old=fi<1.5?1.:0.;if(old<.5||thatch>.01){
   vec2 ab=vec2(3.,1.);float turned=0.;if(i==0||i==2){ab=vec2(1.,1.);}if(i==1||i==5){ab=vec2(1.,-1.);}if(i==3){ab=vec2(2.,1.);turned=1.;}if(i==4){ab=vec2(2.,-1.);}if(i==6){ab=vec2(2.,1.);}if(i==7){ab=vec2(4.,-1.);}if(i==8){ab=vec2(1.,0.);}
   if(lay>.5&&lay<1.5&&mod(fi,2.)>.5){turned=1.-turned;}vec2 q=turned>.5?uv.yx:uv;
   float K=floor(mix(74.,118.,dense)/ab.x),far=ny+floor(mod(fi*3.,7.));vec2 per=vec2(K,far),off=vec2(.37,.61)*fi,p=vec2(dot(ab,q)*K,q.y*far)+off;
   for(int y=-1;y<=0;y++){for(int x=-1;x<=1;x++){vec2 c=floor(p)+vec2(float(x),float(y)),w=mod(c,per),r=h2(w+fi*41.),g=h2(w+fi*41.+500.);
    float ry=(c.y+r.y+.4-off.y)/far,rx=fract(((c.x+.5-off.x)/K-ab.y*ry)/ab.x);if(turned>.5){rx=fract(ry);}float band=step(.5,rx);
    float t=(p.y-c.y-r.y)/(.5+.5*g.x);if(lay>1.5&&band>.5){t=1.-t;}
    if(t>0.&&t<1.&&!(old>.5&&g.y>thatch)){float cur=old>.5?.55*sin(t*11.+r.x*6.):(g.y-.5)*1.7*t*t,dx=p.x-c.x-.5-(r.x-.5)*.6-cur,hw=wide*(old>.5?.7:.8+.4*r.x)*(1.-pow(t,3.)),e=abs(dx)/max(hw,.001);
     if(e<1.){float up=sin(min(1.,t*mix(1.05,1.5,bend))*1.5708)*mix(1.,.72,bend*t),h=.05+fi*.026+.2*r.x+.4*up*(old>.5?.45:1.)+.07*(1.-e*e)+.03*ss(.3,0.,e)+old*.13*thatch;
      if(h>H){H=h;vec3 a=mix(c2,c1,clamp(g.x*.8+fi*.03-.05,0.,1.));if(mark>.5&&abs(rx-.5)>.42){a=vec3(.76,.77,.72);}if(lay>1.5){a*=mix(.8,1.12,band);}
       a=old>.5?c3*(.65+.6*g.y):a*(.5+.62*up)*(1.+.18*ss(.3,0.,e));o.c=a;o.r=old>.5?.8:mix(.52,.36,up)+.1*e;}}}}}}}
  o.h=clamp(H,0.,1.);` },

{ id: 'aran', label: '* Aran knit', name: 'Aran cable knit', group: 'Textile', tile: 0.32, view: 1.0, depth: 0.05, shape: 'swatch', physical: p => ({ sheen: .5, sheenRoughness: .6 }),
  params: [C('c1', 'Yarn', '#eee5d2'), C('c2', 'Shade', '#c9b897'), R('panels', 'Cable panels', 1, 4, 2, 1), R('yarn', 'Yarn thickness', 0, 1, .55), R('raise', 'Raised cables', 0, 1, .6), R('mel', 'Mélange', 0, 1, .2)],
  looks: { 'Cream': {}, 'Moss': { c1: '#8c9d6d', c2: '#5c6d44' }, 'Oat': { c1: '#cdb996', c2: '#94805c' }, 'Heather': { c1: '#8f7690', c2: '#5e4b63' }, 'Bog': { c1: '#5a4636', c2: '#33261c' } },
  glsl: `float nx=panels*16.,ny=panels*24.;vec2 p=uv*vec2(nx,ny);float px=mod(p.x,16.),base=p.x-px;float H=0.;vec3 col=c2*.28;float w=mix(.17,.25,yarn);
  for(int j=-2;j<=2;j++){float r=floor(p.y)+float(j),ry=r+.5;for(int q=-1;q<=1;q++){float cx=floor(p.x)+float(q),k=mod(cx,16.);if(k>1.5&&k<7.5)continue;float mo=k>9.5?mod(k+r,2.):1.;vec2 d=vec2(p.x-cx-.5,p.y-ry);if(mo>.5){float e=length(vec2(d.x*.95,d.y*2.1+cos(d.x*5.)*.3));float h=.3*sqrt(max(0.,1.-e*e*1.6));if(h>H){H=h;col=c1*mix(.42,.82,h*3.);}}
    else{d.x=abs(d.x)-.235;d.x-=d.y*.13;float e=length(vec2(d.x/w,d.y/.95));if(e<1.){float h=sqrt(1.-e*e)*.42+.1;if(h>H){H=h;col=c1*mix(.45,.95,h*1.8);}}}}}
  if(px>.8&&px<8.6)for(int j=-2;j<=2;j++){float r=floor(p.y)+float(j);for(int k=0;k<6;k++){float b=k<3?0.:3.1415927,th=PI*(p.y)/12.+b,X=base+4.98+1.55*cos(th)+(mod(float(k),3.)-1.)*.93,lf=sin(th)*(k<3?1.:1.);vec2 d=vec2(p.x-X,p.y-r-.5);float sd=d.x>0.?1.:-1.;d.x=abs(d.x)-.225;d.x-=d.y*.12;float e=length(vec2(d.x/w,d.y/.95));if(e<1.){float edge=1.-.22*abs(mod(float(k),3.)-1.);float h=(sqrt(1.-e*e)*.3+.34+.1*(.5-d.y)+raise*(.2+.2*lf))*edge;if(h>H){H=h;float tw=.5+.5*sin((d.x*1.4-d.y*sd*.5)*40.);col=mix(c1,c2,mel*h1(vec2(mod(r,ny),float(k))))*mix(.4,1.06,clamp(h*1.25,0.,1.))*(.86+.18*tw);}}}}
  o.c=col;o.h=clamp(H,0.,1.15)*.86+.03*vn(uv*320.,vec2(320.));o.r=.95;` },

{ id: 'rainwall', label: '*', name: 'Rain-slicked wall', group: 'Ceramic', tile: 0.6, view: 1.0, depth: 0.009, micro: [18, .02], shape: 'tile', physical: p => ({ clearcoat: 1, clearcoatRoughness: .01 }),
  params: [C('base', 'Colour', '#4f6f5c'), C('shade', 'Streaks', '#3a5648'), S('made', 'Surface', ['Gloss lacquer', 'Glazed tile', 'Polished plaster'], 0), R('count', 'Tiles across', 2, 12, 5, 1), R('size', 'Drop count', 6, 30, 14, 1), R('rain', 'Rain', 0, 1, .55), R('runs', 'Running drops', 0, 1, .45)],
  looks: { 'Wet field': {}, 'Drizzle grey': { base: '#a9b3b5', shade: '#8d999c', made: 2, runs: .3 }, 'Raincoat yellow': { base: '#e8b21f', shade: '#cf9512' }, 'Milk tile': { base: '#ece8dc', shade: '#d6d2c3', made: 1 }, 'Lough blue': { base: '#3d5f78', shade: '#28455b', made: 1 }, 'Downpour': { rain: 1, runs: .9, base: '#2f4550', shade: '#1f3039' } },
  glsl: `vec2 d=drops(uv,size,rain,runs);float c=fb(uv*3.+.6*fb(uv*4.,vec2(4.),3),vec2(3.),5);float st=ss(-.1,.5,gn(vec2(uv.x*18.,uv.y*2.),vec2(18.,2.)));o.c=mix(base,shade,clamp(st*.45*rain+(made>1.5?c*1.1+.3:.1+c*.3),0.,1.));o.h=.3;o.r=made>1.5?.3:.16;float g=1.;
  if(made>.5&&made<1.5){vec2 f=abs(fract(uv*count)-.5);float e=.5-max(f.x,f.y);g=ss(.008,.02,e/count*5.);vec2 rn=h2(mod(floor(uv*count),count)+4.);o.c*=.93+.14*rn.x;o.c=mix(vec3(.62,.6,.55),o.c,g);o.h=mix(.12,.3+dot(fract(uv*count)-.5,rn-.5)*.06,g);o.r=mix(.8,.14,g);}
  o.h+=d.x*.62;o.c*=1.-.16*d.y+.1*d.x;o.r=mix(o.r,.05,d.y);` },

{ id: 'rainglass', label: '*', name: 'Rainy glass', group: 'Other', tile: 0.5, view: 0.8, depth: 0.03, noDirt: true, micro: [8, 0], clear: true, shape: 'tile', physical: p => ({ transmission: 1, thickness: .1, ior: 1.4, attenuationColor: p.tint, attenuationDistance: mix(4, .2, p.tintAmt) }),
  params: [C('tint', 'Tint', '#a9c4bd'), R('tintAmt', 'Tint strength', 0, 1, .15), R('size', 'Drop count', 6, 30, 13, 1), R('rain', 'Rain', 0, 1, .7), R('runs', 'Running drops', 0, 1, .6), R('mist', 'Mist', 0, 1, .35)],
  looks: { 'Soft day': {}, 'Lashing': { rain: 1, runs: 1, size: 18 }, 'Fogged up': { mist: .9, rain: .5 }, 'Bottle green': { tint: '#3f7a52', tintAmt: .6 } },
  glsl: `vec2 d=drops(uv,size,rain,runs);o.c=vec3(1.);o.h=.2+d.x*.75;o.r=mix(.03+mist*.55,.02,d.y);` },

{ id: 'slate', label: '*', name: 'Slate flags', group: 'Stone', tile: 1.2, view: 0.75, depth: 0.004, micro: [140, .3], shape: 'tile', physical: p => ({ clearcoat: p.wet * .8, clearcoatRoughness: .03 }),
  params: [C('base', 'Slate', '#4c545a'), C('tint', 'Mineral tint', '#5f6a62'), C('grout', 'Joint', '#2e3132'), S('lay', 'Laying', ['Staggered', 'Grid', 'Mixed sizes']), R('count', 'Flags across', 2, 8, 3, 1), R('cleft', 'Riven texture', 0, 1, .55), R('wet', 'Wet', 0, 1, .4), R('vary', 'Variation', 0, 1, .5)],
  looks: { 'After rain': {}, 'Valentia grey': { base: '#5a5f66', tint: '#70717a', wet: .1 }, 'Green slate': { base: '#4d5c52', tint: '#66755f' }, 'Plum slate': { base: '#57494f', tint: '#6b5a5a' }, 'Puddles': { wet: 1, lay: 2 } },
  glsl: `vec2 n=vec2(count,count*(lay<.5?2.:1.)),p=uv*n;if(lay<.5)p.x+=.5*mod(floor(p.y),2.);vec2 id=mod(floor(p),n),f=fract(p),sz=1./n;if(lay>1.5){vec2 r=h2(id+9.);if(r.x>.45){if(r.y>.5){id.x+=50.*(1.+step(.5,f.x));f.x=fract(f.x*2.);sz.x*=.5;}else{id.y+=50.*(1.+step(.5,f.y));f.y=fract(f.y*2.);sz.y*=.5;}}}
  vec2 rn=h2(id+2.);vec2 e2=min(f,1.-f)*sz;float e=min(e2.x,e2.y)+.0012*gn(uv*40.,vec2(40.));float s=ss(.0025,.006,e);float l=fb(uv*4.+rn*20.,vec2(4.),5)*1.6+.5;float st=floor(l*7.)/7.+ss(.0,.25,fract(l*7.))/7.;float fi=fb(uv*vec2(60.,60.),vec2(60.),4);
  o.h=mix(.05,.55+(st-.5)*.55*cleft+fi*.12*cleft+(rn.y-.5)*.1,s);o.c=mix(base,tint,clamp(rn.x*vary+.5*vary*fb(uv*6.+rn*9.,vec2(6.),5),0.,1.))*(.86+.28*rn.y*vary+.22*fi+.25*(st-.5));o.c=mix(grout*(1.+.3*fi),o.c,s);
  float pl=ss(.12,-.1,fb(uv*2.+7.,vec2(2.),4)+(o.h-.5)*.55+.28-wet*.62);o.c*=mix(1.,.55,max(pl,wet*.35));o.r=mix(mix(.72,.42,wet),.04,pl);o.h=mix(o.h,.5,pl*.94);` },

{ id: 'drystone', label: '*', name: 'Dry stone wall', group: 'Stone', tile: 1.4, view: 0.75, depth: 0.045, micro: [150, .5], shape: 'block',
  params: [C('c1', 'Limestone', '#a9a89f'), C('c2', 'Dark stone', '#77776f'), C('moss', 'Moss', '#6f8442'), R('courses', 'Courses', 5, 18, 10, 1), R('rough_', 'Raggedness', 0, 1, .5), R('mossy', 'Moss', 0, 1, .35), R('lichen', 'Lichen', 0, 1, .3)],
  looks: { 'Aran limestone': {}, 'Mossy field wall': { mossy: .85 }, 'Sandstone': { c1: '#b8986f', c2: '#846445', mossy: .15 }, 'Wicklow granite': { c1: '#b9b5af', c2: '#8d8a86', courses: 7 } },
  glsl: `vec2 per=vec2(floor(courses*.62+.5),courses);vec2 w=vec2(gn(uv*per*1.,per),gn(uv*per+7.,per))*mix(.12,.42,rough_);w+=.05*vec2(gn(uv*30.,vec2(30.)),gn(uv*30.+4.,vec2(30.)));vec2 p=uv*per+w;p.x+=.5*mod(floor(p.y),2.);vec3 v=ve(uv*per+w+vec2(.0),per,.78);vec2 rn=h2(v.yz+3.);float e=v.x;float s=ss(.02,.11,e);float dome=ss(0.,.42,e);
  float g=fb(uv*22.+rn*30.,vec2(22.),5),fa=fb(uv*6.+rn*50.,vec2(6.),4);o.h=mix(.0,.42+.3*sqrt(dome)+.22*(rn.x-.5)+.2*g+.14*fa,s);o.c=mix(c1,c2,clamp(rn.y*.9+.5*fa,0.,1.))*(.9+.45*g);o.c*=mix(.12,1.,s);float li=ss(.24,.34,fb(uv*14.+30.,vec2(14.),4))*lichen;o.c=mix(o.c,vec3(.68,.68,.55),li*.55*s);
  float m=ss(.35,.75,fb(uv*5.+3.,vec2(5.),5)*.9+(1.-dome)*.5+mossy*.95-.15)*step(.01,mossy);float mf=vn(uv*260.,vec2(260.));o.c=mix(o.c,moss*(.55+.7*mf),m*.92);o.h+=m*(.08+.08*mf);o.r=mix(.9,.98,m);` },

{ id: 'ripple', label: '*', name: 'Water ripple panel', group: 'Other', tile: 1.0, view: 0.8, depth: 0.034, micro: [40, .01], clear: true, shape: 'tile',
  physical: p => p.made === 2 ? { transmission: 1, thickness: .14, ior: 1.38, attenuationColor: p.shallow, attenuationDistance: .7 } : p.made === 1 ? { clearcoat: .25, clearcoatRoughness: .02 } : { clearcoat: 1, clearcoatRoughness: .01 },
  params: [C('deep', 'Deep water', '#0f3b34'), C('shallow', 'Shallow water', '#2f7f6c'), C('light_', 'Light lines', '#a9dcc6'), S('made', 'Made of', ['Water resin', 'Rippled metal', 'Water glass']), R('waves', 'Wave count', 2, 10, 4, 1), R('chop', 'Choppiness', 0, 1, .4), R('lines', 'Light lines', 0, 1, .45), R('calm', 'Calm', 0, 1, .2)],
  looks: { 'Lough green': {}, 'Rippled steel': { made: 1, deep: '#aeb6b6', shallow: '#d3d8d6', lines: 0, waves: 5 }, 'Rippled brass': { made: 1, deep: '#b98d45', shallow: '#e0bd77', lines: 0, waves: 5 }, 'Rippled bottle green': { made: 1, deep: '#1f5a44', shallow: '#3f8a6b', lines: 0 }, 'Water glass': { made: 2, shallow: '#a9d3c4', lines: 0 }, 'Dark lough': { deep: '#07191a', shallow: '#164441', light_: '#6fb5a4', lines: .3, chop: .6 }, 'Rock pool': { deep: '#1e6a72', shallow: '#7fc4b4', light_: '#eafbe9', lines: .7 } },
  glsl: `vec2 P=vec2(waves);vec2 q=uv*waves;q+=.38*vec2(gn(q,P),gn(q+9.,P));float a=gn(q,P),b=gn(q*2.+4.,P*2.),c=gn(q*4.+1.,P*4.);float h=.5+.5*(a*.85+b*mix(.16,.42,chop)+c*mix(.02,.2,chop))*(1.-calm*.7);
  vec2 u=uv*waves+.45*vec2(a,b);float l=0.;for(int i=0;i<2;i++){float k=1.+float(i);float n=gn(u*k*1.+float(i)*5.,P*k);l=max(l,pow(max(0.,1.-abs(n)*3.4),7.)*(1.-.35*float(i)));}
  o.h=h;if(made>.5&&made<1.5){o.c=mix(deep,shallow,ss(.2,.8,h));o.m=1.;o.r=.09;}else if(made>1.5){o.c=vec3(1.);o.r=.02;}else{o.c=mix(deep,shallow,ss(.15,.9,h+.25*fb(uv*2.,vec2(2.),4)));o.c=mix(o.c,light_,l*lines);o.r=.05;}` },

{ id: 'moss', label: '*', name: 'Moss wall', group: 'Other', tile: 0.6, view: 1.0, depth: 0.06, micro: [200, .5], shape: 'tile', physical: p => ({ sheen: .35, sheenRoughness: .6 }),
  params: [C('c1', 'Tips', '#8fa648'), C('c2', 'Body', '#5b7a34'), C('c3', 'Depth', '#26391d'), R('mounds', 'Mounds', 2, 10, 4, 1), R('fluff', 'Fluff', 0, 1, .5), R('mixs', 'Colour mix', 0, 1, .5)],
  looks: { 'Fresh': {}, 'Forest floor': { c1: '#6d7c35', c2: '#435424', c3: '#1b2614' }, 'Deep pine': { c1: '#3f7a52', c2: '#23523a', c3: '#0e2419' }, 'Reindeer lichen': { c1: '#cdd6b0', c2: '#9caf83', c3: '#5a6d4b', fluff: .9, mounds: 7 }, 'Autumn turf': { c1: '#b07a32', c2: '#6f6a2c', c3: '#33291a' } },
  glsl: `vec2 w=.3*vec2(gn(uv*mounds*2.,vec2(mounds*2.)),gn(uv*mounds*2.+5.,vec2(mounds*2.)));vec4 v=vo(uv*mounds+w,vec2(mounds),.9);float m=sqrt(max(0.,1.-v.x*v.x*1.35));float s=0.;for(int i=0;i<3;i++){float n=46.+float(i)*28.;vec4 k=vo(uv*n+float(i)*3.,vec2(n),1.);s=max(s,(1.-k.x)*(.6+.4*h1(k.zw)));}
  float f=vn(uv*240.,vec2(240.));o.h=clamp(.62*m+.38*s*mix(.6,1.1,fluff),0.,1.);float t=clamp(m*.45+s*.65+.3*(f-.5)-.1,0.,1.);o.c=mix(c3,c2,ss(.1,.6,t));o.c=mix(o.c,c1,ss(.5,1.,t+mixs*.5*fb(uv*4.,vec2(4.),4)));o.r=.97;` },

{ id: 'bark', label: '* bark', name: 'Bark panel', group: 'Wood', tile: 0.8, view: 0.8, depth: 0.05, micro: [150, .55], shape: 'tile',
  params: [C('ridge', 'Ridges', '#8a6a4e'), C('fissure', 'Fissures', '#2c1d14'), C('growth', 'Moss', '#7d8a3f'), R('scale_', 'Ridge count', 4, 18, 9, 1), R('deep_', 'Fissure depth', 0, 1, .6), R('mossy', 'Moss', 0, 1, .2)],
  looks: { 'Oak': {}, 'Silver birch': { ridge: '#ddd6c8', fissure: '#3f3630', deep_: .25, mossy: 0 }, 'Scots pine': { ridge: '#b06a42', fissure: '#3b1f14' }, 'Mossy oak': { mossy: .8 } },
  glsl: `vec2 per=vec2(scale_,3.);vec2 q=uv*per;q.x+=.7*gn(uv*vec2(4.,3.),vec2(4.,3.))+.35*gn(uv*vec2(9.,7.)+3.,vec2(9.,7.));q.y+=.5*gn(uv*vec2(scale_,5.),vec2(scale_,5.));vec3 v=ve(q,per,.95);float e=v.x;float s=ss(.02,.3,e);float g=fb(uv*vec2(40.,18.),vec2(40.,18.),5),cr=ss(.32,.0,abs(gn(uv*vec2(12.,26.),vec2(12.,26.))));
  o.h=mix(.12*(1.-deep_)+.0,.55+.3*sqrt(s)+.24*g-.16*cr,s);o.c=mix(ridge,fissure,clamp((1.-s)*1.1+.45*cr*.6-.5*g+.25*h1(v.yz),0.,1.));o.c*=mix(.4,1.,ss(0.,.2,e));float m=ss(.45,.8,fb(uv*4.+8.,vec2(4.),5)+mossy)*step(.01,mossy);o.c=mix(o.c,growth*(.6+.6*vn(uv*220.,vec2(220.))),m*.85);o.r=.94;` },

{ id: 'lit', label: '*', name: 'Lit panel', group: 'Other', tile: 1.0, view: 1.0, depth: 0.012, micro: [60, .02], glow: true, shape: 'tile', physical: p => ({ glow: p.power * (p.form === 1 ? 1.5 : 1.15), clearcoat: p.form === 2 ? 0 : .3, clearcoatRoughness: .3 }),
  params: [C('base', 'Panel colour', '#e6a040'), C('lamp', 'Light colour', '#ffe2b0'), S('form', 'Form', ['Backlit panel', 'Light lines', 'Backlit fabric']), R('count', 'Lines', 1, 10, 4, 1), R('wave', 'Wave', 0, 1, .4), R('power', 'Brightness', 0, 1.5, .8), R('spread', 'Glow spread', 0, 1, .5)],
  looks: { 'Backlit honey': {}, 'Backlit fabric': { form: 2, base: '#e9cfa6' }, 'Marigold light lines': { form: 1, base: '#c9791f' }, 'Deep teal light lines': { form: 1, base: '#12393a', lamp: '#ffe9c9' }, 'Pine light lines': { form: 1, base: '#143a2b', lamp: '#e6fff2' } },
  glsl: `float g=fb(uv*3.,vec2(3.),4);if(form>.5&&form<1.5){float y=uv.y*count+wave*(.55*sin(TAU*uv.x)+.28*sin(TAU*2.*uv.x+1.3))+.5;float d=abs(fract(y)-.5)/count;float line=ss(.0075,.004,d);float up=fract(y)-.5;float wash=exp(-abs(d)/mix(.025,.11,spread))*(up<0.?1.:.35);o.c=mix(base*(.16+.95*wash),lamp,line);o.h=.6-.45*ss(.016,.01,d);o.r=mix(.6,.2,line);}
  else{vec2 q=fract(uv*2.)-.5;float spot=exp(-dot(q,q)*mix(9.,2.5,spread));o.c=mix(base*.72,mix(base,lamp,.55),spot*.7+.25*g+.1);o.h=.5;o.r=.35;if(form>1.5){float n=90.;vec2 p=uv*n;float a=vn(vec2(floor(p.x),uv.y*14.),vec2(n,14.)),b=vn(vec2(uv.x*14.,floor(p.y)),vec2(14.,n));vec2 f=abs(fract(p)-.5);float th=max(ss(.5,.2,f.x),ss(.5,.2,f.y));o.c*=.72+.3*a*.7+.3*b*.7;o.c*=.75+.25*th;o.h=.4+.4*th;o.r=.9;}}` },

{ id: 'raincoat', label: '* raincoat', name: 'Raincoat fabric', group: 'Textile', tile: 0.5, view: 1.0, depth: 0.012, micro: [60, .03], shape: 'swatch', physical: p => ({ clearcoat: p.gloss, clearcoatRoughness: .05 }),
  params: [C('base', 'Colour', '#efb71d'), C('inner', 'Shade', '#d3920f'), R('gloss', 'Gloss', 0, 1, .75), R('crease', 'Creases', 0, 1, .4), R('rain', 'Raindrops', 0, 1, .4), R('size', 'Drop count', 6, 30, 16, 1)],
  looks: { 'Yellow': {}, 'Wellie green': { base: '#2f5a3c', inner: '#1d3d28' }, 'Navy oilskin': { base: '#1f2f47', inner: '#121d2e', gloss: .45 }, 'Post box': { base: '#2f7a45', inner: '#1f5a31' }, 'Clear sky, briefly': { base: '#8fb9cf', inner: '#6e9cb5' } },
  glsl: `vec2 q=uv*3.+.8*vec2(fb(uv*3.,vec2(3.),4),fb(uv*3.+5.,vec2(3.),4));float a=1.-abs(gn(q,vec2(3.)))*1.6,b=1.-abs(gn(q*2.+3.,vec2(6.)))*1.7;float cr=(pow(max(0.,a),7.)+.5*pow(max(0.,b),9.))*crease;vec2 d=drops(uv,size,rain,rain*.35);float t=vn(uv*220.,vec2(220.));o.c=mix(base,inner,clamp(cr*.5+.25*fb(uv*4.,vec2(4.),4)+.08,0.,1.));o.h=.35+.3*cr+.012*t+d.x*.35;o.c*=1.-.1*d.y;o.r=mix(mix(.62,.24,gloss)+.1*cr,.05,d.y);` },

/* ---------- Wood ---------- */
{ id: 'planks', name: 'Timber planks', group: 'Wood', tile: 1.2, view: 0.8, depth: 0.0022, shape: 'tile',
  params: [C('light', 'Wood', '#c79a66'), C('dark', 'Grain', '#7d5230'), R('boards', 'Boards', 3, 14, 7, 1), R('ends', 'Joints per row', 1, 4, 1, 1),
    R('grain', 'Grain strength', 0, 1, .6), R('rings', 'Ring density', 60, 320, 150, 1), R('knots', 'Knots', 0, 1, .3), R('vary', 'Board variation', 0, 1, .45), R('gap', 'Gap', 0, 1, .35)],
  looks: { 'Natural oak': {}, 'Smoked oak': { light: '#6d4b33', dark: '#2f1d13' }, 'White oil': { light: '#dccbb2', dark: '#a98f70', grain: .5 }, 'Ebonised': { light: '#2c2927', dark: '#0f0e0e', grain: .7, vary: .3 }, 'Pine': { light: '#dcb377', dark: '#a9692f', knots: .9, rings: 90 } },
  glsl: `vec2 p=vec2(uv.x*ends,uv.y*boards);float row=mod(floor(p.y),boards);p.x+=h1(vec2(row,7.));
  vec2 id=vec2(mod(floor(p.x),ends),row),f=fract(p);vec2 rn=h2(id+31.);float L=1.2/ends,W=1.2/boards;
  vec4 w=wood(f.x,(f.y-.5)*W,L,rn,rings,knots);paintWood(o,w,light,dark,grain,vary,rn);
  float e=min(min(f.x,1.-f.x)*L,min(f.y,1.-f.y)*W),g=.0004+gap*.003;float s=ss(g*.4,g+.0012,e);
  o.h=mix(0.,.72+o.h*.28,s);o.c*=mix(.12,1.,s);o.r=mix(.9,o.r,s);` },

{ id: 'parquet', name: 'Parquet', group: 'Wood', tile: 1.2, view: 0.8, depth: 0.0022, shape: 'tile',
  params: [C('light', 'Wood', '#a9713f'), C('dark', 'Grain', '#5a3218'), S('lay', 'Pattern', ['Herringbone', 'Basket weave', 'Chevron']), R('ratio', 'Block length', 3, 7, 5, 1), R('reps', 'Repeats', 1, 3, 1, 1),
    R('grain', 'Grain strength', 0, 1, .55), R('vary', 'Block variation', 0, 1, .6), R('gap', 'Gap', 0, 1, .25)],
  looks: { 'Warm oak': {}, 'Pale ash': { light: '#d6bd97', dark: '#a2825a', vary: .4 }, 'Walnut chevron': { light: '#6b452c', dark: '#2f1b10', lay: 2 }, 'Paris grey': { light: '#9c9186', dark: '#5d534a', vary: .5 }, 'Basket weave': { lay: 1, ratio: 4, reps: 1, light: '#b77d48' } },
  glsl: `float N=ratio,P=2.*N*reps,U=1.2/P;vec2 p=uv*P,q,id;float len=N*U,wid=U,e;
  if(lay<.5){vec2 c=floor(p);float k=mod(c.x-c.y,2.*N);if(k<N){id=vec2(c.x-k,c.y);q=p-id;}else{id=vec2(c.x,c.y-(2.*N-1.-k));q=(p-id).yx;id+=.0;}id=mod(id,P)+step(N,k)*50.;}
  else if(lay<1.5){vec2 b=floor(p/N);vec2 l=p-b*N;if(mod(b.x+b.y,2.)>.5)l=l.yx;id=mod(b,2.*reps)*20.+vec2(0.,floor(l.y));q=vec2(l.x,fract(l.y));}
  else{float cols=2.*reps,cx=uv.x*cols,ci=floor(cx),fx=cx-ci;float sl=N;float y=uv.y*P+(mod(ci,2.)<.5?fx:1.-fx)*N;id=vec2(ci,mod(floor(y),P)+90.);q=vec2(fx*N,fract(y));wid=U*.7071;len=N*U*1.4142;}
  vec2 rn=h2(id+11.);vec4 w=wood(q.x/N,(q.y-.5)*wid,len,rn,170.,.0);paintWood(o,w,light,dark,grain,vary,rn);
  e=min(min(q.x,N-q.x)/N*len,min(q.y,1.-q.y)*wid);float g=.0004+gap*.0025,s=ss(g*.4,g+.0012,e);
  o.h=mix(0.,.75+o.h*.25,s);o.c*=mix(.12,1.,s);o.r=mix(.9,o.r,s);` },

{ id: 'veneer', label: '* veneer', name: 'Veneer', group: 'Wood', tile: 1.2, view: 0.75, depth: 0.0008, shape: 'tile', physical: p => ({ clearcoat: p.lacquer, clearcoatRoughness: .12 }),
  params: [C('light', 'Wood', '#7d5233'), C('dark', 'Figure', '#2f1a0e'), R('leaves', 'Book-matched leaves', 2, 12, 4, 2), R('rings', 'Ring density', 60, 320, 120, 1), R('grain', 'Figure strength', 0, 1, .85), R('burl', 'Burl', 0, 1, .08), R('lacquer', 'Lacquer', 0, 1, .15)],
  looks: { 'Walnut': {}, 'Rosewood': { light: '#74351f', dark: '#1d0b07', rings: 190, lacquer: .8 }, 'Burl': { light: '#9a6235', dark: '#3b1f0f', burl: .9, lacquer: .6, leaves: 2 }, 'Sycamore': { light: '#e0cba8', dark: '#b8976a', grain: .5 }, 'Zebrano': { light: '#c79c62', dark: '#3d2613', rings: 90, grain: 1, burl: 0 } },
  glsl: `vec2 q=uv;q.x+=burl*.06*fb(uv*4.,vec2(4.),5);q.y+=burl*.07*fb(uv*5.+9.,vec2(5.),5);
  float y=q.y*leaves,l=floor(y),f=fract(y);if(mod(l,2.)>.5)f=1.-f;
  float vv=(f-.3)*1.2/leaves*1.3;vec4 w=wood(q.x,vv,1.2,vec2(.5,.42),rings*1.6,0.);paintWood(o,w,light,dark,grain*.75,.0,vec2(.5));
  float D=.035+.05*gn(vec2(q.x*2.,.5),vec2(2.,9.))+.02*gn(vec2(q.x*5.,1.5),vec2(5.,9.));float fg=length(vec2(vv+.025*gn(vec2(q.x*3.,2.5+vv*3.),vec2(3.,4096.)),D))*rings*.5;float lt=ss(.1,.85,fract(fg))*(1.-ss(.88,1.,fract(fg)));lt*=.5+.6*h1(vec2(floor(fg),4.));o.c=mix(o.c,dark,lt*grain*.8);
  float eyes=burl*ss(.32,.05,vo(uv*vec2(22.)+fb(uv*8.,vec2(8.),3),vec2(22.),1.).x)*ss(0.,.4,fb(uv*3.,vec2(3.),3)+.1);
  o.c=mix(o.c,dark*.6,eyes*.8);float yy=fract(uv.y*leaves);o.c*=mix(.72,1.,ss(0.,.008*leaves*.25,min(yy,1.-yy)));o.r=.42;` },

{ id: 'solid', label: '*', name: 'Solid wood', group: 'Wood', tile: 0.9, view: 0.7, depth: 0.0011, shape: 'block', physical: p => ({ clearcoat: p.lacquer, clearcoatRoughness: .15 }),
  params: [C('light', 'Wood', '#c1935f'), C('dark', 'Grain', '#7a4f2d'), R('rings', 'Ring density', 60, 320, 150, 1), R('grain', 'Grain strength', 0, 1, .55), R('lacquer', 'Lacquer', 0, 1, 0)],
  looks: { 'Oak': {}, 'Walnut': { light: '#6f4930', dark: '#2b180e', grain: .8 }, 'Ash': { light: '#d8c19b', dark: '#a38459' }, 'Teak': { light: '#a5682f', dark: '#5f3414' }, 'Beech': { light: '#d6a77b', dark: '#b98255', grain: .3 }, 'Black stain': { light: '#262321', dark: '#0e0d0d', grain: .6 } },
  glsl: `float y=uv.y*2.,f=fract(y);if(y>=1.)f=1.-f;vec4 w=wood(uv.x,(f-.35)*.45,.9,vec2(.47,.36),rings,0.);paintWood(o,w,light,dark,grain,0.,vec2(.5));` },

{ id: 'charred', label: '* charred timber', name: 'Charred timber', group: 'Wood', tile: 1.2, view: 0.8, depth: 0.011, shape: 'tile',
  params: [C('char', 'Char', '#17171a'), C('sheen', 'Highlight', '#5b5f68'), C('under', 'Exposed wood', '#5a3421'), R('boards', 'Boards', 3, 12, 6, 1), R('burn', 'Burn depth', 0, 1, .7), R('brush', 'Brushed back', 0, 1, .1), R('gap', 'Gap', 0, 1, .5)],
  looks: { 'Deep': {}, 'Brushed': { brush: .75, burn: .3 }, 'Silver ash': { sheen: '#a6abb3', char: '#33353a' } },
  glsl: `float y=uv.y*boards,row=floor(y),f=fract(y);vec2 rn=h2(vec2(row,3.));vec2 wv=vec2(gn(uv*vec2(12.,60.),vec2(12.,60.)),gn(uv*vec2(14.,40.)+5.,vec2(14.,40.)))*.35;
  vec2 per=vec2(26.,boards*5.);vec3 v=ve(uv*per+wv+vec2(rn.x*per.x,0.),per,.8);float crack=ss(0.,.16,v.x);
  vec4 w=wood(fract(uv.x+rn.x),(f-.5)*1.2/boards,1.2,rn,130.,0.);
  float plate=crack*(.65+.35*h1(vec2(v.y,v.z)*97.));o.h=mix(.6+.35*w.x,plate*.8+.2*w.x,burn);
  float ex=brush*ss(.75,.25,w.x+.3*gn(uv*vec2(8.,30.),vec2(8.,30.)));
  o.c=mix(char_*(.55+.5*crack),sheen,.45*crack*ss(.4,.9,h1(vec2(v.z,v.y)*53.))*(.5+.5*w.z));o.c=mix(o.c,mix(under,under*.4,w.x),ex);
  o.r=mix(.62,.38,crack*h1(v.yz*71.));float e=min(f,1.-f)*1.2/boards,g=.001+gap*.006,s=ss(g*.5,g+.003,e);o.h*=s;o.c*=mix(.1,1.,s);` },

/* ---------- Stone ---------- */
{ id: 'marble', micro: [40, .02], label: '* marble', name: 'Marble', group: 'Stone', tile: 1.6, view: 0.7, depth: 0.0002, shape: 'tile', physical: p => ({ clearcoat: p.polish, clearcoatRoughness: .04 }),
  params: [C('base', 'Ground', '#ece9e4'), C('cloud', 'Clouding', '#cfcfcf'), C('vein', 'Vein', '#77797d'), C('vein2', 'Second vein', '#a89a86'), R('density', 'Vein scale', 1, 6, 2, 1), R('bold', 'Vein weight', 0, 1, .4), R('warp', 'Turbulence', 0, 1, .55), R('net', 'Fine veining', 0, 1, .4), R('polish', 'Polish', 0, 1, .7)],
  looks: { 'Carrara': {}, 'Calacatta': { bold: .75, net: .2, vein: '#8b8378', vein2: '#c49a55', density: 1, warp: .7 }, 'Nero': { base: '#131315', cloud: '#1f2023', vein: '#e5e0d6', vein2: '#a98a56', bold: .22, net: .35 }, 'Verde': { base: '#1d3a30', cloud: '#2d5a47', vein: '#c5d6c8', vein2: '#0c1c17', bold: .45, net: .9, warp: .9 }, 'Rosso': { base: '#7a2a22', cloud: '#5a1a17', vein: '#e9d6c8', vein2: '#33100f', bold: .5, net: .8 }, 'Viola': { base: '#e8e0d6', cloud: '#d5c4bd', vein: '#4d1f2e', vein2: '#7d4450', bold: .95, net: .5, warp: .8 } },
  glsl: `float d=density;vec2 p=vec2((uv.x+uv.y)*d,uv.y*d*2.),P=vec2(d,d*2.);
  vec2 w=vec2(fb(p*2.,P*2.,6),fb(p*2.+17.3,P*2.,6));vec2 q=p+w*warp*1.1;
  float n=gn(q,P)*1.6;float mk=ss(-.35,.45,gn(p+31.,P)*1.4+.15);
  float wd=mix(.012,.16,bold)*(.35+.9*mk);float v1=exp(-abs(n)/wd)*mix(.35,1.,mk);
  float n2=gn(q*2.+w*.6+7.,P*2.)*1.6;float v2=exp(-abs(n2)/(.02+.05*bold))*ss(-.1,.5,gn(p*2.+3.,P*2.)*1.4);
  float n3=gn(q*5.+w*2.+3.,P*5.)*1.6;float v3=exp(-abs(n3)/.045)*ss(0.,.6,fb(p*2.+44.,P*2.,3)+.2);
  float cl=ss(-.5,.7,fb(q+w,P,6)*1.5);o.c=mix(base,cloud,cl*.75);o.c=mix(o.c,mix(cloud,vein,.55),exp(-abs(n)/(wd*3.))*.2*mk);
  o.c=mix(o.c,vein2,clamp(v2*.75,0.,1.));o.c=mix(o.c,mix(vein,vein2,.3),v3*net*.6);o.c=mix(o.c,vein,clamp(v1,0.,1.)*.92);
  o.c*=1.+.05*fb(uv*64.,vec2(64.),3);o.r=mix(.55,.16,polish)+.05*v1;o.h=.5-.3*v1+.1*fb(uv*90.,vec2(90.),2);` },

{ id: 'travertine', label: '* travertine', name: 'Travertine', group: 'Stone', tile: 1.0, view: 0.8, depth: 0.006, shape: 'tile',
  params: [C('base', 'Ground', '#d8c4a4'), C('band', 'Bands', '#b3936a'), C('hole', 'Pits', '#7b6243'), R('strata', 'Strata', 2, 14, 6, 1), R('wave', 'Waviness', 0, 1, .4), R('pits', 'Pits', 0, 1, .5), R('fill', 'Filled', 0, 1, 0), R('contrast', 'Contrast', 0, 1, .5)],
  looks: { 'Classic': {}, 'Silver': { base: '#c1bcb3', band: '#8d877e', hole: '#5a554e' }, 'Red Persian': { base: '#b46a48', band: '#87432b', hole: '#54271a', contrast: .7 }, 'Filled and honed': { fill: 1, pits: .35, base: '#e0d2ba', band: '#c5ad8a' } },
  glsl: `float s=strata;vec2 w=vec2(0.,fb(uv*vec2(2.,3.),vec2(2.,3.),4)*wave*1.2/s*2.);vec2 q=uv+w;
  float b=vn(vec2(q.x*2.,q.y*s*2.),vec2(2.,s*2.))*.5+vn(vec2(q.x*3.,q.y*s*6.),vec2(3.,s*6.))*.3+vn(vec2(q.x*4.,q.y*s*20.),vec2(4.,s*20.))*.2;
  o.c=mix(base,band,ss(.35,.75,b)*(.35+contrast*.65));o.c*=1.+.12*fb(uv*24.,vec2(24.),5);
  float n=fb(vec2(q.x*9.,q.y*s*6.),vec2(9.,s*6.),5);float zone=ss(.42,.62,vn(vec2(q.x*2.+4.,q.y*s*3.+2.),vec2(2.,s*3.)));
  float hol=ss(.42-pits*.34,.5-pits*.3,n)*zone;float fine=.7*ss(.24,.1,vo(uv*vec2(70.,110.),vec2(70.,110.),1.).x)*ss(.5,.65,vn(uv*vec2(8.,20.)+3.,vec2(8.,20.)))*pits;
  hol=max(hol,fine);o.c=mix(o.c,mix(hole*(.55+.5*n),mix(base,band,.35),fill),hol*mix(.9,.6,fill));o.h=.9-hol*.85*(1.-fill)+.04*fb(uv*50.,vec2(50.),3);o.r=mix(.52,.9,hol*(1.-fill));` },

{ id: 'terrazzo', micro: [60, .03], label: '* terrazzo', name: 'Terrazzo', group: 'Stone', tile: 0.6, view: 1.0, depth: 0.0003, shape: 'tile', physical: p => ({ clearcoat: p.polish, clearcoatRoughness: .06 }),
  params: [C('base', 'Binder', '#e6e1d8'), C('c1', 'Chip one', '#b5583c'), C('c2', 'Chip two', '#34443f'), C('c3', 'Chip three', '#d9a765'), R('size', 'Chip density', 3, 16, 6, 1), R('fill', 'Coverage', 0, 1, .55), R('mixs', 'Size mix', 0, 1, .7), R('polish', 'Polish', 0, 1, .6)],
  looks: { 'Venetian': {}, 'Monochrome': { base: '#d3d2cf', c1: '#2b2b2c', c2: '#85847f', c3: '#f4f2ee' }, 'Midnight': { base: '#1b2430', c1: '#e9e2d3', c2: '#6f8aa0', c3: '#c77f4e' }, 'Sorbet': { base: '#f0d9d0', c1: '#d9705c', c2: '#7fa08e', c3: '#fbf2e6', size: 5 }, 'Palladiana': { size: 3, fill: 1, mixs: .25, base: '#8e8a82', c1: '#d9d1c2', c2: '#6f4a3d', c3: '#aaa79d' } },
  glsl: `o.c=base*(1.+.07*fb(uv*50.,vec2(50.),4));o.r=.36;o.h=.45;float hit=0.;
  for(int i=0;i<3;i++){float fi=float(i),n=floor(size*(1.+fi*1.4));if(fi>0.&&mixs<.02)break;vec2 per=vec2(n);
   vec2 wv=vec2(gn(uv*n*2.,per*2.),gn(uv*n*2.+9.,per*2.))*.12;vec3 v=ve(uv*n+wv+fi*3.7,per,.95);float k=h1(v.yz*91.+fi);
   float keep=step(k,(fi<.5?mix(.3,1.,fill):fill*mixs));float ed=ss(.045+.05*k,.07+.05*k,v.x)*keep*(1.-hit);
   float t=h1(v.zy*37.+fi*5.);vec3 cc=t<.34?c1:t<.67?c2:c3;cc*=.8+.4*h1(v.yz*13.);cc*=1.+.22*fb(uv*30.+k*40.,vec2(30.),4);
   o.c=mix(o.c,cc,ed);o.r=mix(o.r,.22,ed);o.h=mix(o.h,.6,ed);hit=max(hit,ed);}
  o.r=mix(o.r+.3,o.r,polish);` },

/* ---------- Mineral ---------- */
{ id: 'concrete', label: '* concrete', name: 'Concrete', group: 'Mineral', tile: 2.4, view: 0.5, depth: 0.0022, shape: 'tile',
  params: [C('base', 'Colour', '#a5a39d'), C('stain', 'Clouding', '#84827c'), S('form', 'Formwork', ['Smooth', 'Board-marked', 'Panels with ties'], 0), R('boards', 'Form divisions', 1, 16, 8, 1), R('cloud', 'Cloud strength', 0, 1, .5), R('holes', 'Air holes', 0, 1, .4), R('grit', 'Grit', 0, 1, .4)],
  looks: { 'Fair-faced': {}, 'Board-marked': { form: 1, boards: 12, grit: .6 }, 'Panels with ties': { form: 2, boards: 2, cloud: .4 }, 'Charcoal': { base: '#4b4b4c', stain: '#323234' }, 'Warm sand': { base: '#c5b49c', stain: '#a8957a', holes: .6 }, 'Pink pigment': { base: '#c99b8b', stain: '#ad7d6e' } },
  glsl: `float c=fb(uv*3.+fb(uv*4.,vec2(4.),4)*.6,vec2(3.),6)*.6+.5;float g=fb(uv*120.,vec2(120.),3);
  o.c=mix(base,stain,ss(.25,.9,c)*cloud*1.3);o.c*=1.+.1*grit*g+.05*fb(uv*22.,vec2(22.),4);o.h=.7+.05*c+.12*grit*g;o.r=.72-.12*c;
  if(form>.5&&form<1.5){float y=uv.y*boards,r=floor(y),f=fract(y);vec2 rn=h2(vec2(r,5.));vec4 w=wood(fract(uv.x+rn.x),(f-.5)*2.4/boards,2.4,rn,60.,.25);
   o.h=.5+.25*rn.y+.2*(1.-w.x)+.06*w.z+.05*g*grit;o.c*=.88+.14*rn.x+.1*(1.-w.x);float e=min(f,1.-f)*2.4/boards;o.h+=.2*ss(.006,.001,e);o.c*=1.-.25*ss(.01,.001,e);}
  if(form>1.5){vec2 p=uv*vec2(boards),f=fract(p);vec2 e=min(f,1.-f)*2.4/boards;float l=ss(.007,.003,min(e.x,e.y));o.h-=l*.6;o.c*=1.-.45*l;
   vec2 t=abs(f-.5)-.28;float d=length(t)*2.4/boards;float th=ss(.026,.021,d);o.h=mix(o.h,.02,th);o.c*=1.-.4*th;o.c*=1.-.15*ss(.05,.02,d);}
  for(int i=0;i<2;i++){float n=i==0?26.:70.;vec4 v=vo(uv*n+float(i)*3.,vec2(n),1.);float rad=.26*h1(v.zw*77.);float k=step(h1(v.wz*33.),holes*.55);float hh=ss(rad,rad*.6,v.x)*k*step(.05,rad);o.h=mix(o.h,.1,hh);o.c*=1.-.5*hh;}` },

{ id: 'limewash', label: '* plaster', name: 'Limewash plaster', group: 'Mineral', tile: 2.0, view: 0.55, depth: 0.0011, shape: 'tile',
  params: [C('base', 'Colour', '#c9b8a3'), C('wash', 'Wash', '#e6dccd'), R('brush', 'Brush movement', 0, 1, .6), R('cloud', 'Cloudiness', 0, 1, .6), R('trowel', 'Trowel marks', 0, 1, .25), R('shine', 'Burnish', 0, 1, 0)],
  looks: { 'Bone': {}, 'Clay': { base: '#a65f43', wash: '#c98a6c' }, 'Sage': { base: '#7d8570', wash: '#a9b09a' }, 'Ink': { base: '#25303b', wash: '#42505c' }, 'Tadelakt': { base: '#b98f77', wash: '#cfac96', brush: .15, trowel: .9, shine: .9 } },
  glsl: `float bh=0.,bw=0.;for(int i=0;i<4;i++){float fi=float(i);float n=5.+fi*2.;vec2 p=uv*n+fi*2.3;vec2 id=floor(p);
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=id+vec2(x,y);vec2 r=h2(mod(c,n)+fi*40.);vec2 d=p-c-r;float a=(r.x+r.y*.37-.6)*2.6;d=rot(a)*d;
    float m=ss(.95,.2,abs(d.x))*ss(.42,.25,abs(d.y));float st=vn(vec2(d.x*2.+40.,d.y*34.+r.x*90.),vec2(4096.));bh+=m*(st-.5);bw+=m*(r.y-.45)*1.1+m*(st-.5)*.5;}}
  float c=fb(uv*2.+fb(uv*3.,vec2(3.),4)*.5,vec2(2.),6);float tr=fb(uv*vec2(5.,9.)+fb(uv*6.+3.,vec2(6.),3)*.8,vec2(5.,9.),4);float ed=pow(1.-abs(tr),14.)*trowel;
  float k=.5+bw*.32*brush+c*cloud*.8;o.c=mix(base,wash,clamp(k,0.,1.));o.c*=1.+.05*tr*trowel*2.-ed*.12;
  o.h=.5+bh*.12*brush+.18*tr*trowel+.05*fb(uv*90.,vec2(90.),3)*(1.-shine);o.r=mix(.88,.3,shine)+.08*tr;` },

{ id: 'rammed', label: '* rammed earth', name: 'Rammed earth', group: 'Mineral', tile: 1.5, view: 0.7, depth: 0.006, shape: 'block',
  params: [C('c1', 'Earth one', '#b98559'), C('c2', 'Earth two', '#8d5638'), C('c3', 'Earth three', '#d3b48a'), R('layers', 'Layers', 4, 20, 10, 1), R('wave', 'Unevenness', 0, 1, .5), R('grit', 'Pebbles', 0, 1, .5), R('erode', 'Erosion', 0, 1, .4)],
  looks: { 'Ochre': {}, 'Desert rose': { c1: '#c08a78', c2: '#94523f', c3: '#e2c2ab' }, 'Basalt': { c1: '#6b6763', c2: '#45423f', c3: '#8f8a82' }, 'Chalk': { c1: '#d9cfbd', c2: '#bfae92', c3: '#ece6da' } },
  glsl: `float y=uv.y*layers+(gn(uv*vec2(3.,1.),vec2(3.,1.))*.7+gn(vec2(uv.x*9.,uv.y*2.),vec2(9.,2.))*.25)*wave;float id=mod(floor(y),layers),f=fract(y);
  float t=h1(vec2(id,2.));vec3 a=t<.36?c1:t<.68?c2:c3;float t2=h1(vec2(mod(id+layers-1.,layers),2.));vec3 b=t2<.36?c1:t2<.68?c2:c3;
  float g=fb(uv*70.,vec2(70.),4);o.c=mix(b,a,ss(-.05,.16,f+g*.12));o.c*=.9+.2*h1(vec2(id,9.))+.3*g+.1*fb(uv*vec2(6.,20.),vec2(6.,20.),4);
  o.h=.6+.2*g+.12*h1(vec2(id,4.))-erode*.35*ss(.14,.0,f)*(.6+g);
  for(int i=0;i<2;i++){float n=i==0?38.:80.;vec4 v=vo(uv*n,vec2(n),1.);float rd=.18+.22*h1(v.zw*31.);float k=step(h1(v.wz*19.),grit*(.75-.5*f));float s=ss(rd,rd*.7,v.x)*k;
   o.c=mix(o.c,mix(c3,c2,h1(v.zw*7.))*(.7+.5*h1(v.zw*53.)),s*.75);o.h=mix(o.h,.75+.25*sqrt(max(0.,1.-v.x*v.x/(rd*rd))),s);}
  float er=ss(.22,.5,fb(uv*14.+4.,vec2(14.),4))*erode;o.h-=er*.4;o.c*=1.-er*.25;o.r=.94;` },

/* ---------- Ceramic ---------- */
{ id: 'brick', micro: [150, .5], label: '* brick', name: 'Brick', group: 'Ceramic', tile: 0.9, view: 0.75, depth: 0.011, shape: 'block',
  params: [C('c1', 'Brick', '#a4573c'), C('c2', 'Variation', '#6f3527'), C('mortar', 'Mortar', '#b9b0a1'), S('bond', 'Bond', ['Running', 'Third', 'Stack', 'Flemish']), R('cols', 'Bricks across', 2, 8, 4, 2), R('joint', 'Joint width', .2, 2.5, 1), R('vary', 'Variation', 0, 1, .6), R('worn', 'Wear', 0, 1, .4), R('white', 'Whitewash', 0, 1, 0)],
  looks: { 'Red stock': {}, 'London yellow': { c1: '#b39a66', c2: '#7f6a45', mortar: '#a39c8d' }, 'Whitewashed': { white: .85, worn: .6 }, 'Graphite long': { c1: '#3a3a3d', c2: '#242427', mortar: '#4b4a49', bond: 1, worn: .15 }, 'Pale stack': { c1: '#cdb9a0', c2: '#b49c80', mortar: '#d8cfc1', bond: 2, worn: .15 } },
  glsl: `float rows=cols*3.;vec2 p=uv*vec2(cols,rows);float row=mod(floor(p.y),rows);float of=bond<.5?.5*mod(row,2.):bond<1.5?mod(row,3.)/3.:0.;p.x+=of;
  float bw=1.,sx=p.x;vec2 id;float lx;if(bond>2.5){float t=p.x*1.+mod(row,2.)*.5;float b=floor(t),ff=t-b;if(ff<.667){lx=ff;bw=.667;id=vec2(mod(b,cols),row);}else{lx=ff-.667;bw=.333;id=vec2(mod(b,cols)+40.,row);}}
  else{lx=fract(p.x);id=vec2(mod(floor(p.x),cols),row);}
  vec2 B=vec2(bw*.9/cols,.9/rows),q=(vec2(lx,fract(p.y))-vec2(bw,1.)*.5)*vec2(.9/cols,.9/rows);vec2 rn=h2(id+3.);
  float rg=fb(uv*40.,vec2(40.),4),fi=fb(uv*150.,vec2(150.),2);float d=rd(q+vec2(gn(uv*30.,vec2(30.)),gn(uv*30.+7.,vec2(30.)))*.0022*worn*2.,B*.5-joint*.005,.003+.004*worn)+rg*.004*worn;
  float s=ss(.0012,-.0022,d);float chip=ss(.25,.45,fb(uv*18.+rn*9.,vec2(18.),4))*worn;
  vec3 bc=mix(c1,c2,clamp(rn.x*vary+.35*vary*fb(uv*8.+rn*30.,vec2(8.),4),0.,1.));bc*=1.+(rn.y-.5)*.4*vary+.22*rg+.12*fi;bc=mix(bc,bc*.55,ss(.3,.55,fb(uv*26.+rn*50.,vec2(26.),3))*.6);
  o.c=mix(mortar*(.92+.25*rg+.15*fi),bc,s);float wm=ss(.9-white*1.2,1.1-white*.8,.5+.6*rg+.35*fb(uv*7.,vec2(7.),4)+.12*s);o.c=mix(o.c,vec3(.8,.78,.74),wm*step(.01,white));
  o.h=mix(.3+.12*rg+.08*fi,.82+.1*(rn.y-.5)+.14*rg+.08*fi-chip*.18,s);o.r=mix(.95,.84,s);` },

{ id: 'zellige', label: '* zellige', name: 'Zellige', group: 'Ceramic', tile: 0.6, view: 0.85, depth: 0.0045, shape: 'tile', physical: p => ({ clearcoat: p.glaze, clearcoatRoughness: .05 }),
  params: [C('c1', 'Glaze', '#2f6f63'), C('c2', 'Variation', '#174640'), C('grout', 'Grout', '#cfc8ba'), R('count', 'Tiles across', 3, 12, 5, 1), S('shape', 'Format', ['Square', 'Subway', 'Checker']), R('vary', 'Tone variation', 0, 1, .6), R('tilt', 'Hand-set tilt', 0, 1, .5), R('chips', 'Chipped edges', 0, 1, .4), R('glaze', 'Glaze', 0, 1, .8)],
  looks: { 'Emerald': {}, 'Milk': { c1: '#eee8dc', c2: '#d8cfbd', grout: '#c9c0b0' }, 'Cobalt': { c1: '#23449a', c2: '#101f55' }, 'Tomato': { c1: '#b8402a', c2: '#7f2417', shape: 1, count: 4 }, 'Checker': { shape: 2, c1: '#e9e2d3', c2: '#2a2a2c', vary: .35 } },
  glsl: `vec2 n=shape>.5&&shape<1.5?vec2(count,count*3.):vec2(count+(shape>1.5?mod(count,2.):0.));vec2 p=uv*n;if(shape>.5&&shape<1.5)p.x+=mod(floor(p.y),2.)*.5;
  vec2 id=mod(floor(p),n),f=fract(p)-.5;vec2 rn=h2(id+5.),r3=h2(id+77.);vec2 sz=.6/n,q=f*sz;
  float eg=fb(uv*36.,vec2(36.),4);float d=rd(rot((r3.x-.5)*.03*tilt)*q,sz*.5-.0012,.0015)+max(0.,eg)*.0045*chips+abs(gn(uv*90.,vec2(90.)))*.0008*chips;
  float s=ss(.0006,-.0009,d),pool=ss(-.004,-.016,d);float bub=fb(uv*9.+rn*20.,vec2(9.),4);
  vec3 g=shape>1.5?(mod(id.x+id.y,2.)<.5?c1:c2):mix(c1,c2,clamp(rn.x*vary+bub*.5*vary,0.,1.));g*=1.+(rn.y-.5)*.5*vary+.1*bub;g=mix(g*1.12,g,pool);
  float body=ss(-.0008,-.0034,d+max(0.,eg-.12)*.012*chips);g=mix(vec3(.55,.36,.25),g,body);
  float pin=ss(.12,.06,vo(uv*60.,vec2(60.),1.).x)*step(.9,h1(floor(uv*60.)));g*=1.-.4*pin;
  o.c=mix(grout*(1.+.2*fb(uv*120.,vec2(120.),2)),g,s);o.h=mix(.1,.62+dot(f,rn-.5)*.55*tilt+(r3.y-.5)*.2*tilt+.1*bub-.12*(1.-pool)-.08*(1.-body)-.1*pin,s);
  o.r=mix(.9,mix(.75,.16,body),s);` },

{ id: 'mosaic', label: '* mosaic', name: 'Finger mosaic', group: 'Ceramic', tile: 0.4, view: 1.0, depth: 0.007, shape: 'tile', physical: p => ({ clearcoat: p.glaze, clearcoatRoughness: .08 }),
  params: [C('c1', 'Tile', '#c9d2c6'), C('c2', 'Variation', '#93a596'), C('grout', 'Grout', '#ece9e1'), R('count', 'Fingers across', 8, 32, 18, 2), R('rows', 'Rows', 1, 6, 3, 1), R('round_', 'Roundness', 0, 1, .5), R('vary', 'Variation', 0, 1, .6), R('stagger', 'Stagger', 0, 1, 0, .5), R('glaze', 'Glaze', 0, 1, .6)],
  looks: { 'Celadon': {}, 'White': { c1: '#f2f0ea', c2: '#dedad0', grout: '#c7c3b9' }, 'Oxblood': { c1: '#6b1f1e', c2: '#3d0f12', grout: '#3a2a27' }, 'Butter': { c1: '#e8c876', c2: '#cda24b', grout: '#f3ead3' }, 'Black matt': { c1: '#232324', c2: '#151516', grout: '#3a3a3a', glaze: 0 } },
  glsl: `vec2 n=vec2(count,rows),p=uv*n;p.y+=stagger*mod(floor(p.x),2.);vec2 id=mod(floor(p),n),f=fract(p)-.5,sz=.4/n,q=f*sz;vec2 rn=h2(id+2.);
  float hw=sz.x*.5-.0011;float d=rd(q,vec2(hw,sz.y*.5-.0011),hw*mix(.15,1.,round_));float s=ss(.0004,-.0005,d);
  float dome=sqrt(clamp(1.-pow(1.-clamp(-d/hw,0.,1.),2.),0.,1.));vec3 g=mix(c1,c2,clamp(rn.x*vary+.25*vary*fb(uv*12.+rn*9.,vec2(12.),3),0.,1.));g*=1.+(rn.y-.5)*.22*vary;g*=mix(1.12,1.,dome);
  o.c=mix(grout*(1.+.15*fb(uv*140.,vec2(140.),2)),g,s);o.h=mix(.15,.35+.55*dome+(rn.x-.5)*.06,s);o.r=mix(.88,mix(.5,.18,glaze),s);` },

{ id: 'penny', name: 'Penny and hex', group: 'Ceramic', tile: 0.3, view: 1.0, depth: 0.005, shape: 'tile', physical: p => ({ clearcoat: p.glaze, clearcoatRoughness: .08 }),
  params: [C('c1', 'Tile', '#f0ede6'), C('c2', 'Accent', '#1f2a37'), C('grout', 'Grout', '#a8a59e'), S('shape', 'Shape', ['Penny', 'Hexagon']), R('count', 'Tiles across', 4, 20, 12, 2), R('accent', 'Accent amount', 0, 1, .12), S('order', 'Accent layout', ['Scattered', 'Flowers']), R('dome', 'Dome', 0, 1, .4), R('glaze', 'Glaze', 0, 1, .5)],
  looks: { 'Barber shop': {}, 'Flowers': { shape: 1, order: 1, accent: 1, count: 12 }, 'Copper pennies': { c1: '#b06a45', c2: '#7c4128', accent: .4, grout: '#3b322d' }, 'Pool': { c1: '#7fb9c4', c2: '#3f8597', accent: .35, grout: '#e3ece9' }, 'Large hex': { shape: 1, count: 4, accent: 0, c1: '#9b6148', grout: '#c9bfb1', glaze: 0, dome: 0 } },
  glsl: `float ny=2.*floor(count/.8660254/2.+.5);vec2 n=vec2(count,ny);vec2 p=uv*n;float best=9.;vec2 bid=vec2(0.),bd=vec2(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){float r=floor(p.y)+float(j);float ox=mod(r,2.)*.5;float cx=floor(p.x-ox)+float(i);vec2 c=vec2(cx+.5+ox,r+.5);vec2 d=(p-c)*vec2(1.,.8660254);float l=dot(d,d);if(l<best){best=l;bid=vec2(mod(cx,n.x),mod(r,n.y));bd=d;}}
  vec2 a=abs(bd);float e=shape<.5?length(bd):max(a.x,a.x*.5+a.y*.8660254);float R=.455;float s=ss(R+.012,R-.012,e);vec2 rn=h2(bid+8.);
  float ac=step(rn.x,accent);if(order>.5){float r=bid.y,ox=floor(r/2.);float cc=mod(bid.x+floor(r*.5)*1.,4.);ac=(mod(r,4.)<.5&&mod(bid.x,4.)<.5)||(mod(r,4.)>1.5&&mod(r,4.)<2.5&&mod(bid.x,4.)>1.5&&mod(bid.x,4.)<2.5)?step(rn.y,accent):0.;}
  vec3 g=mix(c1,c2,ac)*(.93+.14*rn.y);o.c=mix(grout*(1.+.2*fb(uv*110.,vec2(110.),2)),g,s);
  float k=ss(R,R-.09,e);o.h=mix(.2,.62+.14*k+dome*.24*(1.-e*e*4.)+(rn.y-.5)*.04,s);o.r=mix(.9,mix(.55,.18,glaze),s);` },

/* ---------- Textile ---------- */
{ id: 'linen', label: '* linen', name: 'Linen', group: 'Textile', tile: 0.12, view: 1.5, depth: 0.006, shape: 'swatch', physical: p => ({ sheen: .35, sheenRoughness: .7 }),
  params: [C('warp', 'Warp', '#d8cdb9'), C('weft', 'Weft', '#c3b59c'), R('threads', 'Thread count', 24, 96, 56, 2), R('slub', 'Slub', 0, 1, .55), R('open', 'Open weave', 0, 1, .25), R('mel', 'Mélange', 0, 1, .4)],
  looks: { 'Natural': {}, 'White': { warp: '#f1eee7', weft: '#e6e1d6' }, 'Chambray': { warp: '#2d4263', weft: '#b7bfc9', threads: 80, slub: .3, open: 0 }, 'Rust': { warp: '#a8512f', weft: '#8a3d22' }, 'Hopsack': { threads: 26, warp: '#8f8a7d', weft: '#cfc8b8', slub: .7 } },
  glsl: `float n=threads;vec2 p=uv*n;p+=.35*slub*vec2(gn(uv*vec2(n,6.)*.5,vec2(n*.5,3.)),gn(uv*vec2(6.,n)*.5+5.,vec2(3.,n*.5)));vec2 id=mod(floor(p),n),f=fract(p)-.5;
  float wx=mix(.5,.36,open)*(1.+slub*.5*(vn(vec2(id.x+.5,uv.y*9.)*1.,vec2(n,9.))-.5)),wy=mix(.5,.36,open)*(1.+slub*.5*(vn(vec2(uv.x*9.,id.y+.5),vec2(9.,n))-.5));
  float sg=mod(id.x+id.y,2.)<.5?1.:-1.;float a=sqrt(max(0.,1.-pow(f.x/wx,2.))),b=sqrt(max(0.,1.-pow(f.y/wy,2.)));
  float ha=a>0.?a*(.55+.45*sg*cos(PI*f.y)):-.1,hb=b>0.?b*(.55-.45*sg*cos(PI*f.x)):-.1;bool top=ha>hb;
  float fib=top?vn(vec2(p.x*6.+p.y*1.5,uv.y*n*1.)*1.,vec2(4096.)):vn(vec2(uv.x*n,p.y*6.+p.x*1.5),vec2(4096.));float t=h1(top?vec2(id.x,1.):vec2(id.y,2.));
  vec3 c=top?warp:weft;c*=1.+(t-.5)*.7*mel;c*=.78+.4*fib;float h=max(ha,hb);o.h=max(0.,h)*.9+fib*.1*step(0.,h);o.c=c*mix(.3,1.,ss(0.,.55,h));o.r=.92;if(max(a,b)<=0.)o.a=open>.7?0.:1.;` },

{ id: 'boucle', label: '* bouclé', name: 'Bouclé', group: 'Textile', tile: 0.25, view: 1.0, depth: 0.03, shape: 'swatch', physical: p => ({ sheen: .6, sheenRoughness: .6 }),
  params: [C('c1', 'Yarn', '#eae3d6'), C('c2', 'Shade', '#c5b9a4'), R('loops', 'Loop count', 8, 30, 15, 1), R('yarn', 'Yarn thickness', 0, 1, .3), R('loose', 'Looseness', 0, 1, .6), R('mel', 'Mélange', 0, 1, .4)],
  looks: { 'Ivory': {}, 'Forest': { c1: '#43573f', c2: '#22301f' }, 'Terracotta': { c1: '#bb6a48', c2: '#7f3b24' }, 'Salt and pepper': { c1: '#e4e1da', c2: '#3a3937', mel: 1 }, 'Chunky': { loops: 9, yarn: .7 } },
  glsl: `float H=.2;vec3 col=mix(c1,c2,.55)*.72;for(int l=0;l<5;l++){float fl=float(l),n=loops;vec2 p=uv*n+vec2(fl*.37,fl*.71),ip=floor(p);p+=.2*vec2(gn(uv*n*2.,vec2(n*2.)),gn(uv*n*2.+4.,vec2(n*2.)));
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=ip+vec2(x,y),r=h2(mod(c,n)+fl*61.),r2=h2(mod(c,n)+fl*61.+300.);vec2 d=p-c-mix(vec2(.5),r,.5+loose*.5);d=rot(r2.x*6.28)*d;d.x*=1.+r2.y*.7;
    float L=length(d),R=.24+.2*r.x,w=mix(.12,.26,yarn),e=abs(L-R)/w;if(e<1.){float ang=atan(d.y,d.x);float tw=.5+.5*sin(ang*14.*R/.3+e*3.+r.y*9.);float h=(.35+.5*r2.x+.18*sin(ang+r.y*6.))*.75+.3*sqrt(1.-e*e)*(.85+.15*tw);
     if(h>H){H=h;vec3 k=mix(c1,c2,clamp(r.y*mel+.25*(1.-tw),0.,1.));col=k*(.42+.62*sqrt(1.-e*e))*mix(.6,1.1,clamp(h,0.,1.));}}}}
  float fz=fb(uv*130.,vec2(130.),2);o.h=clamp(H,0.,1.2)*.8+fz*.05;o.c=col*(1.+.2*fz);o.r=.96;` },

{ id: 'basket', label: '*', name: 'Basket weave', group: 'Textile', tile: 0.3, view: 1.0, depth: 0.03, shape: 'tile',
  params: [C('c1', 'Strand one', '#c6a36c'), C('c2', 'Strand two', '#a97f4a'), S('pattern', 'Weave', ['Plain', 'Basket', 'Twill']), R('strands', 'Strands', 6, 32, 14, 2), R('flatness', 'Flatness', 0, 1, .45), R('open', 'Openness', 0, 1, .1), R('twist', 'Twist', 0, 1, .6), R('rough_', 'Irregularity', 0, 1, .5), R('vary', 'Colour variation', 0, 1, .6), R('shine_', 'Strand shine', 0, 1, .3)],
  looks: { 'Seagrass': {}, 'Rattan weave': { c1: '#cf9f5e', c2: '#b98445', flatness: .1, twist: 0, strands: 12, shine_: .7 }, 'Leather strap': { c1: '#8a4b28', c2: '#6f391d', flatness: .9, twist: 0, strands: 8, rough_: 0, vary: .2, shine_: .6 }, 'Paper cord': { c1: '#dcc9a3', c2: '#d2bb90', strands: 24, twist: 1, flatness: 0, pattern: 1 }, 'Two-tone twill': { c1: '#26282c', c2: '#d9d0bf', pattern: 2, strands: 16, flatness: .6, twist: 0, rough_: .1, vary: .1 } },
  glsl: `vec2 p=uv*strands,id=mod(floor(p),strands),f=fract(p)-.5;float a=pattern<.5?sin(PI*(p.y+id.x)):pattern<1.5?sin(PI*.5*p.y+PI*floor(id.x*.5)):sin(TAU*.25*(p.y+id.x)),b=pattern<.5?-sin(PI*(p.x+id.y)):pattern<1.5?-sin(PI*.5*p.x+PI*floor(id.y*.5)):-sin(TAU*.25*(p.x+id.y));
  float w=.5-open*.12,pa=sqrt(max(0.,1.-pow(f.x/w,2.))),pb=sqrt(max(0.,1.-pow(f.y/w,2.)));float ha=pa*(.6+.4*a),hb=pb*(.6+.4*b);bool t=ha>hb;float fi=t?vn(vec2(f.x*14.+p.y*twist*3.,p.y*2.+id.x*9.),vec2(4096.)):vn(vec2(f.y*14.+p.x*twist*3.,p.x*2.+id.y*9.),vec2(4096.));
  float k=h1(t?vec2(id.x,1.):vec2(id.y,2.));o.c=mix(t?c1:c2,t?c2:c1,k*vary*.6)*(.75+.4*fi);float h=max(ha,hb);o.c*=mix(.25,1.,ss(0.,.6,h));o.h=h*.9+.08*fi;o.r=.75-.3*shine_;` },

{ id: 'velvet', label: '* velvet', name: 'Velvet', group: 'Textile', tile: 0.5, view: 1.0, depth: 0.0035, micro: [200, .35], shape: 'swatch', physical: p => ({ sheen: p.lustre, sheenRoughness: .28 }),
  params: [C('base', 'Colour', '#23483f'), C('tip', 'Highlight', '#5f8f80'), R('crush', 'Crushed', 0, 1, .25), R('nap', 'Nap direction', 0, 1, .4), R('pile', 'Pile', 0, 1, .5), R('lustre', 'Lustre', 0, 1, .9)],
  looks: { 'Emerald': {}, 'Midnight': { base: '#141f3d', tip: '#4a5f96' }, 'Blush': { base: '#b87f78', tip: '#e6b9b0' }, 'Ochre': { base: '#a86f1d', tip: '#dfac55' }, 'Crushed plum': { base: '#3d1630', tip: '#93567d', crush: 1 }, 'Suede tan': { base: '#a47a52', tip: '#c59d74', lustre: .15, crush: .1, pile: .9 } },
  glsl: `vec2 w=vec2(fb(uv*4.,vec2(4.),4),fb(uv*4.+7.,vec2(4.),4));float c=fb(uv*5.+w*2.2*crush,vec2(5.),5);float cr=pow(max(0.,1.-abs(gn(uv*4.+w*1.8,vec2(4.))*1.3)),6.)*crush;float n=fb(uv*vec2(2.,3.)+3.,vec2(2.,3.),3)*nap;
  float p=vn(uv*300.,vec2(300.))*.6+vn(uv*vec2(160.,420.),vec2(160.,420.))*.4;o.c=mix(base,tip,clamp(.18+c*.9*(crush+.15)+n*.6+cr*.5+(p-.5)*.5*pile,0.,1.));o.c*=.86+.26*p;o.h=.5+.25*c*crush+.25*cr+.25*(p-.5)*pile;o.r=.93;` },

{ id: 'satin', label: '* satin', name: 'Satin and silk', group: 'Textile', tile: 0.4, view: 1.0, depth: 0.0012, micro: [200, .06], shape: 'swatch', physical: p => ({ sheen: .5, sheenRoughness: .25, anisotropy: .7 }),
  params: [C('base', 'Colour', '#d9c3a5'), C('shot', 'Shot colour', '#b88f63'), R('gloss', 'Gloss', 0, 1, .7), R('slub', 'Slub', 0, 1, .1), R('crease', 'Soft creases', 0, 1, .25)],
  looks: { 'Champagne': {}, 'Ivory': { base: '#efe8da', shot: '#d9cdb8' }, 'Ruby': { base: '#8c1426', shot: '#4c0713' }, 'Ink': { base: '#1b2233', shot: '#46587d' }, 'Raw silk': { base: '#c79a4b', shot: '#8f642a', slub: 1, gloss: .35 } },
  glsl: `float t=vn(uv*vec2(8.,360.),vec2(8.,360.))*.6+vn(uv*vec2(3.,200.)+3.,vec2(3.,200.))*.4;float sl=ss(.66,.86,vn(uv*vec2(5.,130.)+9.,vec2(5.,130.)))*slub;float c=fb(uv*3.+.6*fb(uv*3.,vec2(3.),3),vec2(3.),4)*crease;
  o.c=mix(base,shot,clamp(.25+(t-.5)*.35+c*.7+sl*.4,0.,1.));o.h=.45+.12*(t-.5)+.45*sl+c*.5;o.r=mix(.62,.2,gloss)+.1*(t-.5)+.2*sl;` },

{ id: 'denim', label: '* denim', name: 'Denim', group: 'Textile', tile: 0.12, view: 1.4, depth: 0.007, shape: 'swatch', physical: p => ({ sheen: .15, sheenRoughness: .7 }),
  params: [C('warp', 'Warp', '#26395c'), C('weft', 'Weft', '#c9cdd1'), R('threads', 'Thread count', 32, 96, 64, 4), R('slub', 'Slub', 0, 1, .4), R('mel', 'Yarn variation', 0, 1, .6), R('wash', 'Stonewash', 0, 1, .25)],
  looks: { 'Raw indigo': {}, 'Light wash': { warp: '#7d97b8', weft: '#e6e8e8', wash: .7 }, 'Black': { warp: '#1c1d20', weft: '#5a5c60', wash: .15 }, 'Ecru': { warp: '#ded3bd', weft: '#ece5d6', wash: 0 }, 'Olive drill': { warp: '#565a3b', weft: '#6f7350', wash: .1 } },
  glsl: `float n=threads;vec2 p=uv*n;p.x+=.3*slub*gn(uv*vec2(n,8.)*.5,vec2(n*.5,4.));vec2 id=mod(floor(p),n),f=fract(p)-.5;float x=p.y-.5+id.x,y=p.x-.5+id.y;float ha=sqrt(max(0.,1.-4.*f.x*f.x))*(.55+.45*clamp(1.6*cos(TAU*x/4.)+.9,-1.,1.)),hb=sqrt(max(0.,1.-4.*f.y*f.y))*(.55-.45*clamp(1.6*cos(TAU*y/4.)+.9,-1.,1.));
  bool t=ha>hb;float k=h1(t?vec2(id.x,1.):vec2(id.y,2.)),fi=t?vn(vec2(p.x*5.+p.y,p.y*2.),vec2(4096.)):vn(vec2(p.x*2.,p.y*5.+p.x),vec2(4096.));float ws=ss(-.25,.5,fb(uv*2.+2.,vec2(2.),5))*wash;vec3 wc=mix(warp,weft,ws*.55*(.5+max(ha,hb)*.7));
  o.c=(t?wc:weft)*(.8+.35*fi)*(1.+(k-.5)*.7*mel);o.c*=mix(.4,1.,ss(0.,.5,max(ha,hb)));o.h=max(ha,hb)*.9+.08*fi;o.r=.92;` },

{ id: 'check', label: '*', name: 'Checks and stripes', group: 'Textile', tile: 0.24, view: 1.0, depth: 0.004, shape: 'swatch', physical: p => ({ sheen: .3, sheenRoughness: .65 }),
  params: [C('c1', 'Ground', '#efe9dc'), C('c2', 'Main line', '#2f4a63'), C('c3', 'Fine line', '#b4532f'), S('pattern', 'Pattern', ['Gingham', 'Tartan', 'Windowpane', 'Ticking stripe', 'Awning stripe']), R('reps', 'Repeats', 1, 8, 4, 1), R('threads', 'Thread count', 48, 144, 96, 8), R('slub', 'Slub', 0, 1, .2), R('mel', 'Yarn variation', 0, 1, .25)],
  looks: { 'Blue gingham': {}, 'Highland tartan': { pattern: 1, reps: 1, c1: '#7c1f22', c2: '#1d3b2f', c3: '#e2c05c' }, 'Windowpane': { pattern: 2, reps: 2, c1: '#8a8176', c2: '#e9e2d2' }, 'Mattress ticking': { pattern: 3, reps: 3, c1: '#ece4d3', c2: '#3a4f6d' }, 'Awning stripe': { pattern: 4, reps: 2, c1: '#f1ead9', c2: '#b8472c' }, 'Black and white': { c1: '#f2efe8', c2: '#1c1c1e', reps: 6 } },
  glsl: `float n=threads;vec2 p=uv*n;vec2 id=mod(floor(p),n),f=fract(p)-.5;bool tw=pattern>.5&&pattern<1.5;float ha=sqrt(max(0.,1.-4.*f.x*f.x))*(.55+.45*(tw?sin(TAU*.25*(p.y+id.x)):sin(PI*(p.y+id.x)))),hb=sqrt(max(0.,1.-4.*f.y*f.y))*(.55-.45*(tw?sin(TAU*.25*(p.x+id.y)):sin(PI*(p.x+id.y))));bool t=ha>hb;
  float q=fract((t?id.x+.5:id.y+.5)/n*reps);vec3 c=c1;if(pattern<.5)c=q<.5?c2:c1;else if(pattern<1.5)c=q<.3?c2:(q>.38&&q<.42)||(q>.88&&q<.92)?c3:q>.6&&q<.7?c2:c1;else if(pattern<2.5)c=q<.05?c2:c1;else if(pattern<3.5)c=t&&(q<.2||(q>.28&&q<.33)||(q>.87&&q<.92))?c2:c1;else c=t&&q<.5?c2:c1;
  float k=h1(t?vec2(id.x,1.):vec2(id.y,2.)),fi=vn(vec2(p.x*3.+p.y,p.y*3.-p.x),vec2(4096.));o.c=c*(.82+.3*fi)*(1.+(k-.5)*.6*mel);float h=max(ha,hb);o.c*=mix(.5,1.,ss(0.,.5,h));o.h=h*.9+.06*fi;o.r=.92;` },

{ id: 'knit', label: '* knit', name: 'Knit', group: 'Textile', tile: 0.2, view: 1.0, depth: 0.03, shape: 'swatch', physical: p => ({ sheen: .5, sheenRoughness: .6 }),
  params: [C('c1', 'Yarn', '#d9cdb9'), C('c2', 'Second yarn', '#a5543a'), S('pattern', 'Stitch', ['Stockinette', 'Rib', 'Moss']), R('gauge', 'Stitches across', 6, 30, 14, 2), R('stripe', 'Stripe', 0, 6, 0, 1), R('yarn', 'Yarn thickness', 0, 1, .5), R('mel', 'Mélange', 0, 1, .3)],
  looks: { 'Oatmeal': {}, 'Fisherman rib': { pattern: 1, c1: '#ece4d2', gauge: 16 }, 'Chunky rust': { c1: '#a94f30', gauge: 8, yarn: .7 }, 'Breton': { c1: '#f0eade', c2: '#22324f', stripe: 2, gauge: 18 }, 'Charcoal moss': { pattern: 2, c1: '#4a4a4d', c2: '#6a6a6d', gauge: 14 } },
  glsl: `float nx=gauge,ny=floor(gauge*1.3/4.+.5)*4.;vec2 p=uv*vec2(nx,ny);float cx=floor(p.x),fx=fract(p.x)-.5;float H=0.;vec3 col=c1*.25;for(int j=-2;j<=2;j++){float r=floor(p.y)+float(j);vec2 id=vec2(mod(cx,nx),mod(r,ny));float pu=pattern<.5?0.:pattern<1.5?step(1.5,mod(id.x,4.)):mod(id.x+id.y,2.);
   vec2 d=vec2(abs(fx)-.235,p.y-r-.5);float w=mix(.15,.25,yarn);d.x-=d.y*.13*(1.-pu);if(pu>.5){d=vec2(fx,(p.y-r-.5)*1.1);float e=length(vec2(d.x*.9,d.y*2.2+cos(d.x*5.)*.3));float h=.55*sqrt(max(0.,1.-e*e*1.6));if(h>H){H=h;col=(stripe>.5&&mod(floor(id.y/stripe),2.)>.5?c2:c1)*mix(.45,.9,h*1.6);}continue;}
   float e=length(vec2(d.x/w,d.y/.95));if(e<1.){float h=sqrt(1.-e*e)*.75+.25*(.5-d.y*.45);if(h>H){H=h;float tw=.5+.5*sin((d.x*1.4+d.y*(fx>0.?-.5:.5))*46.);vec3 k=mix(stripe>.5&&mod(floor(id.y/stripe),2.)>.5?c2:c1,c2,mel*.35*h1(id+vec2(fx>0.?40.:0.,0.)));col=k*mix(.4,1.05,h)*(.86+.18*tw);}}}
  o.c=col;o.h=H*.95+.03*vn(uv*300.,vec2(300.));o.r=.95;` },

{ id: 'felt', label: '* felt', name: 'Felt', group: 'Textile', tile: 0.3, view: 1.0, depth: 0.003, micro: [180, .45], shape: 'swatch', physical: p => ({ sheen: .4, sheenRoughness: .7 }),
  params: [C('c1', 'Colour', '#8c8c8a'), C('c2', 'Fibre colour', '#d2d0ca'), R('mel', 'Fibre mix', 0, 1, .5), R('fuzz', 'Fuzz', 0, 1, .5), R('cloud', 'Unevenness', 0, 1, .3)],
  looks: { 'Marl grey': {}, 'Billiard green': { c1: '#1f5a43', c2: '#2f7358', mel: .3 }, 'Poppy': { c1: '#c43a26', c2: '#d8614b', mel: .3 }, 'Navy': { c1: '#1f2a44', c2: '#4a5a80' }, 'Natural': { c1: '#cbbfa9', c2: '#8c7c66' } },
  glsl: `float f=0.,m=0.;for(int i=0;i<4;i++){float a=float(i),n=18.+a*7.;vec2 q=uv*n+a*5.+1.4*vec2(fb(uv*9.+a,vec2(9.),2),fb(uv*9.+a+4.,vec2(9.),2));float r=pow(max(0.,1.-abs(gn(q,vec2(n)))),30.);f+=r*.4;m+=r*step(.5,h1(vec2(a,3.)));}
  float c=fb(uv*5.,vec2(5.),5)*cloud,g=fb(uv*110.,vec2(110.),3);o.c=mix(c1,c2,clamp(m*mel*.8+g*.3*mel,0.,1.));o.c*=1.+.35*c+.2*g;o.h=.5+.35*f*fuzz+.2*g+.2*c;o.r=.97;` },

{ id: 'quilt', label: '*', name: 'Quilted fabric', group: 'Textile', tile: 0.4, view: 1.0, depth: 0.045, shape: 'swatch', physical: p => ({ sheen: .4, sheenRoughness: .4 }),
  params: [C('base', 'Fabric', '#4d5a4f'), C('thread', 'Stitching', '#8c9a88'), S('pattern', 'Pattern', ['Diamond', 'Square', 'Channel', 'Button-tufted']), R('count', 'Cells across', 2, 14, 5, 1), R('puff', 'Puff', 0, 1, .6), R('gloss', 'Gloss', 0, 1, .25), R('stitch', 'Visible stitches', 0, 1, .6)],
  looks: { 'Sage diamond': {}, 'Channel velvet': { pattern: 2, base: '#8a3b2c', thread: '#8a3b2c', count: 7, stitch: 0, puff: .9, gloss: .15 }, 'Tufted leather': { pattern: 3, base: '#5a2d1a', thread: '#3d1c0f', count: 4, puff: 1, gloss: .65, stitch: 0 }, 'Nylon puffer': { pattern: 2, base: '#1e2126', thread: '#3a3e45', count: 5, gloss: .9 }, 'Cotton square': { pattern: 1, base: '#e6ddcb', thread: '#b8a98c', count: 6, gloss: 0 } },
  glsl: `vec2 q=pattern<.5||pattern>2.5?vec2(uv.x+uv.y,uv.x-uv.y)*count:uv*count;vec2 f=abs(fract(q)-.5);float ex=.5-f.x,ey=.5-f.y;float e=pattern>1.5&&pattern<2.5?ey:min(ex,ey);float h=pattern>1.5&&pattern<2.5?sqrt(max(0.,1.-4.*f.y*f.y)):pow(max(0.,(1.-4.*f.x*f.x)*(1.-4.*f.y*f.y)),.38);
  float wr=gn(uv*vec2(14.,14.)+q*1.5,vec2(14.)+0.)*0.;float pk=fb(uv*26.,vec2(26.),3)*(1.-h)*.35;float bt=0.;if(pattern>2.5){float d=length(.5-f);bt=ss(.1,.06,d);h=mix(h,.12+.1*sqrt(max(0.,1.-d*d*90.)),ss(.12,.07,d));float cr=ss(.03,.0,e)*ss(.05,.2,d);h-=.12*cr;}
  float al=ex<ey?q.y:q.x;if(pattern>1.5&&pattern<2.5)al=q.x;float dash=ss(.2,.3,abs(fract(al*9.)-.5))*ss(.022,.012,e)*stitch*(pattern>2.5?0.:1.);float t=vn(uv*vec2(320.),vec2(320.));
  o.c=base*(.88+.2*t)*mix(.5,1.,ss(0.,.55,h));o.c=mix(o.c,thread,dash);o.h=mix(.35,h,.35+.65*puff)+pk*puff*.3+.05*dash+.012*t;o.r=mix(.92,.25,gloss)+.1*(1.-h);` },

{ id: 'shearling', label: '* shearling', name: 'Shearling', group: 'Textile', tile: 0.3, view: 1.0, depth: 0.03, micro: [200, .4], shape: 'swatch', physical: p => ({ sheen: .7, sheenRoughness: .5 }),
  params: [C('c1', 'Tips', '#efe6d6'), C('c2', 'Depth', '#b59f80'), R('curl', 'Curl size', 8, 40, 18, 1), R('tight', 'Curl tightness', 0, 1, .5), R('loft', 'Loft', 0, 1, .6)],
  looks: { 'Cream': {}, 'Caramel': { c1: '#c28c58', c2: '#6e4325' }, 'Chocolate': { c1: '#5f4232', c2: '#291a13' }, 'Teddy': { c1: '#d7bd98', c2: '#94734d', curl: 28, tight: .8 }, 'Icelandic': { c1: '#e7e2d8', c2: '#8f887c', curl: 9, tight: .15, loft: 1 } },
  glsl: `vec2 w=vec2(gn(uv*curl*2.,vec2(curl*2.)),gn(uv*curl*2.+5.,vec2(curl*2.)))*.45;float H=0.,sh=0.;for(int l=0;l<3;l++){float fl=float(l);vec2 p=uv*curl+w+fl*.41,ip=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=ip+vec2(x,y),r=h2(mod(c,curl)+fl*50.),d=p-c-r;float L=length(d)*(1.1+.5*r.y);if(L<.8){float a=atan(d.y,d.x),s=.5+.5*sin(a*(r.x>.5?1.:-1.)+L*mix(10.,26.,tight)+r.x*6.28);float h=(1.-L*L*1.5)*(.55+.4*r.x)+.2*s*(1.-L);if(h>H){H=h;sh=s;}}}}
  float f=vn(uv*260.,vec2(260.))*.5+vn(uv*130.,vec2(130.))*.5;o.h=clamp(H,0.,1.)*mix(.4,1.,loft)+.05*f;o.c=mix(c2,c1,clamp(H*.95+.22*(sh-.5)+.2*(f-.5),0.,1.));o.c*=mix(.62,1.,ss(.1,.6,H));o.r=.96;` },

{ id: 'rug', label: '* rug', name: 'Tufted rug', group: 'Textile', tile: 1.2, view: 0.7, depth: 0.012, micro: [200, .5], shape: 'tile', physical: p => ({ sheen: .5, sheenRoughness: .65 }),
  params: [C('c1', 'Ground', '#e2d8c5'), C('c2', 'Pattern', '#a8573a'), C('c3', 'Accent', '#39505a'), S('pattern', 'Pattern', ['Plain', 'Stripes', 'Checker', 'Arches', 'Berber diamonds']), R('reps', 'Repeats', 1, 8, 2, 1), R('tufts', 'Tufts across', 60, 160, 110, 2), R('pile', 'Pile height', 0, 1, .6), R('mel', 'Yarn variation', 0, 1, .4), R('carve', 'Carved edges', 0, 1, .4)],
  looks: { 'Berber': { pattern: 4, c2: '#3a332d', reps: 2 }, 'Arches': { pattern: 3 }, 'Plain wool': { pattern: 0 }, 'Checkerboard': { pattern: 2, c2: '#7d6c55', reps: 4 }, 'Stripes': { pattern: 1, reps: 3, c2: '#2f4b46' } },
  glsl: `vec2 per=vec2(tufts);vec4 v=vo(uv*tufts,per,.8);vec2 u=uv+(h2(v.zw+3.)-.5)*.012+.006*vec2(gn(uv*20.,vec2(20.)),gn(uv*20.+4.,vec2(20.)));vec2 q=u*reps,f=fract(q)-.5;float d=1.,k=0.;vec3 c=c1;
  if(pattern>.5&&pattern<1.5){d=abs(abs(fract(q.y)-.5)-.25);c=abs(fract(q.y)-.5)<.25?c2:c1;}else if(pattern>1.5&&pattern<2.5){vec2 g=fract(q*.5+.0)*2.;float odd=mod(floor(q.x)+floor(q.y)+(mod(reps,2.)>.5?0.:0.),2.);c=odd<.5?c1:c2;d=min(.5-abs(f.x),.5-abs(f.y));}
  else if(pattern>2.5&&pattern<3.5){vec2 a=vec2(f.x,fract(q.y)-.35);float r=a.y>0.?length(a):abs(a.x);float ring=r*7.;c=r<.45?(mod(floor(ring),2.)<.5?(ring>2.?c3:c2):c1):c1;d=abs(fract(ring+.5)-.5)/7.;if(r>.45)d=1.;}
  else if(pattern>3.5){float z=abs(f.x)+abs(f.y);d=min(abs(z-.5),abs(z-.24));c=min(abs(z-.5),abs(z-.24))<.022?c2:c1;d=abs(d-.022);}
  float t=h1(v.zw*7.);float dome=sqrt(max(0.,1.-v.x*v.x*1.9));float st=vn(uv*vec2(tufts*4.),per*4.);o.c=c*(.75+.35*dome)*(1.+(t-.5)*.5*mel)*(.88+.24*st);float cv=ss(.022,.0,d)*carve*step(.5,pattern);o.h=(.45+.4*dome*pile+.12*(t-.5)+.1*st)*(1.-.45*cv);o.c*=1.-.3*cv;o.r=.97;` },

{ id: 'jacquard', label: '* jacquard', name: 'Jacquard', group: 'Textile', tile: 0.5, view: 1.0, depth: 0.0016, shape: 'swatch', physical: p => ({ sheen: .35, sheenRoughness: .4 }),
  params: [C('c1', 'Ground', '#5b2430'), C('c2', 'Motif', '#b58a6a'), S('motif', 'Motif', ['Damask', 'Diamonds', 'Fans', 'Greek key']), R('reps', 'Repeats', 1, 8, 2, 1), R('shine_', 'Satin contrast', 0, 1, .7), R('raise', 'Raised motif', 0, 1, .5)],
  looks: { 'Bordeaux damask': {}, 'Tone on tone': { c1: '#dcd2c0', c2: '#e9e2d3' }, 'Gold fans': { motif: 2, reps: 5, c1: '#1f3a3d', c2: '#c39a4f' }, 'Diamonds': { motif: 1, reps: 5, c1: '#2c3246', c2: '#8f97b0' }, 'Greek key': { motif: 3, reps: 5, c1: '#e7dfcf', c2: '#35495e' } },
  glsl: `vec2 q=uv*vec2(reps,reps);float m=0.;if(motif<.5){for(int i=0;i<2;i++){vec2 f=fract(q+(i==0?vec2(0.):vec2(.5)))-.5;f.x=abs(f.x);float a=atan(f.x,f.y),r=length(f);float pet=.2+.055*cos(a*6.)+.025*cos(a*12.);m=max(m,ss(.004,-.004,abs(r-pet)-.013));m=max(m,ss(.005,-.005,r-.09-.04*cos(a*6.)));vec2 g=f-vec2(.0,.33);float leaf=abs(g.x)-.075*sqrt(max(0.,1.-pow(g.y/.12,2.)));if(abs(g.y)<.12)m=max(m,ss(.004,-.004,leaf)*ss(.004,.012,abs(g.x)));vec2 l=rot(.9)*(f-vec2(.24,-.12));float lf=abs(l.x)-.05*sqrt(max(0.,1.-pow(l.y/.14,2.)));if(abs(l.y)<.14)m=max(m,ss(.004,-.004,lf)*ss(.003,.009,abs(l.x)));}
   vec2 f=fract(q)-.5;float og=abs(abs(f.x)-.25-.17*cos(TAU*f.y));m=max(m,ss(.013,.007,og));}
  else if(motif<1.5){vec2 f=abs(fract(q)-.5);float z=f.x+f.y;m=step(.5,fract(z*4.));}
  else if(motif<2.5){vec2 p=q*vec2(2.,4.);float best=0.;for(int j=1;j>=-2;j--){float r=floor(p.y)+float(j);float ox=mod(r,2.)*.5;float cx=floor(p.x-ox)+.5+ox;vec2 d=vec2(p.x-cx,(p.y-r)*.5);float l=length(d);if(l<.5&&d.y>-.0){m=step(.5,fract(l*7.));}}}
  else{vec2 f=fract(q);vec2 g=floor(f*8.);float k=0.;if(g.y==0.||g.y==6.)k=1.;if(g.x==0.&&g.y<6.5)k=1.;if(g.x==6.&&g.y>1.5&&g.y<6.5)k=1.;if(g.y==2.&&g.x>1.5&&g.x<6.5)k=1.;if(g.x==2.&&g.y>1.5&&g.y<4.5)k=1.;if(g.y==4.&&g.x>1.5&&g.x<4.5)k=1.;if(g.y==7.)k=0.;m=k;}
  float ta=vn(uv*vec2(6.,300.),vec2(6.,300.)),tb=vn(uv*vec2(300.,6.),vec2(300.,6.));float th=mix(ta,tb,m);o.c=mix(c1,c2,m)*(.84+.3*th);o.h=.4+.35*m*raise+.14*th;o.r=mix(.8,mix(.42,.7,m),shine_)+.08*(th-.5);` },

{ id: 'sheer', label: '* voile', name: 'Sheer voile', group: 'Textile', tile: 0.1, view: 1.3, depth: 0.003, shape: 'swatch', sheer: true, physical: p => ({ sheen: .3, sheenRoughness: .5 }),
  params: [C('base', 'Colour', '#f1ece1'), R('opacity_', 'Opacity', .1, 1, .45), R('threads', 'Thread count', 24, 96, 60, 2), R('slub', 'Slub', 0, 1, .4)],
  looks: { 'White': {}, 'Sand': { base: '#cdb596' }, 'Smoke': { base: '#5c5f63', opacity_: .55 }, 'Rose': { base: '#d9a59b' }, 'Loose gauze': { threads: 28, opacity_: .4, slub: 1 } },
  glsl: `float n=threads;vec2 p=uv*n+.4*slub*vec2(gn(uv*vec2(n,6.)*.5,vec2(n*.5,3.)),gn(uv*vec2(6.,n)*.5+5.,vec2(3.,n*.5)));vec2 id=mod(floor(p),n),f=abs(fract(p)-.5);float a=ss(.3,.12,f.x)*(1.+.6*slub*(h1(vec2(id.x,1.))-.5)),b=ss(.3,.12,f.y)*(1.+.6*slub*(h1(vec2(id.y,2.))-.5));float t=max(a,b);o.c=base*(.85+.2*t);o.h=t;o.r=.85;o.a=clamp(opacity_*(.45+.8*t),0.,1.);` },

{ id: 'corduroy', label: '* corduroy', name: 'Corduroy', group: 'Textile', tile: 0.15, view: 1.2, depth: 0.022, shape: 'swatch', physical: p => ({ sheen: 1, sheenRoughness: .35 }),
  params: [C('base', 'Colour', '#8a5a2e'), C('tip', 'Pile highlight', '#c08a50'), R('wales', 'Wales', 6, 40, 14, 1), R('fuzz', 'Pile texture', 0, 1, .5), R('worn', 'Brushed marks', 0, 1, .5), R('groove', 'Groove', 0, 1, .4)],
  looks: { 'Tobacco': {}, 'Bottle': { base: '#1d3d31', tip: '#3f6d5a' }, 'Jumbo cream': { base: '#d9cbb2', tip: '#f0e6d4', wales: 8 }, 'Plum': { base: '#4a1f33', tip: '#7f4460' }, 'Needlecord': { wales: 34, base: '#3b4350', tip: '#677182' } },
  glsl: `float x=uv.x*wales+.025*gn(uv*vec2(wales,8.),vec2(wales,8.)),f=fract(x)-.5;float w=mix(.5,.36,groove);float pr=sqrt(max(0.,1.-pow(min(1.,abs(f)/w),2.)));
  float pile=vn(uv*vec2(wales*9.,120.),vec2(wales*9.,120.))*.6+vn(uv*vec2(wales*18.,240.),vec2(wales*18.,240.))*.4;float br=ss(-.3,.4,fb(uv*3.+fb(uv*5.,vec2(5.),3),vec2(3.),4));
  o.h=pr*(.85+.15*mix(.5,pile,fuzz))+.02*pile;o.c=mix(base*.4,base,ss(0.,.6,pr));o.c=mix(o.c,tip,pr*(.25+.5*br*worn)*(.5+pile*.6));o.c*=.85+.3*mix(.5,pile,fuzz);o.r=.95;` },

{ id: 'tweed', label: '* wool', name: 'Wool herringbone', group: 'Textile', tile: 0.16, view: 1.2, depth: 0.008, shape: 'swatch', physical: p => ({ sheen: .4, sheenRoughness: .6 }),
  params: [C('warp', 'Warp', '#3b3a38'), C('weft', 'Weft', '#c9c1b2'), C('fleck', 'Flecks', '#a8552f'), R('scale_', 'Thread count', 32, 96, 64, 32), R('cols', 'Herringbone columns', 2, 8, 4, 2), R('flecks', 'Fleck amount', 0, 1, .2), R('hair', 'Hairiness', 0, 1, .5)],
  looks: { 'Charcoal': {}, 'Donegal': { warp: '#5d6458', weft: '#8f9583', fleck: '#d9a441', flecks: .6 }, 'Camel': { warp: '#9a6f42', weft: '#cda676', flecks: 0 }, 'Navy': { warp: '#18233a', weft: '#4d5f80', fleck: '#d7d3c8', flecks: .15 } },
  glsl: `float n=scale_*2.;vec2 p=uv*n+.25*vec2(gn(uv*40.,vec2(40.)),gn(uv*40.+3.,vec2(40.)));vec2 id=mod(floor(p),n),f=fract(p)-.5;float cw=n/cols;float ci=floor(id.x/cw);float dir=mod(ci,2.)<.5?1.:-1.;
  float ph=(id.y+f.y+.5+dir*(id.x+.5))/8.;float phy=(id.y+.5+dir*(id.x+f.x+.5))/8.;float a=sqrt(max(0.,1.-4.*f.x*f.x)),b=sqrt(max(0.,1.-4.*f.y*f.y));
  float ha=a*(.5+.5*sin(6.2831853*ph)),hb=b*(.5-.5*sin(6.2831853*phy));bool top=ha>hb;float fib=vn(vec2(p.x*3.+p.y,p.y*3.-p.x),vec2(4096.));
  vec3 c=top?warp:weft;c*=.8+.4*fib;c*=.9+.25*h1(top?vec2(id.x,3.):vec2(3.,id.y));vec4 v=vo(uv*34.,vec2(34.),1.);c=mix(c,mix(fleck,weft,step(.75,h1(v.zw*5.))),ss(.3,.18,v.x)*step(h1(v.wz*9.),flecks*.5));
  float hr=pow(1.-abs(gn(uv*vec2(26.,34.)+2.*vec2(fb(uv*9.,vec2(9.),2)),vec2(26.,34.))),22.)*hair;o.c=mix(c*mix(.45,1.,ss(0.,.5,max(ha,hb))),weft*1.1,hr*.35);o.h=max(ha,hb)*.8+hr*.3;o.r=.95;` },

/* ---------- Metal ---------- */
{ id: 'brushed', name: 'Brushed metal', group: 'Metal', tile: 0.5, view: 1.0, depth: 0.0004, shape: 'tile', physical: p => ({ anisotropy: p.finish > 1.5 ? 0 : .75, anisotropyRotation: 0 }),
  params: [C('metal', 'Metal', '#c4c3c0'), S('finish', 'Finish', ['Brushed', 'Crosshatch', 'Bead-blasted']), R('coarse', 'Coarseness', 0, 1, .4), R('rough', 'Roughness', 0, 1, .4), R('scratch', 'Scratches', 0, 1, .15), R('smudge', 'Patina', 0, 1, .15)],
  looks: { 'Stainless': {}, 'Brass': { metal: '#d6ac62' }, 'Copper': { metal: '#d68c68' }, 'Blackened steel': { metal: '#3f3e40', smudge: .6, rough: .5 }, 'Bronze': { metal: '#8d6845', smudge: .5 }, 'Blasted aluminium': { metal: '#d5d6d8', finish: 2, rough: .6 } },
  glsl: `float n=floor(mix(480.,200.,coarse)*.5)*2.;float s=vn(uv*vec2(3.,n),vec2(3.,n))*.45+vn(uv*vec2(6.,n*2.)+3.,vec2(6.,n*2.))*.4+vn(uv*vec2(1.,n*.25)+7.,vec2(1.,floor(n*.25)))*.0+.075;
  if(finish>.5){float t=vn(uv.yx*vec2(4.,n),vec2(4.,n))*.5+vn(uv.yx*vec2(9.,n*2.),vec2(9.,n*2.))*.5;s=finish>1.5?vn(uv*400.,vec2(400.))*.5+vn(uv*200.,vec2(200.))*.5:.5*(s+t);}
  float sm=ss(-.3,.6,fb(uv*4.+fb(uv*6.,vec2(6.),4)*.7,vec2(4.),6));float sc=0.;for(int i=0;i<3;i++){float fi=float(i);vec2 q=uv*vec2(3.+fi,3.)+vec2(0.,uv.x*(fi*2.-2.));vec2 P=vec2(3.+fi,3.);sc=max(sc,ss(.0035,.0,abs(gn(q+fi*9.,P)))*ss(.1,.5,gn(q*2.+5.,P*2.)));}
  o.c=metal*(.94+.12*s);o.c*=1.-.5*smudge*sm;o.m=1.;o.r=clamp(.16+rough*.5+(s-.5)*.22+smudge*sm*.25-sc*scratch*.2,.05,1.);o.h=.5+.45*(s-.5)*2.*.5-sc*scratch;` },

{ id: 'hammered', label: 'Hammered *', name: 'Hammered metal', group: 'Metal', tile: 0.4, view: 1.0, depth: 0.019, shape: 'disc',
  params: [C('metal', 'Metal', '#d4a857'), C('tarnish', 'Tarnish', '#4a3520'), R('dents', 'Dents', 5, 26, 12, 1), R('depth_', 'Dent depth', 0, 1, .5), R('aged', 'Tarnish amount', 0, 1, .3), R('rough', 'Roughness', 0, 1, .2)],
  looks: { 'Brass': {}, 'Copper': { metal: '#d9835b', tarnish: '#3f1f15' }, 'Pewter': { metal: '#a9a8a4', tarnish: '#3a3a3a', aged: .5, rough: .4 }, 'Nickel': { metal: '#d8d3c8', aged: 0, rough: .08 } },
  glsl: `vec2 p=uv*dents+.15*vec2(gn(uv*8.,vec2(8.)),gn(uv*8.+3.,vec2(8.)));float h=1.;vec2 ip=floor(p);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 c=ip+vec2(x,y),r=h2(mod(c,dents));vec2 d=p-c-r;h=min(h,dot(d,d)*(.8+.5*r.x)+.12*r.y);}
  h=sqrt(h);float t=ss(.35,.8,h+.3*fb(uv*7.,vec2(7.),5));float g=fb(uv*60.,vec2(60.),3);o.h=mix(.8,h,.2+.8*depth_)+.01*g;o.c=mix(metal,tarnish,t*aged);o.m=mix(1.,.75,t*aged);o.r=.1+rough*.5+t*aged*.35+.05*g;` },

{ id: 'patina', micro: [120, .3], name: 'Oxidised metal', group: 'Metal', tile: 1.0, view: 0.8, depth: 0.0025, shape: 'tile',
  params: [C('metal', 'Metal', '#9c5f3f'), C('ox1', 'Oxide', '#5fa394'), C('ox2', 'Deep oxide', '#2f5f5a'), R('cover', 'Coverage', 0, 1, .6), R('drip', 'Drips', 0, 1, .5), R('crust', 'Crust', 0, 1, .5)],
  looks: { 'Verdigris copper': {}, 'Corten': { metal: '#6b3a22', ox1: '#a85a2a', ox2: '#5b2c17', cover: 1, drip: .4, crust: .6 }, 'Aged zinc': { metal: '#8e9499', ox1: '#b9bfc2', ox2: '#686f75', cover: .6, drip: .1, crust: .1 }, 'Fresh copper': { cover: .22, metal: '#c47a55', drip: .8 } },
  glsl: `vec2 w=vec2(fb(uv*5.,vec2(5.),5),fb(uv*5.+8.,vec2(5.),5));float n=fb(uv*3.+w*.7,vec2(3.),6)*.9;float dr=gn(uv*vec2(26.,2.)+w*.4,vec2(26.,2.))*.6+gn(uv*vec2(60.,3.)+3.,vec2(60.,3.))*.35;
  float k=n+dr*drip*.7+cover*1.5-.75+.12*fb(uv*40.,vec2(40.),4);float s=ss(-.08,.22,k);float g=fb(uv*36.+w*2.,vec2(36.),5);float mix_=ss(-.35,.4,fb(uv*7.+w*1.4,vec2(7.),6)+dr*.35*drip);
  vec3 ox=mix(ox2,ox1,mix_);ox*=1.+.35*g;vec3 mt=metal*(1.+.25*n);mt=mix(mt,metal*.35,ss(-.35,0.,k)*.6);o.c=mix(mt,ox,s);o.m=1.-s*.95;o.r=mix(.34+.1*n,.86,s);o.h=.35+s*(.25+.4*crust*(g*.6+.5));` },

/* ---------- Other ---------- */
{ id: 'leather', micro: [150, .2], label: '* leather', name: 'Leather', group: 'Other', tile: 0.3, view: 0.9, depth: 0.006, shape: 'swatch', physical: p => ({ clearcoat: p.wax * .5, clearcoatRoughness: .35 }),
  params: [C('base', 'Hide', '#8d4f2b'), C('dark', 'Creases', '#46230f'), R('grain', 'Grain count', 24, 110, 60, 1), R('pebble', 'Pebble depth', 0, 1, .55), R('crease', 'Creases', 0, 1, .35), R('worn', 'Wear', 0, 1, .35), R('wax', 'Wax', 0, 1, .3)],
  looks: { 'Cognac': {}, 'Black': { base: '#1f1e1e', dark: '#0b0b0b', worn: .15 }, 'Oxblood': { base: '#5b1c1b', dark: '#270a0b', wax: .8 }, 'Pebbled': { base: '#b7aa98', dark: '#85796a', grain: 32, pebble: .9, worn: 0 }, 'Olive': { base: '#5b5a35', dark: '#2c2c18' } },
  glsl: `float n=grain;vec2 w=vec2(gn(uv*n*.5,vec2(floor(n*.5))),gn(uv*n*.5+3.,vec2(floor(n*.5))));w=vec2(gn(uv*20.,vec2(20.)),gn(uv*20.+3.,vec2(20.)))*.6;vec3 v=ve(uv*n+w,vec2(n),.9);float b=ss(0.,.3,v.x);float cr=pow(1.-abs(gn(uv*5.+vec2(fb(uv*4.,vec2(4.),4),fb(uv*4.+6.,vec2(4.),4))*1.2,vec2(5.))),26.)*crease;
  float tone=fb(uv*3.+4.,vec2(3.),5);float fine=fb(uv*180.,vec2(180.),2);o.h=.25+.6*mix(.85,b,pebble)+.05*fine-cr*.3;o.c=mix(dark,base,mix(1.,.35+.65*b,.35+.5*pebble));o.c=mix(o.c,dark,cr*.6);
  o.c*=1.+.3*tone*worn+.08*fine;o.c=mix(o.c,base*1.5,ss(.05,.5,tone)*worn*.4*b);o.r=.56-.12*b+.2*worn*ss(0.,.5,tone)-.12*wax;` },

{ id: 'cork', label: '* cork', name: 'Cork', group: 'Other', tile: 0.4, view: 1.0, depth: 0.0025, shape: 'tile',
  params: [C('c1', 'Granule', '#c4935f'), C('c2', 'Dark granule', '#6f4526'), R('size', 'Granule count', 14, 60, 30, 1), R('contrast', 'Contrast', 0, 1, .5), R('pits', 'Pits', 0, 1, .4), S('cut', 'Cut', ['Granulated', 'Sliced'])],
  looks: { 'Natural': {}, 'Smoked': { c1: '#6b4a34', c2: '#2a1a11' }, 'Sliced': { cut: 1, size: 20, contrast: .7 }, 'Blonde': { c1: '#dfc096', c2: '#b48a58', contrast: .4 } },
  glsl: `vec2 per=cut>.5?vec2(size,size*3.):vec2(size);vec2 w=vec2(gn(uv*per,per),gn(uv*per+5.,per))*.4;vec3 v=ve(uv*per+w,per,1.);float k=h1(v.yz*83.);float g=fb(uv*70.,vec2(70.),4);vec3 v2=ve(uv*per*3.+w,per*3.,1.);
  float t=k*.75+.35*g+.2*h1(v2.yz*29.);o.c=mix(c1,c2,ss(1.05-contrast,1.35-contrast*.6,t+.25));o.c*=.86+.28*h1(v.zy*17.);o.c=mix(c2*.6,o.c,ss(0.,.07,v.x)*.55+.45);float pt=ss(.34,.5,fb(uv*50.+7.,vec2(50.),4))*pits;o.c*=1.-.65*pt;o.h=.7+.15*k-.5*pt+.1*g-.12*ss(.06,0.,v.x);o.r=.9;` },

{ id: 'cane', micro: [120, .12], label: '* cane', name: 'Cane webbing', group: 'Other', tile: 0.12, view: 1.3, depth: 0.02, shape: 'tile', cut: true,
  params: [C('c1', 'Cane', '#d9b983'), C('c2', 'Edge', '#a37a45'), R('count', 'Holes across', 3, 10, 5, 1), R('strand', 'Strand width', 0, 1, .45), R('age', 'Ageing', 0, 1, .3)],
  looks: { 'Natural': {}, 'Bleached': { c1: '#ece0c9', c2: '#cbb793' }, 'Black': { c1: '#2b2826', c2: '#100f0e' }, 'Antique': { c1: '#a87443', c2: '#5d3818', age: .8 } },
  glsl: `vec2 p=uv*count,f=fract(p)-.5;float w=mix(.05,.082,strand);float H=0.,al=0.;vec3 col=c1;vec2 id=mod(floor(p),count);
  for(int i=0;i<6;i++){float d,t,lay;if(i<2){d=f.x-(i==0?-.105:.105);t=p.y;lay=.45+.2*cos(TAU*(p.y+(i==0?0.:.5)));}else if(i<4){d=f.y-(i==2?-.105:.105);t=p.x;lay=.45-.2*cos(TAU*(p.x+(i==2?0.:.5)));}
   else if(i==4){float q=fract(p.x+p.y)-.5;d=q*.7071;t=p.x-p.y;lay=.62+.15*cos(TAU*(p.x-p.y));}else{float q=fract(p.x-p.y)-.5;d=q*.7071;t=p.x+p.y;lay=.62-.15*cos(TAU*(p.x-p.y+.25));}
   float ww=i>3?w*.95:w;float e=abs(d)/ww;if(e<1.){float h=lay+.25*sqrt(1.-e*e);if(h>H){H=h;float fb_=vn(vec2(d*180.+float(i)*9.,t*3.),vec2(4096.));col=mix(c1,c2,ss(.55,1.,e)*.8+.3*fb_);col*=1.-.4*age*vn(vec2(t*2.,float(i)*3.+.5),vec2(4096.));}al=max(al,ss(1.,.85,e));}}
  o.c=al>0.?col:c2*.5;o.h=H;o.r=.5;o.a=al;` },

{ id: 'fluted', name: 'Fluted panel', group: 'Other', tile: 0.4, view: 1.0, depth: 0.03, shape: 'tile',
  params: [C('light', 'Colour', '#b98758'), C('dark', 'Grain', '#6d4426'), S('made', 'Made of', ['Timber', 'Plaster', 'Painted']), R('flutes', 'Flutes', 4, 30, 12, 1), S('profile', 'Profile', ['Reeded', 'Fluted', 'Triangular', 'Square slats']), R('sharp', 'Groove', 0, 1, .3)],
  looks: { 'Oak reeds': {}, 'Plaster flutes': { made: 1, profile: 1, light: '#e4ddd1', dark: '#cbc2b3', flutes: 8 }, 'Walnut slats': { profile: 3, light: '#69442b', dark: '#2d190d', flutes: 10, sharp: .6 }, 'Painted red': { made: 2, light: '#9e2b22', dark: '#7b1e18', profile: 2 } },
  glsl: `float x=uv.x*flutes,f=abs(fract(x)-.5)*2.,id=mod(floor(x),flutes);float g=1.-sharp*.3,u=min(1.,f/g);float h=profile<.5?sqrt(max(0.,1.-u*u)):profile<1.5?1.-.95*sqrt(max(0.,1.-u*u)):profile<2.5?1.-u:ss(1.,.93,u);
  if(profile>.5&&profile<1.5)h=f>g?1.:h;vec2 rn=h2(vec2(id,4.));o.c=light;o.r=.6;
  if(made<.5){vec4 w=wood(fract(uv.y+rn.x),(fract(x)-.5)*.4/flutes,.4,rn,160.,0.);paintWood(o,w,light,dark,.6,.35,rn);}
  else if(made<1.5){float n=fb(uv*30.,vec2(30.),5);o.c=mix(light,dark,.5+n*.8);o.r=.9;h+=.012*n;}else{o.c=mix(light,dark,.2+.2*fb(uv*4.,vec2(4.),4));o.r=.36;h+=.004*fb(uv*90.,vec2(90.),2);}
  o.c*=mix(.42,1.,ss(-.05,.5,h));o.h=clamp(h,0.,1.1)*.9;` },

{ id: 'recycled', micro: [70, .06], label: '* recycled plastic', name: 'Recycled plastic', group: 'Other', tile: 0.6, view: 1.0, depth: 0.0004, shape: 'tile',
  params: [C('base', 'Base', '#e9e7e1'), C('c1', 'Flake one', '#2d5fa8'), C('c2', 'Flake two', '#e2573a'), C('c3', 'Flake three', '#f0b93a'), R('size', 'Flake density', 4, 24, 10, 1), R('amount', 'Coverage', 0, 1, .5), R('melt', 'Melt', 0, 1, .55), R('gloss', 'Surface shine', 0, 1, .5)],
  looks: { 'Playground': {}, 'Bottle green': { base: '#1f4d3b', c1: '#4f8a69', c2: '#dfe7d8', c3: '#0f2a20' }, 'Yoghurt pot': { base: '#f3f1ec', c1: '#d9d5cc', c2: '#c1bcb1', c3: '#8f8a80' }, 'Night market': { base: '#17181c', c1: '#e4437f', c2: '#3bb7b0', c3: '#f1e7d4', melt: .9 } },
  glsl: `vec2 w=vec2(fb(uv*4.,vec2(4.),4),fb(uv*4.+7.,vec2(4.),4));o.c=base*(1.+.05*fb(uv*6.,vec2(6.),4));for(int i=0;i<3;i++){float fi=float(i),n=floor(size*(1.+fi*.8));vec2 q=uv*vec2(n)+w*melt*(2.6-fi*.5)+fi*4.1;vec3 v=ve(q,vec2(n),1.);
   float k=h1(v.yz*41.+fi);float s=step(k,amount*.62)*ss(.02,.05+.03*melt,v.x);float t=h1(v.zy*23.+fi);vec3 c=t<.36?c1:t<.7?c2:c3;c*=.85+.3*h1(v.yz*3.);o.c=mix(o.c,c,s*mix(1.,.88,melt));}
  o.r=mix(.7,.2,gloss);o.h=.5+.3*fb(uv*24.,vec2(24.),3);` },

{ id: 'glass', micro: [8, 0], clear: true, label: '* glass', name: 'Reeded glass', group: 'Other', tile: 0.4, view: 1.0, depth: 0.012, shape: 'tile', noDirt: true, physical: p => ({ transmission: 1, thickness: .12, ior: 1.45, attenuationColor: p.tint, attenuationDistance: mix(4, .2, p.tintAmt) }),
  params: [C('tint', 'Tint', '#7fb5a4'), R('tintAmt', 'Tint strength', 0, 1, .3), S('pattern', 'Pattern', ['Reeded', 'Cross-reeded', 'Hammered', 'Plain']), R('reeds', 'Reeds', 4, 36, 14, 1), R('frost', 'Frost', 0, 1, .08)],
  looks: { 'Sea glass': {}, 'Clear': { tintAmt: 0, frost: 0 }, 'Amber': { tint: '#d98a2b', tintAmt: .6 }, 'Smoke cross-reed': { tint: '#6b6560', tintAmt: .6, pattern: 1 }, 'Cathedral': { tint: '#c0566a', tintAmt: .55, pattern: 2 } },
  glsl: `vec2 f=abs(fract(uv*reeds)-.5)*2.;float a=1.-f.x*f.x,b=1.-f.y*f.y;float h=pattern<.5?a:pattern<1.5?(a+b)*.5:pattern<2.5?vo(uv*reeds,vec2(reeds),1.).x:.5;o.h=h+(pattern>2.5?.05:.01)*fb(uv*6.,vec2(6.),3);o.c=vec3(1.);o.r=.04+frost*.6;` },

{ id: 'paint', micro: [60, .08], name: 'Paint and lacquer', group: 'Other', tile: 0.6, view: 1.0, depth: 0.0008, shape: 'tile', physical: p => ({ clearcoat: p.gloss, clearcoatRoughness: .03 }),
  params: [C('base', 'Colour', '#2c4a3e'), R('gloss', 'Gloss', 0, 1, .15), S('app', 'Applied by', ['Roller', 'Brush', 'Spray']), R('texture_', 'Application texture', 0, 1, .4), R('fade', 'Unevenness', 0, 1, .1)],
  looks: { 'Studio green': {}, 'Red lacquer': { base: '#a3171c', gloss: 1, app: 2, texture_: .15 }, 'Chalk white': { base: '#ebe8e1', gloss: 0 }, 'Brushed blue': { base: '#3d5a75', app: 1, texture_: .8, gloss: .3 }, 'Mustard': { base: '#c7962e', gloss: .1 } },
  glsl: `float n=app<.5?fb(uv*46.,vec2(46.),3)*1.2:app<1.5?vn(uv*vec2(3.,120.)+.4*fb(uv*4.,vec2(4.),2),vec2(3.,120.))*.8+vn(uv*vec2(7.,240.),vec2(7.,240.))*.5-.6:gn(uv*60.,vec2(60.))*.7;o.h=.5+n*.5*texture_;float t=fb(uv*3.,vec2(3.),5);o.c=base*(1.+.3*fade*t);o.r=mix(.82,.2,gloss)+.08*fade*t;` },

// Strand surface used by weave.js. Hidden from the library.
{ id: '_yarn', hidden: true, name: 'Yarn', group: 'Textile', tile: 1, view: 1, depth: 0.05, micro: [40, .1], params: [R('twist', '', 0, 1, 1), R('fibre', '', 0, 1, .8), R('dull', '', 0, 1, .9)], looks: {},
  glsl: `float s=twist>.05?uv.x*2.+uv.y*2.:uv.y*2.;float ply=twist>.05?pow(abs(sin(PI*(uv.x*2.+uv.y*3.))),.6):1.;float f=twist>.05?vn(vec2(uv.x*2.+uv.y*3.,uv.y)*vec2(12.,3.),vec2(12.,3.))*.6+vn(vec2(uv.x*2.+uv.y*3.,uv.y)*vec2(26.,5.),vec2(26.,5.))*.4:vn(uv*vec2(3.,22.),vec2(3.,22.))*.6+vn(uv*vec2(6.,48.),vec2(6.,48.))*.4;
  o.h=mix(.8,ply,twist*.7)*.7+f*fibre*.4;o.c=vec3(.78+.3*(f-.5)*2.*.5*fibre+.1)*mix(1.,.55+.45*ply,twist*.8);o.r=dull;` },
];

const mix = (a, b, t) => a + (b - a) * t;

/* ---------- Kept in the shop's palette ----------
   Moss, sage, timber, cream, honey and coral, with umbrella red and a little rain blue. Colours close to the brand are eased
   towards it, greys are warmed, and looks that belong to another world (bright blues, purples, pinks) are left out. */
const BRAND = [[5, .62], [19, .72], [27, .46], [36, .62], [44, .6], [68, .32], [77, .22], [105, .26], [165, .16], [195, .24]]; // hue, usual saturation
const toHsl = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [40, 0, l]; return [((M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360, d / (1 - Math.abs(2 * l - 1)), l]; };
const toHex = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12; return Math.round((l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
const gap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
export function onBrand(hex) { const [h, s, l] = toHsl(hex); if (s < .13) return toHex(42, Math.max(s, l > .85 ? .22 : .07), l); let t = BRAND[0]; for (const q of BRAND) if (gap(h, q[0]) < gap(h, t[0])) t = q; const d = ((t[0] - h + 540) % 360) - 180, far = gap(h, t[0]) > 40; return toHex((h + d * (far ? 1 : .65) + 360) % 360, far ? t[1] * .7 : s * .5 + Math.min(s, t[1]) * .5, l); }
const foreign = c => { const [h, s, l] = toHsl(c); return s > .24 && l > .1 && l < .93 && (h > 172 && h < 348 || h > 122 && h <= 172 && s > .45); };
for (const m of MATERIALS) { if (m.hidden || m.group === 'Metal' || m.id === 'denim' || /^snow/.test(m.id)) continue; const cols = m.params.filter(p => p.type === 'color').map(p => p.key);
  for (const k in m.looks) { const L = m.looks[k]; if (cols.some(c => L[c] && foreign(L[c]))) delete m.looks[k]; else for (const c of cols) if (L[c]) L[c] = onBrand(L[c]); } for (const p of m.params) if (p.type === 'color') p.def = onBrand(p.def); }

