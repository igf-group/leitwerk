/* Räume im Grundriss mit Wänden erkennen (FS 22.12.2026). Gleiche Datei in online/mobil und online/leitwerk.
   Vorher: nächster Raum-Mittelpunkt, ohne Wände und ohne Seitenverhältnis. planKosten: Wände = dichte Linienbänder (Hintergrundton herausgerechnet), Engstellen (Türen, Fenster) sind teuer.
   raumRang: günstigster Weg vom angetippten Punkt zu jedem Raumpunkt, nächster Raum zuerst. */
function planKosten(img,raeume,o={}){ const T=o.t||.2, G=o.g||12, A=o.a||20, WK=o.w||90, iw=img.naturalWidth, ih=img.naturalHeight, s=Math.max(iw/300,ih/300,o.s||4)*1, W=Math.ceil(iw/s), H=Math.ceil(ih/s), n=W*H;
  const c=document.createElement("canvas"); c.width=iw; c.height=ih; const g=c.getContext("2d",{willReadFrequently:true}); g.fillStyle="#fff"; g.fillRect(0,0,iw,ih); g.drawImage(img,0,0);
  const p=g.getImageData(0,0,iw,ih).data, S=new Float32Array(n), Z=new Uint16Array(n), at=(F,f)=>{ for(let y=0;y<H;y++) for(let x=0;x<W;x++) f(x,y,y*W+x); };
  for(let y=0;y<ih;y++){ const Y=(y/s|0)*W; for(let x=0;x<iw;x++){ const i=4*(y*iw+x), k=Y+(x/s|0); S[k]+=1-Math.min(p[i],p[i+1],p[i+2])/255; Z[k]++; } } for(let i=0;i<n;i++) S[i]/=Z[i]||1;
  const box=(F,r,op,start)=>{ let a=F; for(const [dx,dy] of [[1,0],[0,1]]){ const b=new Float32Array(n); at(0,(x,y,i)=>{ let v=start,m=0; for(let q=-r;q<=r;q++){ const X=x+q*dx,Y=y+q*dy; if(X<0||Y<0||X>=W||Y>=H) continue; v=op(v,a[Y*W+X]); m++; } b[i]=op===add?v/m:v; }); a=b; } return a; }, add=(a,b)=>a+b;
  const hell=box(box(S,o.r||7,Math.min,9),o.r||7,Math.max,0), dich=box(S,1,add,0), wand=new Uint8Array(n); for(let i=0;i<n;i++) wand[i]=dich[i]-hell[i]>T?1:0;
  raeume.forEach(r=>{ if(r.x==null) return; const cx=r.x*W, cy=r.y*H; for(let y=Math.max(0,cy-5|0);y<Math.min(H,cy+9);y++) for(let x=Math.max(0,cx-8|0);x<Math.min(W,cx+14);x++) wand[y*W+x]=0; });
  const D=new Float32Array(n).fill(1e6), q2=Math.SQRT2; for(let i=0;i<n;i++) if(wand[i]) D[i]=0; const f=(i,x,y,dx,dy,k)=>{ const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=W||Y>=H) return; const v=D[Y*W+X]+k; if(v<D[i]) D[i]=v; };
  at(0,(x,y,i)=>{ f(i,x,y,-1,0,1); f(i,x,y,0,-1,1); f(i,x,y,-1,-1,q2); f(i,x,y,1,-1,q2); }); for(let y=H-1;y>=0;y--) for(let x=W-1;x>=0;x--){ const i=y*W+x; f(i,x,y,1,0,1); f(i,x,y,0,1,1); f(i,x,y,1,1,q2); f(i,x,y,-1,1,q2); }
  const K=new Uint16Array(n); for(let i=0;i<n;i++) K[i]=wand[i]?WK:4+Math.round(A*Math.max(0,1-D[i]/G)**2);
  return {W,H,K,wand,raeume}; }
function wege(m,start){ const {W,H,K}=m, n=W*H, MAX=256, B=Array.from({length:MAX},()=>[]), D=new Int32Array(n).fill(1e9), L=new Int16Array(n).fill(-1); let off=0;
  start.forEach(([i,j])=>{ if(D[i]===0) return; D[i]=0; L[i]=j; B[0].push(i); off++; });
  for(let d=0;off>0;d++){ const q=B[d%MAX]; while(q.length){ const i=q.pop(); off--; if(D[i]!==d) continue; const x=i%W, y=i/W|0; for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ if(!dx&&!dy) continue; const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=W||Y>=H) continue; const k=Y*W+X, nd=d+(dx&&dy?Math.round(K[k]*1.41):K[k]); if(nd<D[k]){ D[k]=nd; L[k]=L[i]; B[nd%MAX].push(k); off++; } } } }
  return {D,L}; }
const zelle=(m,x,y)=>Math.min(m.H-1,Math.max(0,y*m.H|0))*m.W+Math.min(m.W-1,Math.max(0,x*m.W|0));
function raumRang(m,x,y){ const {D}=wege(m,[[zelle(m,x,y),0]]); return m.raeume.filter(r=>r.x!=null).map(r=>({r,d:D[zelle(m,r.x,r.y)]})).sort((a,b)=>a.d-b.d); }
/* Vorschläge zur angetippten Stelle, bester zuerst. Kosten je Plan einmal rechnen; geht etwas schief: nächster Mittelpunkt im richtigen Seitenverhältnis */
const RAUMK={}, AUSSEN=/loggia|balkon|terrasse/i;
function raumVorschlag(img,key,raeume,x,y){ const R=(raeume||[]).filter(r=>r.x!=null); if(!R.length) return []; const a=img&&img.naturalWidth?img.naturalHeight/img.naturalWidth:1;
  const nah=()=>R.map(r=>({r,d:(r.x-x)**2+((r.y-y)*a)**2})).sort((p,q)=>p.d-q.d).map(q=>q.r);
  try{ if(!img||!img.naturalWidth) return nah(); if(!RAUMK[key]||RAUMK[key].raeume!==raeume) RAUMK[key]=planKosten(img,raeume); const m=RAUMK[key], X=x*m.W|0, Y=y*m.H|0;
    /* genau auf der Wand: beide Seiten möglich, dann zählt nur die Entfernung */
    for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++){ const u=X+i, v=Y+j; if(u>=0&&v>=0&&u<m.W&&v<m.H&&m.wand[v*m.W+u]) return nah(); }
    /* Loggia, Balkon, Terrasse: Zuschlag, sonst greifen sie durch die großen Fenster in den Wohnraum */
    return raumRang(m,x,y).map(q=>({r:q.r,d:q.d+(AUSSEN.test(q.r.name||"")?120:0)})).sort((p,q)=>p.d-q.d).map(q=>q.r); }catch(e){ console.warn("Raumerkennung",e); return nah(); } }
