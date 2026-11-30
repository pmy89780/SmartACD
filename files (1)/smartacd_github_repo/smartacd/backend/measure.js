function boxBlur(g,w,h,r){
 const t=new Float32Array(w*h),o=new Float32Array(w*h);
 for(let y=0;y<h;y++){let s=0,c=0;const b=y*w;
  for(let x=-r;x<w;x++){const a=x+r,d=x-r-1;if(a<w){s+=g[b+a];c++;}if(d>=0){s-=g[b+d];c--;}if(x>=0)t[b+x]=s/c;}}
 for(let x=0;x<w;x++){let s=0,c=0;
  for(let y=-r;y<h;y++){const a=y+r,d=y-r-1;if(a<h){s+=t[a*w+x];c++;}if(d>=0){s-=t[d*w+x];c--;}if(y>=0)o[y*w+x]=s/c;}}
 return o;}
function pctl(vals,p){const hs=new Array(256).fill(0);vals.forEach(v=>hs[v|0]++);let a=0;for(let i=0;i<256;i++){a+=hs[i];if(a>vals.length*p)return i;}return 255;}
function isY(d,i){return d[i]>170&&d[i+1]>150&&d[i+2]<120&&d[i]-d[i+2]>110}
function ruler(d,w,h){const col=new Int32Array(w);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(isY(d,4*(y*w+x)))col[x]++;
 let bx=0;for(let x=0;x<w;x++)if(col[x]>col[bx])bx=x;if(col[bx]<h*.08)return null;let y0=h,y1=-1;
 for(let x=Math.max(0,bx-8);x<=Math.min(w-1,bx+8);x++)for(let y=0;y<h;y++)if(isY(d,4*(y*w+x))){if(y<y0)y0=y;if(y>y1)y1=y}
 return y1-y0>h*.1?{x:bx,y0,y1,len:y1-y0}:null}
function comps(m,gw,gh,minc){const lab=new Int32Array(gw*gh),out=[];let id=0;
 for(let s=0;s<gw*gh;s++){if(!m[s]||lab[s])continue;id++;lab[s]=id;const q=[s],px=[];
  while(q.length){const t=q.pop(),tx=t%gw,ty=(t/gw)|0;px.push(t);
   for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=tx+a,ny=ty+b;if(nx<0||ny<0||nx>=gw||ny>=gh)continue;const k=ny*gw+nx;if(!m[k]||lab[k])continue;lab[k]=id;q.push(k)}}
  if(px.length>=minc)out.push(px)}return out}
function locate(d,g,w,h){const st=3,gw=Math.ceil(w/st),gh=Math.ceil(h/st),m=new Uint8Array(gw*gh);
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const X=x*st,Y=y*st;if(X<6||Y<h*.1||Y>h*.9)continue;const i=4*(Y*w+X),mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]);if(mx>170&&(mx-mn)/(mx+1)<.22)m[y*gw+x]=1}
 const cs=comps(m,gw,gh,40).sort((a,b)=>b.length-a.length);if(!cs.length)return null;
 const sc=cs[0];let x0=1e9,x1=-1,cy=0;const scl=new Uint8Array(gw*gh);sc.forEach(t=>{const x=t%gw,y=(t/gw)|0;scl[t]=1;x0=Math.min(x0,x);x1=Math.max(x1,x);cy+=y});cy=cy/sc.length*st;x0*=st;x1*=st;
 const ax=Math.max(0,Math.round(x0-.25*w)),bx=Math.min(w,Math.round(x1+.3*w)),ay=Math.max(0,Math.round(cy-.15*h)),by=Math.min(h,Math.round(cy+.15*h));
 const vals=[];for(let y=ay;y<by;y+=3)for(let x=ax;x<bx;x+=3)if(!scl[((y/st)|0)*gw+((x/st)|0)])vals.push(g[y*w+x]);
 const th=pctl(vals,.40),dm=new Uint8Array(gw*gh),er=2;
 for(let y=(ay/st)|0;y<by/st;y++)for(let x=(ax/st)|0;x<bx/st;x++){const k=y*gw+x;if(!scl[k]&&g[y*st*w+x*st]<=th)dm[k]=1}
 const e=new Uint8Array(gw*gh);for(let y=er;y<gh-er;y++)for(let x=er;x<gw-er;x++){let ok=1;for(let a=-er;a<=er&&ok;a++)for(let b=-er;b<=er;b++)if(!dm[(y+a)*gw+x+b]){ok=0;break}e[y*gw+x]=ok}
 let best=null;for(const c of comps(e,gw,gh,12)){let sx=0,sy=0;c.forEach(t=>{sx+=t%gw;sy+=(t/gw)|0});sx=sx/c.length*st;sy=sy/c.length*st;
  const dx=sx<x0?x0-sx:sx>x1?sx-x1:0;if(dx>.22*w)continue;const s=c.length/(1+dx/w*4);if(!best||s>best.s)best={s,x:sx,y:sy}}
 if(!best)return null;const dir=best.x>(x0+x1)/2?1:-1,yr=Math.round(best.y);
 let xl=Math.round(best.x);while(xl>0&&xl<w-1&&!scl[((yr/st)|0)*gw+((xl/st)|0)])xl-=dir;if(xl<=0||xl>=w-1)xl=Math.round(dir>0?x1:x0);
 let mg=0;const gr=[];for(let x=xl+dir*Math.round(.05*w);x>2&&x<w-3&&Math.abs(x-xl)<.3*w;x+=dir){let s=0;for(let k=-3;k<=3;k++){const r=Math.min(h-1,Math.max(0,yr+k));s+=g[r*w+x+dir*2]-g[r*w+x-dir*2]}const q=Math.abs(s/7);gr.push([x,q]);if(q>mg)mg=q}
 if(!gr.length)return null;let apex=gr[0][0];for(const[x,q]of gr)if(q>mg*.6){apex=x;break}
 return{dir,y:yr,xl,apex,px:Math.round((xl+apex)/2),iris:Math.abs(apex-xl)}}


// Locator v2: sclera -> blue-ish dark pupil blob -> limbus -> corneal apex, all on ONE horizontal row through the pupil centre.
function locate2(d,g,w,h,dbg){dbg=dbg||{};
 const st=2,gw=Math.ceil(w/st),gh=Math.ceil(h/st),m=new Uint8Array(gw*gh);
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const X=x*st,Y=y*st;if(X<4||Y<h*.08||Y>h*.92)continue;const i=4*(Y*w+X),mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]);if(mn>150&&mx>175&&(mx-mn)/(mx+1)<.16&&d[i]-d[i+2]<28)m[y*gw+x]=1}
 const cs=comps(m,gw,gh,60).sort((a,b)=>b.length-a.length);if(!cs.length)return null;
 const scl=new Uint8Array(gw*gh);let x0=1e9,x1=-1,cy=0,cx=0;cs[0].forEach(t=>{const x=t%gw,y=(t/gw)|0;scl[t]=1;x0=Math.min(x0,x);x1=Math.max(x1,x);cx+=x;cy+=y});
 cx=cx/cs[0].length*st;cy=cy/cs[0].length*st;x0*=st;x1*=st;dbg.sclera={n:cs[0].length,x0,x1,cx:Math.round(cx),cy:Math.round(cy)};
 const ax=Math.max(0,Math.round(x0-.1*w)),bx=Math.min(w,Math.round(x1+.45*w)),ay=Math.max(0,Math.round(cy-.2*h)),by=Math.min(h,Math.round(cy+.2*h));
 // blueness map (B-R) over the window, smoothed on the coarse grid
 const bl=new Float32Array(gw*gh);for(let y=(ay/st)|0;y<by/st;y++)for(let x=(ax/st)|0;x<bx/st;x++){const i=4*(y*st*w+x*st);bl[y*gw+x]=d[i+2]-d[i]}
 const vals=[];for(let y=(ay/st)|0;y<by/st;y+=2)for(let x=(ax/st)|0;x<bx/st;x+=2)if(!scl[y*gw+x]&&g[y*st*w+x*st]<150)vals.push(bl[y*gw+x]);
 if(vals.length<50)return null;const pc=(a,p)=>{const s=Float32Array.from(a).sort();return s[Math.min(s.length-1,Math.floor(p*s.length))]},hi=pc(vals,.985),th=Math.max(4,hi*.55),pm=new Uint8Array(gw*gh);dbg.blue={hi:Math.round(hi),th:Math.round(th),nvals:vals.length};
 for(let y=(ay/st)|0;y<by/st;y++)for(let x=(ax/st)|0;x<bx/st;x++){const k=y*gw+x;if(!scl[k]&&bl[k]>th&&g[y*st*w+x*st]<150)pm[k]=1}
 // close small holes (specular dots) by dilating then eroding with a 2-cell radius
 const dil=(a,r)=>{const o=new Uint8Array(gw*gh);for(let y=r;y<gh-r;y++)for(let x=r;x<gw-r;x++){let v=0;for(let a2=-r;a2<=r&&!v;a2++)for(let b=-r;b<=r;b++)if(a[(y+a2)*gw+x+b]){v=1;break}o[y*gw+x]=v}return o},
  ero=(a,r)=>{const o=new Uint8Array(gw*gh);for(let y=r;y<gh-r;y++)for(let x=r;x<gw-r;x++){let v=1;for(let a2=-r;a2<=r&&v;a2++)for(let b=-r;b<=r;b++)if(!a[(y+a2)*gw+x+b]){v=0;break}o[y*gw+x]=v}return o};
 const cl=ero(dil(pm,3),3);let best=null;dbg.comps=[];
 for(const c of comps(cl,gw,gh,25)){let a=1e9,b=-1,e=1e9,f=-1;c.forEach(t=>{const x=t%gw,y=(t/gw)|0;a=Math.min(a,x);b=Math.max(b,x);e=Math.min(e,y);f=Math.max(f,y)});
  const bw=(b-a+1)*st,bh=(f-e+1)*st,asp=bw/bh;dbg.comps.push([a*st,b*st,e*st,f*st,c.length]);if(asp<.5||asp>2.2)continue;
  const px=(a+b)/2*st,py=(e+f)/2*st,dx=px<x0?x0-px:px>x1?px-x1:0;if(dx>.3*w)continue;
  const s=c.length*Math.min(1,bw*bh/(c.length*st*st)*.9)/(1+dx/w*3);if(!best||s>best.s)best={s,x:px,y:py,rw:bw}}
 if(!best)return null;
 const dir=best.x>cx?1:-1,yr=Math.round(best.y);
 // limbus: walk from the pupil toward the sclera on the pupil row
 let xl=Math.round(best.x);while(xl>2&&xl<w-3&&!scl[((yr/st)|0)*gw+((xl/st)|0)])xl-=dir;if(xl<=2||xl>=w-3)xl=Math.round(dir>0?x1:x0);
 const dp=Math.abs(best.x-xl),r0=best.x+dir*Math.max(.35*dp,best.rw*.6),r1=best.x+dir*Math.max(1.5*dp,best.rw*2.2);
 // corneal apex: first strong dark->bright edge (going away from the sclera) on the pupil row, averaged over +-5 rows
 const gr=[];let mg=0;const lo=Math.min(r0,r1),hi2=Math.max(r0,r1);
 for(let x=Math.round(lo);x<=hi2&&x>3&&x<w-4;x++){let s=0;for(let k=-5;k<=5;k++){const r=Math.min(h-1,Math.max(0,yr+k));s+=g[r*w+x+dir*2]-g[r*w+x-dir*2]}
  const q=s/11*dir>0?s/11*dir:0;gr.push([x,q]);if(q>mg)mg=q}
 if(!gr.length||mg<4)return null;const ord=dir>0?gr:gr.slice().reverse();let apex=ord[0][0];for(const[x,q]of ord)if(q>mg*.6){apex=x;break}
 return{dir,y:yr,xl,apex,px:Math.round(best.x),iris:Math.abs(apex-xl),v2:1}}

// Locator v3: reflection-dot cluster -> pupil -> sclera side -> limbus -> corneal apex, all on one row through the pupil centre.
function locate3(d,g,w,h,dbg){dbg=dbg||{};
 const pts=[];
 for(let y=12;y<h-12;y+=2)for(let x=12;x<w-12;x+=2){const i=4*(y*w+x);if(d[i]>232&&d[i+1]>232&&d[i+2]>225){
  let s=0;for(let k=0;k<8;k++){const a=k*Math.PI/4;s+=g[Math.round(y+10*Math.sin(a))*w+Math.round(x+10*Math.cos(a))]}
  if(s/8<115)pts.push([x,y])}}
 dbg.dots=pts.length;if(pts.length<4)return null;
 let bi=-1,bn=0;const R2=48*48;
 for(let i=0;i<pts.length;i++){let n=0;for(let j=0;j<pts.length;j++){const a=pts[i][0]-pts[j][0],b=pts[i][1]-pts[j][1];if(a*a+b*b<R2)n++}if(n>bn){bn=n;bi=i}}
 if(bn<4)return null;
 let sx=0,sy=0,n=0;for(const p of pts){const a=p[0]-pts[bi][0],b=p[1]-pts[bi][1];if(a*a+b*b<R2){sx+=p[0];sy+=p[1];n++}}
 const dx=sx/n,dy=sy/n;dbg.cluster=[Math.round(dx),Math.round(dy),n];
 // pupil: most blue dark blob just below/around the dots
 const ww=Math.round(.085*w),x0=Math.max(2,Math.round(dx-ww)),x1=Math.min(w-3,Math.round(dx+ww)),y0=Math.max(2,Math.round(dy-.02*h)),y1=Math.min(h-3,Math.round(dy+.075*h));
 const vals=[];for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=4*(y*w+x);if(g[y*w+x]<140)vals.push(d[i+2]-d[i])}
 let px=dx,py=dy+.03*w;
 if(vals.length>100){const s=Float32Array.from(vals).sort(),hi=s[Math.floor(.97*s.length)],th=Math.max(3,hi*.6);
  const gw=x1-x0,gh=y1-y0,m=new Uint8Array(gw*gh);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const i=4*((y+y0)*w+x+x0);if(g[(y+y0)*w+x+x0]<140&&d[i+2]-d[i]>th)m[y*gw+x]=1}
  let bc=null;for(const c of comps(m,gw,gh,30)){let a=1e9,b=-1,e=1e9,f=-1;c.forEach(t=>{const x=t%gw,y=(t/gw)|0;a=Math.min(a,x);b=Math.max(b,x);e=Math.min(e,y);f=Math.max(f,y)});
   const cx=x0+(a+b)/2,cy=y0+(e+f)/2,dist=Math.hypot(cx-dx,cy-(dy+.03*w)),sc=c.length/(1+dist/30);if(!bc||sc>bc.s)bc={s:sc,x:cx,y:cy,w:b-a+1,h:f-e+1}}
  if(bc){px=bc.x;py=bc.y;dbg.blob=[Math.round(bc.x),Math.round(bc.y),bc.w,bc.h]}}
 const yr=Math.round(py);
 // which side is the sclera? white pixels on the pupil row band, within 0.4w
 const white=(x,y)=>{const i=4*(y*w+x);return d[i]>165&&d[i+1]>160&&d[i+2]>150&&Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])<55};
 const cnt=[0,0];for(let k=-14;k<=14;k+=7)for(let x=2;x<w-2;x++){const dd=x-px;if(Math.abs(dd)<.05*w||Math.abs(dd)>.4*w)continue;const yy=Math.min(h-1,Math.max(0,yr+k));if(white(x,yy))cnt[dd<0?0:1]++}
 dbg.white=cnt;if(Math.max(cnt[0],cnt[1])<40)return null;
 const dir=cnt[0]>cnt[1]?1:-1; // cornea points away from the sclera
 // limbus: nearest solid white run toward the sclera on the pupil row band
 let xl=null;for(let x=Math.round(px)-dir*Math.round(.03*w);x>3&&x<w-4&&Math.abs(x-px)<.45*w;x-=dir){let ok=0;for(let k=-8;k<=8;k+=4)for(let j=0;j<3;j++)if(white(x-dir*j,Math.min(h-1,Math.max(0,yr+k))))ok++;if(ok>=10){xl=x;break}}
 if(xl===null)return null;
 const dp=Math.abs(px-xl),lo=px+dir*Math.max(.4*dp,.045*w),hi2=px+dir*Math.max(1.5*dp,.12*w),gr=[];let mg=0;
 for(let x=Math.round(Math.min(lo,hi2));x<=Math.max(lo,hi2)&&x>3&&x<w-4;x++){let s=0;for(let k=-6;k<=6;k++){const r=Math.min(h-1,Math.max(0,yr+k));s+=g[r*w+x+dir*2]-g[r*w+x-dir*2]}
  const q=Math.max(0,s/13*dir);gr.push([x,q]);if(q>mg)mg=q}
 if(!gr.length||mg<3)return null;const ord=dir>0?gr:gr.slice().reverse();let apex=ord[0][0];for(const[x,q]of ord)if(q>mg*.6){apex=x;break}
 return{dir,y:yr,xl,apex,px:Math.round(px),iris:Math.abs(apex-xl),v3:1}}

// Locator v4 (SmartACD): iris centre by distance transform -> blue pupil blob -> corneal edge by colour change.
// Everything is measured on ONE horizontal row through the pupil centre. The edge search uses rows just above and below
// that row (an on-image arrow or glare on the row itself cannot disturb it).
function locate4(d,g,w,h,dbg){dbg=dbg||{};
 const st=3,gw=Math.ceil(w/st),gh=Math.ceil(h/st),INF=1e9,dt=new Float32Array(gw*gh);
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++)dt[y*gw+x]=g[Math.min(h-1,y*st)*w+Math.min(w-1,x*st)]<85?INF:0;
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const k=y*gw+x;if(!dt[k])continue;let v=dt[k];
  if(x>0)v=Math.min(v,dt[k-1]+3);if(y>0){v=Math.min(v,dt[k-gw]+3);if(x>0)v=Math.min(v,dt[k-gw-1]+4);if(x<gw-1)v=Math.min(v,dt[k-gw+1]+4)}
  dt[k]=y===0||x===0?Math.min(v,4):v}
 for(let y=gh-1;y>=0;y--)for(let x=gw-1;x>=0;x--){const k=y*gw+x;if(!dt[k])continue;let v=dt[k];
  if(x<gw-1)v=Math.min(v,dt[k+1]+3);if(y<gh-1){v=Math.min(v,dt[k+gw]+3);if(x<gw-1)v=Math.min(v,dt[k+gw+1]+4);if(x>0)v=Math.min(v,dt[k+gw-1]+4)}
  dt[k]=y===gh-1||x===gw-1?Math.min(v,4):v}
 const rp=k=>dt[k]/3*st,white=(x,y)=>{const i=4*(y*w+x),a=d[i],b=d[i+1],c=d[i+2],mx=Math.max(a,b,c),mn=Math.min(a,b,c);return mn>150&&mx>175&&(mx-mn)/(mx+1)<.2&&a-c<45};
 const whiteFrac=(xa,xb,ya,yb)=>{let n=0,c=0;xa=Math.max(1,Math.round(xa));xb=Math.min(w-2,Math.round(xb));ya=Math.max(1,Math.round(ya));yb=Math.min(h-2,Math.round(yb));if(xb<=xa)return 0;
  for(let y=ya;y<=yb;y+=4)for(let x=xa;x<=xb;x+=4){n++;if(white(x,y))c++}return n?c/n:0};
 let best=null,nc=0;const R=6;
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const k=y*gw+x,r=rp(k);if(r<25)continue;let ok=true;
  for(let b=-R;b<=R&&ok;b++)for(let a=-R;a<=R;a++){const yy=y+b,xx=x+a;if(yy<0||xx<0||yy>=gh||xx>=gw)continue;const kk=yy*gw+xx;if(dt[kk]>dt[k]||(dt[kk]===dt[k]&&kk<k)){ok=false;break}}
  if(!ok)continue;nc++;const X=x*st,Y=y*st,cl=whiteFrac(X-3.2*r,X-.9*r,Y-r/2,Y+r/2),cr=whiteFrac(X+.9*r,X+3.2*r,Y-r/2,Y+r/2),s=r*Math.max(cl,cr);
  if(!best||s>best.s)best={s,x:X,y:Y,r,cl,cr}}
 dbg.seed=best&&[best.x,best.y,Math.round(best.r),+best.cl.toFixed(2),+best.cr.toFixed(2)];if(!best||best.s<=0)return null;
 const dir=best.cr>best.cl?-1:1,r=best.r;
 // pupil: most blue dark blob inside the iris circle
 const bx0=Math.max(0,Math.round(best.x-1.2*r)),bx1=Math.min(w-1,Math.round(best.x+1.2*r)),by0=Math.max(0,Math.round(best.y-1.2*r)),by1=Math.min(h-1,Math.round(best.y+1.2*r)),lw=bx1-bx0+1,lh=by1-by0+1;
 let bl=new Float32Array(lw*lh),cand=new Uint8Array(lw*lh);const vals=[];
 for(let y=0;y<lh;y++)for(let x=0;x<lw;x++){const X=x+bx0,Y=y+by0,i=4*(Y*w+X);bl[y*lw+x]=d[i+2]-d[i]}
 bl=boxBlur(bl,lw,lh,2);
 for(let y=0;y<lh;y++)for(let x=0;x<lw;x++){const X=x+bx0,Y=y+by0;if(Math.hypot(X-best.x,Y-best.y)<1.15*r&&g[Y*w+X]<120){cand[y*lw+x]=1;vals.push(bl[y*lw+x])}}
 let px=best.x,py=best.y;
 if(vals.length>200){const s=Float32Array.from(vals).sort(),p98=s[Math.floor(.98*s.length)],th=Math.max(4,.6*p98),m=new Uint8Array(lw*lh);
  for(let i=0;i<lw*lh;i++)if(cand[i]&&bl[i]>th)m[i]=1;
  const mor=(a,rad,dil)=>{const o=new Uint8Array(lw*lh);for(let y=0;y<lh;y++)for(let x=0;x<lw;x++){let v=dil?0:1;for(let b=-rad;b<=rad;b++)for(let a2=-rad;a2<=rad;a2++){const yy=y+b,xx=x+a2,u=(yy<0||xx<0||yy>=lh||xx>=lw)?0:a[yy*lw+xx];if(dil&&u){v=1;b=rad+1;break}if(!dil&&!u){v=0;b=rad+1;break}}o[y*lw+x]=v}return o};
  const cl=mor(mor(m,4,true),4,false);let pb=null;
  for(const c of comps(cl,lw,lh,80)){let a=1e9,b=-1,e=1e9,f=-1;c.forEach(t=>{const x=t%lw,y=(t/lw)|0;a=Math.min(a,x);b=Math.max(b,x);e=Math.min(e,y);f=Math.max(f,y)});
   const cx=bx0+(a+b)/2,cy=by0+(e+f)/2,sc=c.length/(1+Math.hypot(cx-best.x,cy-best.y)/r);if(!pb||sc>pb.s)pb={s:sc,x:cx,y:cy,w:b-a+1}}
  if(pb){px=pb.x;py=pb.y;dbg.pupil=[Math.round(px),Math.round(py),pb.w]}}
 // corneal edge: colour change on rows above and below the pupil row
 const yr=Math.round(py),rows=[];for(let k=-30;k<=-12;k+=3)rows.push(yr+k);for(let k=12;k<=30;k+=3)rows.push(yr+k);
 const rr=rows.filter(y=>y>=0&&y<h),xa=Math.round(Math.min(px+dir*.5*r,px+dir*2.6*r)),xb=Math.round(Math.max(px+dir*.5*r,px+dir*2.6*r)),x0=Math.max(9,xa-8),x1=Math.min(w-10,xb+8);
 const prof=[];for(let x=x0;x<=x1;x++){const p=[0,0,0];rr.forEach(y=>{const i=4*(y*w+x);p[0]+=d[i];p[1]+=d[i+1];p[2]+=d[i+2]});prof.push(p.map(v=>v/rr.length))}
 const sm=prof.map((p,i)=>{const o=[0,0,0];let n=0;for(let k=-2;k<=2;k++){const q=prof[i+k];if(q){n++;for(let c=0;c<3;c++)o[c]+=q[c]}}return o.map(v=>v/n)});
 const gr=[];for(let x=xa;x<=xb;x++){const i=x-x0,A=sm[i+6],B=sm[i-6];gr.push(A&&B?Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])/12:0)}
 let mg=0;gr.forEach(v=>{if(v>mg)mg=v});const minH=Math.max(1.5,.45*mg),pk=[];
 for(let i=1;i<gr.length-1;i++)if(gr[i]>=gr[i-1]&&gr[i]>gr[i+1]&&gr[i]>=minH)pk.push([xa+i,gr[i]]);
 pk.sort((a,b)=>b[1]-a[1]);const keep=[];for(const p of pk)if(keep.every(q=>Math.abs(q[0]-p[0])>=8))keep.push(p);
 let apex=null,bs=-1;for(const[x,s]of keep){const z=(Math.abs(x-px)/r-.9)/.35,sc=s*Math.exp(-z*z);if(sc>bs){bs=sc;apex=x}}
 const found=apex!==null;if(!found)apex=Math.round(px+dir*.9*r);dbg.edges=keep.map(k=>k[0]);
 return{dir,y:yr,xl:Math.round(px-dir*r),apex:Math.round(apex),px:Math.round(px),iris:r,rpx:r,edgeFound:found,pupilFound:!!dbg.pupil,v4:1}}

// Side-profile mode (cardboard-model photos): vertical line at the iris plane, horizontal arrow from that line to the corneal apex.
function locateProfile(d,g0,w,h,RS,dbg){dbg=dbg||{};
 if(!RS)return null;const ppcm=RS.pxPerMm*10,ytop=Math.max(0,Math.round(RS.ytop)),ybot=Math.min(h-1,Math.round(RS.ybot)),xr=Math.round(RS.xmin);
 const g=boxBlur(boxBlur(g0,w,h,2),w,h,1),xa=Math.round(.10*w),xb=Math.min(w-8,xr-12);if(xb-xa<40||ybot-ytop<60)return null;
 // bright-left / dark-right vertical edge strength, averaged over 41 rows
 const S=new Float32Array(w*h);for(let y=ytop;y<=ybot;y++)for(let x=xa;x<xb;x++){const v=g[y*w+x-5]-g[y*w+x+5];S[y*w+x]=v>0?v:0}
 let best=-1,bx=0,by=0;
 for(let x=xa;x<xb;x++){let s=0,n=0;for(let y=ytop;y<Math.min(ytop+41,ybot);y++){s+=S[y*w+x];n++}
  for(let y=ytop+20;y<ybot-20;y++){if(y>ytop+20){s+=S[(y+20)*w+x]-S[(y-21)*w+x]}const v=s/41;if(v>best){best=v;bx=x;by=y}}}
 if(best<3)return null;
 let L=bx,bc=-1;for(let x=Math.max(xa,bx-20);x<=Math.min(xb-1,bx+20);x++){let s=0;for(let y=by-12;y<=by+12;y++)s+=S[y*w+x];if(s>bc){bc=s;L=x}}
 const col=y=>{let s=0;for(let x=L-3;x<=L+3;x++)s+=S[y*w+x];return s/7},sm=y=>{let s=0;for(let k=-2;k<=2;k++)s+=col(Math.min(h-1,Math.max(0,y+k)));return s/5},thr=.18*sm(by);
 let top=by;while(top>ytop&&sm(top)>thr)top--;let bot=by;while(bot<ybot&&sm(bot)>thr)bot++;
 const ym=Math.round((top+bot)/2),row=[];for(let x=0;x<w;x++){let s=0;for(let y=ym-8;y<=ym+8;y++)s+=g[Math.min(h-1,Math.max(0,y))*w+x];row.push(s/17)}
 const lo=L+8,hi=Math.min(w-8,Math.round(L+.75*ppcm),xr-8),gr=[];let mg=0;
 for(let x=lo;x<=hi;x++){const v=(row[x+5]-row[x-5])/10;gr.push([x,v]);if(v>mg)mg=v}
 if(!gr.length||mg<=0)return null;const minH=Math.max(1,.5*mg);let apex=null;
 for(let i=1;i<gr.length-1;i++)if(gr[i][1]>=gr[i-1][1]&&gr[i][1]>gr[i+1][1]&&gr[i][1]>=minH){apex=gr[i][0];break}
 if(apex===null){let m=-1;gr.forEach(p=>{if(p[1]>m){m=p[1];apex=p[0]}})}
 const xv=Math.round(L+.45*(apex-L));dbg.L=L;dbg.top=top;dbg.bot=bot;
 return{mode:'profile',xv,apex,ym,top,bot,L,pxPerMm:RS.pxPerMm}}

// Ellipse assist: the iris/cornea seen from the side is an ellipse. The user taps the eye; the dark blob there is fitted with an ellipse
// and its centre is used as the pupil centre. The tap only selects the blob, so it need not be precise.
function fitEllipse(pts){let mx=0,my=0;pts.forEach(p=>{mx+=p[0];my+=p[1]});mx/=pts.length;my/=pts.length;
 const M=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]],v=[0,0,0,0];
 for(const p of pts){const x=p[0]-mx,y=p[1]-my,r=[x*x,y*y,x,y];for(let i=0;i<4;i++){v[i]+=r[i];for(let j=0;j<4;j++)M[i][j]+=r[i]*r[j]}}
 for(let i=0;i<4;i++){let k=i;for(let r=i+1;r<4;r++)if(Math.abs(M[r][i])>Math.abs(M[k][i]))k=r;const tm=M[i];M[i]=M[k];M[k]=tm;const tv=v[i];v[i]=v[k];v[k]=tv;if(Math.abs(M[i][i])<1e-12)return null;
  for(let r=i+1;r<4;r++){const f=M[r][i]/M[i][i];for(let c=i;c<4;c++)M[r][c]-=f*M[i][c];v[r]-=f*v[i]}}
 const s=[0,0,0,0];for(let i=3;i>=0;i--){let t=v[i];for(let c=i+1;c<4;c++)t-=M[i][c]*s[c];s[i]=t/M[i][i]}
 const A=s[0],C=s[1],D=s[2],E=s[3];if(!(A>0&&C>0))return null;const cx=-D/(2*A),cy=-E/(2*C),k=1+A*cx*cx+C*cy*cy;if(!(k>0))return null;
 return{cx:cx+mx,cy:cy+my,a:Math.sqrt(k/A),b:Math.sqrt(k/C)}}
function locateEllipse(d,g0,w,h,RS,tap){
 if(!RS||!tap)return null;const ppcm=RS.pxPerMm*10,rw=Math.round(.9*ppcm),xr=RS.xmin?Math.round(RS.xmin)-12:w-8;
 const g=boxBlur(boxBlur(g0,w,h,2),w,h,0),x0=Math.max(4,Math.round(tap.x-rw)),x1=Math.min(w-5,xr,Math.round(tap.x+rw)),y0=Math.max(4,Math.round(tap.y-rw)),y1=Math.min(h-5,Math.round(tap.y+rw)),lw=x1-x0+1,lh=y1-y0+1;
 if(lw<30||lh<30)return null;let best=null;
 const mor=(a,rad,dil)=>{const o=new Uint8Array(lw*lh);for(let y=0;y<lh;y++)for(let x=0;x<lw;x++){let v=dil?0:1;for(let b=-rad;b<=rad&&(dil?!v:v);b++)for(let c=-rad;c<=rad;c++){const yy=y+b,xx=x+c,u=(yy<0||xx<0||yy>=lh||xx>=lw)?0:a[yy*lw+xx];if(dil&&u){v=1;break}if(!dil&&!u){v=0;break}}o[y*lw+x]=v}return o};
 for(const T of[45,55,65,75,85]){const m=new Uint8Array(lw*lh);for(let y=0;y<lh;y++)for(let x=0;x<lw;x++)if(g[(y+y0)*w+x+x0]<T)m[y*lw+x]=1;
  const op=mor(mor(m,2,false),2,true);
  for(const c of comps(op,lw,lh,60)){let a=1e9,b=-1,e=1e9,f=-1,sx=0,sy=0;c.forEach(t=>{const x=t%lw,y=(t/lw)|0;a=Math.min(a,x);b=Math.max(b,x);e=Math.min(e,y);f=Math.max(f,y);sx+=x;sy+=y});
   const hh=(f-e+1)/ppcm*10,ww=(b-a+1)/ppcm*10;if(!(hh>=3.5&&hh<=14&&ww>=1&&ww<=9&&ww<hh))continue;
   const cx=x0+sx/c.length,cy=y0+sy/c.length,dd=Math.hypot(cx-tap.x,cy-tap.y)/ppcm*10;if(dd>5)continue;
   const fill=c.length/(Math.PI/4*(f-e+1)*(b-a+1)),sc=-dd+2*fill;if(!best||sc>best.sc)best={sc,c,lw}}}
 if(!best)return null;const pts=[],rows={};best.c.forEach(t=>{const x=t%lw,y=(t/lw)|0;if(!rows[y])rows[y]=[x,x];else{if(x<rows[y][0])rows[y][0]=x;if(x>rows[y][1])rows[y][1]=x}});
 for(const y in rows)if(rows[y][1]-rows[y][0]>2){pts.push([x0+rows[y][0],y0+ +y]);pts.push([x0+rows[y][1],y0+ +y])}
 const E=pts.length>8?fitEllipse(pts):null;if(!E)return null;
 const cx=E.cx,ym=Math.round(E.cy),top=Math.round(E.cy-E.b),bot=Math.round(E.cy+E.b),row=[];
 for(let x=0;x<w;x++){let s=0;for(let y=ym-8;y<=ym+8;y++)s+=g[Math.min(h-1,Math.max(0,y))*w+x];row.push(s/17)}
 const lo=Math.round(cx)+6,hi=Math.min(w-8,Math.round(cx+.7*ppcm),xr-8),gr=[];let mg=0;
 for(let x=lo;x<=hi;x++){const v=(row[x+5]-row[x-5])/10;gr.push([x,v]);if(v>mg)mg=v}
 if(!gr.length||mg<=0)return null;const minH=Math.max(1,.5*mg);let apex=null;
 for(let i=1;i<gr.length-1;i++)if(gr[i][1]>=gr[i-1][1]&&gr[i][1]>gr[i+1][1]&&gr[i][1]>=minH){apex=gr[i][0];break}
 if(apex===null){let m=-1;gr.forEach(p=>{if(p[1]>m){m=p[1];apex=p[0]}})}
 return{mode:'profile',xv:Math.round(cx),apex,ym,top,bot,L:Math.round(cx-E.a),pxPerMm:RS.pxPerMm,via:'ellipse'}}
/* SmartACD measurement. Input: RGBA pixels. Output: normalised marker positions and ACD in mm. */
// Scale from a 5 cm yellow/black ruler overlay, even when it is tilted: principal axis of the yellow segments.
function rulerScale(d,w,h,cm){
 const st=2,gw=Math.ceil(w/st),gh=Math.ceil(h/st),m=new Uint8Array(gw*gh);
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const i=4*(y*st*w+x*st);if(d[i]>200&&d[i+1]>185&&d[i+2]<95)m[y*gw+x]=1}
 const cs=comps(m,gw,gh,250).filter(c=>c.length>250),pts=[];
 if(cs.length<2)return null;
 cs.forEach(c=>c.forEach(t=>pts.push([(t%gw)*st,((t/gw)|0)*st])));
 let mx=0,my=0;pts.forEach(p=>{mx+=p[0];my+=p[1]});mx/=pts.length;my/=pts.length;
 let sxx=0,syy=0,sxy=0;pts.forEach(p=>{const a=p[0]-mx,b=p[1]-my;sxx+=a*a;syy+=b*b;sxy+=a*b});
 const th=.5*Math.atan2(2*sxy,sxx-syy),ux=Math.cos(th),uy=Math.sin(th);let lo=1e9,hi=-1e9;
 pts.forEach(p=>{const t=(p[0]-mx)*ux+(p[1]-my)*uy;if(t<lo)lo=t;if(t>hi)hi=t});
 let ytop=1e9,ybot=-1,xmin=1e9,sx=0;pts.forEach(p=>{sx+=p[0];if(p[1]<ytop)ytop=p[1];if(p[1]>ybot)ybot=p[1];if(p[0]<xmin)xmin=p[0]});const cx=sx/pts.length;
 const len=hi-lo;return len>h*.05?{len,pxPerMm:len/(cm*10),segments:cs.length,ytop,ybot,xmin,cx}:null}
// Remove the yellow annotation (arrow, label, ruler) so it cannot be mistaken for part of the eye.
function stripOverlay(d,w,h){
 const m=new Uint8Array(w*h);let any=0;
 for(let i=0;i<w*h;i++)if(d[4*i]>185&&d[4*i+1]>165&&d[4*i+2]<115&&d[4*i]-d[4*i+2]>100){m[i]=1;any=1}
 if(!any)return d;const r=4,o=new Uint8Array(m);
 for(let y=0;y<h;y++){let run=0;for(let x=0;x<w;x++){run=m[y*w+x]?r+1:Math.max(0,run-1);if(run)o[y*w+x]=1}
  run=0;for(let x=w-1;x>=0;x--){run=m[y*w+x]?r+1:Math.max(0,run-1);if(run)o[y*w+x]=1}}
 const t=new Uint8Array(o);for(let x=0;x<w;x++){let run=0;for(let y=0;y<h;y++){run=o[y*w+x]?r+1:Math.max(0,run-1);if(run)t[y*w+x]=1}
  run=0;for(let y=h-1;y>=0;y--){run=o[y*w+x]?r+1:Math.max(0,run-1);if(run)t[y*w+x]=1}}
 const e=new Uint8ClampedArray(d);
 for(let y=0;y<h;y++){let x=0;while(x<w){if(!t[y*w+x]){x++;continue}let s=x;while(x<w&&t[y*w+x])x++;
  const L=s>0?s-1:null,R=x<w?x:null;
  for(let k=s;k<x;k++){const a=L!==null?L:R,b=R!==null?R:L,f=(a===b)?0:(k-L)/(R-L);
   for(let c=0;c<3;c++)e[4*(y*w+k)+c]=d[4*(y*w+a)+c]*(1-f)+d[4*(y*w+b)+c]*f}}}
 return e}
function measure(d0,w,h,opt={}){
 const side=opt.side||0,rulerCm=opt.rulerCm||5,det=rulerScale(d0,w,h,rulerCm),b=opt.bar,useBar=!!(b&&(opt.forceBar||!det)),
  RS=useBar?{pxPerMm:(b.y1-b.y0)/(b.cm*10),ytop:b.y0,ybot:b.y1,xmin:b.x-25,cx:b.x,fromBar:true}:det,d=stripOverlay(d0,w,h);
 let g=new Float32Array(w*h);for(let i=0;i<w*h;i++)g[i]=.299*d[4*i]+.587*d[4*i+1]+.114*d[4*i+2];
 if(opt.mode==='profile'){const P=(opt.tap&&locateEllipse(d,g,w,h,RS,opt.tap))||locateProfile(d,g,w,h,RS);
  if(!P)return{ok:false,error:'Could not find the eye next to the ruler. Place the ruler beside the eye (cardboard model) and keep the ruler length setting correct.'};
  const pm=P.pxPerMm;return{ok:true,mode:'profile',dir:1,pupil:{x:P.xv/w,y:P.ym/h},apex:{x:P.apex/w,y:P.ym/h},line:{x:P.xv/w,y0:P.top/h,y1:P.bot/h},
   acd_mm:+((P.apex-P.xv)/pm).toFixed(2),chord_mm:+((P.bot-P.top)/pm).toFixed(2),scale_source:RS.fromBar?'bar':'ruler',ruler:{x:RS.cx,y0:RS.ytop,y1:RS.ybot,detected:!useBar},confidence:'check',via:P.via||'edge',width:w,height:h,pxPerMm:+pm.toFixed(2)}}
 g=boxBlur(g,w,h,Math.max(2,Math.round(w*.004)));
 const L=locate4(d,g,w,h)||locate3(d,g,w,h)||locate2(d,g,w,h)||locate(d,g,w,h);
 if(!L||(side&&side!==L.dir))return{ok:false,error:'Eye not found. Retake a clear side-view photo with the cornea in focus.'};
 const scale=RS?RS.pxPerMm:(L.v4?L.rpx/3.9:L.iris/9),fw=L.iris/w;
 return{ok:true,dir:L.dir,pupil:{x:L.px/w,y:L.y/h},apex:{x:L.apex/w,y:L.y/h},limbus:L.xl/w,
  acd_mm:+(Math.abs(L.px-L.apex)/scale).toFixed(2),scale_source:RS?(RS.fromBar?'bar':'ruler'):'iris-estimate',ruler:RS?{x:RS.cx,y0:RS.ytop,y1:RS.ybot,detected:!useBar}:null,
  confidence:L.v4?((L.edgeFound&&L.pupilFound)?'ok':'low'):((fw>.05&&fw<.35)?'ok':'low'),width:w,height:h,pxPerMm:+scale.toFixed(2)};
}
module.exports={locateEllipse,fitEllipse,measure,rulerScale,stripOverlay,locateProfile,locate4,locate3,locate2,locate,boxBlur};
