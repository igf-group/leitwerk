/* IGF Leitwerk · App V2.92 · gebaut aus app/template.html + app/online.js – nur Code, keine Daten */

const PLANS = LW.PLANS;
const ROOMS = LW.ROOMS;
const FLOORS = LW.FLOORS;
let view='ov';
const CFG = LW.CFG;
const INFO = CFG.bereiche.info;
const AREA = CFG.bereiche.allgemein;
function iso(d){ const m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec((d||"").trim()); return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:(/^\d{4}-\d{2}-\d{2}$/.test(d||"")?d:""); }
function deD(v){ const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||""); return m?`${m[3]}.${m[2]}.${m[1]}`:""; }
const APPVER=CFG.app.version, APPSTAND=CFG.app.stand;
const CHECK = LW.CHECK;
const GUT = LW.GUT;
const CL_OHNE=CFG.gutachten.ohneBefund||[];
const NAME=k=>k==="AUS"?"Außenanlagen (Lageplan)":k[0]==="A"?`Allgemein ${AREA[k][0]} – ${AREA[k][1]}`:"WE "+k;
const TABN=k=>k==="AUS"?"Außenanlagen":k[0]==="A"?`${AREA[k][0]} ${AREA[k][3]||AREA[k][1]}`:"WE "+k;
const SUB=k=>k==="AUS"?CFG.lageplanHinweis:INFO[k][1]?`${INFO[k][0]} · ${INFO[k][1]} m²`:`${INFO[k][0]} · Allgemeinfläche`;
const WES = CFG.bereiche.reihenfolge;
const GEWERKE = CFG.gewerke;
const SIGS = CFG.unterschriften;
const PFX = CFG.dateiPraefix, SKEY = CFG.speicherName, SVN = CFG.gutachten.sv;
/* Bezug je Wohnung (aus Mieterliste): s = Bezug zum Stichtag, l = spaeter vermietet, sonst frei */
const BZ = CFG.bezug||null;
function bzDate(k){ return BZ&&BZ.termine?(BZ.termine[k]||""):""; }
function bzKey(d){ const m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(d||""); return m?m[3]+m[2]+m[1]:""; }
function bzCls(k){ const d=bzDate(k); if(!d) return ""; return bzKey(d)<=bzKey(BZ.stichtag)?"s":"l"; }
function bzLabel(k){ const d=bzDate(k); return d?"Bezug "+d.slice(0,6):(BZ&&BZ.termine&&k[0]!=="A"&&k!=="AUS"?"frei":""); }
function bzSort(k){ const d=bzDate(k); return d?bzKey(d):(k[0]==="A"||k==="AUS"?"99999998":"99999999"); }
function bzLegend(){ const L=$("#bzLeg"); if(!BZ){L.hidden=true;return;} const W=WES.filter(k=>k[0]!=="A"&&k!=="AUS");
  const s=W.filter(k=>bzCls(k)==="s"), l=W.filter(k=>bzCls(k)==="l"), f=W.filter(k=>!bzDate(k));
  L.hidden=false; L.innerHTML=`Bezug laut ${esc(BZ.quelle||"Mieterliste")} (Stand ${esc(BZ.stand||"")}): <b class="s">dunkelorange</b> Bezug bis ${esc(BZ.stichtag)} – WE ${s.join(", ")} · <b class="l">hellorange</b> später – ${l.map(k=>"WE "+k+" ("+bzDate(k)+")").join(", ")}${f.length?" · frei: WE "+f.join(", "):""} · Restarbeiten zuerst in dunkelorange, dann hellorange${BZ.hinweis?" · "+esc(BZ.hinweis):""}`; }
const CL_ST=[["erledigt","erledigt"],["akzeptiert","als Bestand akzeptiert"],["Restarbeit","Restarbeit"],["offen","offen / Mangel"]];
const clStLabel=s=>(CL_ST.find(x=>x[0]===s)||[0,s])[1];
function clSum(){ const v=Object.values(S.cl.items); const n=s=>v.filter(x=>x.st===s).length; return [["erledigt","erledigt"],["akzeptiert","akzeptiert"],["Restarbeit","Restarbeit"],["offen","offen"]].filter(([s])=>s!=="akzeptiert"||n(s)).map(([s,l])=>`${n(s)} ${l}`).join(" · "); }
function clTitle(){ const g=CFG.gutachten; return `Checkliste offene Punkte – Gutachten ${g.sv}${g.nr?" Nr. "+g.nr:""}`; }
function absTitle(){ return `Wohnungsprotokoll – Abschluss ${CFG.bereichText.kurz}`; }
function absText(){ return `Die Unterzeichner bestätigen den in den Blättern ${CFG.bereichText.lang} und in der Checkliste zum Gutachten ${CFG.gutachten.sv} festgehaltenen Stand. Restarbeiten und Mängel sind bis zu den eingetragenen Terminen zu erledigen.`; }
function initTexts(){ const t=(id,v)=>{const e=document.getElementById(id); if(e) e.textContent=v;};
  t("hTitle",CFG.projekt.nr+" "+CFG.projekt.kurz); t("hVer",`App ${APPVER} · Stand ${APPSTAND} · entwickelt von §ENTW§`); t("planHint",CFG.planHinweis||"");
  t("clTitle",clTitle()+(CFG.gutachten.datum?` (${CFG.gutachten.datum})`:"")); t("absTitle",absTitle()); t("absText",absText()); }
initTexts();
let S = null, cur = "01", selId = null, photoTarget = null, stream = null;
const $ = s => document.querySelector(s);
/* ---------- V2.1: Mängelabarbeitung ---------- */
let MODE="abn", PHMODE="vor", FST="o", FGW="";
/* 14.12.2026 (FS): Start immer in der Mängelabarbeitung; Abnahme und Übergabe gesperrt, Freigabe nur durch Anhaken (gilt bis zum Neuladen) */
MODE="ab"; const FREI={abn:false,ue:false};
const GWF = CFG.gewerkeFilter||CFG.gewerke;
const gwKey=g=>g.split(" / ")[0].split(" ")[0].toLowerCase();
function gwMatch(it,g){ return !g || (it.gewerk||"").toLowerCase().includes(gwKey(g)); }
function dnum(t){ const m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t||""); return m?(+m[3])*10000+(+m[2])*100+(+m[1]):0; }
function todayN(){ const d=new Date(); return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate(); }
function todayDE(){ const d=new Date(),p=n=>String(n).padStart(2,"0"); return `${p(d.getDate())}.${p(d.getMonth()+1)}.${d.getFullYear()}`; }
function isOver(it){ return !it.done && dnum(it.bis)>0 && dnum(it.bis)<todayN(); }
function passF(it){ if(MODE!=="ab") return true; if(FST==="o"&&it.done) return false; if(FST==="d"&&!it.done) return false; return gwMatch(it,FGW); }
function allItems(){ return WES.flatMap(k=>S.we[k].items.map(it=>({k,it}))); }
function setMode(m){ MODE=m; try{localStorage.setItem(SKEY+"mode",m)}catch(e){}
  document.body.classList.toggle("mab",m==="ab"); document.body.classList.toggle("mue",m==="ue"); $("#mAbn").classList.toggle("on",m==="abn"); $("#mAb").classList.toggle("on",m==="ab"); $("#mUe").classList.toggle("on",m==="ue"); $("#flt").hidden=m!=="ab";
  $("#uePane").hidden=m!=="ue"; $("#posPane").hidden=m==="ue"; $("#bAbs").hidden=m==="ue"; $("#bMp").hidden=m==="ue"; $("#bMl").hidden=m!=="ue";
  if(m==="ue" && (cur[0]==="A"||cur==="AUS") && view==="we"){ view="ov"; }
  if(m==="ue" && view!=="we" && view!=="ov") view="ov";
  if(view==="we") render(); else if(view==="ov") showOv(); else tabs(); }

/* ---------- Speicherung: IndexedDB ---------- */
let idb = null;
function openDB(){ return new Promise((res)=>{ try{ const r = indexedDB.open(SKEY,1); r.onupgradeneeded=()=>r.result.createObjectStore("kv"); r.onsuccess=()=>{idb=r.result;res()}; r.onerror=()=>res(); }catch(e){res()} }); }
function dbGet(k){ return new Promise(res=>{ if(!idb) return res(null); const t=idb.transaction("kv").objectStore("kv").get(k); t.onsuccess=()=>res(t.result||null); t.onerror=()=>res(null); }); }
function dbPut(k,v){ return new Promise(res=>{ if(!idb) return res(); const t=idb.transaction("kv","readwrite"); t.objectStore("kv").put(v,k); t.oncomplete=()=>res(); t.onerror=()=>res(); }); }
let saveT=null;
let DIRTY=false;
/* V2.8: Änderungszeitstempel (mod) je Position/Checklistenpunkt/Übergabe – Grundlage fürs Zusammenführen */
const SIGM=new Map();
function sigOf(o,skip){ return JSON.stringify(o,(k,v)=>(skip&&skip.includes(k))?undefined:(typeof v==="string"&&v.length>200&&v.startsWith("data:")?v.length+":"+v.slice(-32):v)); }
function stampMods(init){ if(!S) return; const now=new Date().toISOString();
  const chk=(key,o,skip)=>{ if(!o||typeof o!=="object") return; const sg=sigOf(o,skip), p=SIGM.get(key); if(!init&&((p!==undefined&&p!==sg)||(p===undefined&&!o.mod))) o.mod=now; SIGM.set(key,sg); };
  WES.forEach(k=>((S.we[k]||{}).items||[]).forEach(it=>chk("we:"+it.id,it,["mod"])));
  Object.keys((S.cl&&S.cl.items)||{}).forEach(nr=>chk("cl:"+nr,S.cl.items[nr],["mod"]));
  Object.keys(S.ue||{}).forEach(k=>{ const u=S.ue[k]; chk("ue:"+k,u,["mod","items"]); (u.items||[]).forEach(it=>chk("uei:"+k+":"+it.id,it,["mod"])); }); }
function save(){ DIRTY=true; clearTimeout(saveT); saveT=setTimeout(()=>{ stampMods(); dbPut("state",S); },300); }
function lastExp(){ try{ return +localStorage.getItem(SKEY+"exp")||0; }catch(e){ return 0; } }
setInterval(()=>{ const b=document.getElementById("bExp"); if(!b) return; const due=DIRTY && (Date.now()-lastExp())>30*60*1000; b.classList.toggle("due",due); b.textContent=due?"Sicherung fällig!":"Sicherung speichern"; },30000);
function fresh(){ const we={}; WES.forEach(k=>we[k]={items:[],bem:"",ohne:false}); return {datum:CFG.vorgaben.datum||"",tln:CFG.vorgaben.teilnehmer||"",we,sig:{},next:1}; }
function toast(t){ const e=$("#toast"); e.textContent=t; e.classList.add("on"); setTimeout(()=>e.classList.remove("on"),1800); }

/* ---------- Ansicht ---------- */
function tabs(){
  const n=$("#tabs"); n.innerHTML=""; bzLegend();
  const ob=document.createElement("button"); ob.className=view==="ov"?"on":""; ob.textContent="Übersicht"; ob.onclick=showOv; n.appendChild(ob);
  if(MODE==="ue"){ UEW.forEach(k=>{ const u=ueGet(k), b=document.createElement("button"), bc=bzCls(k), bl=bzDate(k)?bzLabel(k):(bzLabel(k)||"");
      b.className=((view==="we"&&k===cur)?"on":"")+(bc?" bz-"+bc:""); b.innerHTML=`${TABN(k)}${u.abgeschl?'<span class="ok">✓</span>':(u.items.length?`<span class="n">${u.items.length}</span>`:"")}${bl?`<span class="pd">${bl}</span>`:""}`;
      b.onclick=()=>{cur=k;selId=null;showMain();render()}; n.appendChild(b); }); return; }
  if(MODE==="ab"){ const all=allItems(), op=all.filter(o=>!o.it.done).length; const ab=document.createElement("button"); ab.className=view==="al"?"on":""; ab.innerHTML=`Abarbeitung<span class="n ${op?"":"z"}">${op} offen</span>`; ab.onclick=showAL; n.appendChild(ab);
    const nu=vgList().length; if(nu){ const vb=document.createElement("button"); vb.className=view==="vg"?"on":""; const oz=vgList().filter(o=>!vgGet(o.k,o.it.id).st).length; vb.innerHTML=`Abgleich Übergabe<span class="n ${oz?"":"z"}">${oz} offen</span>`; vb.onclick=showVG; n.appendChild(vb); } }
  { const cd=Object.values(S.cl.items).filter(x=>x.st).length; const cb=document.createElement("button"); cb.className=view==="cl"?"on":""; cb.innerHTML=`Checkliste ${SVN}<span class="n ${cd?"":"z"}">${cd}/${CHECK.length}</span>`; cb.onclick=showCL; n.appendChild(cb); }
  WES.forEach(k=>{
    const c=MODE==="ab"?S.we[k].items.filter(i=>!i.done).length:S.we[k].items.length, b=document.createElement("button");
    const bc=bzCls(k), bl=bzDate(k)?bzLabel(k):"";
    b.className=((view==="we"&&k===cur)?"on":"")+(bc?" bz-"+bc:""); b.innerHTML=`${TABN(k)}${vmWarn(k)?`<span class="vmw" title="${esc(vmWarn(k))}">⚠</span>`:""}<span class="n ${c?"":"z"}">${c}</span>${bl?`<span class="pd">${bl}</span>`:""}`;
    if(bc) b.title=`Bezug ${bzDate(k)}`;
    b.onclick=()=>{cur=k;selId=null;showMain();render()}; n.appendChild(b);
  });
}
function render(){
  tabs();
  const w=S.we[cur], [gs,fl]=INFO[cur];
  $("#planTitle").innerHTML=`${NAME(cur)} <small>${SUB(cur)}</small>${mieterKopf(cur)}`;
  $("#planImg").src=PLANS[cur].src;
  if(PLM&&PLM.k!==cur) PLM=null; if(FOL&&FOL!==cur) FOL=null;
  if(MODE!=="ue") $("#planHint").textContent=PLM?(PLM.t==="ol"?"→ Neue Stelle für den Pin „Liste“ im Grundriss antippen.":"→ Stelle der Position im Grundriss antippen."):"";
  { const b=$("#bOL"); if(b) b.hidden=MODE==="ab"||MODE==="ue"; }
  const plan=$("#plan"); plan.querySelectorAll(".pin,.room").forEach(p=>p.remove());
  (ROOMS[cur]||[]).forEach(r=>{ const b=document.createElement("div"); b.className="room"; b.style.left=(r.x*100)+"%"; b.style.top=(r.y*100)+"%"; b.textContent=(r.a?"A":"R")+r.n; if(r.a) b.style.background="#6b4fa0"; b.title=r.name; plan.appendChild(b); });
  w.items.filter(it=>!isOL(it)).forEach(it=>{
    const p=document.createElement("div"); p.className="pin"+(it.done?" done":"")+(it.id===selId?" sel":""); p.dataset.id=it.id; if(isOver(it)) p.style.background="#7b1010";
    p.style.left=(it.x*100)+"%"; p.style.top=(it.y*100)+"%"; p.textContent=it.no;
    p.onclick=e=>{e.stopPropagation(); select(it.id,true)}; plan.appendChild(p);
  });
  { const m=w.items.filter(isOL); if(m.length){ const p=document.createElement("div"), op=m.filter(i=>!i.done).length, q=olXY(cur);
      p.className="pin ol"+(op?"":" done")+(m.some(i=>i.id===selId)?" sel":""); p.dataset.ol="1"; p.style.left=(q.x*100)+"%"; p.style.top=(q.y*100)+"%"; p.textContent=`Liste (${m.length})`;
      p.title=`${m.length} Position(en) ohne Ort (bisher geführte Liste), davon ${op} offen – antippen zeigt nur diese`;
      p.onclick=e=>{ e.stopPropagation(); FOL=FOL===cur?null:cur; render(); if(FOL){ const t=m.find(i=>!i.done)||m[0]; select(t.id,false); } }; plan.appendChild(p); } }
  { const dn=w.items.filter(i=>i.done).length; $("#cnt").textContent=`${w.items.length} · erledigt ${dn} · offen ${w.items.length-dn}`; }
  $("#bem").value=w.bem||""; vmRender();
  const L=$("#list"); L.innerHTML="";
  const vis=w.items.filter(passF).filter(i=>FOL!==cur||isOL(i));
  if(!w.items.length) L.innerHTML='<div class="empty">Noch keine Position. Mangelstelle im Grundriss antippen.</div>';
  else if(!vis.length) L.innerHTML='<div class="empty">Keine Position für diesen Filter. '+(MODE==="ab"&&FST==="o"?"Alle Positionen in diesem Bereich sind erledigt.":"")+'</div>';
  if(FOL===cur){ const bar=document.createElement("div"); bar.className="olbar"; bar.innerHTML=`<b>Nur Positionen ohne Ort</b> (Pin „Liste“)<button type="button" class="btn" data-a="alle">alle Positionen zeigen</button><button type="button" class="btn" data-a="mv">Pin „Liste“ versetzen</button>`;
    bar.querySelector('[data-a="alle"]').onclick=()=>{ FOL=null; render(); }; bar.querySelector('[data-a="mv"]').onclick=()=>{ PLM={t:"ol",k:cur}; render(); toast("Neue Stelle für den Pin „Liste“ im Grundriss antippen"); };
    L.appendChild(bar); }
  vis.forEach(it=>L.appendChild(itemEl(it)));
  if(MODE==="ue") ueRender();
}
function itemEl(it){
  if(MODE==="ab") return itemElAb(it);
  const d=document.createElement("div"); d.className="item"+(it.done?" done":"")+(isOver(it)?" over":"")+(it.id===selId?" sel":""); d.id="it_"+it.id;
  d.innerHTML=`<div class="no">${it.no}</div><div>
   <div class="grid">
    <label>Raum<select data-k="raumNr">${roomOpts(it)}</select></label>
    <label>Gewerk<span class="gw"><input data-k="gewerk" value="${esc(it.gewerk)}" placeholder="auswählen oder frei eingeben" autocomplete="off"><button type="button" class="gwb" tabindex="-1" aria-label="Gewerk auswählen">▾</button><div class="gwl" hidden></div></span></label>
    <label class="full"><span class="lab">Mangel / Restarbeit<button type="button" class="mic" data-mic>Sprechen</button></span><textarea data-k="text">${esc(it.text)}</textarea></label>
    <label>erledigt bis<input type="date" data-k="bis" value="${iso(it.bis)}"></label>
    <label>Status<span style="display:flex;gap:6px;align-items:center"><b style="min-width:5em">${it.done?"erledigt":"offen"}</b><button type="button" class="mic" data-a="zab">in Mängelabarbeitung bearbeiten ›</button></span></label>
   </div>${herkTag(it)?`<div style="margin:4px 0 2px">${herkTag(it)}</div>`:""}${(it.fm||it.neuHandy)?`<div style="margin:4px 0 2px">${fmTag(it)}${it.neuHandy&&it.quelle?` <small style="color:var(--mut)">${esc(it.quelle)}</small>`:""}</div>`:""}
   <div class="thumbs"></div>
   <div class="row"><button class="btn pri" data-a="cam">Foto aufnehmen</button><button class="btn" data-a="file">Foto aus Datei</button><button class="btn" data-a="del">Position löschen</button></div>
  </div>`;
  if(isOL(it)){ const lb=d.querySelector('[data-k="raumNr"]').closest("label"); lb.outerHTML=`<label>Ort<span class="olb">ohne Ort <input data-k="lnr" value="${esc(it.lnr||"")}" placeholder="Nr. alte Liste" style="width:8em;font-weight:400"><button type="button" class="mic" data-a="vo">im Plan verorten</button></span></label>`; }
  { const vo=d.querySelector('[data-a="vo"]'); if(vo) vo.onclick=e=>{ e.preventDefault(); PLM={t:"vo",id:it.id,k:cur}; render(); select(it.id); toast("Jetzt die Stelle im Grundriss antippen"); }; }
  d.querySelectorAll("[data-k]").forEach(el=>{
    const ev = el.tagName==="SELECT"?"change":"input";
    el.addEventListener(ev,()=>{ const k=el.dataset.k;
      if(k==="raumNr"){ it.raumNr=el.value?+el.value:null; const r=(ROOMS[cur]||[]).find(r=>r.n===it.raumNr); it.raum=r?r.name:(el.value===""?"":it.raum); it.raumFix=true; }
      else if(k==="bis") it.bis=deD(el.value);
      else it[k]= k==="done"? !!el.value : el.value;
      save(); if(k==="done"){render()} });
    if(el.type==="date") el.addEventListener("click",()=>{ try{ el.showPicker(); }catch(e){} });
    el.addEventListener("focus",()=>{ if(selId!==it.id){ selId=it.id; markSel(); } if(el.tagName==="TEXTAREA" && $("#autoMic").checked) startMic(el); });
  });
  { const gi=d.querySelector('[data-k="gewerk"]'), gl=d.querySelector(".gwl"), gb=d.querySelector(".gwb");
    const show=(all)=>{ const q=(gi.value||"").toLowerCase(); const opts=GEWERKE.filter(g=>all||!q||g.toLowerCase().includes(q)); gl.innerHTML=(opts.length?opts:GEWERKE).map(g=>`<div class="gwo${g===gi.value?" on":""}">${esc(g)}</div>`).join(""); gl.hidden=false; };
    gi.addEventListener("click",()=>show(true)); gi.addEventListener("input",()=>show(false));
    gb.addEventListener("pointerdown",e=>{ e.preventDefault(); if(gl.hidden){ show(true); } else gl.hidden=true; });
    gl.addEventListener("pointerdown",e=>{ const o=e.target.closest(".gwo"); if(!o) return; e.preventDefault(); gi.value=o.textContent; it.gewerk=gi.value; save(); gl.hidden=true; });
    gi.addEventListener("blur",()=>setTimeout(()=>{gl.hidden=true},150)); }
  const th=d.querySelector(".thumbs");
  (it.photos||[]).forEach((ph,i)=>{ const w=document.createElement("div"); w.innerHTML=`<img src="${ph}" alt="Foto ${i+1}"><button title="Foto entfernen">×</button>`;
    w.querySelector("img").onclick=()=>{ const win=document.createElement("dialog"); win.innerHTML=`<img src="${ph}" style="max-width:94vw;max-height:88vh;display:block">`; win.onclick=()=>{win.close();win.remove()}; document.body.appendChild(win); win.showModal(); };
    w.querySelector("button").onclick=()=>fotoWeg(it.photos,i,it.id,()=>{ render(); select(it.id); });
    th.appendChild(w); });
  d.querySelector("[data-mic]").onclick=e=>{ e.preventDefault(); const ta=d.querySelector('textarea[data-k="text"]'); toggleMic(ta, e.currentTarget); };
  d.querySelector('[data-a="cam"]').onclick=()=>openCam(it);
  d.querySelector('[data-a="file"]').onclick=()=>{ photoTarget=it; PHMODE="vor"; $("#fPhoto").click(); };
  d.querySelector('[data-a="zab"]').onclick=e=>{ e.preventDefault(); const id=it.id; zurAbarbeitung(`Pos. ${it.no}: Erledigt melden oder wieder öffnen geht nur in der Mängelabarbeitung. Jetzt dorthin wechseln?`,"Zur Mängelabarbeitung",()=>{ selId=id; render(); setTimeout(()=>select(id),50); }); };
  d.querySelector('[data-a="del"]').onclick=()=>confirmDel(it);
  return d;
}
function viewImg(ph){ const win=document.createElement("dialog"); win.innerHTML=`<img src="${ph}" style="max-width:94vw;max-height:88vh;display:block">`; win.onclick=()=>{win.close();win.remove()}; document.body.appendChild(win); win.showModal(); }
function itemElAb(it){
  const d=document.createElement("div"); d.className="item ab"+(it.done?" done":"")+(isOver(it)?" over":"")+(it.id===selId?" sel":""); d.id="it_"+it.id;
  const st=(it.done?`<span class="tag grn">erledigt${it.erlDat?" am "+esc(it.erlDat):""}</span>`:(isOver(it)?`<span class="tag red">überfällig</span>`:`<span class="tag org">offen</span>`))+fmTag(it);
  d.innerHTML=`<div class="no">${it.no}</div><div>
    <div class="meta"><span>${esc(roomLabel(it,cur))||"–"}</span><span>Gewerk: <b>${esc(it.gewerk)||"–"}</b></span><span>Termin: <b>${esc(it.bis)||"–"}</b></span>${st}${herkTag(it)}</div>
    <div class="mt">${esc(it.text)}</div>
    <div class="vorn"><div><h4>Foto Abnahme (vorher)</h4><div class="thumbs" data-t="v"></div></div>
     <div class="nach"><h4>Foto nach Beseitigung</h4><div class="thumbs" data-t="n"></div>
      <div class="row"><button class="btn pri" data-a="cam">Foto nachher</button><button class="btn" data-a="file">aus Datei</button></div></div></div>
    <span class="lab" style="margin-top:6px">${CFG.online?"Interne Notiz (nur IGF)":"Bemerkung zur Beseitigung"}<button type="button" class="mic" data-mic>Sprechen</button></span><textarea data-k="erlBem" placeholder="z. B. nachgespachtelt und gestrichen">${esc(it.erlBem)}</textarea>${bkHtml(it.id)}
    <div class="row">${it.done?`<span class="done-line">✓ erledigt am ${esc(it.erlDat||"")}</span><button class="btn" data-a="reopen">wieder öffnen</button>`:`<button class="btn bigok" data-a="ok">✓ Als erledigt markieren</button>`}<button class="btn" data-a="next">Nächste offene ›</button>${isOL(it)?`<button class="btn" data-a="vo">im Plan verorten</button>`:""}</div>
  </div>`;
  { const vo=d.querySelector('[data-a="vo"]'); if(vo) vo.onclick=e=>{ e.preventDefault(); PLM={t:"vo",id:it.id,k:cur}; render(); select(it.id); toast("Jetzt die Stelle im Grundriss antippen"); }; }
  const tv=d.querySelector('[data-t="v"]'); (it.photos||[]).forEach(ph=>{ const im=document.createElement("img"); im.src=ph; im.onclick=()=>viewImg(ph); tv.appendChild(im); }); if(!(it.photos||[]).length) tv.innerHTML='<small style="color:var(--mut)">kein Foto</small>';
  const tn=d.querySelector('[data-t="n"]'); (it.photosNach||[]).forEach((ph,i)=>{ const w=document.createElement("div"); w.innerHTML=`<img src="${ph}"><button title="Foto entfernen">×</button>`; w.querySelector("img").onclick=()=>viewImg(ph); w.querySelector("button").onclick=()=>fotoWeg(it.photosNach,i,it.id,()=>{ render(); select(it.id); }); tn.appendChild(w); });
  const ta=d.querySelector('[data-k="erlBem"]'); ta.addEventListener("input",()=>{it.erlBem=ta.value;save()}); ta.addEventListener("focus",()=>{ if(selId!==it.id){selId=it.id;markSel();} if($("#autoMic").checked) startMic(ta); });
  d.querySelector("[data-mic]").onclick=e=>{e.preventDefault(); toggleMic(ta,e.currentTarget)};
  d.querySelector('[data-a="cam"]').onclick=()=>openCam(it,"nach");
  d.querySelector('[data-a="file"]').onclick=()=>{ photoTarget=it; PHMODE="nach"; $("#fPhoto").click(); };
  d.querySelector('[data-a="next"]').onclick=()=>nextOpen(it.id);
  const ok=d.querySelector('[data-a="ok"]'); if(ok) ok.onclick=()=>{ const fin=()=>{ it.done=true; it.erlDat=todayDE(); save(); toast(`Pos. ${it.no} erledigt`); render(); if(FST==="o") nextOpen(it.id,true); else select(it.id); };
    if(!(it.photosNach||[]).length) askYes(`Pos. ${it.no} ohne Foto nach Beseitigung als erledigt markieren?`,"Ohne Foto erledigen",fin); else fin(); };
  const ro=d.querySelector('[data-a="reopen"]'); if(ro) ro.onclick=()=>askYes(`Pos. ${it.no} wieder als offen markieren?`,"Wieder öffnen",()=>{ it.done=false; it.erlDat=""; save(); render(); select(it.id); });
  d.addEventListener("click",e=>{ if(e.target.closest("button,textarea,img")) return; if(selId!==it.id){selId=it.id;markSel();} });
  return d;
}
function askYes(txt,lab,fn){ $("#dlgTxt").textContent=txt; const d=$("#dlg"); const ok=$("#dlgOk"); const old=ok.textContent; ok.textContent=lab; d.showModal(); ok.onclick=()=>{ d.close(); ok.textContent=old; fn(); }; $("#dlgNo").onclick=()=>{ d.close(); ok.textContent=old; }; }
function nextOpen(fromId,silent){ const L=allItems().filter(o=>!o.it.done&&gwMatch(o.it,FGW)); if(!L.length){ toast("Keine offene Position mehr"+(FGW?" für "+FGW:"")); return; }
  const A=allItems(); let i=A.findIndex(o=>o.it.id===fromId); let nx=null; for(let j=1;j<=A.length;j++){ const o=A[(i+j+A.length)%A.length]; if(!o.it.done&&gwMatch(o.it,FGW)){nx=o;break;} }
  if(!nx) return; cur=nx.k; selId=nx.it.id; showMain(); render(); setTimeout(()=>select(nx.it.id),50); }
function rp(k){ return k&&k[0]==="A"?"A":"R"; }
/* Positionen ohne Ort (z. B. aus bisher geführten Excel-Listen): ein Sammel-Pin „Liste“ je Bereich, später „im Plan verorten“.
   Erkennt auch die Kennung aus 23-001 V2.8 (Raum „Mängelliste (bisher geführt)“, ohne Raumnummer). */
const OLN="Mängelliste (bisher geführt)";
const isOL=it=>!!it&&!it.raumNr&&(it.ol===true||(it.ol!==false&&it.raum===OLN));
/* Herkunft einer Position: "liste" = bisher geführte Mängelliste (z. B. Excel der Hausverwaltung), sonst Abnahme/Begehung.
   Bleibt erhalten, wenn eine Listen-Position später im Plan verortet wird. */
const QUELLE=it=>it.herk||(isOL(it)?"liste":"");
/* Herkunft sichtbar machen – nur in Objekten mit bisher geführter Liste (sonst ist alles Abnahme) */
const HATL=()=>allItems().some(o=>QUELLE(o.it)==="liste");
const herkTxt=it=>QUELLE(it)==="liste"?"Mängelliste HV (Excel)":it.neuHandy?"Handy/Büro gemeldet":"Begehung "+(S.datum||"");
const herkSum=its=>{ if(!HATL()||!its.length) return ""; const c=new Map(); its.forEach(i=>{ const t=herkTxt(i); c.set(t,(c.get(t)||0)+1); }); return " – davon "+[...c].map(([t,n])=>`${n} aus ${t}`).join(", "); };
const herkTag=it=>HATL()?`<span class="tag ${QUELLE(it)==="liste"?"hkl":"hkb"}">${esc(herkTxt(it))}</span>`:"";
const mpQ=(o,i)=>!o.qu||(o.qu==="ohne"?QUELLE(i)!=="liste":QUELLE(i)==="liste");
let PLM=null, FOL=null;
function olXY(k){ const w=S.we[k], m=w.items.filter(isOL); return w.olXY||(m[0]&&typeof m[0].x==="number"?{x:m[0].x,y:m[0].y}:{x:0.5,y:0.5}); }
function olLabel(it){ return "ohne Ort"+(it.lnr?` · Liste Nr. ${it.lnr}`:"")+(it.raum&&it.raum!==OLN?` · ${it.raum}`:""); }
function olPinHtml(k,its,cls){ const m=(its||[]).filter(isOL); if(!m.length) return ""; const q=olXY(k), dn=m.every(i=>i.done); return `<div class="pin ol${cls?(dn?" ok":""):(dn?" done":"")}" style="left:${q.x*100}%;top:${q.y*100}%;white-space:nowrap;padding:0 5px">Liste (${m.length})</div>`; }
function roomLabel(it,k){ if(isOL(it)) return olLabel(it); return it.raumNr? `${rp(k||cur)}${it.raumNr} ${it.raum}` : (it.raum||""); }
function roomOpts(it){ let o=`<option value="">– Allgemein / außerhalb –</option>`; (ROOMS[cur]||[]).forEach(r=>{ o+=`<option value="${r.n}" ${it.raumNr===r.n?"selected":""}>${rp(cur)}${r.n} ${r.name}</option>`; }); return o; }
/* Raumerkennung: Fläche ab Tippunkt bis zu den Wänden füllen, Raumbeschriftung darin suchen */
let MASK=null;
function buildMask(){ const im=$("#planImg"); if(!im.naturalWidth) return; const W=700, H=Math.round(im.naturalHeight*W/im.naturalWidth); const c=document.createElement("canvas"); c.width=W; c.height=H; const g=c.getContext("2d"); g.drawImage(im,0,0,W,H); const d=g.getImageData(0,0,W,H).data; const m=new Uint8Array(W*H); for(let i=0;i<W*H;i++){ const r=d[4*i],gg=d[4*i+1],b=d[4*i+2]; m[i]=(0.3*r+0.59*gg+0.11*b)<95?1:0; } MASK={W,H,m,we:cur}; }
function roomAtPx(sx,sy){ const rooms=ROOMS[cur]||[]; const {W,H,m}=MASK;
  if(m[sy*W+sx]){ let f=false; for(let rr=1;rr<6&&!f;rr++) for(let dx=-rr;dx<=rr&&!f;dx++) for(let dy=-rr;dy<=rr&&!f;dy++){ const X=sx+dx,Y=sy+dy; if(X>=0&&Y>=0&&X<W&&Y<H&&!m[Y*W+X]){sx=X;sy=Y;f=true} } if(!f) return null; }
  const seen=new Uint8Array(W*H), st=[sy*W+sx]; seen[st[0]]=1; let n=0;
  while(st.length && n<W*H*0.35){ const p=st.pop(); n++; const px=p%W, py=(p-px)/W; const nb=[px>0?p-1:-1, px<W-1?p+1:-1, py>0?p-W:-1, py<H-1?p+W:-1]; for(const q of nb){ if(q>=0&&!seen[q]&&!m[q]){ seen[q]=1; st.push(q); } } }
  if(n>=W*H*0.35) return null;
  return rooms.filter(r=>{ const cx=Math.round(r.x*W), cy=Math.round(r.y*H); for(let dx=-8;dx<=8;dx++) for(let dy=-8;dy<=8;dy++){ const X=cx+dx,Y=cy+dy; if(X>=0&&Y>=0&&X<W&&Y<H&&seen[Y*W+X]) return true; } return false; }); }
/* V2.8: Kandidaten-Räume; ask=true an Raumgrenzen (Abstand CFG.raumRueckfrage.abstand, Anteil der Planbreite) oder wenn nicht eindeutig */
function roomCands(x,y){ const rooms=ROOMS[cur]||[]; if(!rooms.length) return {best:null,cands:[],ask:false};
  if(!MASK||MASK.we!==cur) buildMask();
  const AR=MASK?MASK.H/MASK.W:(($("#planImg").naturalHeight||1)/($("#planImg").naturalWidth||1));
  const nearL=(x,y)=>rooms.map(r=>({r,d:Math.hypot(r.x-x,(r.y-y)*AR)})).sort((a,b)=>a.d-b.d);
  if(!MASK) return {best:nearL(x,y)[0].r,cands:[nearL(x,y)[0].r],ask:false};
  const RR=CFG.raumRueckfrage||{}; const on=RR.aktiv!==false; const {W,H,m}=MASK;
  /* Raum an einem Bildpunkt: Fläche bis zu den Wänden füllen und Raumbeschriftung darin suchen, sonst nächste Beschriftung */
  const detAt=(px,py)=>{ const c=roomAtPx(px,py), L=nearL(px/W,py/H); if(c&&c.length) return L.find(o=>c.includes(o.r)).r; return L[0].r; };
  const sx=Math.min(W-1,Math.max(0,Math.round(x*W))), sy=Math.min(H-1,Math.max(0,Math.round(y*H)));
  const best=detAt(sx,sy); const set=new Map([[best.n,best]]);
  const R=Math.max(3,Math.round(W*(RR.abstand||0.025))); let wall=false;
  if(on) for(let dx=-R;dx<=R&&!wall;dx++) for(let dy=-R;dy<=R&&!wall;dy++){ const X=sx+dx,Y=sy+dy; if(X>=0&&Y>=0&&X<W&&Y<H&&m[Y*W+X]&&dx*dx+dy*dy<=R*R) wall=true; }
  if(wall){ const D=R+2; for(let a=0;a<8;a++){ const X=Math.round(sx+D*Math.cos(a*Math.PI/4)), Y=Math.round(sy+D*Math.sin(a*Math.PI/4)); if(X<0||Y<0||X>=W||Y>=H||m[Y*W+X]) continue; const r=detAt(X,Y); if(r&&!set.has(r.n)) set.set(r.n,r); } }
  const cands=[...set.values()];
  return {best,cands,ask:on&&cands.length>1}; }
function detectRoom(x,y){ return roomCands(x,y).best; }
function askRoom(rc,cb){ const d=$("#dlgRm"), B=$("#dlgRmB"), sel=$("#dlgRmSel"); B.innerHTML=""; let done=false; const fin=r=>{ if(done) return; done=true; d.close(); cb(r); };
  rc.cands.forEach(r=>{ const b=document.createElement("button"); b.type="button"; b.className=r===rc.best?"best":""; b.textContent=`${rp(cur)}${r.n} ${r.name}`; b.onclick=()=>fin(r); B.appendChild(b); });
  const b0=document.createElement("button"); b0.type="button"; b0.textContent="Allgemein / außerhalb"; b0.onclick=()=>fin(null); B.appendChild(b0);
  sel.innerHTML=`<option value="">anderer Raum …</option>`+(ROOMS[cur]||[]).map(r=>`<option value="${r.n}">${rp(cur)}${r.n} ${esc(r.name)}</option>`).join("");
  sel.onchange=()=>{ const r=(ROOMS[cur]||[]).find(x=>x.n===+sel.value); if(r) fin(r); };
  $("#dlgRmNo").onclick=()=>{ done=true; d.close(); toast("Kein Punkt gesetzt"); };
  d.showModal(); }
/* Punkt setzen: bei Bedarf Raum nachfragen, Raum dann fest (raumFix) */
function placeWithRoom(x,y,make){ const rc=roomCands(x,y);
  const go=(rm,fix)=>{ make(rm,fix); toast(rm?`Raum: ${rp(cur)}${rm.n} ${rm.name}${fix?" (bestätigt)":""}`:"Ohne Raum (Allgemein / außerhalb)"); };
  if(rc.ask) askRoom(rc,rm=>go(rm,true)); else go(rc.best,false); }
$("#planImg").addEventListener("load",()=>{ MASK=null; });
/* Spracheingabe (Web Speech API, in Edge online) */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec=null, recEl=null, recBtn=null, winMode=false;
function useWin(){ return winMode || !SR || navigator.onLine===false; }
function winHint(el){ el.focus(); toast("Diktieren über Windows: Mikrofon-Taste auf der Bildschirmtastatur tippen"); }
function stopMic(){ if(rec){ try{rec.stop()}catch(e){} } }
function startMic(el, btn){
  if(useWin()){ winHint(el); return; }
  stopMic(); recEl=el; recBtn=btn||el.closest(".item")?.querySelector("[data-mic]")||null;
  rec=new SR(); rec.lang="de-DE"; rec.continuous=true; rec.interimResults=true;
  const base=el.value; let fin="";
  rec.onresult=ev=>{ let interim=""; for(let i=ev.resultIndex;i<ev.results.length;i++){ const t=ev.results[i][0].transcript; if(ev.results[i].isFinal) fin+=t+" "; else interim+=t; }
    el.value=(base?base.replace(/\s*$/," "):"")+fin+interim; el.dispatchEvent(new Event("input")); };
  rec.onerror=ev=>{ if(ev.error==="network"||ev.error==="service-not-allowed"||ev.error==="not-allowed"){ winMode=true; winHint(el); } else if(ev.error!=="no-speech"&&ev.error!=="aborted") toast("Spracheingabe: "+ev.error); };
  rec.onend=()=>{ if(recBtn) recBtn.classList.remove("on"), recBtn.textContent="Sprechen"; rec=null; };
  try{ rec.start(); if(recBtn){ recBtn.classList.add("on"); recBtn.textContent="Stopp"; } }catch(e){ toast("Spracheingabe konnte nicht starten"); }
}
function toggleMic(el,btn){ if(rec && recEl===el){ stopMic(); return; } el.focus(); startMic(el,btn); }
function esc(s){ return String(s||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"); }


/* ---------- Online-Abgleich (V2.9): Mängel veröffentlichen, Handy-Meldungen übernehmen ---------- */
const SB={ get url(){ return ((CFG.sync&&CFG.sync.url)||localStorage.getItem("igfsb_url")||"").replace(/\/+$/,""); }, get key(){ return (CFG.sync&&CFG.sync.key)||localStorage.getItem("igfsb_key")||""; },
  ses(){ try{ return JSON.parse(localStorage.getItem("igfsb_ses")||"null"); }catch(e){ return null; } }, setSes(s){ try{ localStorage.setItem("igfsb_ses",JSON.stringify(s)); }catch(e){} } };
const ST_OK=["erledigt","ok","akzeptiert"];
function locSt(it){ return it.done?"erledigt":(it.fm?"freigemeldet":"offen"); }
function locStCl(o){ return (o.fm&&!ST_OK.includes(o.st))?"freigemeldet":(o.st||"offen"); }
function ztTag(it){ return (it.zt?` <span class="tag org" title="${esc(it.zt)}">kein Zutritt</span>`:"")+(it.tm?` <span class="tag gry" title="Termin">Termin ${esc(String(it.tm).split(" · ")[0])}</span>`:""); }
function fmTag(it){ return fmTag0(it)+ztTag(it); }
function fmTag0(it){ if(it.done) return it.fm?` <span class="tag blu" title="per Handy freigemeldet">Handy</span>`:""; if(it.fm) return ` <span class="tag blu" title="${esc(it.fm.bem||"")}">freigemeldet ${esc(it.fm.dat||"")}${it.fm.zeit?" "+esc(it.fm.zeit):""}${it.fm.von?" · "+esc(it.fm.von):""}</span>`; if(it.neuHandy) return ` <span class="tag blu">neu vom Handy</span>`; return ""; }
async function sbLogin(email,pw){ const r=await fetch(SB.url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:SB.key,"Content-Type":"application/json"},body:JSON.stringify({email,password:pw})}); const j=await r.json().catch(()=>({})); if(!r.ok) throw new Error(j.error_description||j.msg||j.message||"Anmeldung fehlgeschlagen"); SB.setSes({at:j.access_token,rt:j.refresh_token,exp:Date.now()+(j.expires_in-60)*1000,email:(j.user&&j.user.email)||email}); }
async function sbToken(){ const s=SB.ses(); if(!s) throw new Error("nicht angemeldet"); if(Date.now()<s.exp) return s.at;
  const r=await fetch(SB.url+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:SB.key,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:s.rt})}); const j=await r.json().catch(()=>({}));
  if(!r.ok){ SB.setSes(null); throw new Error("Sitzung abgelaufen – bitte neu anmelden"); } SB.setSes(Object.assign(s,{at:j.access_token,rt:j.refresh_token,exp:Date.now()+(j.expires_in-60)*1000})); return j.access_token; }
async function sbApi(path,opt={}){ const t=await sbToken(); const r=await fetch(SB.url+path,Object.assign({},opt,{headers:Object.assign({apikey:SB.key,Authorization:"Bearer "+t},opt.headers||{})})); if(!r.ok){ throw new Error(r.status+" "+(await r.text().catch(()=>"")).slice(0,200)); } return r; }
function blobToData(b){ return new Promise(res=>{ const f=new FileReader(); f.onload=()=>res(f.result); f.readAsDataURL(b); }); }
function clBereich(c){ let m=/^WE\s*0?(\d+)/i.exec(c.ti||"")||/Wohnung\s*0?(\d+)/i.exec(c.z||""); if(m){ const k=String(m[1]).padStart(2,"0"); if(WES.includes(k)) return k; } return "CL"; }
function findItem(id){ for(const k of WES){ const it=(S.we[k].items||[]).find(i=>i.id===id); if(it) return {k,it}; } return null; }
function sbRows(){ const rows=[], nr=CFG.projekt.nr, ts=new Date().toISOString();
  WES.forEach((k,wi)=>{ (S.we[k].items||[]).forEach(it=>{ rows.push({projekt:nr,ref:it.id,art:"pos",bereich:k,bereich_name:TABN(k),nr:String(it.no),raum:roomLabel(it,k)||it.raum||"",gewerk:it.gewerk||"",text:it.text||"",stand:null,bis:it.bis||"",status:locSt(it),sortierung:wi*1000+100+(+it.no||0),aktualisiert:ts,freimeldung:it.fm?`${it.fm.von||""} · ${it.fm.dat||""} ${it.fm.zeit||""}`.trim():null,x:typeof it.x==="number"?it.x:null,y:typeof it.y==="number"?it.y:null,raum_nr:it.raumNr||null,_src:(it.photos||[]).slice()}); }); });
  CHECK.forEach(c=>{ const o=S.cl.items[c.nr]||{}; const k=clBereich(c); const wi=k==="CL"?WES.length:WES.indexOf(k);
    rows.push({projekt:nr,ref:"cl:"+c.nr,art:"cl",bereich:k,bereich_name:k==="CL"?`Checkliste ${SVN} (allgemein)`:TABN(k),nr:String(c.nr),raum:"",gewerk:"",text:String(c.ti||"").replace(/^WE\s*\d+\s*:\s*/i,""),stand:c.stand||null,bis:o.bis||c.termin||"",status:locStCl(o),sortierung:wi*1000+(+c.nr||0),aktualisiert:ts,freimeldung:o.fm?`${o.fm.von||""} · ${o.fm.dat||""} ${o.fm.zeit||""}`.trim():null,x:null,y:null,raum_nr:null,_src:(c.bilder||[]).map(b=>GUT[b]).filter(Boolean).concat(o.photos||[])}); });
  return rows; }
function fnvHash(str){ let h1=0x811c9dc5, h2=0x01000193^str.length; for(let i=0;i<str.length;i++){ const c=str.charCodeAt(i); h1=Math.imul(h1^c,16777619); h2=Math.imul(h2^c,2246822507)^(h2>>>13); } return (h1>>>0).toString(16).padStart(8,"0")+(h2>>>0).toString(16).padStart(8,"0")+str.length.toString(16); }
async function sbFotos(rows,prog){ if(!S.sync) S.sync={imp:[]}; if(!S.sync.up||S.sync.upUrl!==SB.url){ S.sync.up={}; S.sync.upUrl=SB.url; } const nr=CFG.projekt.nr; let n=0, neu=0, tot=rows.reduce((a,r)=>a+r._src.length,0);
  for(const r of rows){ r.fotos=[]; for(const src of r._src){ n++; if(!src||String(src).indexOf("data:image")!==0) continue; const h=fnvHash(src), path=`vorher/${nr}/${h}.jpg`;
      if(!S.sync.up[h]){ prog(`Vorher-Fotos ${n}/${tot} …`); const small=await shrink(src,1280,0.62); const b=await (await fetch(small||src)).blob();
        try{ await sbApi("/storage/v1/object/fotos/"+path,{method:"POST",headers:{"Content-Type":"image/jpeg"},body:b}); }catch(e){ if(!/^(400|409)/.test(e.message)||!/exist|Duplicate/i.test(e.message)) throw e; }
        S.sync.up[h]=1; neu++; }
      r.fotos.push(path); } delete r._src; }
  save(); return neu; }
async function sbBereiche(prog){ const nr=CFG.projekt.nr, out=[]; let neu=0;
  for(let wi=0;wi<WES.length;wi++){ const k=WES[wi]; let plan=null; const src=PLANS[k]&&PLANS[k].src;
    if(src){ const h=fnvHash(src); plan=`plaene/${nr}/${h}.jpg`; if(!S.sync.up[h]){ prog(`Grundrisse ${wi+1}/${WES.length} …`); const sm=await shrink(src,1800,0.75); const b=await (await fetch(sm||src)).blob();
        try{ await sbApi("/storage/v1/object/fotos/"+plan,{method:"POST",headers:{"Content-Type":"image/jpeg"},body:b}); }catch(e){ if(!/^(400|409)/.test(e.message)||!/exist|Duplicate/i.test(e.message)) throw e; } S.sync.up[h]=1; neu++; } }
    out.push({projekt:nr,bereich:k,name:TABN(k),plan,praefix:rp(k)||"",raeume:(ROOMS[k]||[]).map(r=>({n:r.n,name:r.name,x:r.x,y:r.y})),sortierung:wi*1000,aktualisiert:new Date().toISOString()}); }
  if(WES.length) out.push({projekt:nr,bereich:"CL",name:`Checkliste ${SVN} (allgemein)`,plan:null,praefix:"",raeume:[],sortierung:WES.length*1000,aktualisiert:new Date().toISOString()});
  const gs=[]; for(let i=0;i<(FLOORS||[]).length;i++){ const fl=FLOORS[i]; let plan=null; if(fl.src){ const h=fnvHash(fl.src); plan=`plaene/${nr}/${h}.jpg`; if(!S.sync.up[h]){ prog(`Geschosspläne ${i+1}/${FLOORS.length} …`); const sm=await shrink(fl.src,1800,0.75); const b=await (await fetch(sm||fl.src)).blob();
        try{ await sbApi("/storage/v1/object/fotos/"+plan,{method:"POST",headers:{"Content-Type":"image/jpeg"},body:b}); }catch(e){ if(!/^(400|409)/.test(e.message)||!/exist|Duplicate/i.test(e.message)) throw e; } S.sync.up[h]=1; neu++; } }
    gs.push({projekt:nr,nr:i,name:fl.name,plan,flaechen:(fl.units||[]).map(u=>({k:u.we,x:u.x,y:u.y,w:u.w,h:u.h,typ:"we"})).concat((fl.areas||[]).map(a=>({k:a.k,x:a.x,y:a.y,w:a.w,h:a.h,typ:"ag"}))),aktualisiert:new Date().toISOString()}); }
  if(gs.length){ await sbApi(`/rest/v1/geschosse?projekt=eq.${encodeURIComponent(nr)}`,{method:"DELETE",headers:{Prefer:"return=minimal"}}); await sbApi("/rest/v1/geschosse",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify(gs)}); }
  await sbApi("/rest/v1/bereiche?on_conflict=projekt,bereich",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(out)});
  return neu; }
async function sbPush(prog=()=>{}){ const rows=sbRows(), nr=CFG.projekt.nr;
  await sbApi("/rest/v1/projekte?on_conflict=nr",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify([{nr,name:CFG.projekt.adresse||CFG.projekt.kurz||nr,ort:CFG.projekt.ort||"",aktualisiert:new Date().toISOString()}])}); const neuF=await sbFotos(rows,prog); const neuP=await sbBereiche(prog); prog("Mängel werden veröffentlicht …");
  for(let i=0;i<rows.length;i+=200) await sbApi("/rest/v1/maengel?on_conflict=projekt,ref",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(rows.slice(i,i+200))});
  const refs=rows.map(r=>'"'+r.ref.replace(/"/g,"")+'"').join(",");
  await sbApi(`/rest/v1/maengel?projekt=eq.${encodeURIComponent(nr)}&ref=not.in.(${encodeURIComponent(refs)})`,{method:"DELETE",headers:{Prefer:"return=minimal"}});
  return {n:rows.length,f:neuF,p:neuP}; }
async function sbPull(){ const nr=CFG.projekt.nr; if(!S.sync) S.sync={imp:[]};
  const r=await sbApi(`/rest/v1/meldungen?projekt=eq.${encodeURIComponent(nr)}&status=eq.neu&order=erstellt.asc&select=*`); const L=await r.json(); const rep={frei:0,neu:0,cl:0,fehl:[]}; const ok=[];
  for(const m of L){ if(S.sync.imp.includes(m.id)||m.herkunft==="surface"){ ok.push(m.id); continue; }
    if(!["frei","neu"].includes(m.typ)){ const dt=new Date(m.aufgenommen||m.erstellt), von=m.melder_name||(m.melder||"").split("@")[0];
      const was={abnahme:"abgenommen",ablehnung:"abgelehnt",kein_zutritt:"kein Zutritt",termin:"Termin "+(m.termin_am?new Date(m.termin_am).toLocaleDateString("de-DE"):"")+(m.termin_zeit?" "+m.termin_zeit:""),storno:"Meldung zurückgenommen",status:"Status "+(m.status_neu||"")}[m.typ]||m.typ;
      const nt=`[${m.herkunft==="buero"?"Büro":"Handy"} ${dt.toLocaleDateString("de-DE")} ${dt.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})} ${von}] ${was}${m.bemerkung?": "+m.bemerkung:""}`;
      if(m.ref&&m.ref.startsWith("cl:")&&S.cl.items[m.ref.slice(3)]){ const o=S.cl.items[m.ref.slice(3)]; o.bem=(o.bem?o.bem+"\n":"")+nt; rep.info=(rep.info||0)+1; }
      else if(m.ref&&findItem(m.ref)){ const {it}=findItem(m.ref); it.erlBem=(it.erlBem?it.erlBem+"\n":"")+nt; rep.info=(rep.info||0)+1; }
      S.sync.imp.push(m.id); ok.push(m.id); continue; }
    const fotos=[]; for(const p of (m.fotos||[])){ try{ const b=await (await sbApi("/storage/v1/object/authenticated/fotos/"+p)).blob(); fotos.push(await blobToData(b)); }catch(e){ rep.fehl.push(p); } }
    const dt=new Date(m.aufgenommen||m.erstellt), dat=dt.toLocaleDateString("de-DE"), zeit=dt.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}), von=m.melder_name||(m.melder||"").split("@")[0].replace(/\./g," ");
    const note=`[${m.herkunft==="buero"?(m.meldeweg==="telefon"?"Büro, telefonisch":"Büro, nachgereicht"):"Handy"} ${dat} ${zeit}${von?" "+von:""}]${m.foto_von?(m.meldeweg==="telefon"?" Gemeldet von "+m.foto_von+".":" Foto von "+m.foto_von+"."):""}${m.bemerkung?" "+m.bemerkung:""}`;
    if(m.typ==="frei"&&m.ref&&m.ref.startsWith("cl:")&&S.cl.items[m.ref.slice(3)]){ const o=S.cl.items[m.ref.slice(3)]; (o.photos=o.photos||[]).push(...fotos); o.bem=(o.bem?o.bem+"\n":"")+"freigemeldet "+note; o.fm={dat,zeit,von,mail:m.melder||"",bem:m.bemerkung||""}; rep.cl++; }
    else if(m.typ==="frei"&&m.ref&&findItem(m.ref)){ const {it}=findItem(m.ref); (it.photosNach=it.photosNach||[]).push(...fotos); it.erlBem=(it.erlBem?it.erlBem+"\n":"")+note; it.fm={dat,zeit,von,mail:m.melder||"",bem:m.bemerkung||""}; rep.frei++; }
    else { let k=S.we[m.bereich]?m.bereich:(S.we.AUS?"AUS":WES[0]); const w=S.we[k]; const no=(w.items.reduce((x,i)=>Math.max(x,i.no),0))+1;
      const rm=((ROOMS[k]||[]).find(r=>m.raum_nr!=null&&r.n===m.raum_nr))||((ROOMS[k]||[]).find(r=>m.raum&&r.name.toLowerCase()===String(m.raum).toLowerCase()))||null; const hasXY=k===m.bereich&&typeof m.x==="number"&&typeof m.y==="number"; const n=w.items.filter(i=>i.neuHandy).length;
      const txt=(m.typ==="frei"?"[Freimeldung ohne zugeordnete Position] ":"")+(m.text||"")+(k!==m.bereich?` (gemeldet für: ${m.bereich}${m.bemerkung?", "+m.bemerkung:""})`:"");
      w.items.push({id:"h"+String(m.id).replace(/-/g,"").slice(0,12),no,x:hasXY?m.x:(rm?rm.x:0.03+0.03*(n%8)),y:hasXY?m.y:(rm?rm.y:0.04+0.05*Math.floor(n/8)),raumNr:rm?rm.n:null,raum:rm?rm.name:(m.raum||""),gewerk:m.gewerk||"",text:txt,bis:"",done:false,photos:m.typ==="frei"?[]:fotos,photosNach:m.typ==="frei"?fotos:[],quelle:`Handy ${von} ${dat} ${zeit}`,neuHandy:true}); rep.neu++; }
    S.sync.imp.push(m.id); ok.push(m.id); }
  if(L.length) save();
  for(let i=0;i<ok.length;i+=50) await sbApi(`/rest/v1/meldungen?id=in.(${ok.slice(i,i+50).join(",")})`,{method:"PATCH",headers:{"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({status:"uebernommen",uebernommen:new Date().toISOString()})});
  return rep; }
async function sbStatus(){ const nr=CFG.projekt.nr; if(!S.sync.st) S.sync.st={}; const rep={an:0,ev:0,fehl:[]};
  const R=await (await sbApi(`/rest/v1/maengel?projekt=eq.${encodeURIComponent(nr)}&select=ref,bereich,status,freimeldung,zutritt,termin`)).json(); const D={}; R.forEach(r=>D[r.ref]=r);
  const ev=[]; const heute=new Date().toLocaleDateString("de-DE");
  const each=(ref,k,loc,setDb,obj)=>{ const r=D[ref]; if(!r) return; const last=S.sync.st[ref], db=r.status||"offen";
    obj.zt=r.zutritt||null; obj.tm=r.termin||null;
    if(last!==undefined&&loc!==last&&loc!==db&&loc!=="freigemeldet"){ ev.push({client_id:"s-"+ref+"-"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),projekt:nr,ref,bereich:r.bereich||k,typ:"status",herkunft:"surface",status_neu:loc,aufgenommen:new Date().toISOString()}); S.sync.st[ref]=loc; }
    else { if(db!==loc){ setDb(db,r); rep.an++; } S.sync.st[ref]=db; } };
  WES.forEach(k=>(S.we[k].items||[]).forEach(it=>each(it.id,k,locSt(it),(db,r)=>{ if(ST_OK.includes(db)){ it.done=true; it.erlDat=it.erlDat||heute; } else { it.done=false; if(db==="freigemeldet"){ if(!it.fm) it.fm={dat:"",zeit:"",von:r.freimeldung||"",bem:""}; } else it.fm=null; } },it)));
  CHECK.forEach(c=>{ const o=S.cl.items[c.nr]||(S.cl.items[c.nr]={}); each("cl:"+c.nr,"CL",locStCl(o),(db,r)=>{ if(db==="freigemeldet"){ if(!o.fm) o.fm={dat:"",zeit:"",von:r.freimeldung||"",bem:""}; } else { o.st=db; if(db==="offen") o.fm=null; } },o); });
  for(const e of ev){ try{ await sbApi("/rest/v1/meldungen",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify(e)}); rep.ev++; }catch(x){ rep.fehl.push(e.ref+": "+String(x.message).replace(/^\d+ /,"").slice(0,120)); delete S.sync.st[e.ref]; } }
  save(); return rep; }
function sbDlg(){ const d=$("#dlgSync"); const s=SB.ses();
  $("#sbUrl").value=SB.url; $("#sbKey").value=SB.key; $("#sbMail").value=(s&&s.email)||localStorage.getItem("igfsb_mail")||""; $("#sbPw").value="";
  $("#sbState").textContent=s?`angemeldet als ${s.email}`:"nicht angemeldet"; $("#sbCfg").open=!SB.url||!SB.key; d.showModal(); }
async function sbRun(){ const out=$("#sbState"); try{
    let frisch=false; if(!SB.ses()){ const pw=$("#sbPw").value; if(!pw) throw new Error("Bitte Passwort eingeben"); await sbLogin($("#sbMail").value.trim(),pw); frisch=true;
      const at=SB.ses().at; let sid=null; try{ sid=JSON.parse(atob(at.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).session_id||null; }catch(e){}
      const a=await (await sbApi("/rest/v1/sitzungen?select=session_id,geraet,seit")).json();
      if(a[0]&&a[0].session_id!==sid&&!confirm(`Du bist bereits auf einem anderen Gerät angemeldet (${a[0].geraet||"unbekannt"}, seit ${new Date(a[0].seit).toLocaleString("de-DE")}).\n\nDort abmelden und hier am Surface weiterarbeiten?`)){
        try{ await fetch(SB.url+"/auth/v1/logout",{method:"POST",headers:{apikey:SB.key,Authorization:"Bearer "+at}}); }catch(e){} SB.setSes(null); throw new Error("Anmeldung abgebrochen – das andere Gerät bleibt angemeldet."); }
      await sbApi("/rest/v1/sitzungen?on_conflict=email",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({email:SB.ses().email.toLowerCase(),session_id:sid,geraet:"Surface "+CFG.projekt.nr,seit:new Date().toISOString()})}); }
    { const em=SB.ses().email; const nu=(await (await sbApi(`/rest/v1/nutzer?select=name,kuerzel,rolle,aktiv&email=eq.${encodeURIComponent(em)}`)).json()).find(x=>x.aktiv!==false);
      if(!nu){ SB.setSes(null); throw new Error(frisch?`Zugang ${em} ist nicht freigegeben (Tabelle „nutzer“).`:"Abgemeldet – mit diesem Zugang wurde sich auf einem anderen Gerät angemeldet. Bitte Passwort eingeben und erneut starten."); }
      if(!["admin","bauleitung"].includes(nu.rolle)){ SB.setSes(null); throw new Error(`Für den Online-Abgleich ist die Rolle „bauleitung“ oder „admin“ nötig (${nu.kuerzel} ist „${nu.rolle}“).`); }
      out.textContent=`angemeldet: ${nu.kuerzel} (${nu.name})`; }
    out.textContent="Meldungen werden abgeholt …"; const rep=await sbPull(); out.textContent="Status wird abgeglichen …"; const sr=await sbStatus();
    const pr=await sbPush(t=>{ out.textContent=t; }); const n=pr.n; sbRows().forEach(r=>{ if(S.sync.st[r.ref]===undefined) S.sync.st[r.ref]=r.status; }); save();
    try{ localStorage.setItem(SKEY+"sbLast",new Date().toLocaleString("de-DE")); }catch(e){}
    $("#dlgSync").close(); if(view==="cl") renderCL(); else if(view==="we") render(); else if(view==="al") renderAL(); else tabs();
    const t=`<b>Online-Abgleich abgeschlossen</b><br>${rep.frei} Freimeldung(en) übernommen (Status „freigemeldet“, Foto unter „nach Beseitigung“)<br>${rep.cl} Freimeldung(en) Checkliste ${SVN}<br>${rep.neu} neue Mängel vom Handy angelegt (Pins ggf. verschieben)<br>${sr.an} Statusänderung(en) aus Büro/Handy übernommen, ${sr.ev} Statusänderung(en) vom Surface gemeldet${rep.info?`, ${rep.info} Vermerk(e) (Termin, kein Zutritt, Abnahme)`:""}${sr.fehl.length?`<br><span style="color:#c0392b">nicht angenommen: ${sr.fehl.map(esc).join("; ")}</span>`:""}<br>${n} Positionen veröffentlicht (${pr.f} Vorher-Fotos, ${pr.p} Grundrisse neu hochgeladen)${rep.fehl.length?`<br><span style="color:#c0392b">${rep.fehl.length} Foto(s) nicht ladbar</span>`:""}<br><br><small>Der Status wird in der Datenbank geführt: Änderungen hier gehen als Meldung mit deinem Kürzel hinein, Abnahmen aus dem Büro kommen beim Abgleich hierher.</small>`;
    $("#dlgInfoTxt").innerHTML=t; $("#dlgInfo").showModal(); $("#dlgInfoOk").onclick=()=>$("#dlgInfo").close();
  }catch(e){ out.textContent="Fehler: "+e.message+(navigator.onLine?"":" (kein Netz)"); } }
$("#bSync").onclick=sbDlg; $("#sbNo").onclick=()=>$("#dlgSync").close(); $("#sbGo").onclick=sbRun;
$("#sbOut").onclick=async()=>{ const se=SB.ses(); if(se){ try{ await sbApi(`/rest/v1/sitzungen?email=eq.${encodeURIComponent(se.email.toLowerCase())}`,{method:"DELETE",headers:{Prefer:"return=minimal"}}); }catch(e){} } SB.setSes(null); $("#sbState").textContent="abgemeldet"; };
$("#sbSave").onclick=()=>{ try{ localStorage.setItem("igfsb_url",$("#sbUrl").value.trim()); localStorage.setItem("igfsb_key",$("#sbKey").value.trim()); }catch(e){} $("#sbState").textContent="Verbindung gespeichert"; };
$("#sbMail").addEventListener("change",()=>{ try{ localStorage.setItem("igfsb_mail",$("#sbMail").value.trim()); }catch(e){} });
function markSel(){ if(MODE==="ue"){ document.querySelectorAll(".item").forEach(e=>e.classList.toggle("sel",e.id==="it_"+selId)); document.querySelectorAll(".pin.ue").forEach(p=>p.classList.toggle("sel",p.dataset.id===selId)); return; } document.querySelectorAll(".item").forEach(e=>e.classList.toggle("sel",e.id==="it_"+selId)); document.querySelectorAll("#plan .pin").forEach(p=>p.classList.toggle("sel",p.dataset.ol?S.we[cur].items.some(i=>isOL(i)&&i.id===selId):p.dataset.id===selId)); }
function select(id,focus){ selId=id; markSel(); const e=$("#it_"+id); if(e){ e.scrollIntoView({block:"nearest",behavior:"smooth"}); if(focus) e.querySelector("textarea").focus(); } }

/* Antippen im Plan */
$("#planImg").addEventListener("click",e=>{
  if(PLM&&PLM.k===cur&&MODE!=="ue"){ const r=e.target.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height, m=PLM; PLM=null;
    if(m.t==="ol"){ S.we[cur].olXY={x,y}; save(); render(); toast("Pin „Liste“ versetzt"); return; }
    const it=S.we[cur].items.find(i=>i.id===m.id); if(!it){ render(); return; }
    placeWithRoom(x,y,(rm,fix)=>{ if(isOL(it)) it.herk="liste"; it.x=x; it.y=y; it.ol=false; it.raumNr=rm?rm.n:null; it.raum=rm?rm.name:""; if(fix) it.raumFix=true; if(FOL===cur&&!S.we[cur].items.some(isOL)) FOL=null; save(); render(); select(it.id); });
    return; }
  if(MODE==="ab"){ toast("Modus Mängelabarbeitung: keine neuen Positionen – dafür oben auf „Abnahme“ umschalten"); return; }
  if(MODE==="ue"){ ueAddAt(e); return; }
  const r=e.target.getBoundingClientRect(); const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
  const w=S.we[cur];
  placeWithRoom(x,y,(rm,fix)=>{ const no=(w.items.reduce((m,i)=>Math.max(m,i.no),0))+1;
    const it={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),no,x,y,raumNr:rm?rm.n:null,raum:rm?rm.name:"",gewerk:"",text:"",bis:"",done:false,photos:[]}; if(fix) it.raumFix=true;
    w.items.push(it); save(); render(); select(it.id,true); });
});
$("#bOL").onclick=()=>{ if(MODE==="ab"||MODE==="ue") return; const w=S.we[cur], q=olXY(cur), no=(w.items.reduce((m,i)=>Math.max(m,i.no),0))+1;
  const it={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),no,x:q.x,y:q.y,raumNr:null,raum:"",ol:true,lnr:"",gewerk:"",text:"",bis:"",done:false,photos:[]};
  if(!w.olXY) w.olXY={x:q.x,y:q.y}; w.items.push(it); FOL=cur; save(); render(); select(it.id,true); toast("Position ohne Ort angelegt (Pin „Liste“)"); };
$("#bem").addEventListener("input",e=>{S.we[cur].bem=e.target.value;save()});
$("#bemMic").onclick=e=>toggleMic($("#bem"),e.currentTarget);
$("#bem").addEventListener("focus",()=>{ if($("#autoMic").checked) startMic($("#bem"),$("#bemMic")); });
$("#datum").addEventListener("input",e=>{S.datum=deD(e.target.value);save()});
$("#datum").addEventListener("click",e=>{ try{ e.target.showPicker(); }catch(x){} });
$("#tln").addEventListener("input",e=>{S.tln=e.target.value;save()});

/* Löschen mit eigener Rückfrage */
function confirmDel(it){ $("#dlgTxt").textContent=`Position ${it.no} mit allen Einträgen und Fotos löschen?`; const d=$("#dlg"); d.showModal();
  $("#dlgOk").onclick=()=>{ const w=S.we[cur]; w.items=w.items.filter(i=>i.id!==it.id); save(); d.close(); selId=null; render(); toast("Position gelöscht"); };
  $("#dlgNo").onclick=()=>d.close(); }

/* ---------- Fotos ---------- */
function shrink(src, max=1600, q=0.72){ return new Promise(res=>{ const im=new Image(); im.onload=()=>{ const s=Math.min(1,max/Math.max(im.width,im.height)); const c=document.createElement("canvas"); c.width=Math.round(im.width*s); c.height=Math.round(im.height*s); c.getContext("2d").drawImage(im,0,0,c.width,c.height); res(c.toDataURL("image/jpeg",q)); }; im.onerror=()=>res(null); im.src=src; }); }
async function addPhoto(it,dataUrl){ const nach=(PHMODE==="nach"&&!it._cl); const p=await shrink(dataUrl, 1600, 0.72); if(!p) return; if(nach) (it.photosNach=it.photosNach||[]).push(p); else (it.photos=it.photos||[]).push(p); save(); if(it._cl){ renderCL(); } else { render(); select(it.id); } toast("Foto gespeichert"); }
async function openCam(it,mode){
  photoTarget=it; PHMODE=mode||"vor";
  try{ stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920}},audio:false}); }
  catch(e){ toast("Kamera nicht verfügbar – Dateiauswahl"); $("#fPhoto").click(); return; }
  $("#vid").srcObject=stream; $("#cam").hidden=false;
}
function closeCam(){ $("#cam").hidden=true; if(stream){stream.getTracks().forEach(t=>t.stop()); stream=null;} }
$("#camClose").onclick=closeCam;
$("#shot").onclick=()=>{ const v=$("#vid"); const c=document.createElement("canvas"); c.width=v.videoWidth; c.height=v.videoHeight; c.getContext("2d").drawImage(v,0,0); const u=c.toDataURL("image/jpeg",0.9); addPhoto(photoTarget,u); toast("Foto gespeichert – weiteres möglich"); };
$("#fPhoto").addEventListener("change",e=>{ [...e.target.files].forEach(f=>{ const r=new FileReader(); r.onload=()=>addPhoto(photoTarget,r.result); r.readAsDataURL(f); }); e.target.value=""; });

/* ---------- Sicherung ---------- */
function stamp(){ const d=new Date(),p=n=>String(n).padStart(2,"0"); return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; }
const DLP=(window.claude&&typeof window.claude.use==="function")?window.claude.use("downloads").catch(()=>null):Promise.resolve(null);
async function saveFile(name,blob){ const d=await DLP; if(d){ try{ await d.save({filename:name,data:blob}); return true; }catch(e){ if(e&&e.code==="declined"){ toast("Speichern abgebrochen"); return false; } toast("Speichern nicht möglich: "+((e&&e.code)||e)); return false; } }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); a.remove(); return true; }
$("#bExp").onclick=async()=>{ stampMods(); S.appver=APPVER; const b=new Blob([JSON.stringify(S)],{type:"application/json"}); if(!(await saveFile(`${PFX}_Wohnungsabnahme_Sicherung_${stamp()}.json`,b))) return; DIRTY=false; try{localStorage.setItem(SKEY+"exp",Date.now())}catch(e){} const b2=$("#bExp"); b2.classList.remove("due"); b2.textContent="Sicherung speichern"; toast("Sicherung gespeichert (Downloads)"); };
$("#bImp").onclick=()=>$("#fImp").click();
$("#bMl").onclick=()=>$("#fMl").click();
$("#fMl").addEventListener("change",e=>{ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ try{ ueLoadList(JSON.parse(r.result)); }catch(x){ toast("Datei ist keine gültige Mieterliste"); } }; r.readAsText(f); e.target.value=""; });
$("#fImp").addEventListener("change",async e=>{ const f=e.target.files[0]; e.target.value=""; if(!f) return;
  try{ const buf=new Uint8Array(await f.arrayBuffer()); let o;
    if(buf[0]===0x50&&buf[1]===0x4b){ toast("ZIP wird gelesen …"); o=await zipToState(buf); if(!o) return; }
    else { o=JSON.parse(new TextDecoder().decode(buf)); }
    if(!o||!o.we) throw 0; incoming(o,f.name);
  }catch(x){ console.warn(x); toast("Datei ist keine gültige Sicherung"); } });
function isEmptyState(){ return !S || (!WES.some(k=>(S.we[k]||{items:[]}).items.length) && !Object.values(S.ue||{}).some(u=>(u.items||[]).length||u.abgeschl||u.m1) && !Object.values((S.cl&&S.cl.items)||{}).some(o=>o.st||(o.photos||[]).length)); }
function incoming(o,name){ const rp2=()=>{ S=o; save(); init2(); toast("Sicherung geladen"); };
  if(isEmptyState()){ rp2(); return; }
  $("#dlgImpTxt").innerHTML=`<b>${esc(name)}</b><br>In der App sind bereits Daten. <b>Zusammenführen</b>: Positionen, Fotos, Übergaben und Bewertungen aus der Datei werden ergänzt, Doppeltes erkannt (empfohlen). <b>Ersetzen</b>: der App-Stand wird vollständig durch die Datei ersetzt.`;
  const d=$("#dlgImp"); d.showModal();
  $("#dlgImpR").onclick=()=>{ d.close(); askYes("App-Stand wirklich vollständig durch die Datei ersetzen? Nicht gesicherte Änderungen gehen verloren.","Ersetzen",rp2); };
  $("#dlgImpM").onclick=()=>{ d.close(); stampMods(); const rep=mergeState(S,o); save(); init2(); showInfo(rep); };
  $("#dlgImpNo").onclick=()=>d.close(); }
function showInfo(rep){ const L=[]; const f=(t,o)=>`<li><b>${t}:</b> ${o.neu} neu, ${o.akt} aktualisiert, ${o.gleich} unverändert${o.lokal?`, ${o.lokal}× App-Stand neuer und behalten`:""}</li>`;
  L.push(f("Abnahme-Positionen",rep.ab),f("Checkliste",rep.cl),f("Übergaben",rep.ue),f("Übergabe-Mängel",rep.uei),`<li><b>Abgleich-Bewertungen:</b> ${rep.vg.neu} neu, ${rep.vg.gleich} vorhanden</li>`,`<li><b>Mieterliste:</b> ${rep.mieter}</li>`);
  $("#dlgInfoTxt").innerHTML=`<h3 style="margin:0 0 6px">Zusammengeführt</h3><ul>${L.join("")}</ul>${rep.ren.length?`<p><b>Neu nummeriert</b> (Nummer war schon vergeben):<br>${rep.ren.map(esc).join("<br>")}</p>`:""}${rep.hinw.length?`<p><b>Hinweise:</b><br>${rep.hinw.map(esc).join("<br>")}</p>`:""}<p>Bitte jetzt eine neue Sicherung speichern.</p>`;
  const d=$("#dlgInfo"); d.showModal(); $("#dlgInfoOk").onclick=()=>d.close(); }
/* ---------- V2.8: Zusammenführen zweier Stände ---------- */
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
const fpPh=p=>String(p).length+":"+String(p).slice(-64);
function pUnion(a,b){ const out=(a||[]).slice(), has=new Set(out.map(fpPh)); (b||[]).forEach(p=>{ const f=fpPh(p); if(!has.has(f)){ has.add(f); out.push(p); } }); return out; }
function sameObj(a,b){ return sigOf(a,["mod"])===sigOf(b,["mod"]); }
function takeAll(l,r,keep){ const kv={}; (keep||[]).forEach(k=>kv[k]=l[k]); Object.keys(l).forEach(k=>delete l[k]); Object.assign(l,clone(r)); (keep||[]).forEach(k=>{ if(kv[k]!==undefined) l[k]=kv[k]; }); }
// Bemerkung für den Käufer (FS 17.12.2026, Punkt 21): Protokolle drucken online nur den in Leitwerk freigegebenen Text (maengel.bem_kaeufer);
// erlBem/bem ist die interne Notiz (Zwischenstände, Vermerke) und steht nie im Protokoll. Offline-Apps ohne Datenbank unverändert.
const bemK=(ref,alt)=>CFG.online?((window.BK&&window.BK[ref])||""):(alt||"");
const bkHtml=ref=>CFG.online?`<div class="bkz" style="font-size:.85em;color:#556;margin:2px 0 8px">${bemK(ref)?`<b>Für den Käufer sichtbar:</b> ${esc(bemK(ref)).replace(/\n/g,"<br>")}`:"Für den Käufer ist keine Bemerkung freigegeben (Freigabe in Leitwerk)."}</div>`:"";
function txtMerge(a,b,lab){ a=a||""; b=b||""; if(!b||a.includes(b)) return a; if(!a||b.includes(a)) return b; return a+"\n["+lab+"] "+b; }
function mergeItems(L,R,st,ren,lab,photoKeys){ const byId=new Map(L.map(i=>[i.id,i])); const nos=new Set(L.map(i=>+i.no)); let mx=Math.max(0,...L.map(i=>+i.no||0),...(R||[]).map(i=>+i.no||0));
  const n0=L.length; (R||[]).forEach(r=>{ const l=byId.get(r.id);
    if(!l){ const n=clone(r); if(nos.has(+n.no)){ const o=n.no; n.no=++mx; ren.push(`${lab}: Nr. ${o} → ${n.no}`); } nos.add(+n.no); L.push(n); byId.set(n.id,n); st.neu++; return; }
    if(sameObj(l,r)){ st.gleich++; return; }
    if(l.mod&&r.mod){ if(r.mod>l.mod){ takeAll(l,r,["no"]); st.akt++; } else st.lokal++; return; }
    const before=sigOf(l,["mod"]), lp={}; photoKeys.forEach(k=>lp[k]=l[k]);
    if(r.mod&&!l.mod) takeAll(l,r,["no"]);
    else if(!l.mod&&!r.mod&&r.done&&!l.done) takeAll(l,r,["no"]);
    photoKeys.forEach(k=>{ const u=pUnion(pUnion(lp[k],l[k]),r[k]); if(u.length) l[k]=u; });
    if(sigOf(l,["mod"])!==before) st.akt++; else st.lokal++; });
  if(L.length>n0) L.sort((a,b)=>(+a.no)-(+b.no)); }
function fillEmpty(b,o){ Object.keys(o||{}).forEach(k=>{ if(["items","sig","mod","abgeschl","zFotos"].includes(k)) return; const bv=b[k], ov=o[k];
  const emp=v=>v===undefined||v===null||v===""||(typeof v==="object"&&!Array.isArray(v)&&!Object.keys(v).length);
  if(emp(bv)&&!emp(ov)) b[k]=clone(ov); else if(bv&&ov&&typeof bv==="object"&&typeof ov==="object"&&!Array.isArray(bv)) fillEmpty(bv,ov); }); }
function deN(d){ const m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(d||""); return m?m[3]+m[2].padStart(2,"0")+m[1].padStart(2,"0"):""; }
function mergeState(A,O){ const z=()=>({neu:0,akt:0,gleich:0,lokal:0}); const rep={ab:z(),cl:z(),ue:z(),uei:z(),vg:{neu:0,gleich:0},mieter:"unverändert",ren:[],hinw:[]};
  if(!A.datum&&O.datum) A.datum=O.datum; if(!A.tln&&O.tln) A.tln=O.tln; A.next=Math.max(+A.next||1,+O.next||1);
  Object.keys(O.we||{}).forEach(k=>{ if(!WES.includes(k)){ rep.hinw.push(`Bereich ${k} gehört nicht zu diesem Projekt – übersprungen`); return; } const a=A.we[k]=A.we[k]||{items:[],bem:"",ohne:false}, o=O.we[k];
    mergeItems(a.items,o.items||[],rep.ab,rep.ren,TABN(k),["photos","photosNach"]); a.bem=txtMerge(a.bem,o.bem,"aus Datei"); a.ohne=!!(a.ohne||o.ohne); });
  A.sig=A.sig||{}; Object.keys(O.sig||{}).forEach(i=>{ if(!A.sig[i]) A.sig[i]=O.sig[i]; });
  if(Array.isArray(O.vm)){ A.vm=A.vm||[]; O.vm.forEach(v=>{ const a=A.vm.find(x=>x.id===v.id); if(!a) A.vm.push(v); else if(v.storno&&!a.storno) a.storno=v.storno; }); }
  if(O.cl){ A.cl=A.cl||{items:{},bem:""}; Object.keys(O.cl.items||{}).forEach(nr=>{ const l=A.cl.items[nr], r=O.cl.items[nr];
      if(!l){ A.cl.items[nr]=clone(r); rep.cl.neu++; return; } if(sameObj(l,r)){ rep.cl.gleich++; return; }
      if(l.mod&&r.mod){ if(r.mod>l.mod){ takeAll(l,r); rep.cl.akt++; } else rep.cl.lokal++; return; }
      const before=sigOf(l,["mod"]); if((r.mod&&!l.mod)||(!l.st&&r.st)) takeAll(l,r); { const u=pUnion(l.photos,r.photos); l.photos=u; } if(!l.bem&&r.bem) l.bem=r.bem; if(!l.bis&&r.bis) l.bis=r.bis;
      if(sigOf(l,["mod"])!==before) rep.cl.akt++; else rep.cl.lokal++; });
    A.cl.bem=txtMerge(A.cl.bem,O.cl.bem,"aus Datei"); }
  A.ue=A.ue||{}; Object.keys(O.ue||{}).forEach(k=>{ const l=A.ue[k], r=O.ue[k];
    if(!l){ A.ue[k]=clone(r); rep.ue.neu++; rep.uei.neu+=(r.items||[]).length; return; }
    if(sameObj(l,r)){ rep.ue.gleich++; rep.uei.gleich+=(r.items||[]).length; return; }
    if(l.abgeschl&&!r.abgeschl){ rep.ue.lokal++; rep.hinw.push(`WE ${k}: Übergabe in der App abgeschlossen – nicht abgeschlossener Stand aus der Datei nicht übernommen`); return; }
    if(!l.abgeschl&&r.abgeschl){ A.ue[k]=clone(r); rep.ue.akt++; rep.uei.akt+=(r.items||[]).length; return; }
    if(l.abgeschl&&r.abgeschl){ if(r.mod&&l.mod&&r.mod>l.mod){ A.ue[k]=clone(r); rep.ue.akt++; } else rep.ue.lokal++; rep.hinw.push(`WE ${k}: zwei abgeschlossene Fassungen (App ${l.abgeschl}, Datei ${r.abgeschl}) – behalten: ${A.ue[k]===l?"App":"Datei"}. Bitte prüfen.`); return; }
    let base=l, oth=r; if(r.mod&&(!l.mod||r.mod>l.mod)){ base=clone(r); oth=l; }
    const its=clone(base.items||[]); mergeItems(its,oth.items||[],rep.uei,rep.ren,"Übergabe WE "+k,["photos"]); fillEmpty(base,oth);
    base.zFotos={photos:pUnion((base.zFotos||{}).photos,(oth.zFotos||{}).photos)}; base.items=its; base.next=Math.max(+base.next||1,+oth.next||1,...its.map(i=>(+i.no||0)+1)); A.ue[k]=base; rep.ue.akt++; });
  A.vg=A.vg||{}; Object.keys(O.vg||{}).forEach(key=>{ if(!A.vg[key]){ A.vg[key]=clone(O.vg[key]); rep.vg.neu++; } else rep.vg.gleich++; });
  if(O.mieter){ if(!A.mieter){ A.mieter=clone(O.mieter); rep.mieter="aus Datei übernommen"; } else if(deN(O.mieter.stand)>deN(A.mieter.stand)){ A.mieter=clone(O.mieter); rep.mieter="neuere Liste aus Datei übernommen"; } }
  return rep; }

/* ---------- Fotoexport als ZIP (ohne Kompression, offline) ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function makeZip(files){ const enc=new TextEncoder(), parts=[], cen=[]; let off=0;
  const d=new Date(), dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF, dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
  files.forEach(f=>{ const nm=enc.encode(f.name), data=f.data, crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30)); h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(8,0,true); h.setUint16(10,dt,true); h.setUint16(12,dd,true); h.setUint32(14,crc,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true); h.setUint16(26,nm.length,true); h.setUint16(28,0,true);
    parts.push(new Uint8Array(h.buffer),nm,data);
    const c=new DataView(new ArrayBuffer(46)); c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(10,0,true); c.setUint16(12,dt,true); c.setUint16(14,dd,true); c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true); c.setUint16(28,nm.length,true); c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),nm); off+=30+nm.length+data.length; });
  const csz=cen.reduce((a,b)=>a+b.length,0); const e=new DataView(new ArrayBuffer(22)); e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,csz,true); e.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(e.buffer)],{type:"application/zip"}); }
function b64bytes(u){ const b=atob(u.split(",")[1]); const a=new Uint8Array(b.length); for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i); return a; }
function safe(t){ return String(t||"").replace(/[\\/:*?"<>|]+/g,"-").replace(/\s+/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"").slice(0,40); }
$("#bZip").onclick=()=>{ const root=`${PFX}_Wohnungsabnahme_${stamp()}`, files=[], enc=new TextEncoder(); let nPh=0;
  const csv=[["Bereich","Pos.","Raum-Nr.","Raum","Mangel / Restarbeit","Gewerk","erledigt bis","Status","erledigt am","Bemerkung Beseitigung","Fotos vorher","Fotos nachher","Fotodateien"]];
  WES.forEach(k=>{ S.we[k].items.forEach(it=>{ const names=[];
    (it.photos||[]).forEach((p,j)=>{ const tag=k==="AUS"?"Aussenanlagen":k[0]==="A"?`Allgemein_${AREA[k][0]}_${AREA[k][2]}`:"WE"+k; const nm=`${PFX}_${tag}_Pos${String(it.no).padStart(2,"0")}${it.raumNr?"_"+rp(k)+it.raumNr+"-"+safe(it.raum):(it.raum?"_"+safe(it.raum):"")}_${j+1}.jpg`; files.push({name:`${root}/${tag}/${nm}`,data:b64bytes(p)}); names.push(nm); nPh++; });
    (it.photosNach||[]).forEach((p,j)=>{ const tag=k==="AUS"?"Aussenanlagen":k[0]==="A"?`Allgemein_${AREA[k][0]}_${AREA[k][2]}`:"WE"+k; const nm=`${PFX}_${tag}_Pos${String(it.no).padStart(2,"0")}_nachher_${j+1}.jpg`; files.push({name:`${root}/${tag}/${nm}`,data:b64bytes(p)}); names.push(nm); nPh++; });
    csv.push([NAME(k),it.no,it.raumNr?`${rp(k)}${it.raumNr}`:"",it.raum||"",it.text||"",it.gewerk||"",it.bis||"",it.done?"erledigt":"offen",it.erlDat||"",it.erlBem||"",(it.photos||[]).length,(it.photosNach||[]).length,names.join(", ")]); }); });
  CHECK.forEach(c=>{ const o=S.cl.items[c.nr]; const names=[];
    (o.photos||[]).forEach((p,j)=>{ const nm=`${PFX}_Checkliste_Nr${String(c.nr).padStart(2,"0")}_${safe(c.ti).slice(0,40)}_nachher_${j+1}.jpg`; files.push({name:`${root}/Checkliste_${SVN}/${nm}`,data:b64bytes(p)}); names.push(nm); nPh++; });
    csv.push(["Checkliste "+SVN,c.nr,c.z?"Ziff. "+c.z:"",c.ti,o.bem||"","",o.bis||"",o.st||"nicht bewertet","","","",(o.photos||[]).length,names.join(", ")]); });
  const txt="\ufeff"+csv.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""').replace(/\r?\n/g," ")+'"').join(";")).join("\r\n");
  files.unshift({name:`${root}/${PFX}_Maengelliste_${stamp()}.csv`,data:enc.encode(txt)});
  saveFile(root+".zip",makeZip(files));
  toast(`${nPh} Fotos und Mängelliste gespeichert (Downloads)`); };

/* ---------- V2.8: Sicherung als ZIP (daten.json + fotos/) ---------- */
function fnv(u){ let h=0x811c9dc5; for(let i=0;i<u.length;i++){ h^=u[i]; h=Math.imul(h,0x01000193)>>>0; } return h>>>0; }
const hx=n=>n.toString(16).padStart(8,"0");
function bytesB64(u){ let s=""; for(let i=0;i<u.length;i+=0x8000) s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000)); return btoa(s); }
function stateToZip(){ const files=[], have=new Set(); let n=0;
  const D=JSON.parse(JSON.stringify(S,(k,v)=>{ if(typeof v==="string"&&/^data:image\/[a-z+]+;base64,/.test(v)){ const t=/^data:image\/([a-z+]+)/.exec(v)[1], ext=t==="jpeg"?"jpg":t.replace("+xml",""); const b=b64bytes(v); const nm=`fotos/${hx(crc32(b))}${hx(fnv(b))}${b.length.toString(16)}.${ext}`; if(!have.has(nm)){ have.add(nm); files.push({name:nm,data:b}); n++; } return "zip:"+nm; } return v; }));
  const enc=new TextEncoder(); const info={typ:"igf-abnahme-sicherung",format:2,appver:APPVER,projekt:CFG.projekt.nr,erstellt:new Date().toISOString(),dateien:n};
  files.unshift({name:"info.json",data:enc.encode(JSON.stringify(info,null,1))},{name:"daten.json",data:enc.encode(JSON.stringify(D))});
  return {blob:makeZip(files),n}; }
async function readZip(u){ const dv=new DataView(u.buffer,u.byteOffset,u.byteLength); let e=-1; for(let i=u.length-22;i>=Math.max(0,u.length-70000);i--){ if(dv.getUint32(i,true)===0x06054b50){ e=i; break; } } if(e<0) throw new Error("kein ZIP");
  const cnt=dv.getUint16(e+10,true); let p=dv.getUint32(e+16,true); const out=new Map(), dec=new TextDecoder();
  for(let i=0;i<cnt;i++){ if(dv.getUint32(p,true)!==0x02014b50) throw new Error("ZIP defekt"); const meth=dv.getUint16(p+10,true), csz=dv.getUint32(p+20,true), nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true), off=dv.getUint32(p+42,true);
    const name=dec.decode(u.subarray(p+46,p+46+nl)); p+=46+nl+xl+cl; if(name.endsWith("/")) continue;
    const ds=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true); let data=u.subarray(ds,ds+csz);
    if(meth===8){ if(typeof DecompressionStream==="undefined") throw new Error("komprimiertes ZIP nicht lesbar"); data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()); }
    else if(meth!==0) throw new Error("ZIP-Methode "+meth);
    out.set(name,data); }
  return out; }
const MISS="\u0000fehlt";
async function zipToState(u){ const F=await readZip(u); const dk=[...F.keys()].find(n=>n==="daten.json"||n.endsWith("/daten.json")); if(!dk){ toast("ZIP enthält keine daten.json – ist das eine Fotoexport-ZIP?"); return null; }
  const pre=dk.slice(0,dk.length-"daten.json".length), dec=new TextDecoder(); const ik=pre+"info.json";
  if(F.has(ik)){ try{ const info=JSON.parse(dec.decode(F.get(ik))); if(info.projekt&&info.projekt!==CFG.projekt.nr){ toast(`Sicherung gehört zu Projekt ${info.projekt}, nicht ${CFG.projekt.nr}`); return null; } }catch(e){} }
  let miss=0; const cache=new Map();
  const o=JSON.parse(dec.decode(F.get(dk)),(k,v)=>{ if(typeof v==="string"&&v.startsWith("zip:")){ const nm=pre+v.slice(4); if(cache.has(nm)) return cache.get(nm); const b=F.get(nm); if(!b){ miss++; return MISS; } const ext=nm.split(".").pop().toLowerCase(); const url=`data:image/${ext==="jpg"?"jpeg":ext==="svg"?"svg+xml":ext};base64,`+bytesB64(b); cache.set(nm,url); return url; }
    if(Array.isArray(v)&&v.includes(MISS)) return v.filter(x=>x!==MISS); return v===MISS?"":v; });
  if(miss) toast(`${miss} Fotos fehlten in der ZIP`);
  return o; }
$("#bExpZ").onclick=async()=>{ stampMods(); S.appver=APPVER; toast("ZIP wird erstellt …"); await new Promise(r=>setTimeout(r,50)); const {blob,n}=stateToZip();
  if(!(await saveFile(`${PFX}_Wohnungsabnahme_Sicherung_${stamp()}.zip`,blob))) return; DIRTY=false; try{localStorage.setItem(SKEY+"exp",Date.now())}catch(e){} const b2=$("#bExp"); b2.classList.remove("due"); b2.textContent="Sicherung speichern"; toast(`Sicherung (ZIP, ${n} Fotos, ${(blob.size/1048576).toFixed(1)} MB) gespeichert`); };

/* ---------- Abschluss / Unterschriften ---------- */
function showMain(){ view="we"; $("#alView").hidden=true; $("#clView").hidden=true; $("#vgView").hidden=true; $("#absView").hidden=true; $("#ovView").hidden=true; $("#mainView").hidden=false; }
function showOv(){ view="ov"; $("#alView").hidden=true; $("#clView").hidden=true; $("#vgView").hidden=true; $("#absView").hidden=true; $("#mainView").hidden=true; $("#ovView").hidden=false; renderOv(); tabs(); }
function renderOv(){ const F=$("#floors"); F.innerHTML="";
  FLOORS.forEach(fl=>{ const c=document.createElement("div"); c.className="floor"; const ab=WES.filter(k=>k[0]==="A"&&INFO[k][0]===fl.name).map(k=>{const an=S.we[k].items.length; return `<button class="btn" data-ag="${k}">${AREA[k][1]} · ${an?an+" Pos.":"–"}</button>`}).join("");
    c.innerHTML=`<h3>${fl.name}</h3><div class="fwrap"><img src="${fl.src}" alt="${fl.name}"></div>`;
    const w=c.querySelector(".fwrap");
    fl.units.forEach(u=>{ const it=S.we[u.we].items, n=it.length, d=it.filter(i=>i.done).length; const b=document.createElement("button"); const bc=bzCls(u.we); b.className="unit"+(bc?" bz-"+bc:""); if(bzLabel(u.we)) b.title=bzLabel(u.we);
      b.style.cssText=`left:${u.x*100}%;top:${u.y*100}%;width:${u.w*100}%;height:${u.h*100}%`;
      b.innerHTML=MODE==="ue"?`<b>WE ${u.we}</b>${bzLabel(u.we)?`<i>${bzLabel(u.we)}</i>`:""}<i class="${ueGet(u.we).abgeschl?"":"has"}" ${ueGet(u.we).abgeschl?'style="background:#2e7d4f;color:#fff;border-color:#2e7d4f"':""}>${ueGet(u.we).abgeschl?"übergeben ✓":"Übergabe offen"}</i>`
        :`<b>WE ${u.we}</b>${bzLabel(u.we)?`<i>${bzLabel(u.we)}</i>`:""}<i class="${n?"has":""}">${n?n+" Pos."+(d?" · "+d+" erl.":""):(S.we[u.we].ohne?"ohne Befund":"–")}</i>`;
      b.onclick=()=>{ cur=u.we; selId=null; showMain(); render(); }; w.appendChild(b); });
    (MODE==="ue"?[]:(fl.areas||[])).forEach(a=>{ const it=S.we[a.k].items, n=it.length, d=it.filter(i=>i.done).length; const b=document.createElement("button"); b.className="unit ag"; b.title=NAME(a.k);
      b.style.cssText=`left:${a.x*100}%;top:${a.y*100}%;width:${a.w*100}%;height:${a.h*100}%`;
      const sh={"Technik / Müll":"Technik / Müll","Laubengang Nord":"LG Nord","Treppenhaus / Laubengang Süd":"TH / LG Süd","Flachdach Nord":"Flachdach N","Flachdach Süd":"Flachdach S","Außenanlagen / Lageplan":"Außenanlagen antippen"}[AREA[a.k][1]]||AREA[a.k][1];
      b.innerHTML=`<b>${sh}</b><i class="${n?"has":""}">${n?n+(d?"·"+d+"✓":""):"–"}</i>`;
      b.onclick=()=>{ cur=a.k; selId=null; showMain(); render(); }; w.appendChild(b); });
    F.appendChild(c); }); }
$("#bBack").onclick=()=>showOv();
$("#bAbs").onclick=()=>{ view="abs"; $("#alView").hidden=true; $("#clView").hidden=true; $("#vgView").hidden=true; $("#mainView").hidden=true; $("#ovView").hidden=true; $("#absView").hidden=false; renderAbs(); tabs(); };
function renderAbs(){
  const tb=$("#sumBody"); tb.innerHTML="";
  WES.forEach(k=>{ const w=S.we[k], n=w.items.length, d=w.items.filter(i=>i.done).length, ph=w.items.reduce((s,i)=>s+(i.photos||[]).length,0);
    const tr=document.createElement("tr"); tr.innerHTML=`<td>${NAME(k)}</td><td>${INFO[k][0]}</td><td>${n}</td><td>${d}</td><td>${ph}</td><td><input type="checkbox" ${w.ohne?"checked":""}></td>`;
    tr.querySelector("input").onchange=e=>{w.ohne=e.target.checked;save()}; tb.appendChild(tr); });
  const sg=$("#sigs"); sg.innerHTML="";
  SIGS.forEach((lab,i)=>{ const d=document.createElement("div"); d.className="sig"; d.innerHTML=`<canvas width="600" height="200"></canvas><div class="l">${lab}</div><div class="row"><button class="btn">Unterschrift löschen</button></div>`;
    const cv=d.querySelector("canvas"), cx=cv.getContext("2d"); cx.lineWidth=3; cx.lineCap="round"; cx.strokeStyle="#0d2a6b";
    if(S.sig[i]){ const im=new Image(); im.onload=()=>cx.drawImage(im,0,0); im.src=S.sig[i]; }
    let dr=false; const pos=e=>{const r=cv.getBoundingClientRect(); return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
    cv.addEventListener("pointerdown",e=>{dr=true;cv.setPointerCapture(e.pointerId);const [x,y]=pos(e);cx.beginPath();cx.moveTo(x,y)});
    cv.addEventListener("pointermove",e=>{if(!dr)return;const [x,y]=pos(e);cx.lineTo(x,y);cx.stroke()});
    const end=()=>{ if(!dr) return; dr=false; S.sig[i]=cv.toDataURL("image/png"); save(); };
    cv.addEventListener("pointerup",end); cv.addEventListener("pointercancel",end);
    d.querySelector("button").onclick=()=>{cx.clearRect(0,0,cv.width,cv.height); delete S.sig[i]; save()};
    sg.appendChild(d); });
}

/* ---------- Bilder verkleinern (Berichte) – altes „PDF-Protokoll“ entfernt (FS 15.12.2026), Mängelprotokoll ist der einzige Bericht ---------- */
const RCACHE={};
function small(src,max,q){ const key=max+"|"+q+"|"+src.length+"|"+src.slice(-40); if(RCACHE[key]) return Promise.resolve(RCACHE[key]); return new Promise(res=>{ const im=new Image(); im.onload=()=>{ const s=Math.min(1,max/Math.max(im.width,im.height)); const c=document.createElement("canvas"); c.width=Math.round(im.width*s); c.height=Math.round(im.height*s); const g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(im,0,0,c.width,c.height); res(RCACHE[key]=c.toDataURL("image/jpeg",q)); }; im.onerror=()=>res(src); im.src=src; }); }
/* Mieter und Kontakt in der Bereichsansicht (nur App, nicht in PDFs) */
function mieterKopf(k){ const m=S.mieter; if(!m||k[0]==="A"||k==="AUS") return ""; const n=(m.mieter||{})[k], c=(m.kontakt||{})[k]||{};
  if(c.leer||(Array.isArray(n)&&!n.filter(Boolean).length&&m.kontakt)) return ` <small class="mk">· leer stehend</small>`;
  if(!Array.isArray(n)||!n.filter(Boolean).length) return "";
  const tel=String(c.tel||"").split(/[;,]/).map(x=>x.trim()).filter(Boolean).map(t=>`<a href="tel:${esc(t.replace(/\(.*?\)|[^\d+]/g,""))}">${esc(t)}</a>`).join(", ");
  const mail=String(c.mail||"").split(/[;,]/).map(x=>x.trim()).filter(Boolean).map(t=>`<a href="mailto:${esc(t)}">${esc(t)}</a>`).join(", ");
  return ` <small class="mk">· <b>${esc(n.filter(Boolean).join(", "))}</b>${tel?" · ☎ "+tel:""}${mail?" · ✉ "+mail:""}</small>`; }
/* ---------- Vermerke (Termine, Zutritt, Aufforderungen) – unveränderlich, Rücknahme nur mit Begründung ---------- */
var vmHook=null;   // online.js: {neu(v), storno(v), wer()}
/* Fotos ausblenden statt löschen (FS 15.12.2026): veröffentlichte Fotos (sb:) nur mit Begründung, Eintrag in foto_aus (wer/wann/warum), Foto bleibt gespeichert */
var fotoHook=null;  // online.js: {aus(ref,pfad,grund) -> Promise<bool>}
function fotoWeg(arr,i,ref,fertig){ const ph=arr[i]; if(ph===undefined) return;
  if(fotoHook&&String(ph).startsWith("sb:")){ const g=prompt("Foto ausblenden – Begründung (Pflicht, z. B. doppelt, unscharf, falsche Position).\nDas Foto bleibt gespeichert und nachvollziehbar, erscheint aber nicht mehr in der App und in Protokollen.","");
    if(g===null) return; if(g.trim().length<3){ toast("Bitte eine Begründung angeben (mind. 3 Zeichen)"); return; }
    fotoHook.aus(ref,ph.slice(3),g.trim()).then(ok=>{ if(!ok) return; const j=arr.indexOf(ph); if(j>=0) arr.splice(j,1); save(); fertig(); toast("Foto ausgeblendet"); }); return; }
  if(!confirm("Foto entfernen?")) return; arr.splice(i,1); save(); fertig(); }
const VMART={tel_termin:"Termin telefonisch vereinbart",tel_abgelehnt:"Termin telefonisch abgelehnt / Zutritt verweigert",nicht_erreicht:"Mieter nicht erreicht",schriftlich:"Schriftliche Aufforderung mit Frist",vorort_verweigert:"Zutritt vor Ort verweigert",sonstiges:"Sonstiges"};
const VMROT=["tel_abgelehnt","vorort_verweigert","schriftlich"];
const vmDat=d=>{ const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(d||""); return m?`${m[3]}.${m[2]}.${m[1]}`:(d||""); };
const vmZeit=t=>{ const d=new Date(t); return isNaN(d)?String(t||""):d.toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"})+" "+d.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}); };
function vmListe(k,nurG){ return (S.vm||[]).filter(v=>v.k===k&&(!nurG||!v.storno)).sort((a,b)=>String(a.an).localeCompare(String(b.an))); }
function vmBetr(v){ if(!v.ref) return "Wohnung"; const it=(S.we[v.k]&&S.we[v.k].items||[]).find(i=>i.id===v.ref); return it?`Pos. ${it.no}`:"Position"; }
function vmWarn(k){ const L=vmListe(k,true); if(!L.length) return ""; const v=L[L.length-1]; return VMROT.includes(v.art)?`${VMART[v.art]} (${vmZeit(v.an)}${v.frist?", Frist "+vmDat(v.frist):""})`:""; }
function vmHtml(k){ const L=vmListe(k,true); if(!L.length) return "";
  return `<h4 style="margin:10px 0 4px">Vermerke zu Terminen und Zutritt (${L.length})</h4><table class="rt mpt"><tr><th style="width:16%">Datum</th><th style="width:20%">Art</th><th style="width:10%">betrifft</th><th>Vermerk</th><th style="width:9%">Frist</th><th style="width:15%">vermerkt von</th></tr>${L.map(v=>`<tr${VMROT.includes(v.art)?' style="background:#fdecea"':""}><td>${vmZeit(v.an)}</td><td><b>${esc(VMART[v.art]||v.art||"")}</b></td><td>${esc(vmBetr(v))}</td><td>${esc(v.text||"").replace(/\n/g,"<br>")}</td><td>${v.frist?vmDat(v.frist):""}</td><td>${esc(v.von||"")}</td></tr>`).join("")}</table>`; }
function vmRender(){ const el=$("#vmList"); if(!el||!S.we[cur]) return; const L=vmListe(cur,false).reverse();
  el.innerHTML=L.length?L.map(v=>`<div class="vm${VMROT.includes(v.art)?" rot":""}${v.storno?" sto":""}"><b>${esc(VMART[v.art]||v.art)}</b> · ${esc(vmBetr(v))}${v.frist?` · <b>Frist ${vmDat(v.frist)}</b>`:""}<br>${esc(v.text||"").replace(/\n/g,"<br>")}<br><small>${vmZeit(v.an)} · ${esc(v.von||"")}${v.storno?` · zurückgenommen ${vmZeit(v.storno.an)} (${esc(v.storno.von||"")}): ${esc(v.storno.grund)}`:""}</small>${v.storno?"":` <button type="button" class="vmx" data-id="${esc(v.id)}">zurücknehmen</button>`}</div>`).join(""):'<small>Noch keine Vermerke.</small>';
  el.querySelectorAll(".vmx").forEach(b=>b.onclick=()=>{ const v=(S.vm||[]).find(x=>x.id===b.dataset.id); if(!v) return;
    const g=prompt("Vermerk zurücknehmen – Begründung (Pflicht; der Vermerk bleibt durchgestrichen sichtbar):",""); if(!g||!g.trim()) return;
    v.storno={an:new Date().toISOString(),von:vmWer()||"",grund:g.trim()}; save(); if(vmHook) vmHook.storno(v); vmRender(); tabs(); }); }
function vmWer(){ return (vmHook&&vmHook.wer())||localStorage.getItem("igf_vm_von")||""; }
function vmDlg(){ let d=$("#dlgVm"); if(!d){ document.body.insertAdjacentHTML("beforeend",`<style>#dlgVm{width:min(540px,94vw);max-width:none;padding:0}#dlgVm .in{padding:16px 18px}#dlgVm .f{display:block;margin:10px 0 0;font-size:14px;font-weight:600}#dlgVm .f input,#dlgVm .f select,#dlgVm .f textarea{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px;font:inherit;font-weight:400;border:1px solid #c5ccd3;border-radius:6px}#dlgVm .row{margin-top:14px;display:flex;gap:8px}</style>
  <dialog id="dlgVm"><div class="in"><p style="margin:0"><b>Vermerk</b> <span id="vmWo"></span></p>
  <label class="f">Art<select id="vmArt">${Object.entries(VMART).map(([a,t])=>`<option value="${a}">${t}</option>`).join("")}</select></label>
  <label class="f">betrifft<select id="vmRef"></select></label>
  <label class="f" id="vmFrL" hidden>Frist bis<input type="date" id="vmFr"></label>
  <label class="f">Was war? (mit wem, wann, wie – Antwort)<textarea id="vmTx" rows="4"></textarea></label>
  <label class="f" id="vmVonL">Vermerkt von (Name, Kürzel)<input id="vmVon"></label>
  <p style="font-size:12px;color:#667;margin:10px 0 0">Datum, Uhrzeit und Person werden automatisch festgehalten. Ein Vermerk kann nicht geändert, nur mit Begründung zurückgenommen werden. Vermerke erscheinen in den Protokollen – auch für Käufer und Sachverständige.</p>
  <div class="row"><button class="btn pri" id="vmOk" type="button">Vermerk speichern</button><button class="btn" id="vmNo" type="button">Abbrechen</button></div></div></dialog>`); d=$("#dlgVm");
    $("#vmArt").onchange=()=>{ $("#vmFrL").hidden=$("#vmArt").value!=="schriftlich"; };
    $("#vmNo").onclick=()=>d.close();
    $("#vmOk").onclick=()=>{ const art=$("#vmArt").value, text=$("#vmTx").value.trim(), frist=$("#vmFr").value, von=vmWer()||$("#vmVon").value.trim();
      if(!text){ toast("Bitte festhalten, was war"); return; } if(art==="schriftlich"&&!frist){ toast("Bitte die Frist angeben"); return; } if(!von){ toast("Bitte angeben, wer vermerkt"); return; }
      if(!(vmHook&&vmHook.wer())) localStorage.setItem("igf_vm_von",von);
      const v={id:"v-"+Date.now().toString(36)+Math.random().toString(36).slice(2,8),k:cur,ref:$("#vmRef").value||null,art,text,frist:art==="schriftlich"?frist:"",an:new Date().toISOString(),von};
      (S.vm=S.vm||[]).push(v); save(); if(vmHook) vmHook.neu(v); d.close(); vmRender(); tabs(); toast("Vermerk gespeichert"); }; }
  $("#vmWo").textContent="– "+TABN(cur)+(mpMieter(cur)?" · "+mpMieter(cur):"");
  $("#vmRef").innerHTML=`<option value="">ganze Wohnung / Bereich</option>`+S.we[cur].items.filter(i=>!i.done).map(i=>`<option value="${esc(i.id)}">Pos. ${i.no} – ${esc((i.text||"").slice(0,50))}</option>`).join("");
  $("#vmArt").value="tel_abgelehnt"; $("#vmFrL").hidden=true; $("#vmFr").value=""; $("#vmTx").value=""; $("#vmVonL").hidden=!!(vmHook&&vmHook.wer()); $("#vmVon").value=vmWer();
  d.showModal(); }
$("#bVm").onclick=vmDlg;
/* ---------- Mängelprotokoll (Layout wie 21-052: Deckblatt, Übersicht, je Bereich Plan + Tabelle mit Vorschaubildern, Checkliste, Abschluss) ---------- */
function mpMieter(k){ if(k[0]==="A"||k==="AUS") return ""; const L=S.mieter&&S.mieter.mieter&&S.mieter.mieter[k]; if(Array.isArray(L)&&L.filter(Boolean).length) return L.filter(Boolean).join(", ");
  const u=S.ue&&S.ue[k]; return u?[u.m1,u.m2].filter(Boolean).join(", "):""; }
function mpHatBem(k){ const w=S.we[k]; return !!(w&&(w.bem||w.ohne)); }
function mpBemH(k){ const w=S.we[k]; return (w.ohne?"<p><b>Ohne Befund.</b></p>":"")+(w.bem?`<p><b>Bemerkungen:</b> ${esc(w.bem).replace(/\n/g,"<br>")}</p>`:""); }
const mpClOhne=()=>CL_OHNE.length?"Ohne Befund bzw. geklärt: "+CL_OHNE.map(r=>r[0]+": "+r[1]).join(" · "):"";
function mpAnhL(k,its){ const L=[]; its.forEach(i=>{ const v=i.photos||[], na=i.photosNach||[];
  v.forEach((p,j)=>L.push([p,`Pos. ${i.no}${v.length>1?"."+(j+1):""} vorher · ${roomLabel(i,k)} · ${(i.text||"").slice(0,70)}`])); na.forEach((p,j)=>L.push([p,`Pos. ${i.no}${na.length>1?"."+(j+1):""} nachher · ${roomLabel(i,k)}`])); }); return L; }
function mpSt(it){ return it.done?"ok":(it.fm?"fm":"of"); }
async function mpBilder(L,max,q){ const out=new Array(L.length); let i=0; const w=async()=>{ while(i<L.length){ const j=i++; out[j]=await small(L[j],max,q); } }; await Promise.all([w(),w(),w(),w(),w(),w()]); return out; }
function mpDlg(){ let d=$("#dlgMp"); if(!d){ document.body.insertAdjacentHTML("beforeend",`<style>#dlgMp{width:min(560px,94vw);max-width:none;padding:0}#dlgMp .in{padding:16px 18px}#dlgMp .f{display:block;margin:10px 0 0;font-size:14px;font-weight:600}#dlgMp .f input:not([type=checkbox]),#dlgMp .f select{display:block;width:100%;box-sizing:border-box;margin-top:3px;padding:7px 8px;font-size:15px;font-weight:400}
  #dlgMp .bh{display:flex;align-items:center;gap:8px;margin:14px 0 4px;font-size:14px;font-weight:600}#dlgMp .bh .btn{padding:4px 10px;font-size:13px;font-weight:400}#dlgMp .bh span{flex:1}
  .mpls{max-height:28vh;overflow:auto;border:1px solid #d5dbe1;border-radius:6px}.mpls label{display:flex;align-items:center;gap:8px;padding:6px 10px;border-bottom:1px solid #eef1f4;font-size:14px;cursor:pointer}.mpls label:last-child{border-bottom:0}.mpls label small{margin-left:auto;color:#667}.mpls input{width:18px;height:18px}
  #dlgMp .cb{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:14px;font-weight:600}#dlgMp .cb input{width:18px;height:18px}</style>
  <dialog id="dlgMp"><div class="in"><p style="margin:0"><b>Mängelprotokoll</b><br><small>Deckblatt, Übersicht, je Bereich Grundriss mit Pins und Liste mit Vorschaubildern, Checkliste, Abschluss. Danach „Als PDF speichern“ wählen.</small></p>
  <label class="f">Titel<input id="mpTi" value="Mängelprotokoll"></label>
  <label class="f">Gliederung<select id="mpGl"><option value="b">nach Wohnung / Bereich</option><option value="w">nach Gewerk – je Gewerk ein PDF (z. B. für Subunternehmer)</option></select></label>
  <label class="f" id="mpAusL">Ausgabe<select id="mpAus"><option value="g">ein gemeinsames Protokoll für alle gewählten Bereiche</option><option value="z">ZIP: je Wohnung / Bereich ein eigenes PDF (ein Klick)</option><option value="e">je Wohnung / Bereich ein eigenes Protokoll (einzeln über den Druckdialog)</option></select></label>
  <label class="f">Herkunft<select id="mpQu"><option value="">alle Positionen</option><option value="ohne">ohne bisher geführte Mängelliste (Abnahme/Begehung, z. B. für den Sachverständigen)</option><option value="liste">nur bisher geführte Mängelliste</option></select></label>
  <label class="f">Positionen<select id="mpPos"><option value="a">alle</option><option value="o">nur offene / freigemeldete</option></select></label>
  <label class="f">Fotos je Position<select id="mpFo"><option value="0">keine</option><option value="1">1 vorher + 1 nachher</option><option value="2" selected>2 vorher + 2 nachher</option><option value="99">alle</option></select></label>
  <label class="cb" id="mpClL"><input type="checkbox" id="mpCl" checked> Checkliste Gutachten aufnehmen</label>
  <label class="cb" id="mpGrL"><input type="checkbox" id="mpGr"> Fotoanhang: alle Fotos groß am Ende jedes Bereichs (größere Datei)</label>
  <div id="mpGwB" hidden><div class="bh"><span>Gewerke</span><button class="btn" id="mpGAll">alle an</button><button class="btn" id="mpGNone">alle aus</button></div><div id="mpGw" class="mpls"></div></div>
  <div class="bh"><span>Bereiche</span><button class="btn" id="mpAll">alle an</button><button class="btn" id="mpNone">alle aus</button></div><div id="mpBer" class="mpls"></div>
  <p style="margin:10px 0"><small id="mpInfo"></small></p><div class="row"><button class="btn pri" id="mpGo">PDF erzeugen</button><button class="btn" id="mpNo">Abbrechen</button></div></div></dialog>`); d=$("#dlgMp");
    $("#mpNo").onclick=()=>d.close(); $("#mpAll").onclick=e=>{e.preventDefault(); d.querySelectorAll("#mpBer input").forEach(x=>x.checked=true); mpInfo();}; $("#mpNone").onclick=e=>{e.preventDefault(); d.querySelectorAll("#mpBer input").forEach(x=>x.checked=false); mpInfo();};
    $("#mpGAll").onclick=e=>{e.preventDefault(); d.querySelectorAll("#mpGw input").forEach(x=>x.checked=true); mpInfo();}; $("#mpGNone").onclick=e=>{e.preventDefault(); d.querySelectorAll("#mpGw input").forEach(x=>x.checked=false); mpInfo();};
    $("#mpGl").onchange=()=>{ const w=$("#mpGl").value==="w", ti=$("#mpTi"); if(w&&ti.value==="Mängelprotokoll") ti.value="Mängelliste"; if(!w&&ti.value==="Mängelliste") ti.value="Mängelprotokoll"; $("#mpPos").value=w?"o":"a"; mpGwListe(); };
    $("#mpPos").addEventListener("change",mpGwListe); $("#mpQu").addEventListener("change",mpGwListe);
    d.addEventListener("change",mpInfo);
    $("#mpGo").onclick=async()=>{ const o={ti:$("#mpTi").value.trim()||"Mängelprotokoll",qu:$("#mpQu").value,pos:$("#mpPos").value,fo:+$("#mpFo").value,cl:$("#mpCl").checked,gr:$("#mpGr").checked,ber:[...d.querySelectorAll("#mpBer input:checked")].map(x=>x.value)};
      if($("#mpGl").value==="w"){ const gws=[...d.querySelectorAll("#mpGw input:checked")].map(x=>x.value); if(!gws.length||!o.ber.length){ toast("Bitte mindestens ein Gewerk und einen Bereich wählen"); return; } d.close();
        try{ await mpZip(gws.map(g=>({...o,gw:g,cl:false,gr:false})),o.ti+"_je_Gewerk"); } catch(e){ console.error(e); toast("PDFs konnten nicht erstellt werden: "+(e&&e.message||e)); } return; }
      if(!o.ber.length&&!o.cl){ toast("Bitte mindestens einen Bereich wählen"); return; } d.close();
      if($("#mpAus").value==="z"){ try{ await mpZip([...o.ber.map(k=>({...o,ber:[k],cl:false})),...(o.cl?[{...o,ber:[],cl:true}]:[])],o.ti+"_Einzel-PDFs"); } catch(e){ console.error(e); toast("ZIP konnte nicht erstellt werden: "+(e&&e.message||e)); } return; }
      const jobs=$("#mpAus").value==="e"?[...o.ber.map(k=>({...o,ber:[k],cl:false})),...(o.cl?[{...o,ber:[],cl:true}]:[])]:[o];
      for(let n=0;n<jobs.length;n++){ const j=jobs[n], was=j.ber.length===1?TABN(j.ber[0]):(j.ber.length?"":"Checkliste");
        if(n&&!confirm(`Weiter mit ${was||"dem nächsten Protokoll"}? (${n+1} von ${jobs.length})`)) break;
        toast(`Mängelprotokoll${was?" "+was:""} wird vorbereitet …`); await buildMP(j); await mpDruck(j); } }; }
  $("#mpQu").closest("label").hidden=!allItems().some(o=>QUELLE(o.it)==="liste");
  $("#mpBer").innerHTML=WES.filter(k=>S.we[k].items.length||mpHatBem(k)).map(k=>`<label><input type="checkbox" value="${k}" checked> ${esc(NAME(k))}${mpMieter(k)?` <span style="color:#667">– ${esc(mpMieter(k))}</span>`:""} <small>${S.we[k].items.length} Pos.</small></label>`).join("");
  mpGwListe(); d.showModal(); }
const mpGwName=g=>g==="#ohne"?"ohne / sonstiges Gewerk":g;
function mpGwSel(i,g){ return g==="#ohne"?!GWF.some(x=>gwMatch(i,x)):gwMatch(i,g); }
function mpGwListe(){ const w=$("#mpGl").value==="w", nurO=$("#mpPos").value==="o"; $("#mpGwB").hidden=!w; $("#mpAusL").hidden=w; $("#mpClL").hidden=w; $("#mpGrL").hidden=w;
  const alt=new Set([...document.querySelectorAll("#mpGw input:checked")].map(x=>x.value)), neu=!document.querySelector("#mpGw input");
  const qo={qu:$("#mpQu").value}, A=allItems().filter(o=>(!nurO||!o.it.done)&&mpQ(qo,o.it)), G=[...GWF,"#ohne"].map(g=>[g,A.filter(o=>mpGwSel(o.it,g)).length]).filter(x=>x[1]);
  $("#mpGw").innerHTML=G.map(([g,n])=>`<label><input type="checkbox" value="${esc(g)}" ${neu||alt.has(g)?"checked":""}> ${esc(mpGwName(g))} <small>${n} Pos.</small></label>`).join(""); mpInfo(); }
function mpDruck(o){ const t0=document.title, d=todayDE().split("."), was=o.ber.length===1?TABN(o.ber[0]).replace(/[\\/:*?"<>|]/g,"-"):(o.ber.length?"":"Checkliste");
  document.title=`${CFG.projekt.nr}_${o.ti.replace(/[\\/:*?"<>|]/g,"-")}${was?"_"+was:""}_${d[2].slice(2)}${d[1]}${d[0]}`.replace(/\s+/g,"_");
  return new Promise(r=>{ const fertig=()=>{ document.title=t0; r(); }; window.addEventListener("afterprint",fertig,{once:true}); setTimeout(()=>window.print(),400); }); }
function mpInfo(){ const ber=[...document.querySelectorAll("#mpBer input:checked")].map(x=>x.value), fo=+$("#mpFo").value, nurO=$("#mpPos").value==="o", w=$("#mpGl").value==="w", gws=[...document.querySelectorAll("#mpGw input:checked")].map(x=>x.value);
  if(w){ let n=0; const P=gws.map(g=>{ let c=0; ber.forEach(k=>S.we[k].items.forEach(i=>{ if((!nurO||!i.done)&&mpQ({qu:$("#mpQu").value},i)&&mpGwSel(i,g)) c++; })); n+=c; return c; }).filter(Boolean).length;
    $("#mpInfo").textContent=`${P} PDF(s) – je Gewerk eines, zusammen ${n} Positionen (Positionen mit mehreren Gewerken stehen in jeder dieser Listen).`+(P>1?" Mehrere PDFs kommen als ZIP.":""); return; }
  let n=0,f=0,ga=0; const gr=$("#mpGr").checked, qo={qu:$("#mpQu").value}; ber.forEach(k=>S.we[k].items.forEach(i=>{ if((nurO&&i.done)||!mpQ(qo,i)) return; n++; f+=Math.min(fo,(i.photos||[]).length)+Math.min(fo,(i.photosNach||[]).length); ga+=(i.photos||[]).length+(i.photosNach||[]).length; })); if(!gr) ga=0;
  const ein=$("#mpAus").value!=="g"; $("#mpInfo").textContent=(ein?`${ber.length+($("#mpCl").checked?1:0)} einzelne PDFs, zusammen `:"")+`${n} Positionen, ${f} Vorschaubilder${ga?`, Fotoanhang ${ga} große Fotos`:""} – geschätzt ca. ${Math.max(1,Math.round((f*16+ga*180+ber.length*150)/1024))} MB.`+(f>400?" Für eine kleinere Datei weniger Fotos oder Bereiche wählen.":""); }
async function buildMP(o){
  const P=CFG.projekt, B=CFG.bericht||{}, heute=todayDE(), fo=o.fo, nurO=o.pos==="o", sv=CFG.gutachten.sv;
  const kopf=t=>`<div class="rph"><b>${t}</b><span>${esc(P.nr+" "+P.kurz)} · Abnahme ${esc(S.datum)} · Stand ${esc(heute)} · App ${APPVER}<small style="font-size:.8em;opacity:.8"> · entwickelt von §ENTW§</small></span></div>`;
  const titel=k=>{ const m=mpMieter(k); return `${NAME(k)}${m?" – "+esc(m):""} · ${esc(SUB(k))}`; };
  const stTxt=it=>it.done?`<b>erledigt</b>${it.erlDat?"<br>am "+esc(it.erlDat):""}`:it.fm?`<b>freigemeldet</b>${it.fm.dat?"<br>"+esc(it.fm.dat):""}${it.fm.von?"<br><small>"+esc(it.fm.von)+"</small>":""}<br><small>Abnahme offen</small>`:`<b>offen</b>${isOver(it)?'<br><span class="mpr">überfällig</span>':""}`;
  const ber=o.ber.filter(k=>S.we[k].items.some(i=>(!nurO||!i.done)&&mpQ(o,i))||mpHatBem(k));
  const anh=async(k,its)=>{ if(!o.gr) return ""; const L=mpAnhL(k,its); if(!L.length) return ""; const B=await mpBilder(L.map(x=>x[0]),1400,0.7);
    return `<div class="rp mp">${kopf(titel(k)+" – Fotoanhang")}<div class="mpfa">${B.map((p,n)=>`<figure><img src="${p}"><figcaption>${esc(L[n][1])}</figcaption></figure>`).join("")}</div></div>`; };
  let h="", toc=[], sumR=[], T={n:0,ok:0,fm:0,of:0};
  for(const k of ber){ const its=S.we[k].items.filter(i=>(!nurO||!i.done)&&mpQ(o,i)), n=its.length, ok=its.filter(i=>i.done).length, fm=its.filter(i=>!i.done&&i.fm).length, of=n-ok-fm;
    T.n+=n;T.ok+=ok;T.fm+=fm;T.of+=of; toc.push(`<tr><td class="mpi">${titel(k)}</td><td class="r">${n}</td><td class="r">${of+fm}</td></tr>`);
    sumR.push(`<tr><td>${NAME(k)}</td><td>${esc(mpMieter(k))}</td><td>${esc(INFO[k]?INFO[k][0]:"")}</td><td class="r">${n}</td><td class="r">${ok}</td><td class="r">${fm}</td><td class="r">${of}</td></tr>`);
    if(!n){ h+=`<div class="rp mp">${kopf(titel(k))}${mpBemH(k)}${vmHtml(k)}</div>`; continue; }
    const planS=await small(PLANS[k].src,1500,0.6);
    const rms=(ROOMS[k]||[]).map(r=>`<div class="room" style="left:${r.x*100}%;top:${r.y*100}%;${r.a?"background:#6b4fa0":""}">${rp(k)}${r.n}</div>`).join("");
    const pins=its.filter(i=>typeof i.x==="number"&&!isOL(i)).map(i=>`<div class="pin ${mpSt(i)}" style="left:${i.x*100}%;top:${i.y*100}%">${i.no}</div>`).join("")+olPinHtml(k,its,true);
    h+=`<div class="rp mp">${kopf(titel(k))}<div class="mpk"><div><span>Positionen gesamt</span><b>${n}</b></div><div class="of"><span>offen</span><b>${of}</b></div><div class="fm"><span>freigemeldet, Abnahme offen</span><b>${fm}</b></div><div class="ok"><span>erledigt</span><b>${ok}</b></div></div>
      <div class="mpl">Pin-Nummer im Plan = Nr. in der Liste · rot = offen, gelb = freigemeldet, grün = erledigt${its.some(isOL)?" · Pin „Liste“ = Positionen ohne Ort (bisher geführte Liste)":""}${nurO?" · nur offene und freigemeldete Positionen":""}</div>
      <div class="mpp"><div class="rpplan"><img src="${planS}">${rms}${pins}</div></div></div>`;
    let rows=""; for(const i of its){ const v=(i.photos||[]), na=(i.photosNach||[]); const vb=await mpBilder(v.slice(0,fo),420,0.5), nb=await mpBilder(na.slice(0,fo),420,0.5);
      const zus=[i.zt?"kein Zutritt: "+i.zt:"",i.tm?"Termin: "+i.tm:""].filter(Boolean).map(x=>`<br><small>${esc(x)}</small>`).join("");
      rows+=`<tr class="${mpSt(i)}"><td><span class="mpn ${mpSt(i)}">${i.no}</span></td><td>${esc(roomLabel(i,k))}${HATL()?`<br><small style="color:#556">${esc(herkTxt(i))}</small>`:""}</td><td>${esc(i.text).replace(/\n/g,"<br>")}${bemK(i.id,i.erlBem)?`<div class="mpb"><b>Beseitigung:</b> ${esc(bemK(i.id,i.erlBem)).replace(/\n/g,"<br>")}</div>`:""}</td><td>${esc(i.gewerk||"–")}</td><td>${esc(i.bis||"")}</td><td>${stTxt(i)}${zus}</td>
        <td class="mpph">${vb.map(p=>`<img src="${p}">`).join("")}${v.length>vb.length?`<small>${vb.length?"+"+(v.length-vb.length)+" weitere":v.length+" Foto(s)"}</small>`:""}${v.length?"":"<small>–</small>"}</td><td class="mpph">${nb.map(p=>`<img src="${p}">`).join("")}${na.length>nb.length?`<small>${nb.length?"+"+(na.length-nb.length)+" weitere":na.length+" Foto(s)"}</small>`:""}${na.length?"":"<small>–</small>"}</td></tr>`; }
    h+=`<div class="rp mp">${kopf(titel(k))}<h4>Positionen (${n})</h4><table class="mpt"><colgroup><col style="width:9mm"><col style="width:27mm"><col style="width:64mm"><col style="width:24mm"><col style="width:20mm"><col style="width:25mm"><col style="width:55mm"><col style="width:55mm"></colgroup>
      <thead><tr><th>Nr.</th><th>Raum</th><th>Mangel / Restarbeit</th><th>Gewerk</th><th>bis</th><th>Status</th><th>Fotos vorher</th><th>Fotos nachher</th></tr></thead><tbody>${rows}</tbody></table>${mpBemH(k)}${vmHtml(k)}</div>`+await anh(k,its); }
  let clN=0, clOf=0;
  if(o.cl){ let rows=""; for(const c of CHECK){ const x=S.cl.items[c.nr]||{}; const st=x.st||"", erl=st==="erledigt"||st==="akzeptiert"; if(nurO&&erl) continue; clN++; if(!erl) clOf++;
      const cls=erl?"ok":(st==="Restarbeit"||x.fm?"fm":"of"); const vb=await mpBilder((c.bilder||[]).slice(0,fo).map(b=>GUT[b]),420,0.5), nb=await mpBilder((x.photos||[]).slice(0,fo),420,0.5);
      rows+=`<tr class="${cls}"><td><span class="mpg ${cls}"><small>Gutachten ${esc(sv)}</small><br>Pos. ${esc(c.nr)}</span></td><td><b>${esc(c.ti)}</b>${c.z?`<br><small class="mpm">Ziff. ${esc(c.z)}</small>`:""}${c.stand?`<br><small class="mpm">Stand IGF: ${esc(c.stand)}</small>`:""}</td>
        <td class="mpph">${vb.map(p=>`<img src="${p}">`).join("")}</td><td class="mpph">${nb.map(p=>`<img src="${p}">`).join("")}${(x.photos||[]).length>nb.length?`<small>+${(x.photos||[]).length-nb.length} weitere</small>`:""}</td>
        <td><b>${esc(st?clStLabel(st):"offen")}</b>${x.fm?`<br><small>freigemeldet ${esc(x.fm.dat||"")}</small>`:""}${x.bis?"<br>bis "+esc(x.bis):""}${bemK("cl:"+c.nr,x.bem)?"<br>"+esc(bemK("cl:"+c.nr,x.bem)).replace(/\n/g,"<br>"):""}</td></tr>`; }
    if(clN){ toc.push(`<tr><td>${esc(clTitle())}</td><td class="r">${clN}</td><td class="r">${clOf}</td></tr>`);
      h+=`<div class="rp mp">${kopf(esc(clTitle()))}<table class="mpt"><colgroup><col style="width:30mm"><col style="width:62mm"><col style="width:55mm"><col style="width:55mm"><col style="width:75mm"></colgroup><thead><tr><th>Pos.</th><th>Punkt</th><th>Foto vorher (Gutachten)</th><th>Foto nachher</th><th>Ergebnis / Bemerkung</th></tr></thead><tbody>${rows}</tbody></table>
      ${mpClOhne()?`<p>${esc(mpClOhne())}</p>`:""}${S.cl.bem?`<p><b>Weitere Feststellungen:</b> ${esc(S.cl.bem).replace(/\n/g,"<br>")}</p>`:""}</div>`; } }
  const bet=(B.beteiligte||[]).map(x=>Array.isArray(x)?`<tr><td>${esc(x[0])}</td><td>${esc(x[1])}</td></tr>`:"").join("");
  const deck=`<div class="rp mp mpd"><div class="mpdt"><div class="d0">Projekt ${esc(P.nr)} · ${esc(P.adresse)}, ${esc(P.ort)}</div>${B.objekt?`<div class="d0b">${esc(B.objekt)}</div>`:""}<div class="d1">${esc(o.ti)}</div><div class="d2">${ber.length===1&&!clN?titel(ber[0]):!ber.length&&clN?esc(clTitle()):esc(B.umfangTitel||CFG.bereichText.lang)}</div></div>
    <table class="mpdtab"><tr><td>Datum</td><td><b>${esc(heute)}</b></td></tr><tr><td>Abnahme</td><td>${esc(S.datum)}${S.tln?" · Teilnehmer: "+esc(S.tln):""}</td></tr>${bet}
    <tr><td>Umfang</td><td>${T.n} Positionen${ber.length>1?` in ${ber.length} Bereichen`:ber.length?" in "+esc(NAME(ber[0])):""}${nurO?" (nur offene und freigemeldete)":""}${esc(herkSum(ber.flatMap(k=>S.we[k].items.filter(i=>(!nurO||!i.done)&&mpQ(o,i)))))}${clN?` und ${clN} Punkte der ${esc(clTitle())}`:""}</td></tr>
    <tr><td>Aufbau</td><td>Je Wohnung bzw. Bereich: Grundriss mit Pins und Liste der Positionen mit Vorschaubildern (vorher / nachher)${fo<99?`, je Position höchstens ${fo} Foto(s) vorher und nachher – weitere Fotos in der App`:""}. Die Pin-Nummer im Plan entspricht der Nr. in der Liste.${o.gr?" Am Ende jedes Bereichs ein Fotoanhang mit allen Fotos in großer Darstellung.":""}${clN?" Danach die Checkliste zum Gutachten "+esc(sv)+".":""}</td></tr>
    ${S.mieter?`<tr><td>Mieter</td><td>Je Wohnung angegeben laut ${esc(S.mieter.quelle||"Mieterliste")}, Stand ${esc(S.mieter.stand||"?")}.</td></tr>`:""}
    <tr><td>Farben</td><td>Grün hinterlegt = erledigt. Gelb hinterlegt = freigemeldet, Abnahme noch offen (bei der Checkliste: Restarbeit). Ohne Hinterlegung = offen.</td></tr></table>
    <p class="mpf">${esc(B.fusszeile||"")}</p></div>`;
  const tocH=`<div class="rp mp">${kopf("Inhaltsverzeichnis")}<table class="mpt mptoc"><thead><tr><th>Abschnitt</th><th style="width:30mm">Positionen</th><th style="width:30mm">davon offen</th></tr></thead><tbody>${toc.join("")}<tr><td>Abschluss und Unterschriften</td><td></td><td></td></tr></tbody></table></div>`;
  const sg=SIGS.map((l,i)=>`<div><div class="im">${S.sig&&S.sig[i]?`<img src="${S.sig[i]}">`:""}</div><div class="ln"></div>${esc(l)}</div>`).join("");
  const abs=`<div class="rp mp">${kopf(esc(o.ti)+" – Abschluss")}<p>Stand des Protokolls: ${esc(heute)} · Abnahme am ${esc(S.datum)}</p>
    <table class="mpt"><colgroup><col style="width:78mm"><col style="width:62mm"><col style="width:32mm"><col><col><col><col></colgroup><thead><tr><th>Bereich</th><th>Mieter</th><th>Geschoss</th><th>Positionen</th><th>erledigt</th><th>freigemeldet</th><th>offen</th></tr></thead><tbody>${sumR.join("")}
    <tr class="mps"><td>Summe</td><td></td><td></td><td class="r">${T.n}</td><td class="r">${T.ok}</td><td class="r">${T.fm}</td><td class="r">${T.of}</td></tr>${clN?`<tr><td>${esc(clTitle())}</td><td></td><td></td><td class="r">${clN}</td><td class="r">${clN-clOf}</td><td></td><td class="r">${clOf}</td></tr>`:""}</tbody></table>
    <p>${esc(absText())}</p><div class="mpsig">${sg}</div></div>`;
  const css=`<style>@page{@bottom-left{content:"${(B.fusszeile||"").replace(/"/g,"'")}";font-size:7pt;color:#555}@bottom-right{content:"Seite " counter(page) " von " counter(pages);font-size:7pt;color:#555}}
   @media print{html,body,#report{background:#fff!important}.mp{background:#fff;font-family:Segoe UI,Arial,sans-serif;font-size:9pt}.mp h4{margin:3mm 0 1.5mm;font-size:10pt}
   .mpk{display:grid;grid-template-columns:repeat(4,1fr);gap:4mm;margin:3mm 0 1.5mm}.mpk div{border:1px solid #cfd6dd;border-left:3px solid #283746;background:#f4f6f8;padding:1.5mm 3mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}.mpk span{display:block;font-size:7.5pt;text-transform:uppercase;color:#555}.mpk b{font-size:18pt}
   .mpk .of{border-left-color:#c0392b}.mpk .of b{color:#c0392b}.mpk .fm{border-left-color:#d4a017}.mpk .fm b{color:#9a7400}.mpk .ok{border-left-color:#2e7d4f}.mpk .ok b{color:#2e7d4f}
   .mpl{font-size:7.5pt;color:#666}.mpp{display:flex;justify-content:center;margin-top:2mm}.mpp .rpplan img{max-height:150mm;max-width:270mm}
   .mp .pin{-webkit-print-color-adjust:exact;print-color-adjust:exact}.mp .pin.ok{background:#2e7d4f}.mp .pin.fm{background:#d4a017}
   table.mpt{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:1mm}table.mpt thead{display:table-header-group}table.mpt tr{break-inside:avoid}
   table.mpt th{background:#e8ecf0;text-align:left;font-size:8pt;padding:1.2mm 1.5mm;border:1px solid #cfd6dd;-webkit-print-color-adjust:exact;print-color-adjust:exact}
   table.mpt td{border:1px solid #cfd6dd;padding:1.2mm 1.5mm;vertical-align:top;overflow-wrap:anywhere}table.mpt td.r{text-align:right}
   table.mpt tr.ok td{background:#e2efda}table.mpt tr.fm td{background:#fff2cc}table.mpt tr td{-webkit-print-color-adjust:exact;print-color-adjust:exact}
   .mpn{display:inline-block;min-width:5mm;height:5mm;line-height:5mm;border-radius:50%;text-align:center;color:#fff;font-weight:700;font-size:7.5pt;background:#c0392b;-webkit-print-color-adjust:exact;print-color-adjust:exact}.mpn.ok{background:#2e7d4f}.mpn.fm{background:#d4a017}
   .mpg{display:inline-block;color:#fff;background:#1f5fa8;border-radius:1mm;padding:.6mm 1.5mm;font-weight:700;line-height:1.15;-webkit-print-color-adjust:exact;print-color-adjust:exact}.mpg small{font-weight:400;font-size:6.5pt}.mpg.ok{background:#2e7d4f}.mpg.fm{background:#b8860b}
   .mpm{color:#777}.mpb{color:#2e6b30;font-size:8pt;margin-top:1mm}.mpr{color:#c0392b;font-weight:700}
   td.mpph img{width:25mm;height:18.8mm;object-fit:cover;margin:0 1mm 1mm 0;border:1px solid #bbb;vertical-align:top}td.mpph small{display:block;color:#777}
   .mpsig{display:grid;grid-template-columns:repeat(4,1fr);gap:8mm;margin-top:16mm;font-size:8.5pt}.mpsig .im{height:20mm;display:flex;align-items:flex-end}.mpsig img{max-height:20mm;max-width:100%}.mpsig .ln{border-top:1px solid #000;margin-bottom:1mm}.mptoc td{padding:1.6mm 2mm}.mps td{font-weight:700}
   .mpd .d0{font-size:17pt;font-weight:700;color:#283746}.mpd .d0b{font-size:14pt;font-weight:600;margin:1.5mm 0 6mm;color:#283746}.mpd .mpdt{margin:14mm 8mm 8mm;border-left:2mm solid #283746;padding-left:6mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}.mpd .d1{font-size:28pt;font-weight:700;color:#283746}.mpd .d2{font-size:14pt;margin-top:2mm}.mpd .d3{font-size:9pt;color:#666;margin-top:1mm}
   table.mpdtab{margin:0 8mm;border-collapse:collapse;width:calc(100% - 60mm)}table.mpdtab td{border-bottom:1px solid #ddd;padding:1.6mm 2mm;vertical-align:top}table.mpdtab td:first-child{width:50mm;color:#555}.mpf{margin:5mm 8mm;color:#666}
   .mpfa{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-top:2mm}.mpfa figure{margin:0;break-inside:avoid}.mpfa img{width:100%;height:80mm;object-fit:contain;border:1px solid #ccc;background:#f4f6f8;-webkit-print-color-adjust:exact;print-color-adjust:exact}.mpfa figcaption{font-size:7.5pt;color:#444;margin-top:1mm}}</style>`;
  $("#report").innerHTML=css+deck+(toc.length>1?tocH:"")+h+abs;
}
/* ---------- PDF direkt erzeugen (ohne Druckdialog) – für das ZIP mit Einzel-PDFs ---------- */
const MPW=(()=>{
  const W1252={0x20AC:0x80,0x201A:0x82,0x0192:0x83,0x201E:0x84,0x2026:0x85,0x2020:0x86,0x2021:0x87,0x02C6:0x88,0x2030:0x89,0x0160:0x8A,0x2039:0x8B,0x0152:0x8C,0x017D:0x8E,0x2018:0x91,0x2019:0x92,0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2013:0x96,0x2014:0x97,0x02DC:0x98,0x2122:0x99,0x0161:0x9A,0x203A:0x9B,0x0153:0x9C,0x017E:0x9E,0x0178:0x9F};
  const ERS={0x2265:">=",0x2264:"<=",0x2192:"->",0x2190:"<-",0x2009:" ",0x202F:" ",0x00A0:" ",0x200B:"",0x2212:"-",0x2011:"-",0x2010:"-",0x2713:"v",0x2714:"v",0x00AD:""};
  function win(s){ let o=""; for(const ch of String(s==null?"":s)){ const c=ch.codePointAt(0);
    if(ERS[c]!==undefined) o+=ERS[c]; else if(c<128||(c>=0xA1&&c<=0xFF)) o+=String.fromCharCode(c); else if(W1252[c]) o+=String.fromCharCode(W1252[c]); else o+="?"; } return o; }
  const lit=s=>"("+win(s).replace(/[\\()]/g,m=>"\\"+m).replace(/[\r\n\t]/g," ")+")";
  const cv=document.createElement("canvas").getContext("2d");
  function tw(s,size,bold){ cv.font=(bold?"bold ":"")+"100px Arial"; return cv.measureText(win(s)).width*size/100; }
  function wrap(s,w,size,bold){ const out=[]; String(s==null?"":s).split(/\n/).forEach(par=>{ let line=""; for(let wd of par.split(/ +/)){ const t=line?line+" "+wd:wd; if(tw(t,size,bold)<=w){ line=t; continue; } if(line) out.push(line);
      while(wd.length>1&&tw(wd,size,bold)>w){ let i=wd.length-1; while(i>1&&tw(wd.slice(0,i),size,bold)>w) i--; const sl=Math.max(wd.lastIndexOf("/",i-1),wd.lastIndexOf("-",i-1)); if(sl>0) i=sl+1; out.push(wd.slice(0,i)); wd=wd.slice(i); } line=wd; } out.push(line); }); return out; }
  const rgb=h=>{ const v=parseInt(h.slice(1),16); return [(v>>16)/255,((v>>8)&255)/255,(v&255)/255].map(x=>x.toFixed(3)).join(" "); };
  const f=v=>(+v).toFixed(2);
  function b64u8(b){ const s=atob(b), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
  function jpg(url){ const u=b64u8(url.slice(url.indexOf(",")+1)); let i=2;
    while(i+9<u.length){ if(u[i]!==0xFF){ i++; continue; } const m=u[i+1]; if(m===0xD8||m===0x01||(m>=0xD0&&m<=0xD7)){ i+=2; continue; }
      const len=(u[i+2]<<8)|u[i+3]; if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC) return {u,h:(u[i+5]<<8)|u[i+6],w:(u[i+7]<<8)|u[i+8],k:u[i+9]}; i+=2+len; }
    return null; }
  const enc=s=>{ const u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i)&255; return u; };
  async function deflate(s){ const u=enc(s); if(typeof CompressionStream==="undefined") return {u,f:""};
    const st=new Blob([u]).stream().pipeThrough(new CompressionStream("deflate")); return {u:new Uint8Array(await new Response(st).arrayBuffer()),f:"/Filter /FlateDecode "}; }
  class Doc{
    constructor(){ this.W=841.89; this.H=595.28; this.pages=[]; this.imgs=[]; this.map=new Map(); }
    page(){ this.p={ops:[]}; this.pages.push(this.p); return this.p; }
    o(s){ this.p.ops.push(s); }
    rect(x,y,w,h,fill,stroke,lw){ if(fill) this.o(`${rgb(fill)} rg ${f(x)} ${f(this.H-y-h)} ${f(w)} ${f(h)} re f`); if(stroke) this.o(`${f(lw||0.5)} w ${rgb(stroke)} RG ${f(x)} ${f(this.H-y-h)} ${f(w)} ${f(h)} re S`); }
    line(x1,y1,x2,y2,col,lw){ this.o(`${f(lw||0.5)} w ${rgb(col||"#000000")} RG ${f(x1)} ${f(this.H-y1)} m ${f(x2)} ${f(this.H-y2)} l S`); }
    circle(cx,cy,r,fill,stroke){ const k=0.5523*r, y=this.H-cy; const p=`${f(cx+r)} ${f(y)} m ${f(cx+r)} ${f(y+k)} ${f(cx+k)} ${f(y+r)} ${f(cx)} ${f(y+r)} c ${f(cx-k)} ${f(y+r)} ${f(cx-r)} ${f(y+k)} ${f(cx-r)} ${f(y)} c ${f(cx-r)} ${f(y-k)} ${f(cx-k)} ${f(y-r)} ${f(cx)} ${f(y-r)} c ${f(cx+k)} ${f(y-r)} ${f(cx+r)} ${f(y-k)} ${f(cx+r)} ${f(y)} c`;
      this.o(`${rgb(fill)} rg ${stroke?"0.8 w "+rgb(stroke)+" RG ":""}${p} ${stroke?"B":"f"}`); }
    text(x,y,s,size,o={}){ const t=win(s); if(!t) return; let xx=x; if(o.align==="r") xx=x-tw(s,size,o.bold); else if(o.align==="c") xx=x-tw(s,size,o.bold)/2;
      this.o(`BT /${o.bold?"F2":"F1"} ${f(size)} Tf ${rgb(o.color||"#000000")} rg ${f(xx)} ${f(this.H-y)} Td ${lit(s)} Tj ET`); }
    img(url,x,y,w,h,mode){ let im=this.map.get(url); if(im===undefined){ const j=url&&url.startsWith("data:image/jpeg")?jpg(url):null; im=j&&j.k===3?this.imgs.push(j)-1:null; this.map.set(url,im); } if(im===null) return false;
      const I=this.imgs[im]; let sw=w, sh=h, dx=x, dy=y;
      if(mode==="cover"){ const s=Math.max(w/I.w,h/I.h); sw=I.w*s; sh=I.h*s; dx=x+(w-sw)/2; dy=y+(h-sh)/2; }
      else { const s=Math.min(w/I.w,h/I.h); sw=I.w*s; sh=I.h*s; dx=x+(w-sw)/2; dy=mode==="unten"?y+h-sh:y+(h-sh)/2; }
      this.o(`q ${f(x)} ${f(this.H-y-h)} ${f(w)} ${f(h)} re W n ${f(sw)} 0 0 ${f(sh)} ${f(dx)} ${f(this.H-dy-sh)} cm /Im${im} Do Q`); return {x:dx,y:dy,w:sw,h:sh}; }
    async blob(titel){ const objs=[null,null,enc("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),enc("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")].map(x=>x?[x]:null);
      const add=p=>objs.push(p);
      const ids=this.imgs.map(im=>add([enc(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.u.length} >>\nstream\n`),im.u,enc("\nendstream")]));
      const xo=ids.map((id,i)=>`/Im${i} ${id} 0 R`).join(" "), kids=[];
      for(const p of this.pages){ const c=await deflate(p.ops.join("\n")); const cid=add([enc(`<< ${c.f}/Length ${c.u.length} >>\nstream\n`),c.u,enc("\nendstream")]);
        kids.push(add([enc(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(this.W)} ${f(this.H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${xo} >> >> /Contents ${cid} 0 R >>`)])); }
      objs[0]=[enc("<< /Type /Catalog /Pages 2 0 R >>")]; objs[1]=[enc(`<< /Type /Pages /Kids [${kids.map(k=>k+" 0 R").join(" ")}] /Count ${kids.length} >>`)];
      const info=add([enc(`<< /Title ${lit(titel||"")} /Creator (IGF Abnahme-App ${win(APPVER)}) /Producer (IGF Abnahme-App) >>`)]);
      const out=[enc("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n")]; let off=out[0].length; const xr=[];
      objs.forEach((parts,i)=>{ xr.push(off); const h=enc(`${i+1} 0 obj\n`), t=enc("\nendobj\n"); out.push(h,...parts,t); off+=h.length+parts.reduce((a,b)=>a+b.length,0)+t.length; });
      out.push(enc(`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+xr.map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size ${objs.length+1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${off}\n%%EOF\n`));
      return new Blob(out,{type:"application/pdf"}); }
  }
  return {Doc,tw,wrap,win};
})();

/* Layout des Mängelprotokolls als PDF (gleicher Aufbau wie buildMP, je Wohnung/Bereich bzw. Checkliste) */
async function mpPdf(o){
  const mm=v=>v*72/25.4, D=new MPW.Doc(), W=D.W, H=D.H, M=mm(10), CW=W-2*M, UNT=H-M-mm(3);
  const P=CFG.projekt, B=CFG.bericht||{}, heute=todayDE(), fo=o.fo, nurO=o.pos==="o", sv=CFG.gutachten.sv;
  const DK="#283746", GR="#cfd6dd", FARBE={ok:"#e2efda",fm:"#fff2cc",of:null}, PIN={ok:"#2e7d4f",fm:"#d4a017",of:"#c0392b"};
  const titel=k=>{ const m=mpMieter(k); return `${NAME(k)}${m?" – "+m:""} · ${SUB(k)}`; };
  const vmPdf=(k,neu)=>{ const L=vmListe(k,true); if(!L.length) return; if(UNT-y<mm(32)) neu(); y+=mm(4); D.text(M,y+9,`Vermerke zu Terminen und Zutritt (${L.length})`,10,{bold:true}); y+=mm(5);
    tabelle([{t:"Datum",w:28},{t:"Art",w:50},{t:"betrifft",w:22},{t:"Vermerk",w:120},{t:"Frist",w:20},{t:"vermerkt von",w:37}],L.map(v=>({bg:VMROT.includes(v.art)?"#fdecea":null,cells:[[{s:vmZeit(v.an)}],[{s:VMART[v.art]||v.art||"",bold:true}],[{s:vmBetr(v)}],[{s:v.text||""}],[{s:v.frist?vmDat(v.frist):""}],[{s:v.von||""}]]})),neu); };
  const bemPdf=(k,neu)=>{ const w=S.we[k], L=[...(w.ohne?[["Ohne Befund.",true]]:[]),...(w.bem?[["Bemerkungen: "+w.bem,false]]:[])]; if(!L.length) return; y+=mm(3);
    for(const [s,b] of L) for(const l of MPW.wrap(s,CW,9,b)){ if(y+9*LH>UNT) neu(); y+=9*LH; D.text(M,y,l,9,{bold:b}); } };
  const absatz=(s,size,neu,bold)=>{ if(!s) return; y+=mm(3); for(const l of MPW.wrap(s,CW,size,bold)){ if(y+size*LH>UNT) neu(); y+=size*LH; D.text(M,y,l,size,{bold}); } };
  const anhPdf=async(k,its)=>{ const L=mpAnhL(k,its); if(!L.length) return; const B=await mpBilder(L.map(x=>x[0]),1400,0.7), t=titel(k)+" – Fotoanhang", g=mm(5), bw=(CW-g)/2, bh=mm(72);
    kopf(t); let c=0; for(let n=0;n<L.length;n++){ if(c===2){ c=0; y+=bh+mm(10); } if(c===0&&y+bh+mm(8)>UNT) kopf(t); const x=M+c*(bw+g), r=D.img(B[n],x,y,bw,bh,"fit"); if(r) D.rect(r.x,r.y,r.w,r.h,null,"#bbbbbb",0.4);
      MPW.wrap(L[n][1],bw,7.5).slice(0,2).forEach((s,j)=>D.text(x,y+bh+mm(3.5)+j*9,s,7.5,{color:"#444444"})); c++; } };
  const gw=o.gw||"", gwT=gw?mpGwName(gw):"", sel=i=>(!nurO||!i.done)&&mpQ(o,i)&&(!gw||mpGwSel(i,gw)), kt=k=>titel(k)+(gw?" · "+gwT:"");
  const hin=(CFG.gewerkeliste&&CFG.gewerkeliste.hinweis)||"Erledigung bitte je Position mit Bereich und Pos.-Nr. sowie Foto an die Bauleitung melden. Als erledigt gilt eine Position erst nach Kontrolle durch die Bauleitung vor Ort.";
  let y=0;
  const kopf=t=>{ D.page(); D.rect(M,M,CW,mm(7.5),DK); const a=`${P.nr} ${P.kurz} · Abnahme ${S.datum} · Stand ${heute} · App ${APPVER}`, b=" · entwickelt von §ENTW§";
    const wb=MPW.tw(b,6), wa=MPW.tw(a,7.5), xr=M+CW-mm(2.5); D.text(xr-wb,M+mm(4.9),b,6,{color:"#c9d1d9"}); D.text(xr-wb-wa,M+mm(4.9),a,7.5,{color:"#ffffff"});
    const lw=CW-mm(6)-wa-wb-mm(4); let tt=t; while(tt.length>8&&MPW.tw(tt,9,true)>lw) tt=tt.slice(0,-2); if(tt!==t) tt=tt.slice(0,-1)+"…";
    D.text(M+mm(2.5),M+mm(5),tt,9,{bold:true,color:"#ffffff"}); y=M+mm(7.5)+mm(3); };
  // Zelleninhalte: Blöcke {s,size,bold,color} untereinander, oder {badge}, {tag}, {imgs}
  const PAD=mm(1.3), LH=1.22;
  function zelle(c,w){ // -> Höhe
    if(!c) return 0; if(c.badge) return mm(5); if(c.tag) return 2*7*LH+mm(1.2);
    if(c.imgs){ const tW=mm(25), tH=mm(18.8), g=mm(1), n=Math.max(1,Math.floor((w+g)/(tW+g))); const L=Math.ceil(c.imgs.length/n); return (L?L*(tH+g):0)+(c.more?8*LH:0)+(!c.imgs.length&&!c.more?8:0); }
    let h=0; for(const b of c){ const s=b.size||8; b._l=MPW.wrap(b.s,w,s,b.bold); h+=b._l.length*s*LH; } return h; }
  function zeichne(c,x,yy,w,al){
    if(!c) return; if(c.badge){ D.circle(x+mm(2.5),yy+mm(2.5),mm(2.5),PIN[c.cls]); D.text(x+mm(2.5),yy+mm(2.5)+2.6,String(c.badge),7,{bold:true,color:"#ffffff",align:"c"}); return; }
    if(c.tag){ const tw=Math.max(MPW.tw(c.tag[0],6),MPW.tw(c.tag[1],8,true))+mm(3); D.rect(x,yy,tw,2*7*LH+mm(1.2),c.col); D.text(x+mm(1.5),yy+mm(0.6)+6,c.tag[0],6,{color:"#ffffff"}); D.text(x+mm(1.5),yy+mm(0.6)+6+8.6,c.tag[1],8,{bold:true,color:"#ffffff"}); return; }
    if(c.imgs){ const tW=mm(25), tH=mm(18.8), g=mm(1), n=Math.max(1,Math.floor((w+g)/(tW+g))); c.imgs.forEach((u,i)=>{ const xx=x+(i%n)*(tW+g), yi=yy+Math.floor(i/n)*(tH+g); if(D.img(u,xx,yi,tW,tH,"cover")) D.rect(xx,yi,tW,tH,null,"#bbbbbb",0.4); });
      const L=Math.ceil(c.imgs.length/n); if(c.more) D.text(x,yy+L*(tH+g)+7,c.more,7,{color:"#777777"}); else if(!c.imgs.length) D.text(x,yy+7,"–",8,{color:"#777777"}); return; }
    let yl=yy; for(const b of c){ const s=b.size||8; for(const l of b._l){ yl+=s*LH; D.text(al==="r"?x+w:x,yl-s*0.25,l,s,{bold:b.bold,color:b.color,align:al}); } } }
  function tabelle(cols,rows,neueSeite,maxH){ const sum=cols.reduce((a,c)=>a+c.w,0), sc=CW/sum; cols.forEach(c=>c.W=c.w*sc);
    const kopfZ=()=>{ let x=M; const hh=7.5*LH+2*PAD; D.rect(M,y,CW,hh,"#e8ecf0"); cols.forEach(c=>{ D.rect(x,y,c.W,hh,null,GR); D.text(c.al==="r"?x+c.W-PAD:x+PAD,y+PAD+7.5,c.t,7.5,{bold:true,align:c.al}); x+=c.W; }); y+=hh; };
    kopfZ(); let erst=y<M+mm(32);
    for(const r of rows){ let hh=0; r.cells.forEach((c,i)=>{ hh=Math.max(hh,zelle(c,cols[i].W-2*PAD)); }); hh+=2*PAD;
      if(y+hh>UNT&&!erst){ neueSeite(); kopfZ(); } erst=false;
      if(y+hh>UNT&&maxH){ /* zu hoch für eine Seite: Bilder kürzen */ r.cells.forEach(c=>{ if(c&&c.imgs){ const n=c.imgs.length; while(c.imgs.length>1&&y+2*PAD+zelle(c,cols[r.cells.indexOf(c)].W-2*PAD)>UNT) c.imgs.pop(); if(c.imgs.length<n) c.more=`+${n-c.imgs.length+(+String(c.more||"").replace(/\D/g,"")||0)} weitere`; } }); hh=0; r.cells.forEach((c,i)=>{ hh=Math.max(hh,zelle(c,cols[i].W-2*PAD)); }); hh+=2*PAD; }
      let x=M; if(r.bg) D.rect(M,y,CW,hh,r.bg); r.cells.forEach((c,i)=>{ D.rect(x,y,cols[i].W,hh,null,GR); zeichne(c,x+PAD,y+PAD,cols[i].W-2*PAD,cols[i].al); x+=cols[i].W; }); y+=hh; } }
  const T={n:0,ok:0,fm:0,of:0}, sumR=[]; let clN=0, clOf=0;
  // ---- Deckblatt
  const ber=o.ber.filter(k=>S.we[k].items.some(sel)||(!gw&&mpHatBem(k))); if((gw||(o.qu&&!o.cl))&&!ber.length) return null;
  ber.forEach(k=>{ T.n+=S.we[k].items.filter(sel).length; });
  const clRows=[]; if(o.cl) for(const c of CHECK){ const x=S.cl.items[c.nr]||{}, st=x.st||"", erl=st==="erledigt"||st==="akzeptiert"; if(nurO&&erl) continue; clN++; if(!erl) clOf++; clRows.push([c,x,st,erl]); }
  D.page(); { const x0=M+mm(16), w0=CW-mm(40); let yy=M+mm(14); const top=yy;
    const zeile=(s,size,bold,col,nach)=>{ for(const l of MPW.wrap(s,w0,size,bold)){ yy+=size*1.18; D.text(x0,yy,l,size,{bold,color:col}); } yy+=nach||0; };
    zeile(`Projekt ${P.nr} · ${P.adresse}, ${P.ort}`,17,true,DK,mm(1)); if(B.objekt) zeile(B.objekt,14,true,DK,mm(5)); else yy+=mm(4);
    zeile(o.ti,28,true,DK,mm(1)); zeile(gw?"Gewerk: "+gwT:ber.length===1&&!clN?titel(ber[0]):!ber.length&&clN?clTitle():(B.umfangTitel||CFG.bereichText.lang),14,false,"#222222");
    D.rect(M+mm(8),top,mm(2),yy-top+mm(2),DK); y=yy+mm(8);
    const rows=gw?[["Datum",heute,true],["Gewerk",gwT,true],["Umfang",`${T.n} ${nurO?"offene bzw. freigemeldete ":""}Positionen in ${ber.length} ${ber.length===1?"Bereich":"Bereichen"} (Abnahme vom ${S.datum})`],
      ["Aufbau","Übersicht der Wohnungen und Bereiche, danach je Bereich Grundriss mit den Pins dieses Gewerks und Liste der Positionen mit Vorschaubildern (vorher / nachher). Die Pin-Nummer im Plan entspricht der Nr. in der Liste. Spalte „erledigt am“ zum Ausfüllen."],
      ["Hinweis",hin],["Farben","Grün hinterlegt = erledigt. Gelb hinterlegt = freigemeldet, Abnahme durch die Bauleitung noch offen. Ohne Hinterlegung = offen."]]:
      [["Datum",heute,true],["Abnahme",`${S.datum}${S.tln?" · Teilnehmer: "+S.tln:""}`],...(B.beteiligte||[]).filter(Array.isArray).map(x=>[x[0],x[1]]),
      ["Umfang",`${T.n} Positionen${ber.length>1?` in ${ber.length} Bereichen`:ber.length?" in "+NAME(ber[0]):""}${nurO?" (nur offene und freigemeldete)":""}${herkSum(ber.flatMap(k=>S.we[k].items.filter(sel)))}${clN?`${T.n?" und ":""}${clN} Punkte der ${clTitle()}`:""}`],
      ["Aufbau",`${ber.length?"Grundriss mit Pins und Liste der Positionen mit Vorschaubildern (vorher / nachher)":"Liste der Checklistenpunkte mit Fotos (Gutachten / nachher)"}${fo<99?`, höchstens ${fo} Foto(s) vorher und nachher – weitere Fotos in der App`:""}.${ber.length?" Die Pin-Nummer im Plan entspricht der Nr. in der Liste.":""}${o.gr?" Am Ende jedes Bereichs ein Fotoanhang mit allen Fotos in großer Darstellung.":""}`],
      ...(S.mieter&&ber.some(k=>mpMieter(k))?[["Mieter",`Laut ${S.mieter.quelle||"Mieterliste"}, Stand ${S.mieter.stand||"?"}.`]]:[]),
      ["Farben","Grün hinterlegt = erledigt. Gelb hinterlegt = freigemeldet, Abnahme noch offen (bei der Checkliste: Restarbeit). Ohne Hinterlegung = offen."]];
    const xl=M+mm(8), wl=mm(50), wv=CW-mm(68)-wl;
    for(const [l,v,b] of rows){ const L=MPW.wrap(v,wv-mm(4),9,b), hh=L.length*9*LH+mm(3.2); D.text(xl+mm(2),y+mm(1.6)+9,l,9,{color:"#555555"}); L.forEach((t,i)=>D.text(xl+wl+mm(2),y+mm(1.6)+9+i*9*LH,t,9,{bold:b})); y+=hh; D.line(xl,y,xl+wl+wv,y,"#dddddd",0.6); }
    if(B.fusszeile) D.text(xl,y+mm(8),B.fusszeile,9,{color:"#666666"}); }
  // ---- Übersicht (Gewerk)
  if(gw&&ber.length>1){ kopf(`Übersicht – Gewerk ${gwT}`); const zr=a=>a.map((v,i)=>i>3?[{s:String(v)}]:[{s:v}]);
    const R=ber.map(k=>{ const its=S.we[k].items.filter(sel), ok=its.filter(i=>i.done).length; return {cells:zr([NAME(k),mpMieter(k),INFO[k]?INFO[k][0]:"",bzLabel(k),its.length,its.length-ok])}; });
    tabelle([{t:"Bereich",w:80},{t:"Mieter",w:70},{t:"Geschoss",w:35},{t:"Bezug",w:30},{t:"Positionen",w:30,al:"r"},{t:"davon offen",w:30,al:"r"}],R,()=>kopf(`Übersicht – Gewerk ${gwT}`)); }
  // ---- Bereiche
  for(const k of ber){ const its=S.we[k].items.filter(sel), n=its.length, ok=its.filter(i=>i.done).length, fm=its.filter(i=>!i.done&&i.fm).length, of=n-ok-fm;
    T.ok+=ok; T.fm+=fm; T.of+=of; sumR.push([NAME(k),mpMieter(k),INFO[k]?INFO[k][0]:"",n,ok,fm,of]);
    if(!n){ kopf(titel(k)); bemPdf(k,()=>kopf(titel(k))); vmPdf(k,()=>kopf(titel(k))); continue; }
    const pinPlan=async(top,maxH)=>{ const pl=await small(PLANS[k].src,1500,0.6), r=D.img(pl,M,top,CW,maxH,"fit"); if(!r) return top;
      (ROOMS[k]||[]).forEach(q=>{ const t=rp(k)+q.n, w=MPW.tw(t,6,true)+4, h=9, px=r.x+q.x*r.w, py=r.y+q.y*r.h; D.rect(px-w/2,py-1.5*h,w,h,q.a?"#6b4fa0":"#1f5fa8"); D.text(px,py-1.5*h+6.6,t,6,{bold:true,color:"#ffffff",align:"c"}); });
      its.filter(i=>typeof i.x==="number"&&!isOL(i)).forEach(i=>{ const px=r.x+i.x*r.w, py=r.y+i.y*r.h, rr=6; D.circle(px,py-rr,rr,PIN[mpSt(i)],"#ffffff"); D.text(px,py-rr+2.5,String(i.no),i.no>99?5.5:7,{bold:true,color:"#ffffff",align:"c"}); });
      { const m=its.filter(isOL); if(m.length){ const q=olXY(k), t=`Liste (${m.length})`, w=MPW.tw(t,7,true)+8, h=11, px=r.x+q.x*r.w, py=r.y+q.y*r.h, st=m.some(i=>!i.done&&!i.fm)?"of":m.some(i=>!i.done)?"fm":"ok"; D.rect(px-w/2,py-h-2,w,h,PIN[st]); D.text(px,py-h-2+7.8,t,7,{bold:true,color:"#ffffff",align:"c"}); } }
      return r.y+r.h; };
    const zeilen=async()=>{ const rows=[]; for(const i of its){ const v=i.photos||[], na=i.photosNach||[], vb=await mpBilder(v.slice(0,fo),420,0.5), nb=await mpBilder(na.slice(0,fo),420,0.5), cls=mpSt(i);
      const st=i.done?[{s:"erledigt",bold:true},...(i.erlDat?[{s:"am "+i.erlDat}]:[])]:i.fm?[{s:"freigemeldet",bold:true},...(i.fm.dat?[{s:i.fm.dat}]:[]),...(i.fm.von?[{s:i.fm.von,size:7}]:[]),{s:"Abnahme offen",size:7}]:[{s:"offen",bold:true},...(isOver(i)?[{s:"überfällig",bold:true,color:"#c0392b"}]:[])];
      if(i.zt) st.push({s:"kein Zutritt: "+i.zt,size:7}); if(i.tm) st.push({s:"Termin: "+i.tm,size:7});
      const mo=(L,b)=>L.length>b.length?(b.length?`+${L.length-b.length} weitere`:`${L.length} Foto(s)`):"";
      rows.push({bg:FARBE[cls],cells:[{badge:i.no,cls},[{s:roomLabel(i,k)},...(HATL()?[{s:herkTxt(i),size:7,color:"#556"}]:[])],[{s:i.text||""},...(bemK(i.id,i.erlBem)?[{s:"Beseitigung: "+bemK(i.id,i.erlBem),size:7.5,color:"#2e6b30"}]:[])],[{s:i.gewerk||"–"}],[{s:i.bis||""}],st,{imgs:vb,more:mo(v,vb)},{imgs:nb,more:mo(na,nb)},...(gw?[null]:[])]}); } return rows; };
    if(gw){ kopf(kt(k)); D.text(M,y+8,`${n} Position${n===1?"":"en"} · offen ${of}${fm?" · freigemeldet "+fm:""} · erledigt ${ok}${bzLabel(k)?" · "+bzLabel(k):""} · Pin rot = offen, gelb = freigemeldet, grün = erledigt${its.some(isOL)?" · Pin „Liste“ = Positionen ohne Ort":""}`,8,{color:"#444444"}); y+=mm(4.5);
      y=await pinPlan(y,mm(78))+mm(3); if(UNT-y<mm(35)) kopf(kt(k));
      tabelle([{t:"Nr.",w:9},{t:"Raum",w:23},{t:"Mangel / Restarbeit",w:56},{t:"Gewerk",w:22},{t:"bis",w:18},{t:"Status",w:22},{t:"Fotos vorher",w:54},{t:"Fotos nachher",w:54},{t:"erledigt am",w:20}],await zeilen(),()=>kopf(kt(k)),true); vmPdf(k,()=>kopf(kt(k))); continue; }
    kopf(titel(k)); const bw=(CW-3*mm(4))/4, bh=mm(13);
    [["POSITIONEN GESAMT",n,DK],["OFFEN",of,"#c0392b"],["FREIGEMELDET, ABNAHME OFFEN",fm,"#9a7400"],["ERLEDIGT",ok,"#2e7d4f"]].forEach(([l,v,c],i)=>{ const x=M+i*(bw+mm(4)); D.rect(x,y,bw,bh,"#f4f6f8",GR); D.rect(x,y,2.2,bh,i===2?"#d4a017":c); D.text(x+mm(3),y+mm(4.3),l,6.5,{color:"#555555"}); D.text(x+mm(3),y+mm(11.3),String(v),18,{bold:true,color:c}); });
    y+=bh+mm(4); D.text(M,y,`Pin-Nummer im Plan = Nr. in der Liste · rot = offen, gelb = freigemeldet, grün = erledigt${its.some(isOL)?" · Pin „Liste“ = Positionen ohne Ort (bisher geführte Liste)":""}${nurO?" · nur offene und freigemeldete Positionen":""}`,6.5,{color:"#666666"}); y+=mm(2);
    await pinPlan(y,UNT-y);
    kopf(titel(k)); D.text(M,y+9,`Positionen (${n})`,10,{bold:true}); y+=mm(5);
    tabelle([{t:"Nr.",w:9},{t:"Raum",w:27},{t:"Mangel / Restarbeit",w:64},{t:"Gewerk",w:24},{t:"bis",w:20},{t:"Status",w:25},{t:"Fotos vorher",w:55},{t:"Fotos nachher",w:55}],await zeilen(),()=>kopf(titel(k)),true); bemPdf(k,()=>kopf(titel(k))); vmPdf(k,()=>kopf(titel(k))); if(o.gr) await anhPdf(k,its); }
  // ---- Checkliste
  if(clRows.length){ kopf(clTitle()); const rows=[];
    for(const [c,x,st,erl] of clRows){ const cls=erl?"ok":(st==="Restarbeit"||x.fm?"fm":"of"), vb=await mpBilder((c.bilder||[]).slice(0,fo).map(b=>GUT[b]),420,0.5), ph=x.photos||[], nb=await mpBilder(ph.slice(0,fo),420,0.5);
      rows.push({bg:FARBE[cls],cells:[{tag:["Gutachten "+sv,"Pos. "+c.nr],col:{ok:"#2e7d4f",fm:"#b8860b",of:"#1f5fa8"}[cls]},[{s:c.ti,bold:true},...(c.z?[{s:"Ziff. "+c.z,size:7,color:"#777777"}]:[]),...(c.stand?[{s:"Stand IGF: "+c.stand,size:7,color:"#777777"}]:[])],
        {imgs:vb,more:""},{imgs:nb,more:ph.length>nb.length?`+${ph.length-nb.length} weitere`:""},[{s:st?clStLabel(st):"offen",bold:true},...(x.fm?[{s:"freigemeldet "+(x.fm.dat||""),size:7}]:[]),...(x.bis?[{s:"bis "+x.bis}]:[]),...(bemK("cl:"+c.nr,x.bem)?[{s:bemK("cl:"+c.nr,x.bem)}]:[])]]}); }
    tabelle([{t:"Pos.",w:30},{t:"Punkt",w:62},{t:"Foto vorher (Gutachten)",w:55},{t:"Foto nachher",w:55},{t:"Ergebnis / Bemerkung",w:75}],rows,()=>kopf(clTitle()),true); absatz(mpClOhne(),8.5,()=>kopf(clTitle())); absatz(S.cl.bem?"Weitere Feststellungen: "+S.cl.bem:"",8.5,()=>kopf(clTitle())); }
  // ---- Abschluss
  if(gw){ const at=`Rückmeldung – Gewerk ${gwT}`; kopf(at); D.text(M,y+9,`Stand der Liste: ${heute} · Abnahme vom ${S.datum}`,9); y+=mm(6);
    const zr=a=>a.map((v,i)=>i>2?[{s:String(v)}]:[{s:v}]), R=sumR.map(a=>({cells:zr(a)})); if(sumR.length>1) R.push({cells:zr(["Summe","","",T.n,T.ok,T.fm,T.of]).map(c=>(c[0].bold=true,c))});
    tabelle([{t:"Bereich",w:78},{t:"Mieter",w:62},{t:"Geschoss",w:32},{t:"Positionen",w:26,al:"r"},{t:"erledigt",w:26,al:"r"},{t:"freigemeldet",w:26,al:"r"},{t:"offen",w:26,al:"r"}],R,()=>kopf(at));
    y+=mm(4); for(const l of MPW.wrap(hin,CW,9)){ y+=9*LH; D.text(M,y,l,9); }
    if(y+mm(36)>UNT) kopf(at); y+=mm(12); const sw=(CW-mm(20))/2;
    [`Auftragnehmer – Gewerk ${gwT} (erledigt; Datum, Unterschrift)`,"Bauleitung IGF (geprüft; Datum, Unterschrift)"].forEach((l,i)=>{ const x=M+i*(sw+mm(20)); D.line(x,y+mm(21),x+sw,y+mm(21),"#000000",0.7); D.text(x,y+mm(21)+9,l,8.5); });
  } else {
  kopf(o.ti+" – Abschluss"); D.text(M,y+9,`Stand des Protokolls: ${heute} · Abnahme am ${S.datum}`,9); y+=mm(6);
  const zr=a=>a.map((v,i)=>i>2?[{s:String(v)}]:[{s:v}]);
  const rowsA=sumR.map(a=>({cells:zr(a)})); if(sumR.length>1) rowsA.push({cells:zr(["Summe","","",T.n,T.ok,T.fm,T.of]).map(c=>(c[0].bold=true,c))}); if(clN) rowsA.push({cells:zr([clTitle(),"","",clN,clN-clOf,"",clOf])});
  tabelle([{t:"Bereich",w:78},{t:"Mieter",w:62},{t:"Geschoss",w:32},{t:"Positionen",w:26,al:"r"},{t:"erledigt",w:26,al:"r"},{t:"freigemeldet",w:26,al:"r"},{t:"offen",w:26,al:"r"}],rowsA,()=>kopf(o.ti+" – Abschluss"));
  y+=mm(4); for(const l of MPW.wrap(absText(),CW,9)){ y+=9*LH; D.text(M,y,l,9); }
  if(y+mm(36)>UNT) kopf(o.ti+" – Abschluss"); y+=mm(12); const sw=(CW-3*mm(8))/4;
  for(let i=0;i<SIGS.length&&i<4;i++){ const x=M+i*(sw+mm(8)); if(S.sig&&S.sig[i]){ const u=await small(S.sig[i],600,0.8); D.img(u,x,y,sw,mm(20),"unten"); } D.line(x,y+mm(21),x+sw,y+mm(21),"#000000",0.7); MPW.wrap(SIGS[i],sw,8.5).forEach((t,j)=>D.text(x,y+mm(21)+9+j*10,t,8.5)); } }
  // ---- Fußzeilen
  D.pages.forEach((p,i)=>{ D.p=p; if(B.fusszeile) D.text(M,H-mm(5),B.fusszeile,6.5,{color:"#555555"}); D.text(M+CW,H-mm(5),`Seite ${i+1} von ${D.pages.length}`,6.5,{color:"#555555",align:"r"}); });
  return D.blob(`${o.ti} ${gw?"Gewerk "+gwT:ber.length===1?NAME(ber[0]):clN?clTitle():""}`);
}
async function mpZip(jobs,zipName){ const files=[], d=todayDE().split("."), dat=d[2].slice(2)+d[1]+d[0];
  const sauber=s=>String(s).replace(/[\\/:*?"<>|]/g,"-").replace(/\s+/g,"_");
  const laden=(blob,name)=>{ const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),60000); };
  for(let n=0;n<jobs.length;n++){ const j=jobs[n], was=j.gw?mpGwName(j.gw):j.ber.length?TABN(j.ber[0]):"Checkliste"; toast(`PDF ${n+1} von ${jobs.length}: ${was} …`);
    const b=await mpPdf(j); if(!b) continue; files.push({name:sauber(`${CFG.projekt.nr}_${j.ti}_${String(files.length+1).padStart(2,"0")}_${was}_${dat}.pdf`),blob:b}); }
  if(!files.length){ toast("Keine Positionen für diese Auswahl"); return null; }
  if(files.length===1){ laden(files[0].blob,files[0].name.replace(/_01_/,"_")); toast(`PDF gespeichert (${(files[0].blob.size/1048576).toFixed(1).replace(".",",")} MB)`); return files[0].blob; }
  for(const f of files) f.data=new Uint8Array(await f.blob.arrayBuffer());
  const z=makeZip(files); laden(z,sauber(`${CFG.projekt.nr}_${zipName}_${dat}.zip`));
  toast(`ZIP mit ${files.length} PDFs gespeichert (${(z.size/1048576).toFixed(1).replace(".",",")} MB)`); return z; }
$("#bMp").onclick=()=>mpDlg();

/* ---------- Abarbeitungsliste ---------- */
function showAL(){ view="al"; $("#mainView").hidden=true; $("#ovView").hidden=true; $("#absView").hidden=true; $("#clView").hidden=true; $("#vgView").hidden=true; $("#alView").hidden=false; renderAL(); tabs(); }
function alFilter(){ const A=allItems(), st=$("#aSt").value, gw=$("#aGw").value, be=$("#aBe").value;
  const L=A.filter(o=>(!be||o.k===be||(be[0]==="#"&&bzCls(o.k)===be[1]))&&gwMatch(o.it,gw)&&(st===""||(st==="o"&&!o.it.done)||(st==="d"&&o.it.done)||(st==="v"&&isOver(o.it))));
  if(BZ) L.sort((a,b)=>bzSort(a.k).localeCompare(bzSort(b.k))||WES.indexOf(a.k)-WES.indexOf(b.k)); return L; }
/* V2.8: Gewerkeliste als PDF – je Gewerk eigene Seite(n), Grundriss mit Pins, alle Fotos vorher/nachher */
async function gwPdf(){ const L=alFilter(); if(!L.length){ toast("Keine Positionen für diesen Filter"); return; } toast("PDF wird vorbereitet …");
  const gw=$("#aGw").value, stT=$("#aSt").selectedOptions[0].text, beT=$("#aBe").selectedOptions[0].text;
  const groups=gw?[[gw,L]]:GWF.map(g=>[g,L.filter(o=>gwMatch(o.it,g))]).filter(x=>x[1].length);
  if(!gw){ const rest=L.filter(o=>!GWF.some(g=>gwMatch(o.it,g))); if(rest.length) groups.push(["ohne / sonstiges Gewerk",rest]); }
  const hin=(CFG.gewerkeliste&&CFG.gewerkeliste.hinweis)||"Erledigung bitte je Position mit Bereich und Pos.-Nr. sowie Foto an die Bauleitung melden. Als erledigt gilt eine Position erst nach Kontrolle durch die Bauleitung vor Ort.";
  let h="";
  for(const [g,G] of groups){ const ks=[...new Set(G.map(o=>o.k))];
    h+=`<div class="rp gwl-p"><div class="rph"><b>Mängelliste Gewerk: ${esc(g)}</b><span>${esc(CFG.projekt.nr+" "+CFG.projekt.kurz)} · Stand ${todayDE()} · App ${APPVER}<small style="font-size:.8em;opacity:.8"> · entwickelt von §ENTW§</small></span></div>
      <p>${G.length} Positionen · Filter: ${esc(stT)}, ${esc(beT)}. ${esc(hin)}</p>`;
    for(const k of ks){ const its=G.filter(o=>o.k===k).map(o=>o.it);
      const planS=await small(PLANS[k].src,1300,0.6);
      const pins=its.filter(i=>!isOL(i)).map(i=>`<div class="pin${i.done?" done":""}" style="left:${i.x*100}%;top:${i.y*100}%">${i.no}</div>`).join("")+olPinHtml(k,its);
      const rms=(ROOMS[k]||[]).map(r=>`<div class="room" style="left:${r.x*100}%;top:${r.y*100}%;${r.a?"background:#6b4fa0":""}">${rp(k)}${r.n}</div>`).join("");
      const rows=its.map(i=>`<tr><td><b>${i.no}</b></td><td>${esc(roomLabel(i,k))}</td><td>${esc(i.text).replace(/\n/g,"<br>")}${bemK(i.id,i.erlBem)?"<br><i>Beseitigung: "+esc(bemK(i.id,i.erlBem))+"</i>":""}</td><td>${esc(i.bis)}</td><td>${i.done?"erledigt"+(i.erlDat?"<br>"+esc(i.erlDat):""):(isOver(i)?"überfällig":"offen")}</td><td>${(i.photos||[]).length}/${(i.photosNach||[]).length}</td><td class="blank">&nbsp;</td><td class="blank">&nbsp;</td></tr>`).join("");
      let figs=""; for(const i of its){ const v=[],n=[]; for(const p of (i.photos||[])) v.push(await small(p,900,0.55)); for(const p of (i.photosNach||[])) n.push(await small(p,900,0.55));
        figs+=v.map((p,j)=>`<figure><img src="${p}"><figcaption><b>Pos. ${i.no}</b> Foto ${j+1}/${v.length} vorher · ${esc(roomLabel(i,k))} · ${esc((i.text||"").slice(0,70))}</figcaption></figure>`).join("")
            +n.map((p,j)=>`<figure class="n"><img src="${p}"><figcaption><b>Pos. ${i.no}</b> nachher ${j+1}/${n.length}${i.erlDat?" ("+esc(i.erlDat)+")":""}</figcaption></figure>`).join(""); }
      h+=`<h4>${esc(NAME(k))} · ${esc(SUB(k))}${bzLabel(k)?" · "+esc(bzLabel(k)):""}</h4>
        <div class="rpplan"><img src="${planS}">${rms}${pins}</div>
        <table class="rt"><colgroup><col style="width:5%"><col style="width:14%"><col style="width:37%"><col style="width:9%"><col style="width:9%"><col style="width:6%"><col style="width:9%"><col style="width:11%"></colgroup><tr><th>Pos.</th><th>Raum</th><th>Mangel / Restarbeit</th><th>Termin</th><th>Status</th><th>Fotos v/n</th><th>erledigt am</th><th>Bemerkung</th></tr>${rows}</table>
        ${figs?`<div class="ph">${figs}</div>`:""}`; }
    h+=`</div>`; }
  $("#report").innerHTML=h; setTimeout(()=>window.print(),400); }
function renderAL(){ const A=allItems(), dn=A.filter(o=>o.it.done).length, ov=A.filter(o=>isOver(o.it)).length;
  const byG=GWF.map(g=>{ const L=A.filter(o=>gwMatch(o.it,g)); return [g,L.length,L.filter(o=>o.it.done).length]; }).filter(x=>x[1]);
  $("#alSum").innerHTML=`<div><b>${dn} von ${A.length} Positionen erledigt</b> (${A.length?Math.round(100*dn/A.length):0} %) · offen ${A.length-dn} · davon überfällig <b style="color:#7b1010">${ov}</b></div><div class="prog"><i style="width:${A.length?100*dn/A.length:0}%"></i></div>
   <div style="font-size:12px;color:var(--mut);margin-bottom:8px">${byG.map(([g,n,d])=>`<span class="tag ${d===n?"grn":""}">${esc(g)}: ${d}/${n}</span>`).join(" ")}</div>`;
  const gw=$("#aGw").value; const L=alFilter();
  $("#aCnt").textContent=`${L.length} Positionen`;
  const tb=$("#alBody"); tb.innerHTML="";
  L.forEach(({k,it})=>{ const tr=document.createElement("tr"); tr.className=it.done?"st-done":(isOver(it)?"st-over":"");
    const bc=bzCls(k);
    tr.innerHTML=`<td>${esc(TABN(k))}</td><td>${bzLabel(k)?`<span class="tag ${bc?"bz"+bc:""}">${esc(bzLabel(k))}</span>`:""}</td><td><b>${it.no}</b></td><td>${esc(roomLabel(it,k))}${herkTag(it)?"<br>"+herkTag(it):""}</td><td>${esc(it.text)}</td><td>${esc(it.gewerk)}</td><td>${esc(it.bis)}</td><td>${it.done?`<span class="tag grn">erledigt ${esc(it.erlDat||"")}</span>`:(isOver(it)?'<span class="tag red">überfällig</span>':'<span class="tag org">offen</span>')}${fmTag(it)}</td><td>${(it.photos||[]).length}/${(it.photosNach||[]).length}</td>`;
    tr.onclick=()=>{ cur=k; selId=it.id; FGW=gw; $("#fGw").value=gw; showMain(); render(); setTimeout(()=>select(it.id),50); }; tb.appendChild(tr); });
  if(!L.length) tb.innerHTML='<tr><td colspan="9" style="text-align:center;color:var(--mut)">Keine Positionen für diesen Filter.</td></tr>'; }
/* ---------- Checkliste Gutachten ---------- */
function showCL(){ view="cl"; $("#vgView").hidden=true; $("#alView").hidden=true; $("#mainView").hidden=true; $("#ovView").hidden=true; $("#absView").hidden=true; $("#clView").hidden=false; renderCL(); tabs(); }
function clObj(nr){ const o=S.cl.items[nr]; Object.defineProperty(o,"_cl",{value:1,enumerable:false,configurable:true}); return o; }
function renderCL(){ const L=$("#clList"); L.innerHTML="";
  CHECK.forEach(c=>{ const o=clObj(c.nr); const d=document.createElement("div"); d.className="clcard"+(o.st?" st-"+o.st:"");
    const vor=c.bilder.length?c.bilder.map(b=>`<img src="${GUT[b]}" alt="Gutachten">`).join("")+`<small>${esc(c.cap)}</small>`:`<small>${c.extra?"Restarbeit, nicht aus dem Gutachten":"kein Foto im Gutachten"}</small>`;
    d.innerHTML=`<div class="cli"><div><h3>${c.nr}. ${esc(c.ti)}</h3><div class="z">${c.z?"Gutachten Ziff. "+esc(c.z):""}${c.termin?"Termin lt. Checkliste: "+esc(c.termin):""}</div>
      ${c.soll.length?`<ul>${c.soll.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}${c.stand?`<div class="stand"><b>Stand IGF 11.11.:</b> ${esc(c.stand)}</div>`:""}</div>
      <div class="vor">${vor}</div>
      <div><div class="stb">${CL_ST.map(([s,l])=>`<button type="button" data-s="${s}" class="${o.st===s?"on":""}">${l}</button>`).join("")}</div>
      <label>erledigt bis<input type="date" data-k="bis" value="${iso(o.bis)}"></label>
      <span class="lab">${CFG.online?"Interne Notiz (nur IGF)":"Bemerkung"}<button type="button" class="mic">Sprechen</button></span><textarea data-k="bem" rows="2">${esc(o.bem)}</textarea>${bkHtml("cl:"+c.nr)}
      <div class="thumbs"></div>
      <div class="row"><button class="btn pri" data-a="cam">Foto nachher aufnehmen</button><button class="btn" data-a="file">Foto aus Datei</button></div></div></div>`;
    d.querySelectorAll(".stb button").forEach(b=>b.onclick=()=>{ const setz=()=>{ o.st=(o.st===b.dataset.s)?"":b.dataset.s; save(); renderCL(); tabs(); };
      if(MODE==="ab") setz(); else zurAbarbeitung(`Checkliste ${c.nr}: Der Status wird nur in der Mängelabarbeitung gesetzt. Dorthin wechseln und „${b.textContent}“ setzen?`,"Wechseln und setzen",()=>{ setz(); showCL(); }); });
    const bi=d.querySelector('[data-k="bis"]'); bi.addEventListener("input",()=>{o.bis=deD(bi.value);save()}); bi.addEventListener("click",()=>{try{bi.showPicker()}catch(e){}});
    const ta=d.querySelector('[data-k="bem"]'); ta.addEventListener("input",()=>{o.bem=ta.value;save()}); ta.addEventListener("focus",()=>{ if($("#autoMic").checked) startMic(ta); });
    const mb=d.querySelector(".mic"); mb.onclick=()=>toggleMic(ta,mb);
    d.querySelector('[data-a="cam"]').onclick=()=>openCam(o);
    d.querySelector('[data-a="file"]').onclick=()=>{ photoTarget=o; PHMODE="vor"; $("#fPhoto").click(); };
    const th=d.querySelector(".thumbs");
    (o.photos||[]).forEach((ph,i)=>{ const w=document.createElement("div"); w.innerHTML=`<img src="${ph}" alt="Foto ${i+1}"><button title="Foto entfernen">×</button>`;
      w.querySelector("img").onclick=()=>{ const win=document.createElement("dialog"); win.innerHTML=`<img src="${ph}" style="max-width:94vw;max-height:88vh;display:block">`; win.onclick=()=>{win.close();win.remove()}; document.body.appendChild(win); win.showModal(); };
      w.querySelector("button").onclick=()=>fotoWeg(o.photos,i,"cl:"+c.nr,()=>renderCL()); th.appendChild(w); });
    L.appendChild(d); });
  $("#clOhne").innerHTML=CL_OHNE.map(r=>`<tr><td style="width:24%"><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td></tr>`).join("");
  const cb=$("#clBem"); cb.value=S.cl.bem||""; }
$("#clBem").addEventListener("input",e=>{S.cl.bem=e.target.value;save()});
$("#clBemMic").onclick=()=>toggleMic($("#clBem"),$("#clBemMic"));

/* ---------- Wohnungsübergabe an Mieter (V2.4) ---------- */
const UEC = Object.assign({vermieter:"",plzOrt:"",ort:"",fusszeile:"",hinweis:"Die Parteien bestätigen die Richtigkeit der Angaben. Später erkennbare Mängel sind dem Vermieter unverzüglich schriftlich mitzuteilen. Jede Partei erhält eine Ausfertigung."}, CFG.uebergabe||{});
const UEW = WES.filter(k=>k[0]!=="A"&&k!=="AUS");
const ZTYP = [["strom","Strom (Haushalt)","kWh"],["wk","Wasser kalt","m³"],["ww","Wasser warm","m³"],["wmz","Wärmemengenzähler (WMZ)","kWh"],["gas","Gas (falls vorhanden)","m³"],["sonst","Sonstiger","" ]];
const SCHL = [["haus","Haustür"],["wtuer","Wohnungstür"],["brief","Briefkasten"],["keller","Keller / Abstellraum"],["garage","Garage / Stellplatz / Fernbed."],["sonst","Sonstige"]];
function ueRooms(k){ const r=(ROOMS[k]||[]).filter(x=>!x.a).map(x=>({n:x.n,name:x.name})); return r.length?r:["Diele / Flur","Wohnzimmer","Schlafzimmer","Küche","Bad / WC","Abstellraum","Terrasse / Balkon"].map((name,i)=>({n:i+1,name})); }
function ueGet(k){ if(!S.ue) S.ue={}; let u=S.ue[k]; if(!u){ u=S.ue[k]={datum:"",von:"",bis:"",lage:`${INFO[k][0]}, Whg. ${+k||k}`,mietbeginn:bzDate(k),m1:"",m2:"",weitere:"",renov:"neubau",rein:"",z:{},zDat:"",zDurch:{},zFotos:{photos:[]},schl:{},rwm:false,kueche:false,kuecheNA:false,raeume:{},bem:"",items:[],abInclude:true,sig:{},ort:UEC.ort||"",abgeschl:"",next:1}; }
  if(!u.zFotos) u.zFotos={photos:[]};
  if(!u.abgeschl) uePrefill(k,u);
  return u; }
/* Mieterliste: liegt nur in den Daten (Sicherung), nicht im Programm */
function uePrefill(k,u){ const L=S.mieter; let n=0; if(!L) { if(!u.mietbeginn&&bzDate(k)) u.mietbeginn=bzDate(k); return 0; }
  const M=(L.mieter||{})[k], mb=(L.mietbeginn||{})[k]||bzDate(k);
  if(Array.isArray(M)){ if(!u.m1&&M[0]){u.m1=M[0];n++} if(!u.m2&&M[1]){u.m2=M[1];n++} }
  if(!u.mietbeginn&&mb){ u.mietbeginn=mb; n++; } return n; }
function ueLoadList(o){ if(!o||o.typ!=="mieterliste"||!o.mieter) throw 0; if(o.projekt&&o.projekt!==CFG.projekt.nr){ toast(`Mieterliste gehört zu Projekt ${o.projekt}, nicht ${CFG.projekt.nr}`); return; }
  S.mieter=o; let w=0; UEW.forEach(k=>{ const u=ueGet(k); if(!u.abgeschl&&uePrefill(k,u)) w++; }); save(); if(view==="we") render(); else tabs();
  toast(`Mieterliste Stand ${o.stand||"?"} geladen – ${w} Wohnungen ergänzt (abgeschlossene unverändert)`); }
function ueAbOpen(k){ return (S.we[k]?S.we[k].items:[]).filter(i=>!i.done); }
function ueRoomSt(u,r){ const st=(u.raeume[r.n]||{}).st||""; if(st) return st; return u.items.some(i=>i.raumNr===r.n)?"m":""; }
function ueAddAt(e){ const u=ueGet(cur); if(u.abgeschl){ toast("Protokoll ist abgeschlossen – zum Ändern erst „wieder öffnen“"); return; }
  const r=e.target.getBoundingClientRect(); const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
  placeWithRoom(x,y,(rm,fix)=>{ const it={id:"u"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),no:u.next++,x,y,raumNr:rm?rm.n:null,raum:rm?rm.name:"",text:"",photos:[]}; if(fix) it.raumFix=true;
    u.items.push(it); save(); render(); select(it.id,true); }); }
function uePins(){ const u=ueGet(cur), plan=$("#plan"); plan.querySelectorAll(".pin").forEach(p=>p.remove());
  u.items.forEach(it=>{ const p=document.createElement("div"); p.className="pin ue"+(it.id===selId?" sel":""); p.dataset.id=it.id; p.style.left=(it.x*100)+"%"; p.style.top=(it.y*100)+"%"; p.textContent="Ü"+it.no; p.onclick=ev=>{ev.stopPropagation(); select(it.id,true)}; plan.appendChild(p); }); }
function ueRender(){ const k=cur, u=ueGet(k), L=u.abgeschl, dis=L?"disabled":"";
  uePins(); $("#ueSt").textContent=L?`abgeschlossen ${u.abgeschl}`:"in Bearbeitung";
  $("#planHint").textContent="Übergabe: Mangelstelle antippen → neuer Übergabe-Mangel (blau Ü). Mängel aus der Abnahme werden hier bewusst nicht gezeigt.";
  const ck=(path,val,lab)=>`<label class="ck"><input type="checkbox" data-p="${path}" ${val?"checked":""} ${dis}>${lab}</label>`;
  const rd=(path,cur0,val,lab)=>`<label class="ck"><input type="radio" name="${path}" data-r="${path}" value="${val}" ${cur0===val?"checked":""} ${dis}>${lab}</label>`;
  const tx=(path,val,ph)=>`<input type="text" data-p="${path}" value="${esc(val)}" placeholder="${esc(ph||"")}" ${dis}>`;
  const rooms=ueRooms(k), noAb=!WES.some(x=>(S.we[x].items||[]).length);
  const f=$("#ueForm");
  f.innerHTML=`<div class="uef">${noAb?`<div class="lock" style="background:#fdecea;border-color:#e8a29b;color:#8a1c12">Achtung: In dieser App sind keine Abnahmedaten geladen. Vor der Übergabe die aktuelle Sicherung laden, sonst entstehen getrennte Datenstände, die später zusammengeführt werden müssen.</div>`:""}${L?`<div class="lock">✓ Übergabe abgeschlossen und unterschrieben (${esc(u.abgeschl)}). Änderungen nur über „wieder öffnen“ – dabei werden die Unterschriften gelöscht.</div>`:""}
  <fieldset ${dis}>
  <section><h3>1 Allgemeine Angaben</h3><div style="font-size:12px;color:var(--mut);margin-bottom:4px">${S.mieter?`Mieter vorbelegt aus ${esc(S.mieter.quelle||"Mieterliste")}, Stand ${esc(S.mieter.stand||"?")}.`:"Keine Mieterliste geladen – Namen eintragen oder oben „Mieterliste laden“."}</div><table>
   <tr><th style="width:26%">Mietobjekt</th><td>${esc(CFG.projekt.adresse)}${UEC.plzOrt?", "+esc(UEC.plzOrt):""}</td></tr>
   <tr><th>Lage / Geschoss / Whg.-Nr.</th><td>${tx("lage",u.lage)}</td></tr>
   <tr><th>Mietbeginn</th><td>${tx("mietbeginn",u.mietbeginn,"TT.MM.JJJJ")}</td></tr>
   <tr><th>Datum / Uhrzeit Übergabe</th><td style="display:flex;gap:6px"><input type="date" data-d="datum" value="${iso(u.datum)}" ${dis}><input type="time" data-p="von" value="${esc(u.von)}" ${dis}><input type="time" data-p="bis" value="${esc(u.bis)}" ${dis}></td></tr>
   <tr><th>Vermieter / Vertreter</th><td>${tx("vermieter",u.vermieter===undefined?UEC.vermieter:u.vermieter)}</td></tr>
   <tr><th>Mieter 1 (Name)</th><td>${tx("m1",u.m1)}</td></tr>
   <tr><th>Mieter 2 (Name)</th><td>${tx("m2",u.m2,"falls vorhanden")}</td></tr>
   <tr><th>Weitere anwesende Personen</th><td>${tx("weitere",u.weitere)}</td></tr>
   <tr><th>Renovierungszustand</th><td>${rd("renov",u.renov,"neubau","Neubau / Erstbezug")}${rd("renov",u.renov,"renoviert","renoviert")}${rd("renov",u.renov,"teil","teilrenoviert")}${rd("renov",u.renov,"un","unrenoviert")}</td></tr>
   <tr><th>Reinigungszustand</th><td>${rd("rein",u.rein,"besenrein","besenrein")}${rd("rein",u.rein,"gereinigt","gereinigt")}${rd("rein",u.rein,"nicht","nicht gereinigt")}</td></tr>
  </table></section>
  <section><h3>2 Zählerstände</h3><table><tr><th style="width:24%">Zählerart</th><th>Zählernummer</th><th>Standort</th><th>Zählerstand</th><th style="width:9%">Einheit</th></tr>
   ${ZTYP.map(([id,lab,ei])=>{ const z=u.z[id]||{}; return `<tr><td>${id==="sonst"?tx("z."+id+".art",z.art,"Sonstiger"):lab}</td><td>${tx("z."+id+".nr",z.nr)}</td><td>${tx("z."+id+".ort",z.ort)}</td><td>${tx("z."+id+".stand",z.stand)}</td><td>${id==="wmz"?`<select data-p="z.wmz.ei" ${dis}><option ${z.ei!=="MWh"?"selected":""}>kWh</option><option ${z.ei==="MWh"?"selected":""}>MWh</option></select>`:(id==="sonst"?tx("z."+id+".ei",z.ei):ei)}</td></tr>`; }).join("")}
  </table><div class="row" style="font-size:13px">Wasserzähler: Nachkommastellen (rote Ziffern) mit angeben.</div>
   <div class="row">Ablesedatum <input type="date" data-d="zDat" value="${iso(u.zDat)}" style="width:auto" ${dis}> abgelesen durch ${ck("zDurch.verm",u.zDurch.verm,"Vermieter")}${ck("zDurch.mieter",u.zDurch.mieter,"Mieter")}${ck("zDurch.foto",u.zDurch.foto||(u.zFotos.photos||[]).length,"Fotos gemacht")}</div>
   <div class="thumbs" data-th="z"></div>${L?"":`<div class="row"><button class="btn pri" type="button" data-a="zcam">Zählerfoto</button><button class="btn" type="button" data-a="zfile">aus Datei</button></div>`}</section>
  <section><h3>3 Schlüssel und Ausstattung</h3><table>${[0,2,4].map(i=>`<tr>${SCHL.slice(i,i+2).map(([id,lab])=>`<th style="width:28%">${lab}</th><td style="width:22%"><input type="number" min="0" data-p="schl.${id}" value="${esc(u.schl[id])}" ${dis}></td>`).join("")}</tr>`).join("")}</table>
   <div class="row"><b>Gesamtzahl ausgehändigter Schlüssel: ${SCHL.reduce((s,[id])=>s+(+u.schl[id]||0),0)}</b></div>
   <div class="row">${ck("rwm",u.rwm,"Rauchwarnmelder vorhanden und funktionsfähig")}</div>
   <div class="row">${ck("kueche",u.kueche,"Einbauküche / Einbaugeräte vorhanden und funktionsfähig")}${ck("kuecheNA",u.kuecheNA,"keine Einbauküche")}</div></section>
  <section><h3>4 Zustand der Räume</h3><div style="font-size:12px;color:var(--mut);margin-bottom:4px">Prüfpunkte je Raum: Boden, Wände/Decke, Fenster/Türen, Heizung, Elektrik, Sanitär/Armaturen. Mängel im Grundriss antippen, dann erscheinen sie unten und der Raum steht auf „Mängel“.</div>
   ${L?"":`<div class="row" style="margin-bottom:6px"><button class="btn" type="button" data-a="allok">Alle Räume ohne Mängel → „in Ordnung“</button></div>`}
   <table><tr><th style="width:30%">Raum</th><th style="width:30%">Zustand</th><th>Bemerkung</th></tr>
   ${rooms.map(r=>{ const st=ueRoomSt(u,r), o=u.raeume[r.n]||{}; return `<tr><td>${rp(k)}${r.n} ${esc(r.name)}</td><td class="rs"><button type="button" data-rs="${r.n}" data-v="ok" class="ok ${st==="ok"?"on":""}" ${dis}>in Ordnung</button> <button type="button" data-rs="${r.n}" data-v="m" class="m ${st==="m"?"on":""}" ${dis}>Mängel</button></td><td><input type="text" data-rb="${r.n}" value="${esc(o.bem)}" ${dis}></td></tr>`; }).join("")}</table></section>
  <section><h3>Mängel bei Übergabe <small style="font-weight:400;color:var(--mut)">(${u.items.length})</small></h3><div id="ueItems"></div>${u.items.length?"":'<div class="empty" style="padding:8px">Keine Mängel erfasst. Mangelstelle links im Grundriss antippen.</div>'}</section>
  <section><h3>5 Bemerkungen / Vereinbarungen</h3><span class="lab"><span></span><button type="button" class="mic" data-mic="bem">Sprechen</button></span><textarea data-p="bem" ${dis}>${esc(u.bem)}</textarea></section>
  </fieldset>
  <section><h3>6 Bestätigung und Unterschriften</h3><p style="margin:2px 0 6px;font-size:13px">${esc(UEC.hinweis)}</p>
   <div class="row">Ort, Datum <input type="text" data-p="ort" value="${esc(u.ort)}" style="width:220px" ${dis}> <span>${esc(u.datum||todayDE())}</span></div>
   <div class="sigs" id="ueSigs"></div>
   <div class="row" style="margin-top:10px">${L?`<button class="btn" type="button" data-a="reopen">wieder öffnen</button>`:`<button class="btn bigok" type="button" data-a="fin">✓ Übergabe abschließen</button>`}<button class="btn pri" type="button" data-a="pdf">Übergabeprotokoll PDF</button></div></section></div>`;
  /* Eingaben */
  const setP=(path,v)=>{ const ks=path.split("."); let o=u; for(let i=0;i<ks.length-1;i++){ o=o[ks[i]]=o[ks[i]]||{}; } o[ks[ks.length-1]]=v; save(); };
  f.querySelectorAll("[data-p]").forEach(el=>{ const ev=el.type==="checkbox"||el.tagName==="SELECT"?"change":"input"; el.addEventListener(ev,()=>{ setP(el.dataset.p, el.type==="checkbox"?el.checked:el.value); if(el.type==="checkbox"||/^schl\./.test(el.dataset.p)) { if(el.dataset.p==="abInclude") uePins(); if(/^schl\./.test(el.dataset.p)) f.querySelector(".row b").textContent="Gesamtzahl ausgehändigter Schlüssel: "+SCHL.reduce((s,[id])=>s+(+u.schl[id]||0),0); } });
    if(el.tagName==="TEXTAREA") el.addEventListener("focus",()=>{ if($("#autoMic").checked) startMic(el); }); });
  f.querySelectorAll("[data-d]").forEach(el=>{ el.addEventListener("input",()=>{ u[el.dataset.d]=deD(el.value); save(); }); el.addEventListener("click",()=>{ try{el.showPicker()}catch(e){} }); });
  f.querySelectorAll("[data-r]").forEach(el=>el.addEventListener("change",()=>{ u[el.dataset.r]=el.value; save(); }));
  f.querySelectorAll("[data-rs]").forEach(b=>b.onclick=()=>{ const o=u.raeume[b.dataset.rs]=u.raeume[b.dataset.rs]||{}; o.st=(ueRoomSt(u,{n:+b.dataset.rs})===b.dataset.v&&o.st)?"":b.dataset.v; save(); ueRender(); });
  f.querySelectorAll("[data-rb]").forEach(el=>el.addEventListener("input",()=>{ const o=u.raeume[el.dataset.rb]=u.raeume[el.dataset.rb]||{}; o.bem=el.value; save(); }));
  const mb=f.querySelector('[data-mic="bem"]'); if(mb) mb.onclick=()=>{ if(!L) toggleMic(f.querySelector('textarea[data-p="bem"]'),mb); };
  const A=(a,fn)=>{ const b=f.querySelector(`[data-a="${a}"]`); if(b) b.onclick=fn; };
  A("allok",()=>{ rooms.forEach(r=>{ if(ueRoomSt(u,r)!=="m"){ (u.raeume[r.n]=u.raeume[r.n]||{}).st="ok"; } }); save(); ueRender(); });
  A("zcam",()=>openCam(u.zFotos)); A("zfile",()=>{ photoTarget=u.zFotos; PHMODE="vor"; $("#fPhoto").click(); });
  A("pdf",()=>uePdf(k));
  A("fin",()=>{ const miss=[]; if(!u.m1) miss.push("Name Mieter 1"); if(!u.sig.verm) miss.push("Unterschrift Vermieter"); if(!u.sig.m1) miss.push("Unterschrift Mieter 1"); if(u.m2&&!u.sig.m2) miss.push("Unterschrift Mieter 2");
    const open=rooms.filter(r=>!ueRoomSt(u,r)).length; if(open) miss.push(`${open} Räume ohne Zustand`);
    const go=()=>{ u.abgeschl=`${todayDE()} ${new Date().toTimeString().slice(0,5)}`; if(!u.datum) u.datum=todayDE(); save(); render(); toast("Übergabe abgeschlossen – bitte Sicherung speichern"); };
    if(miss.some(m=>/Unterschrift|Mieter 1/.test(m))){ toast("Fehlt: "+miss.join(", ")); return; }
    if(miss.length) askYes("Trotzdem abschließen? Fehlt: "+miss.join(", "),"Abschließen",go); else go(); });
  A("reopen",()=>askYes(`Übergabe WE ${k} wieder öffnen? Die Unterschriften werden dabei gelöscht und müssen neu geleistet werden.`,"Wieder öffnen",()=>{ u.abgeschl=""; u.sig={}; save(); render(); }));
  /* Zählerfotos */
  const zt=f.querySelector('[data-th="z"]'); (u.zFotos.photos||[]).forEach((ph,i)=>{ const w=document.createElement("div"); w.innerHTML=`<img src="${ph}">${L?"":'<button title="Foto entfernen">×</button>'}`; w.querySelector("img").onclick=()=>viewImg(ph); const x=w.querySelector("button"); if(x) x.onclick=()=>{ u.zFotos.photos.splice(i,1); save(); ueRender(); }; zt.appendChild(w); });
  /* Mängel */
  const IL=$("#ueItems"); u.items.forEach(it=>IL.appendChild(ueItemEl(u,it,L)));
  /* Unterschriften */
  const sg=$("#ueSigs"); [["verm","Vermieter / Vertreter"],["m1","Mieter 1"+(u.m1?" – "+u.m1:"")],["m2","Mieter 2"+(u.m2?" – "+u.m2:"")]].forEach(([id,lab])=>{ const d=document.createElement("div"); d.className="sig";
    d.innerHTML=`<canvas width="600" height="200"></canvas><div class="l">${esc(lab)}</div>${L?"":'<div class="row"><button class="btn" type="button">Unterschrift löschen</button></div>'}`;
    const cv=d.querySelector("canvas"), cx=cv.getContext("2d"); cx.lineWidth=3; cx.lineCap="round"; cx.strokeStyle="#0d2a6b";
    if(u.sig[id]){ const im=new Image(); im.onload=()=>cx.drawImage(im,0,0); im.src=u.sig[id]; }
    if(!L){ let dr=false; const pos=e=>{const r=cv.getBoundingClientRect(); return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
      cv.addEventListener("pointerdown",e=>{dr=true;cv.setPointerCapture(e.pointerId);const [x,y]=pos(e);cx.beginPath();cx.moveTo(x,y)});
      cv.addEventListener("pointermove",e=>{if(!dr)return;const [x,y]=pos(e);cx.lineTo(x,y);cx.stroke()});
      const end=()=>{ if(!dr) return; dr=false; u.sig[id]=cv.toDataURL("image/png"); save(); }; cv.addEventListener("pointerup",end); cv.addEventListener("pointercancel",end);
      d.querySelector("button").onclick=()=>{cx.clearRect(0,0,cv.width,cv.height); delete u.sig[id]; save()}; }
    sg.appendChild(d); });
}
function ueItemEl(u,it,L){ const d=document.createElement("div"); d.className="item"+(it.id===selId?" sel":""); d.id="it_"+it.id;
  d.innerHTML=`<div class="no" style="background:#1f6fb2">Ü${it.no}</div><div><div class="grid">
    <label>Raum<select data-k="raumNr" ${L?"disabled":""}>${roomOpts(it)}</select></label><span></span>
    <label class="full"><span class="lab">Mangel bei Übergabe<button type="button" class="mic" data-mic>Sprechen</button></span><textarea data-k="text" ${L?"disabled":""}>${esc(it.text)}</textarea></label></div>
    <div class="thumbs"></div>${L?"":`<div class="row"><button class="btn pri" data-a="cam">Foto aufnehmen</button><button class="btn" data-a="file">Foto aus Datei</button><button class="btn" data-a="del">Mangel löschen</button></div>`}</div>`;
  const sel=d.querySelector('[data-k="raumNr"]'); sel.onchange=()=>{ it.raumNr=sel.value?+sel.value:null; const r=(ROOMS[cur]||[]).find(r=>r.n===it.raumNr); it.raum=r?r.name:""; it.raumFix=true; save(); ueRender(); };
  const ta=d.querySelector('[data-k="text"]'); ta.addEventListener("input",()=>{it.text=ta.value;save()}); ta.addEventListener("focus",()=>{ if(selId!==it.id){selId=it.id;markSel();} if($("#autoMic").checked&&!L) startMic(ta); });
  d.querySelector("[data-mic]").onclick=e=>{ e.preventDefault(); if(!L) toggleMic(ta,e.currentTarget); };
  const th=d.querySelector(".thumbs"); (it.photos||[]).forEach((ph,i)=>{ const w=document.createElement("div"); w.innerHTML=`<img src="${ph}">${L?"":'<button title="Foto entfernen">×</button>'}`; w.querySelector("img").onclick=()=>viewImg(ph); const x=w.querySelector("button"); if(x) x.onclick=()=>{ it.photos.splice(i,1); save(); ueRender(); }; th.appendChild(w); });
  if(!L){ d.querySelector('[data-a="cam"]').onclick=()=>openCam(it); d.querySelector('[data-a="file"]').onclick=()=>{ photoTarget=it; PHMODE="vor"; $("#fPhoto").click(); };
    d.querySelector('[data-a="del"]').onclick=()=>askYes(`Mangel Ü${it.no} löschen?`,"Löschen",()=>{ u.items=u.items.filter(i=>i.id!==it.id); save(); ueRender(); uePins(); }); }
  return d; }
async function uePdf(k){ const u=ueGet(k); toast("PDF wird vorbereitet …");
  const rooms=ueRooms(k), hasPins=u.items.length;
  const planS=hasPins?await small(PLANS[k].src,1100,0.6):null;
  const phs=[]; for(const it of u.items) for(const p of (it.photos||[])) phs.push(`<figure><img src="${await small(p,800,0.55)}"><figcaption>Ü${it.no} · ${esc(roomLabel(it,k))} · ${esc((it.text||"").slice(0,60))}</figcaption></figure>`);
  for(const p of (u.zFotos.photos||[])) phs.push(`<figure><img src="${await small(p,800,0.55)}"><figcaption>Zählerfoto</figcaption></figure>`);
  const B=v=>v?"☒":"☐", R=(a,b)=>a===b?"☒":"☐";
  const z=ZTYP.map(([id,lab,ei])=>{ const o=u.z[id]||{}; return `<tr><td>${esc(id==="sonst"?(o.art?"Sonstiger: "+o.art:"Sonstiger"):lab)}</td><td>${esc(o.nr)}</td><td>${esc(o.ort)}</td><td>${esc(o.stand)}</td><td>${esc(id==="wmz"?(o.ei||"kWh"):id==="sonst"?o.ei:ei)}</td></tr>`; }).join("");
  const sum=SCHL.reduce((s,[id])=>s+(+u.schl[id]||0),0);
  const pins=u.items.map(i=>`<div class="pin ue" style="left:${i.x*100}%;top:${i.y*100}%">Ü${i.no}</div>`).join("");
  const sigs=[["verm","Vermieter / Vertreter"],["m1","Mieter 1"],["m2","Mieter 2"]].map(([id,l])=>`<div style="border-top:0"><span style="display:block;height:24mm;border-bottom:1px solid #000">${u.sig[id]?`<img src="${u.sig[id]}">`:""}</span>${l}${id==="m1"&&u.m1?" – "+esc(u.m1):""}${id==="m2"&&u.m2?" – "+esc(u.m2):""}<br><small>${esc(u.ort)}, ${esc(u.datum)}</small></div>`).join("");
  const head=`<div class="rph"><b>Wohnungsübergabeprotokoll – Übergabe bei Einzug / Mietbeginn · WE ${k}</b><span>${esc(CFG.projekt.nr+" "+CFG.projekt.kurz)} · App ${APPVER}<small style="font-size:.8em;opacity:.8"> · entwickelt von §ENTW§</small></span></div>`;
  const foot=`<div class="foot">${esc(UEC.fusszeile)}${u.abgeschl?" · abgeschlossen "+esc(u.abgeschl):" · Entwurf (nicht abgeschlossen)"}</div>`;
  $("#report").innerHTML=`<div class="rp uep">${head}
   <h4>1 Allgemeine Angaben</h4><table><colgroup><col style="width:24%"><col style="width:30%"><col style="width:18%"><col style="width:28%"></colgroup>
    <tr><th>Mietobjekt</th><td>${esc(CFG.projekt.adresse)}</td><th>PLZ, Ort</th><td>${esc(UEC.plzOrt)}</td></tr>
    <tr><th>Lage / Geschoss / Whg.-Nr.</th><td>${esc(u.lage)}</td><th>Mietbeginn</th><td>${esc(u.mietbeginn)}</td></tr>
    <tr><th>Datum der Übergabe</th><td>${esc(u.datum)}</td><th>Uhrzeit (von – bis)</th><td>${esc(u.von)}${u.bis?" – "+esc(u.bis):""}</td></tr>
    <tr><th>Vermieter / Vertreter</th><td colspan="3">${esc(u.vermieter===undefined?UEC.vermieter:u.vermieter)}</td></tr>
    <tr><th>Mieter 1</th><td colspan="3">${esc(u.m1)}</td></tr><tr><th>Mieter 2</th><td colspan="3">${esc(u.m2)||"–"}</td></tr>
    <tr><th>Weitere anwesende Personen</th><td colspan="3">${esc(u.weitere)}</td></tr>
    <tr><th>Renovierungszustand</th><td colspan="3">${R(u.renov,"neubau")} Neubau / Erstbezug &nbsp; ${R(u.renov,"renoviert")} renoviert &nbsp; ${R(u.renov,"teil")} teilrenoviert &nbsp; ${R(u.renov,"un")} unrenoviert</td></tr>
    <tr><th>Reinigungszustand</th><td colspan="3">${R(u.rein,"besenrein")} besenrein &nbsp; ${R(u.rein,"gereinigt")} gereinigt &nbsp; ${R(u.rein,"nicht")} nicht gereinigt</td></tr></table>
   <h4>2 Zählerstände</h4><table><tr><th style="width:26%">Zählerart</th><th>Zählernummer</th><th>Standort</th><th>Zählerstand</th><th style="width:10%">Einheit</th></tr>${z}</table>
   <p>Ablesedatum: ${esc(u.zDat)} · abgelesen durch: ${B(u.zDurch.verm)} Vermieter ${B(u.zDurch.mieter)} Mieter ${B(u.zDurch.foto||(u.zFotos.photos||[]).length)} Fotos gemacht</p>
   <h4>3 Schlüssel und Ausstattung</h4><table>${[0,2,4].map(i=>`<tr>${SCHL.slice(i,i+2).map(([id,l])=>`<th style="width:30%">${l}</th><td style="width:20%">${esc(u.schl[id])}</td>`).join("")}</tr>`).join("")}</table>
   <p><b>Gesamtzahl ausgehändigter Schlüssel: ${sum}</b><br>${B(u.rwm)} Rauchwarnmelder vorhanden und funktionsfähig<br>${u.kuecheNA?"☒ keine Einbauküche":B(u.kueche)+" Einbauküche / Einbaugeräte vorhanden und funktionsfähig"}</p>
   <h4>4 Zustand der Räume</h4><table><tr><th style="width:34%">Raum</th><th style="width:12%">in Ordnung</th><th style="width:10%">Mängel</th><th>Bemerkung / Art des Mangels</th></tr>
    ${rooms.map(r=>{ const st=ueRoomSt(u,r), o=u.raeume[r.n]||{}; const its=u.items.filter(i=>i.raumNr===r.n).map(i=>"Ü"+i.no).join(", "); return `<tr><td>${rp(k)}${r.n} ${esc(r.name)}</td><td>${st==="ok"?"☒":"☐"}</td><td>${st==="m"?"☒":"☐"}</td><td>${esc(o.bem)}${its?(o.bem?" · ":"")+"siehe "+its:""}</td></tr>`; }).join("")}</table>
   ${foot}</div>
   <div class="rp uep">${head}
   ${hasPins?`<h4>Verortung der Mängel</h4><div class="rpplan"><img src="${planS}">${pins}</div>`:""}
   <h4>Mängel bei Übergabe</h4>${u.items.length?`<table><tr><th style="width:8%">Nr.</th><th style="width:24%">Raum</th><th>Mangel</th><th style="width:8%">Fotos</th></tr>${u.items.map(i=>`<tr><td>Ü${i.no}</td><td>${esc(roomLabel(i,k))}</td><td>${esc(i.text).replace(/\n/g,"<br>")}</td><td>${(i.photos||[]).length}</td></tr>`).join("")}</table>`:"<p>Keine Mängel festgestellt.</p>"}
   <h4>5 Bemerkungen / Vereinbarungen</h4><p>${esc(u.bem).replace(/\n/g,"<br>")||"–"}</p>
   <h4>6 Bestätigung und Unterschriften</h4><p>${esc(UEC.hinweis)}</p><div class="sigp">${sigs}</div>
   ${phs.length?`<div class="ph">${phs.join("")}</div>`:""}
   ${foot}</div>`;
  const st=document.createElement("style"); st.id="uePg"; st.textContent="@page{size:A4 portrait;margin:12mm}"; document.head.appendChild(st);
  const done=()=>{ const x=$("#uePg"); if(x) x.remove(); window.removeEventListener("afterprint",done); }; window.addEventListener("afterprint",done);
  setTimeout(()=>{ try{ window.print(); }catch(e){ toast("Drucken hier nicht möglich – PDF am PC erzeugen"); done(); } },400); }


/* ---------- Abgleich Übergabemängel ↔ Abnahme/Restarbeiten (V2.7, nur Auswertung) ---------- */
function vgGet(k,id){ if(!S.vg) S.vg={}; return S.vg[k+":"+id]||{}; }
function vgSet(k,id,o){ if(!S.vg) S.vg={}; S.vg[k+":"+id]=Object.assign({},o,{dat:todayDE()}); save(); }
function vgList(){ const L=[]; Object.keys(S.ue||{}).forEach(k=>(S.ue[k].items||[]).forEach(it=>L.push({k,u:S.ue[k],it}))); return L; }
function vgCands(k,it){ return (S.we[k]?S.we[k].items:[]).filter(a=>a.src!=="ue").map(a=>{ const d=Math.hypot(a.x-it.x,a.y-it.y), same=it.raumNr&&a.raumNr===it.raumNr;
    return {a,d,same,score:(same?0:0.08)+d}; }).filter(c=>c.same||c.d<0.07).sort((x,y)=>(!!x.a.done-!!y.a.done)||x.score-y.score).slice(0,5); }
function showVG(){ view="vg"; ["#mainView","#ovView","#absView","#clView","#alView"].forEach(x=>$(x).hidden=true); $("#vgView").hidden=false; renderVG(); tabs(); }
function renderVG(){ const V=$("#vgView"), L=vgList(); const by={}; L.forEach(o=>(by[o.k]=by[o.k]||[]).push(o));
  const cnt={gleich:0,nein:0,neu:0,offen:0}; L.forEach(o=>{ const st=vgGet(o.k,o.it.id).st; cnt[st||"offen"]++; });
  V.innerHTML=`<div class="row" style="margin-bottom:10px"><b>Abgleich Übergabemängel ↔ Abnahme/Restarbeiten</b> · ${L.length} Übergabemängel · <span class="vgst offen">${cnt.offen} ungeprüft</span> <span class="vgst gleich">${cnt.gleich} gleicher Mangel</span> <span class="vgst neu">${cnt.neu} als Restarbeit übernommen</span> <span class="vgst nein">${cnt.nein} kein Zusammenhang</span>
   <button class="btn pri" id="vgPdf">PDF Abgleich</button></div>
   <div style="font-size:13px;color:var(--mut);margin-bottom:10px">Nur Auswertung: Die Übergabeprotokolle bleiben unverändert. Vorschläge = Abnahme-Positionen im selben Raum oder in der Nähe (grau). Blau Ü = Mangel aus der Übergabe.</div>`;
  Object.keys(by).sort().forEach(k=>{ const box=document.createElement("div"); box.className="vgwe"; const u=S.ue[k];
    const cAll={}; by[k].forEach(o=>vgCands(k,o.it).forEach(c=>cAll[c.a.id]=c.a));
    box.innerHTML=`<div><b>${esc(TABN(k))}</b> · Übergabe ${esc(u.datum||"–")}${u.abgeschl?" ✓":" (nicht abgeschlossen)"}<div class="vgplan"><img src="${PLANS[k].src}">${Object.values(cAll).map(a=>`<div class="pin abx${a.done?" done":""}" style="left:${a.x*100}%;top:${a.y*100}%">A${a.no}</div>`).join("")}${by[k].map(o=>`<div class="pin ue" style="left:${o.it.x*100}%;top:${o.it.y*100}%">Ü${o.it.no}</div>`).join("")}</div></div><div class="vgl"></div>`;
    const vl=box.querySelector(".vgl");
    by[k].forEach(o=>{ const it=o.it, g=vgGet(k,it.id), C=vgCands(k,it); const d=document.createElement("div"); d.className="vgu";
      const stl={gleich:"gleicher Mangel",nein:"kein Zusammenhang",neu:"als Restarbeit übernommen"}[g.st]||"ungeprüft";
      d.innerHTML=`<div><b style="color:#1f6fb2">Ü${it.no}</b> · ${esc(roomLabel(it,k))||"–"} · ${esc(it.text)||"<i>ohne Text</i>"} <span class="vgst ${g.st||"offen"}">${stl}${g.st==="gleich"&&g.ab?" → A"+((S.we[k].items.find(a=>a.id===g.ab)||{}).no||"?"):""}</span></div>
        <div class="thumbs">${(it.photos||[]).map(p=>`<img src="${p}">`).join("")}</div>
        ${C.length?C.map(c=>`<div class="vgc ${g.ab===c.a.id&&g.st==="gleich"?"on":""}"><div style="flex:1"><b>A${c.a.no}</b> ${c.a.done?'<span class="tag" style="background:#2e7d4f;color:#fff">erledigt</span>':'<span class="tag" style="background:#c0392b;color:#fff">offen</span>'} · ${esc(roomLabel(c.a,k))} · ${esc(c.a.gewerk||"Gewerk offen")}${c.a.bis?" · bis "+esc(c.a.bis):""}<br>${esc(c.a.text)} <small style="color:var(--mut)">(${c.same?"gleicher Raum":"anderer Raum"}, Abstand ${Math.round(c.d*100)} %)</small>
          <div class="row"><button class="btn" data-g="${c.a.id}">gleicher Mangel</button>${c.a.done?`<button class="btn" data-ro="${c.a.id}">A${c.a.no} wieder öffnen</button>`:""}</div></div>${(c.a.photos||[]).slice(0,2).map(p=>`<img src="${p}">`).join("")}</div>`).join(""):'<div class="vgc">keine Abnahme-Position im selben Raum oder in der Nähe</div>'}
        <div class="row" style="margin:6px 0 0 18px">${g.st==="neu"?"":`<select data-gw><option value="">Gewerk für neue Restarbeit …</option>${GEWERKE.map(x=>`<option>${esc(x)}</option>`).join("")}</select><button class="btn" data-a="neu">als neue Restarbeit übernehmen</button>`}<button class="btn" data-a="nein">kein Zusammenhang</button>${g.st?'<button class="btn" data-a="reset">Bewertung zurücksetzen</button>':""}</div>`;
      d.querySelectorAll("img").forEach(im=>im.onclick=()=>viewImg(im.src));
      d.querySelectorAll("[data-g]").forEach(b=>b.onclick=()=>{ vgSet(k,it.id,{st:"gleich",ab:b.dataset.g}); renderVG(); tabs(); });
      d.querySelectorAll("[data-ro]").forEach(b=>b.onclick=()=>{ const a=S.we[k].items.find(x=>x.id===b.dataset.ro); askYes(`A${a.no} in ${TABN(k)} wieder öffnen? Der Mieter meldet an dieser Stelle erneut einen Mangel.`,"Wieder öffnen",()=>{ a.done=false; a.bem=((a.bem||"")+` [wieder geöffnet ${todayDE()} wegen Übergabe Ü${it.no}]`).trim(); vgSet(k,it.id,{st:"gleich",ab:a.id}); save(); renderVG(); tabs(); }); });
      const A=(x,fn)=>{ const b=d.querySelector(`[data-a="${x}"]`); if(b) b.onclick=fn; };
      A("nein",()=>{ vgSet(k,it.id,{st:"nein"}); renderVG(); tabs(); });
      A("reset",()=>{ delete S.vg[k+":"+it.id]; save(); renderVG(); tabs(); });
      A("neu",()=>{ const gw=d.querySelector("[data-gw]").value; if(!gw){ toast("Bitte erst ein Gewerk wählen"); return; }
        const w=S.we[k], no=(w.items.reduce((m,i)=>Math.max(m,i.no),0))+1;
        const n={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),no,x:it.x,y:it.y,raumNr:it.raumNr,raum:it.raum,gewerk:gw,text:`Mangel aus Wohnungsübergabe ${u.datum||""} (Ü${it.no}): ${it.text||""}`.trim(),bis:"",done:false,photos:(it.photos||[]).slice(),src:"ue",ueRef:it.id};
        w.items.push(n); vgSet(k,it.id,{st:"neu",ab:n.id}); toast(`Als A${no} in ${TABN(k)} übernommen (${gw})`); renderVG(); tabs(); });
      vl.appendChild(d); });
    V.appendChild(box); });
  $("#vgPdf").onclick=vgPdf; }
async function vgPdf(){ toast("PDF wird vorbereitet …"); const L=vgList(), by={}; L.forEach(o=>(by[o.k]=by[o.k]||[]).push(o)); let h="";
  for(const k of Object.keys(by).sort()){ const u=S.ue[k]; h+=`<div class="rp"><div class="rph"><b>Abgleich Übergabemängel ↔ Abnahme · ${esc(TABN(k))}</b><span>${esc(CFG.projekt.nr+" "+CFG.projekt.kurz)} · Stand ${todayDE()} · App ${APPVER}<small style="font-size:.8em;opacity:.8"> · entwickelt von §ENTW§</small></span></div>
    <p>Übergabe ${esc(u.datum||"–")}${u.abgeschl?" (abgeschlossen)":""}. Auswertung, nicht Bestandteil des Übergabeprotokolls.</p>
    <table class="rpt"><tr><th style="width:6%">Ü</th><th style="width:14%">Raum</th><th style="width:30%">Mangel bei Übergabe</th><th style="width:12%">Bewertung</th><th>Abnahme-Position / Restarbeit</th></tr>`;
    for(const o of by[k]){ const g=vgGet(k,o.it.id), a=g.ab?(S.we[k].items.find(x=>x.id===g.ab)):null;
      h+=`<tr><td>Ü${o.it.no}</td><td>${esc(roomLabel(o.it,k))}</td><td>${esc(o.it.text)}</td><td>${({gleich:"gleicher Mangel",nein:"kein Zusammenhang",neu:"neue Restarbeit"})[g.st]||"ungeprüft"}</td><td>${a?`A${a.no} · ${esc(a.gewerk||"")} · ${a.done?"erledigt":"offen"} · ${esc(a.text)}`:(g.st?"":vgCands(k,o.it).map(c=>`Vorschlag A${c.a.no} (${c.a.done?"erl.":"offen"}): ${esc(c.a.text)}`).join("<br>"))}</td></tr>`; }
    h+=`</table></div>`; }
  $("#report").innerHTML=h||"<p>Keine Übergabemängel vorhanden.</p>"; setTimeout(()=>window.print(),300); }

/* ---------- Online-Betrieb: einheitliche App (Pilot) ----------
   Wird von tools/build.py --online eingesetzt. Die Oberfläche bleibt die der Surface-App;
   nur der Speicher ist die Datenbank:
   - jede Position / jeder Checklistenpunkt ist eine Zeile in "maengel" (Inhalt in "daten", Status nur über Meldungen)
   - Kopf, Bemerkungen je Wohnung und Unterschriften stehen in "app_stand"
   - Fotos einzeln im Bucket "fotos", im Stand nur als "sb:<pfad>", geladen bei Bedarf (Zwischenspeicher im Browser)
   - Änderungen gehen über eine Warteschlange (offline-fest); gespeichert wird nur auf dem zuletzt bekannten Stand,
     sonst Hinweis "zwischenzeitlich geändert von …"
   Nur auf dem Gerät (Pilot): Übergaben (Mieter, Unterschriften), Abgleich Übergabe, Mieterliste. */
const ON=(()=>{
  const NR=CFG.projekt.nr, NRP=NR.replace(/[^\w.-]+/g,"_"), enc=encodeURIComponent;
  const LOKAL=["we","cl","ue","vg","mieter","sync","appver","vm"];
  const STF=["done","fm","zt","tm","mod","_cl"];
  let meta={geladen:false,d:{},up:{},gut:{},seit:"",plaene:false}, Q=[], HINW=[], wer=[], nutzer=null, busy=false, aus="", fehler=[], letzt="", holT=0, ruhig=0;
  const PH=new Map(), PEND=new Map();
  const isSb=s=>typeof s==="string"&&s.startsWith("sb:");
  const isData=s=>typeof s==="string"&&s.startsWith("data:image");
  const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
  const sig=o=>sigOf(o,["mod"]);
  const posObj=it=>{ const o={}; for(const x in it) if(!STF.includes(x)) o[x]=it[x]; return clone(o); };
  const clO=o=>{ const r={}; for(const x in o) if(!["st","fm","zt","tm","mod"].includes(x)) r[x]=o[x]; return clone(r); };
  const normPos=st=>ST_OK.includes(st)?"erledigt":(st==="freigemeldet"?"freigemeldet":"offen");
  const speichernMeta=()=>dbPut("onmeta",meta), speichernQ=()=>dbPut("onq",Q);

  /* ----- Server ----- */
  async function api(method,path,body,headers={}){
    let t; try{ t=await sbToken(); }catch(e){ if(e instanceof TypeError) e.netz=true; else aus=aus||e.message; throw e; }
    const blob=body instanceof Blob, h=Object.assign({apikey:SB.key,Authorization:"Bearer "+t},body!==undefined&&!blob?{"Content-Type":"application/json"}:{},headers);
    let r; try{ r=await fetch(SB.url+path,{method,headers:h,body:body===undefined?undefined:(blob?body:JSON.stringify(body))}); }catch(e){ e.netz=true; throw e; }
    const tx=await r.text(); let j=null; try{ j=tx?JSON.parse(tx):null; }catch(e){ j=tx; }
    return {ok:r.ok,status:r.status,j}; }
  const REP={Prefer:"return=representation"};
  function fail(r,was){ const e=new Error(was+": "+(r.j&&(r.j.message||r.j.error)||r.status)); e.status=r.status; return e; }
  function jwtSid(){ try{ const at=SB.ses().at; return JSON.parse(atob(at.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).session_id||null; }catch(e){ return null; } }
  async function sitzungOk(){ const r=await api("GET","/rest/v1/sitzungen?select=session_id,geraet,seit"); const a=r.ok?r.j:[];
    if(!a[0]||a[0].session_id!==jwtSid()){ aus="Mit deinem Zugang wurde sich auf einem anderen Gerät angemeldet. Deine Änderungen hier bleiben gespeichert – zum Weiterarbeiten neu anmelden."; return false; } return true; }

  /* ----- Fotos ----- */
  async function foto(p){ if(PH.has(p)) return PH.get(p); if(PEND.has(p)) return PEND.get(p);
    const pr=(async()=>{ let b=await dbGet("f:"+p);
      if(!b){ const t=await sbToken(); const r=await fetch(SB.url+"/storage/v1/object/authenticated/fotos/"+p,{headers:{apikey:SB.key,Authorization:"Bearer "+t}}); if(!r.ok) throw new Error("Foto "+r.status); b=await r.blob(); dbPut("f:"+p,b); }
      (meta.fc=meta.fc||{})[p]=1;
      const u=URL.createObjectURL(b); PH.set(p,u); return u; })();
    PEND.set(p,pr); pr.catch(()=>{}).finally(()=>PEND.delete(p)); return pr; }
  function img(el){ const s=el.getAttribute("src"); if(!isSb(s)) return; const p=s.slice(3);
    if(PH.has(p)){ el.src=PH.get(p); return; } el.removeAttribute("src"); el.dataset.sb=p;
    foto(p).then(u=>{ if(el.dataset.sb===p) el.src=u; }).catch(()=>{ el.alt="Foto nicht ladbar"+(navigator.onLine?"":" (offline)"); el.title=el.alt; }); }
  new MutationObserver(ms=>{ for(const m of ms){ if(m.type==="attributes"){ if(m.target.tagName==="IMG") img(m.target); continue; }
      m.addedNodes.forEach(n=>{ if(n.nodeType!==1) return; if(n.tagName==="IMG") img(n); else if(n.querySelectorAll) n.querySelectorAll('img[src^="sb:"]').forEach(img); }); } })
    .observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["src"]});
  /* Alle Fotos des Objekts auf dem Gerät vorhalten (Baustelle ohne Netz: Vorher/Nachher muss sichtbar sein).
     Läuft im Hintergrund nach jedem Abgleich; meta.fc merkt, was schon da ist. */
  function allePfade(){ const P=new Set(), add=a=>(a||[]).forEach(x=>{ if(isSb(x)) P.add(x.slice(3)); });
    WES.forEach(k=>(S.we[k].items||[]).forEach(it=>{ add(it.photos); add(it.photosNach); }));
    Object.values(S.cl.items||{}).forEach(o=>add(o&&o.photos)); return [...P]; }
  let fotoStand={da:0,alle:0};
  async function vorhalten(){ if(vorhalten.busy||!SB.ses()||aus||!navigator.onLine||!meta.geladen) return; vorhalten.busy=true;
    try{ if(!meta.fc) meta.fc={}; const L=allePfade(); fotoStand.alle=L.length;
      if(!vorhalten.persist&&navigator.storage&&navigator.storage.persist){ vorhalten.persist=1; navigator.storage.persist().catch(()=>{}); }
      const fehlt=[]; for(const p of L){ if(meta.fc[p]) continue; if(await dbGet("f:"+p)){ meta.fc[p]=1; continue; } fehlt.push(p); }
      fotoStand.da=L.length-fehlt.length; anzeigen(); let i=0, fehl=0;
      const lauf1=async()=>{ while(i<fehlt.length&&navigator.onLine&&!aus){ const p=fehlt[i++];
          try{ const t=await sbToken(); const r=await fetch(SB.url+"/storage/v1/object/authenticated/fotos/"+p,{headers:{apikey:SB.key,Authorization:"Bearer "+t}});
            if(!r.ok) throw new Error(r.status); await dbPut("f:"+p,await r.blob()); meta.fc[p]=1; fotoStand.da++; if(fotoStand.da%10===0){ anzeigen(); speichernMeta(); } }
          catch(e){ fehl++; } } };
      await Promise.all([lauf1(),lauf1(),lauf1(),lauf1()]); await speichernMeta();
      if(fehl) console.warn("Fotos nicht geladen:",fehl); }
    finally{ vorhalten.busy=false; anzeigen(); } }
  // Für „Fotos exportieren“: alle Fotos als Bytes (aus dem Zwischenspeicher, sonst nachladen)
  async function alleBytes(){ const M=new Map(); let fehlt=0;
    for(const p of allePfade()){ try{ let b=await dbGet("f:"+p); if(!b){ await foto(p); b=await dbGet("f:"+p); } if(!b) throw 0; M.set(p,new Uint8Array(await b.arrayBuffer())); }catch(e){ fehlt++; } }
    return {M,fehlt}; }
  async function hoch(src){ const h=fnvHash(src), p=`app/${NRP}/${h}.jpg`;
    if(!meta.up[h]){ let s=src; if(!s.startsWith("data:image/jpeg")||s.length>6.5e6) s=await shrink(src,1600,0.8)||src;
      const b=new Blob([b64bytes(s)],{type:"image/jpeg"}); const r=await api("POST","/storage/v1/object/fotos/"+p,b,{"Content-Type":"image/jpeg"});
      if(!r.ok&&!/exist|Duplicate/i.test(JSON.stringify(r.j||""))) throw fail(r,"Foto hochladen");
      meta.up[h]=1; (meta.fc=meta.fc||{})[p]=1; dbPut("f:"+p,b); PH.set(p,URL.createObjectURL(b)); }
    return p; }
  async function fotosHoch(arr){ if(!arr) return; for(let i=0;i<arr.length;i++) if(isData(arr[i])){ arr[i]="sb:"+await hoch(arr[i]); } }
  async function gutPfad(b){ if(CFG.leitwerk&&window.LW&&LW.GUTPFAD&&LW.GUTPFAD[b]) return LW.GUTPFAD[b]; if(meta.gut[b]) return meta.gut[b]; if(!GUT[b]) return null; meta.gut[b]=await hoch(GUT[b]); return meta.gut[b]; }

  /* ----- Stand zerlegen ----- */
  function docs(){ const D=new Map();
    WES.forEach(k=>{ const w=S.we[k]; D.set("we:"+k,{tab:"app_stand",obj:Object.assign({bem:w.bem||"",ohne:!!w.ohne},w.olXY?{olXY:w.olXY}:{})});
      (w.items||[]).forEach(it=>D.set("p:"+it.id,{tab:"maengel",k,it,obj:posObj(it)})); });
    CHECK.forEach(c=>{ const o=S.cl.items[c.nr]; if(o) D.set("c:"+c.nr,{tab:"maengel",c,o,obj:clO(o)}); });
    const kopf={clbem:S.cl.bem||""}; Object.keys(S).forEach(x=>{ if(!LOKAL.includes(x)) kopf[x]=clone(S[x]); }); D.set("kopf",{tab:"app_stand",obj:kopf});
    return D; }
  function locStatus(d,m){ if(d.it){ const it=d.it; if(it.done) return "erledigt"; if(m&&m.st==="erledigt") return "offen"; return locSt(it); } return locStCl(d.o); }
  const refOf=key=>key.startsWith("p:")?key.slice(2):"cl:"+key.slice(2);
  async function zeile(key,d){ const nr=NR;
    if(d.tab==="app_stand") return {projekt:nr,schluessel:key,daten:d.obj};
    if(d.it){ const it=d.it, k=d.k, wi=WES.indexOf(k); await fotosHoch(it.photos); await fotosHoch(it.photosNach); const o=posObj(it);
      return {o,row:{projekt:nr,ref:it.id,art:"pos",bereich:k,bereich_name:TABN(k),nr:String(it.no),raum:roomLabel(it,k)||it.raum||"",gewerk:it.gewerk||"",text:it.text||"",stand:null,bis:it.bis||"",
        sortierung:wi*1000+100+(+it.no||0),x:typeof it.x==="number"?it.x:null,y:typeof it.y==="number"?it.y:null,raum_nr:it.raumNr??null,fotos:(it.photos||[]).filter(isSb).map(p=>p.slice(3)),daten:o}}; }
    const c=d.c, o=d.o, k=clBereich(c), wi=k==="CL"?WES.length:WES.indexOf(k); await fotosHoch(o.photos);
    const gut=[]; for(const b of (c.bilder||[])){ const p=await gutPfad(b); if(p) gut.push(p); }
    return {o:clO(o),row:{projekt:nr,ref:"cl:"+c.nr,art:"cl",bereich:k,bereich_name:k==="CL"?`Checkliste ${SVN} (allgemein)`:TABN(k),nr:String(c.nr),raum:"",gewerk:"",text:String(c.ti||"").replace(/^WE\s*\d+\s*:\s*/i,""),
      stand:c.stand||null,bis:o.bis||c.termin||"",sortierung:wi*1000+(+c.nr||0),x:null,y:null,raum_nr:null,fotos:gut.concat((o.photos||[]).filter(isSb).map(p=>p.slice(3))),daten:clO(o)}}; }

  /* ----- Änderungen erkennen (nach jedem Speichern) ----- */
  function pruefen(){ if(!meta.geladen||!S||!S.cl) return; const D=docs(); let n=0;
    for(const [key,d] of D){ const m=meta.d[key];
      if(!m&&d.it&&!String(d.it.text||"").trim()&&!(d.it.photos||[]).length) continue;   // neue Position erst mit Text (oder Foto) an alle – versehentliche Klicks bleiben lokal
      if(!m||m.sig!==sig(d.obj)){ if(!Q.some(o=>o.t==="doc"&&o.key===key)){ Q.push({t:"doc",key}); n++; } }
      if(d.tab==="maengel"&&m&&m.st!==undefined){ const loc=locStatus(d,m), ziel=m.stQ!==undefined?m.stQ:m.st;
        if(loc!==ziel&&loc!=="freigemeldet"){ const ref=refOf(key);
          Q.push({t:"meld",key,body:{client_id:"a-"+Date.now().toString(36)+Math.random().toString(36).slice(2,8),projekt:NR,ref,bereich:d.it?d.k:clBereich(d.c),typ:"status",herkunft:"surface",status_neu:loc,aufgenommen:new Date().toISOString()}});
          m.stQ=loc; n++; } } }
    for(const key of Object.keys(meta.d)) if((key.startsWith("p:"))&&!D.has(key)&&!Q.some(o=>o.t==="del"&&o.key===key)){ Q.push({t:"del",key}); n++; }
    if(n){ speichernQ(); speichernMeta(); anzeigen(); clearTimeout(holT); holT=setTimeout(senden,1500); } }

  /* ----- Warteschlange abarbeiten ----- */
  async function ausfuehren(op){
    if(op.t==="meld"){ const {bezugCid,...body}=op.body; if(!body.herkunft) body.herkunft=herkunft();
      if(bezugCid&&!body.bezug){ const q=await api("GET",`/rest/v1/meldungen?client_id=eq.${enc(bezugCid)}&select=id`); if(!q.ok) throw fail(q,"Vermerk");
        if(!q.j.length){ if(Q.some(o=>o.body&&o.body.client_id===bezugCid)) throw fail({status:"wartet"},"Rücknahme"); return; } body.bezug=q.j[0].id; }
      const r=await api("POST","/rest/v1/meldungen",body,{Prefer:"return=minimal"});
      if(!r.ok&&r.status!==409) throw fail(r,body.typ==="status"?"Status "+body.status_neu:body.typ==="vermerk"?"Vermerk":"Meldung");
      if(body.typ==="status") await kreuz(op); return; }
    if(op.t==="del"){ const r=await api("DELETE",`/rest/v1/maengel?projekt=eq.${enc(NR)}&ref=eq.${enc(refOf(op.key))}`,undefined,{Prefer:"return=minimal"});
      if(!r.ok) throw fail(r,"Löschen"); delete meta.d[op.key]; return; }
    const d=docs().get(op.key); if(!d) return;
    const z=await zeile(op.key,d), row=z.row||z, obj=z.o||d.obj, tab=d.tab, m=meta.d[op.key];
    const wo=tab==="maengel"?`projekt=eq.${enc(NR)}&ref=eq.${enc(row.ref)}`:`projekt=eq.${enc(NR)}&schluessel=eq.${enc(row.schluessel)}`;
    let r, srv;
    if(!m){ const st=tab==="maengel"?locStatus(d):undefined; r=await api("POST","/rest/v1/"+tab,[Object.assign({},row,st?{status:st}:{})],REP);
      if(r.status===409){ srv=(await api("GET",`/rest/v1/${tab}?${wo}&select=*`)).j[0]; if(srv){ const e=new Error("Konflikt"); e.konflikt=srv; throw e; } }
      if(!r.ok) throw fail(r,"Speichern"); srv=r.j[0]; }
    else { r=await api("PATCH",`/rest/v1/${tab}?${wo}&version=eq.${m.v}`,row,REP); if(!r.ok) throw fail(r,"Speichern"); srv=r.j[0];
      if(!srv){ if(!(await sitzungOk())) { const e=new Error(aus); e.netz=true; throw e; }
        const cur=(await api("GET",`/rest/v1/${tab}?${wo}&select=*`)).j[0];
        if(cur){ const e=new Error("Konflikt"); e.konflikt=cur; throw e; }
        delete meta.d[op.key]; return ausfuehren(op); } }   // inzwischen gelöscht: neu anlegen
    meta.d[op.key]=Object.assign({},m||{},{v:srv.version,sig:sig(tab==="maengel"?obj:d.obj)},tab==="maengel"&&!m?{st:d.it?normPos(srv.status):srv.status}:{});
    save(); }
  /* Überkreuzte Statusmeldungen: hat jemand anders den Mangel gemeldet, nachdem hier der Status gesetzt
     wurde (z. B. Gerät offline, Büro auf Zuruf)? Es gilt die zuletzt erfasste Meldung – beide Seiten
     sollen das aber erfahren statt es nur im Verlauf zu finden. */
  async function kreuz(op){ const b=op.body; if(!b.aufgenommen) return;
    const r=await api("GET",`/rest/v1/meldungen?projekt=eq.${enc(NR)}&ref=eq.${enc(b.ref)}&client_id=neq.${enc(b.client_id)}&erstellt=gt.${enc(b.aufgenommen)}&typ=in.(frei,abnahme,ablehnung,status,storno)&select=typ,status_neu,herkunft,meldeweg,melder_name,melder,aufgenommen,erstellt,foto_von,wirkung&order=erstellt.asc`);
    const ich=(SB.ses().email||"").toLowerCase(), A=(r.ok&&Array.isArray(r.j)?r.j:[]).filter(m=>(m.melder||"").toLowerCase()!==ich);
    if(!A.length) return;
    const g=await api("GET",`/rest/v1/maengel?projekt=eq.${enc(NR)}&ref=eq.${enc(b.ref)}&select=status`);
    const jetzt=g.ok&&g.j&&g.j[0]?g.j[0].status:"?", h=HINW.find(x=>x.key===op.key);
    if(!h){ HINW.push({key:op.key,mein:b,andere:A,jetzt}); return; }
    if(b.aufgenommen>h.mein.aufgenommen) h.mein=b; h.jetzt=jetzt;
    const sig=m=>m.erstellt+"|"+m.typ+"|"+m.status_neu+"|"+m.melder; const da=new Set(h.andere.map(sig)); A.forEach(m=>{ if(!da.has(sig(m))) h.andere.push(m); }); }
  const uhr=t=>{ const d=new Date(t), heute=d.toDateString()===new Date().toDateString(); return (heute?"":d.toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit"})+" ")+d.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}); };
  function meldTxt(m){ const was={frei:"freigemeldet",abnahme:"abgenommen",ablehnung:"abgelehnt",storno:"Meldung zurückgenommen"}[m.typ]||("Status „"+(m.status_neu||"")+"“");
    const wo=m.herkunft==="buero"?"Büro"+(m.meldeweg==="telefon"?", telefonisch":"")+(m.foto_von?" – von "+m.foto_von:""):m.herkunft==="handy"?"Handy":"Abnahme-App";
    const wer=m.melder_name||(m.melder||"").split("@")[0].replace(/\./g," ");
    return `${esc(wer)} (${esc(wo)}, ${uhr(m.aufgenommen||m.erstellt)}): <b>${esc(was)}</b>${m.wirkung&&m.wirkung!=="gueltig"?" ("+esc(m.wirkung)+")":""}`; }
  function hinweise(){ if(!HINW.length||$("#dlgOnH").open) return; const L=HINW.splice(0);
    $("#onHTxt").innerHTML=L.map(h=>`<p><b>${esc(bez(h.key))}</b><br>Zwischenzeitlich: ${h.andere.sort((a,b)=>String(a.aufgenommen||a.erstellt).localeCompare(String(b.aufgenommen||b.erstellt))).map(meldTxt).join("<br>Zwischenzeitlich: ")}<br>Zuletzt hier gesetzt (${uhr(h.mein.aufgenommen)}): <b>${esc(h.mein.status_neu)}</b><br>Gültig ist jetzt: <b>${esc(h.jetzt)}</b></p>`).join("")
      +`<p><small>Es gilt die zuletzt erfasste Meldung. Stimmt das Ergebnis nicht, den Status hier einfach neu setzen – alles bleibt im Verlauf.</small></p>`;
    $("#dlgOnH").showModal(); }

  // Solange jemand in einem Textfeld tippt, nichts senden (sonst unterbricht ein Konfliktfenster das Tippen)
  let tippZeit=0; const tippt=()=>{ const a=document.activeElement; return !!(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!a.closest("dialog")&&Date.now()-tippZeit<30000); };
  document.addEventListener("input",e=>{ if(!e.target.closest||!e.target.closest("dialog")) tippZeit=Date.now(); },true);
  document.addEventListener("focusout",()=>{ setTimeout(()=>{ if(!tippt()&&Q.length) senden(); },500); },true);
  async function senden(){ if(busy||!SB.ses()||aus||!meta.geladen||tippt()) return; busy=true; anzeigen();
    try{ while(Q.length){ const op=Q[0];
        try{ await ausfuehren(op); Q.shift(); await speichernQ(); await speichernMeta(); anzeigen(); }
        catch(e){ if(e.netz||e instanceof TypeError||(e.message&&aus)||e.status>=500||e.status===429) break;   // Netz/Server: später erneut, nichts verwerfen
          if(e.konflikt){ const weiter=await konflikt(op,e.konflikt); if(!weiter) await speichernQ(); continue; }
          if(e.status===401||e.status===403){ if(!(await sitzungOk())) break; }
          fehler.push(`${bez(op.key)}: ${e.message}`); toast("Nicht gespeichert: "+bez(op.key)); if(op.t==="meld"&&meta.d[op.key]) delete meta.d[op.key].stQ;
          Q.shift(); await speichernQ(); } } }
    finally{ busy=false; anzeigen(); hinweise(); } }
  function bez(key){ if(!key) return ""; if(key.startsWith("p:")){ const f=findItem(key.slice(2)); return f?`${TABN(f.k)} Pos. ${f.it.no}`:"Position"; }
    if(key.startsWith("c:")) return `Checkliste Nr. ${key.slice(2)}`; if(key.startsWith("we:")) return `Bemerkung ${TABN(key.slice(3))}`; return "Kopfdaten/Unterschriften"; }

  /* ----- Konflikt: zwischenzeitlich geändert ----- */
  function nameVon(mail){ if(!mail) return "jemand"; const n=mail.split("@")[0].split(/[._-]/).map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join(" ");
    const k=(wer.find(x=>x.name&&x.name.toLowerCase()===n.toLowerCase())||{}).kuerzel; return k?`${n} (${k})`:n; }
  function konflikt(op,srv){ return new Promise(res=>{ const dl=$("#dlgOnK"); const wer=nameVon(srv.geaendert_von), wann=new Date(srv.aktualisiert).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"});
    $("#onKTxt").innerHTML=`<b>${esc(bez(op.key))}</b> wurde zwischenzeitlich geändert von <b>${esc(wer)}</b> (${esc(wann)}).<br><br>Deine Änderung hier und die andere Fassung passen nicht zusammen. Welche soll gelten?`;
    $("#onKAnd").textContent=`Fassung von ${wer} übernehmen`; dl.showModal();
    $("#onKMein").onclick=()=>{ dl.close(); const m=meta.d[op.key]||(meta.d[op.key]={st:srv.art?(srv.art==="pos"?normPos(srv.status):srv.status):undefined}); m.v=srv.version; res(true); };
    $("#onKAnd").onclick=()=>{ dl.close(); if(Q[0]===op) Q.shift(); delete meta.d[op.key]; anwenden(srv); speichernMeta(); neuZeichnen(true); res(false); }; }); }

  /* ----- Stand vom Server übernehmen ----- */
  function anwenden(r){ const pos=r.art==="pos", cl=r.art==="cl", key=pos?"p:"+r.ref:cl?"c:"+r.ref.slice(3):r.schluessel;
    const m=meta.d[key], offen=Q.some(o=>o.key===key&&o.t==="doc"), stOffen=Q.some(o=>o.key===key&&o.t==="meld");
    let geaendert=false;
    if(pos){ let f=findItem(r.ref), it=f&&f.it; const lokal=!!(m&&it&&sig(posObj(it))!==m.sig), stLokal=!!(m&&it&&m.st!==undefined&&locStatus({it},m)!==m.st&&locStatus({it},m)!=="freigemeldet");
      const neuInhalt=!offen&&!lokal&&(!m||m.v!==r.version);
      if(neuInhalt){ const dat=r.daten?clone(r.daten):{id:r.ref,no:+r.nr||0,x:r.x??0.05,y:r.y??0.05,raumNr:r.raum_nr,raum:r.raum||"",gewerk:r.gewerk||"",text:r.text||"",bis:r.bis||"",photos:(r.fotos||[]).map(p=>"sb:"+p),photosNach:[]};
        const k=S.we[r.bereich]?r.bereich:(f?f.k:WES[0]);
        if(it&&f.k!==k){ S.we[f.k].items=S.we[f.k].items.filter(i=>i!==it); it=null; }
        if(it){ for(const x of Object.keys(it)) if(!STF.includes(x)) delete it[x]; Object.assign(it,dat); }
        else { it=Object.assign({done:false},dat); S.we[k].items.push(it); S.we[k].items.sort((a,b)=>(+a.no||0)-(+b.no||0)); }
        geaendert=true; }
      if(it&&!stOffen&&!stLokal){ const st=normPos(r.status), alt=locSt(it)+"|"+it.zt+"|"+it.tm;
        it.done=st==="erledigt"; it.fm=(st==="freigemeldet"||(it.done&&r.freimeldung))?(it.fm&&it.fm.dat?it.fm:{dat:"",zeit:"",von:r.freimeldung||"",bem:""}):null; it.zt=r.zutritt||null; it.tm=r.termin||null;
        if(alt!==locSt(it)+"|"+it.zt+"|"+it.tm) geaendert=true; }
      if(it) meta.d[key]=Object.assign({},m||{},neuInhalt?{v:r.version,sig:sig(posObj(it))}:{},(stOffen||stLokal)?{}:{st:normPos(r.status),stQ:undefined}); }
    else if(cl){ const nr=r.ref.slice(3); let o=S.cl.items[nr]; const lokal=!!(m&&o&&sig(clO(o))!==m.sig), stLokal=!!(m&&o&&m.st!==undefined&&locStCl(o)!==m.st&&locStCl(o)!=="freigemeldet");
      const neuInhalt=!offen&&!lokal&&(!m||m.v!==r.version);
      if(neuInhalt){ const dat=r.daten?clone(r.daten):{bis:r.bis||"",bem:"",photos:[]}; if(!o) o=S.cl.items[nr]={st:""}; for(const x of Object.keys(o)) if(!["st","fm","zt","tm"].includes(x)) delete o[x]; Object.assign(o,dat); geaendert=true; }
      if(o&&!stOffen&&!stLokal){ const st=r.status||"offen", alt=locStCl(o)+"|"+o.zt+"|"+o.tm;
        if(st==="freigemeldet"){ if(!o.fm) o.fm={dat:"",zeit:"",von:r.freimeldung||"",bem:""}; } else { if(!(st==="offen"&&!o.st)) o.st=st; if(st==="offen") o.fm=null; }
        o.zt=r.zutritt||null; o.tm=r.termin||null; if(alt!==locStCl(o)+"|"+o.zt+"|"+o.tm) geaendert=true; }
      if(o) meta.d[key]=Object.assign({},m||{},neuInhalt?{v:r.version,sig:sig(clO(o))}:{},(stOffen||stLokal)?{}:{st:r.status||"offen",stQ:undefined}); }
    else if(!offen&&(!m||m.v!==r.version)&&!(m&&docs().get(key)&&sig(docs().get(key).obj)!==m.sig)){ const d=r.daten||{};
      if(key==="kopf"){ for(const x of Object.keys(S)) if(!LOKAL.includes(x)) delete S[x]; const {clbem,...rest}=d; Object.assign(S,clone(rest)); S.cl.bem=clbem||""; }
      else if(key.startsWith("we:")&&S.we[key.slice(3)]){ const w=S.we[key.slice(3)]; w.bem=d.bem||""; w.ohne=!!d.ohne; if(d.olXY) w.olXY=d.olXY; else delete w.olXY; }
      meta.d[key]={v:r.version,sig:sig(key==="kopf"?docs().get("kopf").obj:d)}; geaendert=true; }
    return geaendert; }
  function neuZeichnen(jetzt){ const a=document.activeElement, tippt=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&!a.closest("dialog");
    if((!jetzt&&tippt)||document.querySelector("dialog[open]")){ ruhig=1; return; } ruhig=0;
    stampMods(true); dbPut("state",S); $("#datum").value=iso(S.datum); $("#tln").value=S.tln||"";
    if(view==="cl") renderCL(); else if(view==="we") render(); else if(view==="al") renderAL(); else if(view==="ov") showOv(); else tabs(); }

  async function holen(voll){ if(!SB.ses()||aus||holen.busy) return; holen.busy=true; try{ await holen2(voll); } finally{ holen.busy=false; } }
  async function holen2(voll){ if(!(await sitzungOk())){ anzeigen(); return; }
    if(!meta.bk){ meta.bk={}; voll=true; } window.BK=meta.bk;   // freigegebene Bemerkungen für den Käufer (nur Anzeige und Protokoll)
    const ab=(!voll&&meta.seit)?`&aktualisiert=gt.${enc(new Date(new Date(meta.seit).getTime()-30000).toISOString())}`:"";
    const r1=await api("GET",`/rest/v1/maengel?projekt=eq.${enc(NR)}&select=*&order=aktualisiert.asc${ab}`), r2=await api("GET",`/rest/v1/app_stand?projekt=eq.${enc(NR)}&select=*${ab}`);
    if(!r1.ok||!r2.ok) throw fail(r1.ok?r2:r1,"Laden");
    let n=0, seit=meta.seit; for(const r of [...r2.j,...r1.j]){ if(r.ref!==undefined&&(r.bem_kaeufer||"")!==(meta.bk[r.ref]||"")){ if(r.bem_kaeufer) meta.bk[r.ref]=r.bem_kaeufer; else delete meta.bk[r.ref]; n++; } if(anwenden(r)) n++; if(!seit||r.aktualisiert>seit) seit=r.aktualisiert; }
    meta.seit=seit;
    if(voll||Date.now()-(holen.ref||0)>60000){ holen.ref=Date.now();   // auf anderen Geräten gelöschte Positionen
      const rr=await api("GET",`/rest/v1/maengel?projekt=eq.${enc(NR)}&art=eq.pos&select=ref`); if(rr.ok){ const da=new Set(rr.j.map(x=>x.ref));
        for(const key of Object.keys(meta.d)) if(key.startsWith("p:")&&!da.has(key.slice(2))&&!Q.some(o=>o.key===key)){ const f=findItem(key.slice(2)); if(f){ S.we[f.k].items=S.we[f.k].items.filter(i=>i!==f.it); n++; } delete meta.d[key]; } } }
    n+=await vermerke(); n+=await mieterHolen(); const nm=await meldungen(); n+=nm; n+=await stornoFotos(); n+=await ausFotos();
    const erst=!meta.geladen; meta.geladen=true; await speichernMeta(); letzt=new Date().toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"});
    if(n||erst||ruhig) neuZeichnen(erst); if(erst) pruefen(); anzeigen(); }

  /* Meldungen vom Handy/Büro: Nachher-Fotos und Vermerke an die Position, neue Mängel anlegen.
     Erst "übernehmen" (nur wer das schafft, verarbeitet – keine Doppelten bei mehreren Geräten). */
  async function meldungen(){ if(!nutzer||!["admin","bauleitung"].includes(nutzer.rolle)) return 0;
    const r=await api("GET",`/rest/v1/meldungen?projekt=eq.${enc(NR)}&status=eq.neu&select=id`); if(!r.ok||!r.j.length) return 0;
    const c=await api("PATCH",`/rest/v1/meldungen?id=in.(${r.j.map(x=>x.id).join(",")})&status=eq.neu`,{status:"uebernommen",uebernommen:new Date().toISOString()},REP); if(!c.ok) return 0;
    const L=c.j.sort((a,b)=>String(a.erstellt).localeCompare(String(b.erstellt))); let n=0;
    for(const m of L){ if(m.herkunft==="surface"||m.typ==="vermerk"||(m.typ==="storno"&&(S.vm||[]).some(v=>v.dbid===m.bezug))) continue; const dt=new Date(m.aufgenommen||m.erstellt), dat=dt.toLocaleDateString("de-DE"), zeit=dt.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}), von=m.melder_name||(m.melder||"").split("@")[0].replace(/\./g," ");
      const fotos=(m.fotos||[]).map(p=>"sb:"+p), cl=m.ref&&m.ref.startsWith("cl:")?S.cl.items[m.ref.slice(3)]:null, f=m.ref&&!cl?findItem(m.ref):null;
      if(!["frei","neu"].includes(m.typ)){ const was={abnahme:"abgenommen",ablehnung:"abgelehnt",kein_zutritt:"kein Zutritt",termin:"Termin "+(m.termin_am?new Date(m.termin_am).toLocaleDateString("de-DE"):"")+(m.termin_zeit?" "+m.termin_zeit:""),storno:"Meldung zurückgenommen",notiz:"Zwischenstand",status:"Status "+(m.status_neu||"")}[m.typ]||m.typ;
        const nt=`[${m.herkunft==="buero"?"Büro":"Handy"} ${dat} ${zeit} ${von}] ${was}${m.bemerkung?": "+m.bemerkung:""}`;
        if(cl){ cl.bem=(cl.bem?cl.bem+"\n":"")+nt; n++; } else if(f){ f.it.erlBem=(f.it.erlBem?f.it.erlBem+"\n":"")+nt; n++; } continue; }
      const note=`[${m.herkunft==="buero"?(m.meldeweg==="telefon"?"Büro, telefonisch":"Büro, nachgereicht"):"Handy"} ${dat} ${zeit}${von?" "+von:""}]${m.foto_von?(m.meldeweg==="telefon"?" Gemeldet von "+m.foto_von+".":" Foto von "+m.foto_von+"."):""}${m.bemerkung?" "+m.bemerkung:""}`;
      if(m.typ==="frei"&&cl){ (cl.photos=cl.photos||[]).push(...fotos); cl.bem=(cl.bem?cl.bem+"\n":"")+"freigemeldet "+note; cl.fm={dat,zeit,von,mail:m.melder||"",bem:m.bemerkung||""}; }
      else if(m.typ==="frei"&&f){ (f.it.photosNach=f.it.photosNach||[]).push(...fotos); f.it.erlBem=(f.it.erlBem?f.it.erlBem+"\n":"")+note; f.it.fm={dat,zeit,von,mail:m.melder||"",bem:m.bemerkung||""}; }
      else { const k=S.we[m.bereich]?m.bereich:(S.we.AUS?"AUS":WES[0]), w=S.we[k], no=w.items.reduce((x,i)=>Math.max(x,+i.no||0),0)+1;
        const rm=((ROOMS[k]||[]).find(x=>m.raum_nr!=null&&x.n===m.raum_nr))||((ROOMS[k]||[]).find(x=>m.raum&&x.name.toLowerCase()===String(m.raum).toLowerCase()))||null, hasXY=k===m.bereich&&typeof m.x==="number"&&typeof m.y==="number", i0=w.items.filter(i=>i.neuHandy).length;
        const txt=(m.typ==="frei"?"[Freimeldung ohne zugeordnete Position] ":"")+(m.text||"")+(k!==m.bereich?` (gemeldet für: ${m.bereich}${m.bemerkung?", "+m.bemerkung:""})`:"");
        w.items.push({id:"h"+String(m.id).replace(/-/g,"").slice(0,12),no,x:hasXY?m.x:(rm?rm.x:0.03+0.03*(i0%8)),y:hasXY?m.y:(rm?rm.y:0.04+0.05*Math.floor(i0/8)),raumNr:rm?rm.n:null,raum:rm?rm.name:(m.raum||""),gewerk:m.gewerk||"",text:txt,bis:"",done:false,photos:m.typ==="frei"?[]:fotos,photosNach:m.typ==="frei"?fotos:[],quelle:`Handy ${von} ${dat} ${zeit}`,neuHandy:true}); }
      n++; }
    if(n){ save(); toast(`${n} Meldung(en) vom Handy/Büro übernommen`); } return n; }

  /* Zurückgenommene Freimeldungen (Storno): deren Fotos gelten nicht mehr als Nachher-Fotos. Nichts wird gelöscht –
     die Fotos bleiben im Speicher und in der Meldung (Verlauf), sie hängen nur nicht mehr an der Position. Läuft bei jedem Abgleich (idempotent). */
  async function stornoFotos(){ if(!nutzer||!["admin","bauleitung"].includes(nutzer.rolle)) return 0;
    const r=await api("GET",`/rest/v1/meldungen?projekt=eq.${enc(NR)}&typ=eq.frei&wirkung=eq.storniert&select=ref,fotos`); if(!r.ok||!r.j.length) return 0; let n=0;
    for(const m of r.j){ const weg=new Set((m.fotos||[]).map(p=>"sb:"+p)); if(!weg.size||!m.ref) continue;
      const cl=m.ref.startsWith("cl:")?S.cl.items[m.ref.slice(3)]:null, f=cl?null:findItem(m.ref), t=cl||(f&&f.it), key=cl?"photos":"photosNach"; if(!t) continue;
      const a=t[key]||[], b=a.filter(p=>!weg.has(p)); if(b.length!==a.length){ t[key]=b; n++; } }
    if(n){ save(); toast(`${n} Foto(s) aus zurückgenommener Freimeldung von der Position genommen`); } return n; }
  /* Ausgeblendete Fotos (Tabelle foto_aus, FS 15.12.2026): hängen nicht mehr an der Position – Datei und Eintrag (wer/wann/warum) bleiben. Idempotent bei jedem Abgleich. */
  async function ausFotos(){ if(!nutzer||!["admin","bauleitung"].includes(nutzer.rolle)) return 0;
    const r=await api("GET",`/rest/v1/foto_aus?projekt=eq.${enc(NR)}&select=ref,pfad`); if(!r.ok||!r.j.length) return 0; let n=0;
    for(const a of r.j){ const p="sb:"+a.pfad, cl=a.ref&&a.ref.startsWith("cl:")?S.cl.items[a.ref.slice(3)]:null, f=cl?null:findItem(a.ref), t=cl||(f&&f.it); if(!t) continue;
      for(const key of cl?["photos"]:["photos","photosNach"]){ const L=t[key]||[], b=L.filter(x=>x!==p); if(b.length!==L.length){ t[key]=b; n++; } } }
    if(n){ save(); toast(`${n} ausgeblendete(s) Foto(s) von der Position genommen`); } return n; }
  fotoHook={ async aus(ref,pfad,grund){ if(!SB.ses()||aus||!nutzer){ toast("Bitte erst anmelden"); return false; } if(!navigator.onLine){ toast("Ausblenden geht nur mit Netz"); return false; }
      if(!["admin","bauleitung"].includes(nutzer.rolle)){ toast("Fotos ausblenden darf nur die Bauleitung"); return false; }
      let r; try{ r=await api("POST","/rest/v1/foto_aus",{projekt:NR,ref,pfad,grund}); }catch(e){ toast("Ausblenden fehlgeschlagen (Netz)"); return false; } if(r.ok||r.status===409) return true;
      toast("Ausblenden fehlgeschlagen: "+((r.j&&r.j.message)||r.status)); return false; } };
  /* Mieter je Wohnung (Tabelle mieter, Rechte in der DB) -> S.mieter wie eine geladene Mieterliste; Kontakt nur in der App */
  async function mieterHolen(){ const r=await api("GET",`/rest/v1/mieter?projekt=eq.${enc(NR)}&select=bereich,namen,telefon,email,mietbeginn,leerstand,quelle,stand&order=bereich.asc`); if(!r.ok||!r.j.length) return 0;
    const alt=S.mieter||{}, o={typ:"mieterliste",projekt:CFG.projekt.nr,quelle:r.j[0].quelle||"Mieterliste",stand:r.j[0].stand||"",db:true,mieter:{},mietbeginn:Object.assign({},alt.mietbeginn||{}),kontakt:{}};
    r.j.forEach(m=>{ o.mieter[m.bereich]=m.leerstand?[]:(m.namen||[]); if(m.mietbeginn) o.mietbeginn[m.bereich]=m.mietbeginn; o.kontakt[m.bereich]={tel:m.telefon||"",mail:m.email||"",leer:!!m.leerstand}; });
    if(JSON.stringify(o)===JSON.stringify(alt)) return 0;
    S.mieter=o; (UEW||[]).forEach(k=>{ const u=S.ue&&S.ue[k]; if(u&&!u.abgeschl) uePrefill(k,u); }); save(); return 1; }
  /* Vermerke (Termine/Zutritt): Meldungen typ 'vermerk' – je Gerät in S.vm gespiegelt, Rücknahme per Storno */
  const herkunft=()=>{ const r=nutzer&&nutzer.rolle; return ["admin","bauleitung"].includes(r)?"surface":r==="verwaltung"?"buero":"handy"; };
  const vonName=s=>{ const m=/^(\S+) \((.*)\)$/.exec(s||""); return m?`${m[2]} (${m[1]})`:(s||""); };
  async function vermerke(){ const r=await api("GET",`/rest/v1/meldungen?projekt=eq.${enc(NR)}&typ=eq.vermerk&select=id,client_id,ref,bereich,vermerk_art,bemerkung,frist,melder_name,aufgenommen,erstellt,wirkung`); if(!r.ok) return 0;
    let SM=new Map(); if(r.j.some(m=>m.wirkung==="storniert")){ const st=await api("GET",`/rest/v1/meldungen?projekt=eq.${enc(NR)}&typ=eq.storno&select=bezug,bemerkung,melder_name,erstellt`); if(st.ok) SM=new Map(st.j.map(x=>[x.bezug,x])); }
    const L=S.vm=S.vm||[], f=x=>[x.dbid,x.k,x.ref,x.art,x.text,x.frist,x.an,x.von,x.storno?x.storno.grund+x.storno.von:""].join("|"); let n=0;
    for(const m of r.j){ let v=L.find(x=>x.id===m.client_id); const so=m.wirkung==="storniert"?SM.get(m.id):null;
      const neu={id:m.client_id,dbid:m.id,k:m.bereich,ref:m.ref||null,art:m.vermerk_art,text:m.bemerkung||"",frist:m.frist||"",an:m.aufgenommen||m.erstellt,von:vonName(m.melder_name),
        storno:so?{an:so.erstellt,von:vonName(so.melder_name),grund:so.bemerkung||""}:(v&&v.storno)||null};
      if(!v){ L.push(neu); n++; } else if(f(v)!==f(neu)){ Object.assign(v,neu); n++; } }
    if(n) save(); return n; }
  vmHook={wer:()=>SB.ses()&&!aus&&nutzer?`${nutzer.name} (${nutzer.kuerzel})`:"",
    neu(v){ Q.push({t:"meld",key:"vm:"+v.id,body:{client_id:v.id,projekt:NR,ref:v.ref||null,bereich:v.k,typ:"vermerk",vermerk_art:v.art,bemerkung:v.text,frist:v.frist||null,aufgenommen:v.an}}); speichernQ(); anzeigen(); clearTimeout(holT); holT=setTimeout(senden,800); },
    storno(v){ Q.push({t:"meld",key:"vm:"+v.id,body:{client_id:"s-"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),projekt:NR,typ:"storno",bezug:v.dbid||null,bezugCid:v.id,bemerkung:v.storno.grund,aufgenommen:v.storno.an}}); speichernQ(); anzeigen(); clearTimeout(holT); holT=setTimeout(senden,800); }};

  /* ----- Grundrisse/Geschosse fürs Handy und Büro ----- */
  /* FS 15.12.2026: nicht nur einmal je Objekt – geänderte/neue Pläne, Bereiche oder Räume werden nachgereicht (z. B. Keller AKG0, neuer Lageplan) */
  function plaeneSoll(){ const pf=src=>src?`plaene/${NR}/${fnvHash(src)}.jpg`:null;
    return { b:WES.map(k=>k+"|"+pf(PLANS[k]&&PLANS[k].src)+"|"+(ROOMS[k]||[]).map(r=>r.n+":"+r.name).join(",")).sort().join(";"),
             g:(FLOORS||[]).map((f,i)=>i+"|"+pf(f.src)).join(";") }; }
  async function plaene(){ if(CFG.leitwerk) return; /* Leitwerk: Pläne kommen aus der DB, nicht neu hochladen */ if(!nutzer||!["admin","bauleitung"].includes(nutzer.rolle)) return;
    const soll=plaeneSoll(), sig=fnvHash(soll.b+"#"+soll.g); if(meta.plaene===sig) return;
    const [da,dg]=await Promise.all([api("GET",`/rest/v1/bereiche?projekt=eq.${enc(NR)}&bereich=neq.CL&select=bereich,plan,raeume`),api("GET",`/rest/v1/geschosse?projekt=eq.${enc(NR)}&select=nr,plan&order=nr`)]);
    if(!da.ok||!dg.ok) return;
    const ist={ b:da.j.filter(r=>WES.includes(r.bereich)).map(r=>r.bereich+"|"+r.plan+"|"+(r.raeume||[]).map(x=>x.n+":"+x.name).join(",")).sort().join(";"), g:dg.j.map(r=>r.nr+"|"+r.plan).join(";") };
    if(da.j.filter(r=>WES.includes(r.bereich)).length===WES.length&&ist.b===soll.b&&ist.g===soll.g){ meta.plaene=sig; await speichernMeta(); return; }
    await sbApi("/rest/v1/projekte?on_conflict=nr",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify([{nr:NR,name:CFG.projekt.adresse||CFG.projekt.kurz||NR,ort:CFG.projekt.ort||"",aktualisiert:new Date().toISOString()}])});
    if(!S.sync) S.sync={imp:[]}; if(!S.sync.up||S.sync.upUrl!==SB.url){ S.sync.up={}; S.sync.upUrl=SB.url; } await sbBereiche(t=>{ $("#onSt").textContent=t; }); meta.plaene=sig; await speichernMeta(); }

  /* ----- Anmeldung (eine Sitzung je Nutzer, mit Sicherheitsabfrage) ----- */
  async function anmelden(){ const out=$("#onDlgSt");
    try{ const mail=$("#onMail").value.trim(), pw=$("#onPw").value; if(!mail||!pw) throw new Error("Bitte E-Mail und Passwort eingeben");
      out.textContent="Anmeldung …"; await sbLogin(mail,pw); $("#onPw").value=""; const sid=jwtSid();
      const a=(await api("GET","/rest/v1/sitzungen?select=session_id,geraet,seit")).j||[];
      if(a[0]&&a[0].session_id!==sid&&!(await jaNein(`Du bist bereits auf einem anderen Gerät angemeldet (${a[0].geraet||"unbekannt"}, seit ${new Date(a[0].seit).toLocaleString("de-DE")}).<br><br>Dort abmelden und hier weiterarbeiten?`))){
        try{ await fetch(SB.url+"/auth/v1/logout",{method:"POST",headers:{apikey:SB.key,Authorization:"Bearer "+SB.ses().at}}); }catch(e){} SB.setSes(null); throw new Error("Anmeldung abgebrochen – das andere Gerät bleibt angemeldet."); }
      const ua=navigator.userAgent, br=/Edg\//.test(ua)?"Edge":/Firefox\//.test(ua)?"Firefox":/Chrome\//.test(ua)?"Chrome":/Safari\//.test(ua)?"Safari":"Browser";
      const geraet=(/Windows/.test(ua)?(navigator.maxTouchPoints>0?"Surface/Tablet":"PC"):/iPhone|iPad/.test(ua)?"iPhone/iPad":/Android/.test(ua)?"Android":"Gerät")+" · "+br+" · Abnahme-App "+NR;
      const s=await api("POST","/rest/v1/sitzungen?on_conflict=email",{email:SB.ses().email.toLowerCase(),session_id:sid,geraet,seit:new Date().toISOString()},{Prefer:"resolution=merge-duplicates,return=minimal"}); if(!s.ok) throw fail(s,"Sitzung");
      aus=""; await rolle(true); $("#dlgOn").close(); await lauf(true); }
    catch(e){ out.textContent="Fehler: "+e.message+(navigator.onLine?"":" (kein Netz)"); } }
  // eigene Abfrage statt confirm(): manche Browser(-fenster) unterdrücken Systemabfragen
  function jaNein(html){ return new Promise(res=>{ $("#onJNTxt").innerHTML=html; const d=$("#dlgOnJN"); d.showModal();
    $("#onJa").onclick=()=>{ d.close(); res(true); }; $("#onNein").onclick=()=>{ d.close(); res(false); }; }); }
  async function rolle(frisch){ const em=SB.ses().email; const r=await api("GET",`/rest/v1/nutzer?select=name,kuerzel,rolle,aktiv&email=eq.${enc(em)}`);
    const nu=(r.j||[]).find(x=>x.aktiv!==false);
    if(!nu){ SB.setSes(null); throw new Error(frisch?`Zugang ${em} ist nicht freigegeben (Tabelle „nutzer“).`:"Zugang nicht mehr freigegeben."); }
    if(!["admin","bauleitung"].includes(nu.rolle)){ SB.setSes(null); throw new Error(`Die Abnahme-App ist für Bauleitung und Admin; ${nu.kuerzel} ist „${nu.rolle}“ (bitte Handy-App bzw. Büro-Ansicht nutzen).`); }
    nutzer=nu; try{ localStorage.setItem("igfon_nutzer",JSON.stringify(nu)); }catch(e){} }
  async function abmelden(){ try{ if(SB.ses()&&!aus) await api("DELETE",`/rest/v1/sitzungen?email=eq.${enc(SB.ses().email.toLowerCase())}`,undefined,{Prefer:"return=minimal"}); }catch(e){} SB.setSes(null); nutzer=null; anzeigen(); }
  function dialog(){ const s=SB.ses(); $("#onMail").value=(s&&s.email)||localStorage.getItem("igfsb_mail")||""; $("#onPw").value="";
    $("#onDlgSt").innerHTML=(aus?`<span style="color:#c0392b">${esc(aus)}</span><br>`:"")+(s&&!aus?`<b style="font-size:15px;color:#1b5e20">Angemeldet: ${esc(nutzer?nutzer.name+" ("+nutzer.kuerzel+", "+nutzer.rolle+")":s.email)}</b><br>${esc(s.email)}<br>Mit „Abmelden“ beendest du die Anmeldung auf diesem Gerät; ungespeicherte Änderungen bleiben erhalten und werden nach der nächsten Anmeldung gespeichert.`:"nicht angemeldet")+(Q.length?` · ${Q.length} Änderung(en) warten aufs Speichern`:"")+(s&&!aus&&fotoStand.alle?`<br>Fotos auf diesem Gerät: <b>${fotoStand.da} von ${fotoStand.alle}</b>${fotoStand.da>=fotoStand.alle?" – offline vollständig":" – vor dem Arbeiten ohne Netz abwarten"}`:"")+(s&&!aus&&wer.length?`<br><br><b>Angemeldet (Stand ${esc(uhr(lebenszeichen.t||Date.now()))}):</b><br>`+wer.map(x=>{ const z=werZustand(x); return `${esc(x.kuerzel)} – ${esc(x.name)}${x.ich?" (du)":""} · ${esc(x.geraet||"")} · ${esc(x.ich?"dieses Gerät":z.l)}`; }).join("<br>"):"")+(fehler.length?`<br><span style="color:#c0392b">Nicht gespeichert:<br>${fehler.slice(-8).map(esc).join("<br>")}</span>`:"");
    const an=!!(s&&!aus); $("#onFelder").hidden=an; $("#onGo").hidden=an; $("#onOut").hidden=!s; $("#dlgOn").showModal(); }

  /* ----- Anzeige in der Kopfzeile ----- */
  function anzeigen(){ const b=$("#onSt"); if(!b) return; const s=SB.ses(); let t, c="";
    if(!s||aus){ t=aus?"abgemeldet – neu anmelden":"nicht angemeldet"; c="err"; }
    else if(!navigator.onLine){ t=`offline${Q.length?` · ${Q.length} warten`:""}`; c="warn"; }
    else if(!meta.geladen) t="lädt …";
    else if(Q.length){ t=`speichert … ${Q.length}`; c="warn"; }
    else t=`gespeichert${letzt?" · "+letzt:""}`;
    if(s&&!aus&&fotoStand.alle&&fotoStand.da<fotoStand.alle){ t+=` · Fotos ${fotoStand.da}/${fotoStand.alle}`; if(!c) c="warn"; }
    b.textContent=(nutzer&&s&&!aus?"👤 "+(nutzer.name||nutzer.kuerzel)+" ("+nutzer.kuerzel+") · ":"")+t+(fehler.length?" · !":""); b.className="btn on-st "+(c||"ok"); b.title=(fotoStand.alle?(fotoStand.da>=fotoStand.alle?`Alle ${fotoStand.alle} Fotos auf diesem Gerät – auch offline sichtbar.`:`Fotos werden auf das Gerät geladen: ${fotoStand.da} von ${fotoStand.alle}. Erst danach ohne Netz arbeiten.`)+"\n":"")+"Antippen: Anmeldung, Abmelden, wer ist angemeldet"; zeigeWer(); }

  async function lebenszeichen(jetzt){ if(aus||(!jetzt&&Date.now()-(lebenszeichen.t||0)<55000)) return; lebenszeichen.t=Date.now();
    await api("POST","/rest/v1/rpc/lebenszeichen",{}); const w=await api("POST","/rest/v1/rpc/wer_online",{}); if(w.ok&&Array.isArray(w.j)){ wer=w.j; zeigeWer(); } }
  function werZustand(x){ const z=x.zuletzt&&new Date(x.zuletzt);
    if(z&&Date.now()-z<150000) return {c:"#9be7a0",t:"● "+x.kuerzel,l:"online"};
    if(z&&x.seit&&new Date(x.seit)>z) return {c:"#b8c4cc",t:x.kuerzel,l:"angemeldet seit "+uhr(x.seit)+" (Handy-App/Büro-Ansicht, ohne Online-Signal)"};
    if(z) return {c:"#ffc46b",t:"◐ "+x.kuerzel+" offline seit "+uhr(x.zuletzt),l:"offline seit "+uhr(x.zuletzt)+" – von dort können noch Änderungen nachkommen"};
    return {c:"#b8c4cc",t:x.kuerzel,l:"angemeldet seit "+uhr(x.seit)+" (Handy-App/Büro-Ansicht, ohne Online-Signal)"}; }
  function zeigeWer(){ const el=$("#onWer"); if(!el) return; const L=SB.ses()&&!aus?wer.filter(x=>!x.ich):[];
    el.innerHTML=L.map(x=>{ const z=werZustand(x); return `<span style="color:${z.c};margin-right:10px" title="${esc(x.name+" · "+(x.geraet||"")+" · "+z.l)}">${esc(z.t)}</span>`; }).join(""); }

  /* ----- Versionsprüfung (FS 16.12.2026): die DB (app_version) sagt, welche Online-App aktuell ist ----- */
  function verCmp(a,b){ const A=String(a||"").replace(/^V/i,"").split(".").map(Number), B=String(b||"").replace(/^V/i,"").split(".").map(Number);
    for(let i=0;i<Math.max(A.length,B.length);i++){ const x=A[i]||0, y=B[i]||0; if(x!==y) return x<y?-1:1; } return 0; }
  async function versionPruefen(){ if(Date.now()-(versionPruefen.t||0)<300000) return; versionPruefen.t=Date.now();
    const r=await api("GET","/rest/v1/app_version?app=eq.online&select=version,ordner,hinweis"); if(!r.ok||!Array.isArray(r.j)||!r.j[0]) return;
    const soll=r.j[0], ist=CFG.app.version, alt=verCmp(ist,soll.version)<0; let bar=$("#verBar");
    if(!alt){ if(bar) bar.remove(); return; }
    const txt=`⚠ Veraltete App: Du arbeitest mit ${esc(ist)}, aktuell ist <b>${esc(soll.version)}</b>. Bitte diese Datei schließen und die aktuelle App${soll.ordner?` aus dem Ordner „${esc(soll.ordner)}“`:""} öffnen.${soll.hinweis?" "+esc(soll.hinweis):""}`;
    if(!bar){ document.body.insertAdjacentHTML("afterbegin",`<div id="verBar" style="position:sticky;top:0;z-index:60;background:#c0392b;color:#fff;padding:8px 12px;font-weight:600;font-size:15px;text-align:center"></div>`); bar=$("#verBar"); }
    bar.innerHTML=txt;
    if(!versionPruefen.gezeigt){ versionPruefen.gezeigt=true; let d=$("#dlgVer"); if(!d){ document.body.insertAdjacentHTML("beforeend",`<dialog id="dlgVer"><div class="in" style="max-width:min(520px,92vw)"><p><b>Nicht die aktuelle Version</b></p><p id="verTxt"></p><div class="row"><button class="btn pri" id="verOk" type="button">Verstanden</button></div></div></dialog>`); d=$("#dlgVer"); $("#verOk").onclick=()=>d.close(); }
      $("#verTxt").innerHTML=txt; if(!d.open) d.showModal(); } }
  async function lauf(voll){ if(!SB.ses()||aus) return; try{ if(!nutzer) await rolle(false); await holen(voll); await versionPruefen().catch(()=>{}); await senden(); await plaene(); await lebenszeichen(voll); vorhalten(); kkSenden(); }
    catch(e){ if(!e.netz){ console.warn(e); if(aus) toast(aus); } } finally{ anzeigen(); } }

  /* ----- Kummerkasten (FS 15.12.2026): Rückmeldungen zur App, getrennt von Mängeln; Auswertung wöchentlich ----- */
  const KK={art:"verbesserung",bild:null,ctx:null,Q:JSON.parse(localStorage.getItem("igfkk_q")||"[]")};
  const KKART={fehler:"🐞 Fehler",verbesserung:"✨ Verbesserung",frage:"❓ Frage"};
  const KKST={neu:"neu",geplant:"geplant",umgesetzt:"umgesetzt",beantwortet:"beantwortet",verworfen:"verworfen"};
  const kkSpeichern=()=>localStorage.setItem("igfkk_q",JSON.stringify(KK.Q));
  function kkKontext(){ const md={ab:"Mängelabarbeitung",abn:"Abnahme",ue:"Übergabe"}[MODE]||MODE;
    const tb=document.querySelector("#tabs button.on"), tc=tb&&tb.cloneNode(true); tc&&tc.querySelectorAll("span").forEach(x=>x.remove()); const vt=(tc&&tc.textContent)||view, f=selId&&S?findItem(selId):null;
    const dl=document.querySelector("dialog[open]"), ua=navigator.userAgent;
    const ger=/iPad|Macintosh.*Mobile/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?"iPad":/iPhone/.test(ua)?"iPhone":/Android/.test(ua)?"Android":/Windows/.test(ua)?(navigator.maxTouchPoints>1?"Surface/Touch":"PC"):"anderes";
    return {objekt:NR,modus:md,ansicht:String(vt).replace(/\s+/g," ").trim().slice(0,60),bereich:view==="we"&&cur&&S?TABN(cur):null,
      position:f?`${TABN(f.k)} Pos. ${f.it.no}`:null,dialog:dl&&dl.id||null,app:APPVER+" · "+APPSTAND,geraet:ger,breite:innerWidth+"×"+innerHeight}; }
  function kkCtxTxt(c){ return [`<b>${esc(c.objekt)}</b>`,esc(c.modus),esc(c.ansicht),c.bereich&&("Bereich <b>"+esc(c.bereich)+"</b>"),c.position&&esc(c.position),"App "+esc(c.app),esc(c.geraet),nutzer&&esc(nutzer.kuerzel)].filter(Boolean).join(" · "); }
  function kkOeffnen(){ KK.ctx=kkKontext(); KK.bild=null; $("#kkCtx").innerHTML="Wird automatisch mitgeschickt:<br>"+kkCtxTxt(KK.ctx); $("#kkTxt").value=""; $("#kkDr").checked=false; $("#kkBildSt").textContent="";
    kkArt(KK.art); $("#kkAdm").hidden=!(nutzer&&nutzer.rolle==="admin"); $("#kkMeinL").innerHTML=""; $("#dlgKK").showModal(); }
  function kkArt(a){ KK.art=a; document.querySelectorAll("#kkArt button").forEach(b=>b.classList.toggle("on",b.dataset.a===a)); }
  async function kkBild(file){ if(!file) return; const u=await new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(file); });
    try{ KK.bild=await small(u,1400,.7); }catch(e){ KK.bild=null; } $("#kkBildSt").textContent=KK.bild?"✓ Bild angehängt":"Bild konnte nicht gelesen werden"; }
  async function kkAbsenden(){ const t=$("#kkTxt").value.trim(); if(!t){ toast("Bitte kurz beschreiben, worum es geht"); return; }
    const dr=$("#kkDr").checked; if(dr&&!confirm("Wirklich dringend? Frank bekommt sofort eine Mail. Nur verwenden, wenn die App die Arbeit blockiert oder Daten falsch werden.")) return;
    KK.Q.push({client_id:"kk_"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),projekt:NR,art:KK.art,text:t,kontext:KK.ctx,bild:KK.bild,dringend:dr}); kkSpeichern();
    $("#dlgKK").close(); const n=await kkSenden(); toast(n?"Danke – Rückmeldung gesendet":"Gespeichert – wird gesendet, sobald Netz da ist"); }
  async function kkSenden(){ if(kkSenden.busy||!KK.Q.length||!SB.ses()||aus) return 0; kkSenden.busy=true; let n=0;
    try{ while(KK.Q.length){ const r=await api("POST","/rest/v1/rueckmeldungen",KK.Q[0],{Prefer:"return=minimal"});
        if(!r.ok&&!(r.status===409)){ if(r.status>=400&&r.status<500&&r.status!==401){ fehler.push("Rückmeldung: "+((r.j&&r.j.message)||r.status)); KK.Q.shift(); kkSpeichern(); continue; } break; }
        KK.Q.shift(); kkSpeichern(); n++; } }catch(e){} finally{ kkSenden.busy=false; kkLeiste(); } return n; }
  function kkLeiste(){ const w=$("#kkWart"); if(w) w.textContent=KK.Q.length?`${KK.Q.length} wartet auf Netz`:""; }
  const kkZeit=s=>new Date(s).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  async function kkMeine(){ const L=$("#kkMeinL"); L.innerHTML="<small>lade …</small>";
    const r=await api("GET",`/rest/v1/rueckmeldungen?email=eq.${enc(SB.ses().email.toLowerCase())}&select=erstellt,art,text,status,antwort,version,dringend&order=erstellt.desc&limit=30`).catch(()=>({ok:false}));
    L.innerHTML=!r.ok?"<small>Nicht erreichbar (offline?)</small>":!r.j.length?"<small>Noch keine eigenen Rückmeldungen.</small>":r.j.map(x=>`<div class="kkm"><span class="kks ${x.status}">${KKST[x.status]}${x.status==="umgesetzt"&&x.version?" in "+esc(x.version):""}</span> <small>${kkZeit(x.erstellt)} · ${KKART[x.art]}</small><br>${esc(x.text)}${x.antwort?`<br><i>Antwort: ${esc(x.antwort)}</i>`:""}</div>`).join(""); }
  let KKA=[];
  async function kkAuswertung(){ $("#dlgKK").close(); $("#dlgKKA").showModal(); $("#kkAL").innerHTML="lade …";
    const r=await api("GET","/rest/v1/rueckmeldungen?select=id,erstellt,kuerzel,projekt,art,text,kontext,bild,status,antwort,version,dringend,mail_gesendet,mail_fehler&order=erstellt.desc&limit=500").catch(()=>({ok:false}));
    if(!r.ok){ $("#kkAL").textContent="Nicht erreichbar (offline?)"; return; } KKA=r.j.sort((a,b)=>(b.dringend&&["neu","geplant"].includes(b.status))-(a.dringend&&["neu","geplant"].includes(a.status))); kkAZeigen(); }
  function kkAZeigen(){ const fz=$("#kkFZ").value, fa=$("#kkFA").value, fs=$("#kkFS").value, ab=fz==="alle"?0:Date.now()-(+fz)*864e5;
    const L=KKA.filter(x=>(!ab||new Date(x.erstellt)>=ab||(x.dringend&&["neu","geplant"].includes(x.status)))&&(!fa||fa!=="dringend"||x.dringend)&&(!fa||fa==="dringend"||x.art===fa)&&(!fs||(fs==="offen"?["neu","geplant"].includes(x.status):x.status===fs)));
    $("#kkAN").textContent=`${L.length} von ${KKA.length}`;
    $("#kkAL").innerHTML=L.length?`<table class="kkt"><tr><th>Wann / Wer</th><th>Art</th><th>Wo</th><th>Text</th><th>Status / Antwort</th></tr>${L.map(x=>{ const c=x.kontext||{};
      const fertig=["umgesetzt","beantwortet"].includes(x.status), farbe=fertig?"background:#e3f4e6;border-left:6px solid #2e7d32":x.status==="verworfen"?"background:#eef0f2;color:#6b7785;border-left:6px solid #9aa4ae":x.dringend?"background:#fdecea;border-left:6px solid #c0392b":x.status==="geplant"?"background:#fff6dc;border-left:6px solid #e6a100":"border-left:6px solid #c0392b";
      return `<tr data-id="${x.id}" style="${farbe}"><td>${fertig?'<b style="color:#2e7d32">✓ erledigt</b><br>':""}${x.dringend?`<b style="color:var(--acc)">🚨 dringend</b><br><small>${x.mail_gesendet?"Mail "+kkZeit(x.mail_gesendet):x.mail_fehler?"Mail-Fehler: "+esc(x.mail_fehler):"Mail ausstehend"}</small><br>`:""}${kkZeit(x.erstellt)}<br><small>${esc(x.kuerzel)} · ${esc(c.geraet||"")}</small></td><td>${KKART[x.art].split(" ")[0]}</td>
      <td>${esc(x.projekt||"")} · ${esc(c.modus||"")}<br><small>${esc([c.ansicht,c.bereich,c.position].filter(Boolean).join(" · "))}<br>App ${esc(c.app||"")}</small></td>
      <td>${esc(x.text).replace(/\n/g,"<br>")}${x.bild?`<br><img src="${x.bild}" style="max-width:160px;max-height:120px;margin-top:4px;cursor:zoom-in" onclick="window.open().document.write('<img src=&quot;'+this.src+'&quot; style=max-width:100%>')">`:""}</td>
      <td><select data-f="status">${Object.keys(KKST).map(s=>`<option ${s===x.status?"selected":""}>${s}</option>`).join("")}</select>
      <input data-f="version" placeholder="Version" value="${esc(x.version||"")}" style="width:70px"><br><textarea data-f="antwort" rows="2" placeholder="Antwort an Absender" style="width:100%">${esc(x.antwort||"")}</textarea>
      <button class="btn" data-f="ok" type="button">Speichern</button></td></tr>`; }).join("")}</table>`:"<p>Keine Einträge für diesen Filter.</p>";
    $("#kkAL").querySelectorAll("button[data-f=ok]").forEach(b=>b.onclick=async()=>{ const tr=b.closest("tr"), v=f=>tr.querySelector(`[data-f=${f}]`).value.trim();
      const body={status:v("status"),version:v("version")||null,antwort:v("antwort")||null};
      const r=await api("PATCH",`/rest/v1/rueckmeldungen?id=eq.${tr.dataset.id}`,body,REP).catch(()=>({ok:false}));
      if(r.ok&&r.j&&r.j.length){ Object.assign(KKA.find(x=>x.id===tr.dataset.id),body); toast("Gespeichert"); kkAZeigen(); } else toast("Nicht gespeichert"+(r.j&&r.j.message?": "+r.j.message:"")); }); }
  function kkCsv(){ const q=s=>'"'+String(s??"").replace(/"/g,'""')+'"';
    const rows=[["erstellt","kuerzel","projekt","art","modus","ansicht","bereich","position","app","geraet","text","status","version","antwort"].join(";")].concat(KKA.map(x=>{ const c=x.kontext||{}; return [x.erstellt,x.kuerzel,x.projekt,x.art,c.modus,c.ansicht,c.bereich,c.position,c.app,c.geraet,x.text,x.status,x.version,x.antwort].map(q).join(";"); }));
    const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.join("\r\n")],{type:"text/csv"})); a.download="Kummerkasten_"+new Date().toISOString().slice(0,10)+".csv"; a.click(); }
  function kkStart(){ const css=document.createElement("style");
    css.textContent=`body::after{content:"";display:block;height:calc(48px + env(safe-area-inset-bottom))}main,#absView,#ovView,#alView,#vgView{height:calc(100% - 152px)}@media (max-width:900px){main{height:auto}}#toast{bottom:52px}#kkBar{position:fixed;left:0;right:0;bottom:0;z-index:40;height:40px;background:var(--dark);display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:0 10px calc(env(safe-area-inset-bottom)) 10px;box-sizing:content-box}
#kkBar button{background:#e6a100;color:#1d2733;border:0;border-radius:16px;padding:6px 14px;font-weight:600;font-size:14px}#kkWart{color:#f5d27a;font-size:12px}
#dlgKK .in{max-width:min(520px,94vw)}#kkCtx{background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font-size:13px;color:var(--mut);margin:8px 0}#kkCtx b{color:var(--fg)}
#kkArt{display:flex;gap:8px;margin:8px 0}#kkArt button{flex:1;padding:12px 4px;border:1px solid var(--line);border-radius:8px;background:#fff;font-size:15px}#kkArt button.on{border:2px solid var(--acc);font-weight:700;background:var(--sel)}
#kkTxt{width:100%;box-sizing:border-box;min-height:96px;font:inherit;padding:8px;border:1px solid var(--line);border-radius:8px}
.kkm{border-top:1px solid var(--line);padding:6px 0;font-size:13px}.kks{border-radius:10px;padding:1px 8px;color:#fff;font-size:12px;background:#5b6b7b}.kks.neu{background:var(--acc)}.kks.geplant{background:#e6a100}.kks.umgesetzt,.kks.beantwortet{background:var(--ok)}
.kkt{border-collapse:collapse;width:100%;font-size:13px}.kkt th,.kkt td{border-bottom:1px solid var(--line);padding:6px;text-align:left;vertical-align:top}.kkt th{background:#eef1f4;position:sticky;top:0}`;
    document.head.appendChild(css);
    document.body.insertAdjacentHTML("beforeend",`<div id="kkBar"><span id="kkWart"></span><button id="kkGo" type="button" title="Fehler, Idee oder Frage zur App melden – der aktuelle Ort in der App wird automatisch mitgeschickt">💡 Idee / Fehler melden</button></div>
<dialog id="dlgKK"><div class="in"><p style="margin:0"><b style="font-size:18px">💡 Kummerkasten</b><br><small>Fehler, Idee oder Frage zur App – geht nur an das App-Team, nicht in Berichte. Auswertung wöchentlich.</small></p>
<div id="kkCtx"></div><div id="kkArt"><button type="button" data-a="fehler">🐞 Fehler</button><button type="button" data-a="verbesserung">✨ Verbesserung</button><button type="button" data-a="frage">❓ Frage</button></div>
<label style="display:block;margin:6px 0;padding:8px;border:2px solid var(--acc);border-radius:8px;color:var(--acc);font-weight:600;cursor:pointer"><input type="checkbox" id="kkDr"> 🚨 Dringend – blockiert die Arbeit (Frank bekommt sofort eine Mail)</label>
<textarea id="kkTxt" placeholder="Was ist aufgefallen? Was wäre besser?"></textarea>
<div class="row" style="flex-wrap:wrap"><label class="btn" style="cursor:pointer">📷 Bild/Screenshot<input id="kkBild" type="file" accept="image/*" hidden></label><span id="kkBildSt" style="align-self:center;font-size:13px"></span></div>
<div class="row"><button class="btn pri" id="kkSend" type="button" style="flex:1">Absenden</button><button class="btn" id="kkNo" type="button">Abbrechen</button></div>
<p style="margin:8px 0 0;font-size:13px"><a href="#" id="kkMein">Meine Rückmeldungen anzeigen</a><span id="kkAdm" hidden> · <a href="#" id="kkAuswG">Auswertung (Admin)</a></span></p><div id="kkMeinL"></div></div></dialog>
<dialog id="dlgKKA" style="width:min(1100px,96vw)"><div class="in"><p style="margin:0"><b style="font-size:18px">💡 Kummerkasten – Auswertung</b> <small id="kkAN"></small></p>
<div class="row" style="flex-wrap:wrap"><select id="kkFZ"><option value="7">letzte 7 Tage</option><option value="14">letzte 14 Tage</option><option value="alle">alle</option></select>
<select id="kkFA"><option value="">alle Arten</option><option value="dringend">🚨 nur dringende</option>${Object.entries(KKART).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>
<select id="kkFS"><option value="">jeder Status</option><option value="offen">offen (neu + geplant)</option>${Object.keys(KKST).map(s=>`<option>${s}</option>`).join("")}</select>
<button class="btn" id="kkCsv" type="button">Als CSV (Excel)</button><button class="btn" id="kkAZu" type="button" style="margin-left:auto">Schließen</button></div>
<div id="kkAL" style="max-height:70vh;overflow:auto"></div></div></dialog>`);
    $("#kkGo").onclick=kkOeffnen; $("#kkNo").onclick=()=>$("#dlgKK").close(); $("#kkSend").onclick=kkAbsenden;
    $("#kkArt").onclick=e=>{ const b=e.target.closest("button"); if(b) kkArt(b.dataset.a); };
    $("#kkBild").onchange=e=>kkBild(e.target.files[0]);
    $("#kkMein").onclick=e=>{ e.preventDefault(); kkMeine(); }; $("#kkAuswG").onclick=e=>{ e.preventDefault(); kkAuswertung(); };
    ["#kkFZ","#kkFA","#kkFS"].forEach(s=>$(s).onchange=kkAZeigen); $("#kkCsv").onclick=kkCsv; $("#kkAZu").onclick=()=>$("#dlgKKA").close();
    kkLeiste(); }

  async function start(){ meta=Object.assign(meta,await dbGet("onmeta")||{}); window.BK=meta.bk||{}; Q=await dbGet("onq")||[]; try{ nutzer=JSON.parse(localStorage.getItem("igfon_nutzer")||"null"); }catch(e){}
    const css=document.createElement("style"); css.textContent=".on-st{font-size:14px;font-weight:600}.on-st.ok{background:#e8f5e9;color:#1b5e20;border-color:#2e7d32}.on-st.warn{background:#f6c343;color:#222}.on-st.err{background:#c0392b;color:#fff}"; document.head.appendChild(css);
    document.body.insertAdjacentHTML("beforeend",`<dialog id="dlgOn"><div class="in" style="min-width:min(440px,90vw)"><p><b>Anmeldung ${esc(NR)}</b><br><small>Gemeinsamer Stand aus der Datenbank. Ohne Netz arbeitest du weiter; gespeichert wird, sobald wieder Verbindung besteht.</small></p>
      <div id="onFelder"><label>E-Mail<input id="onMail" type="email" style="width:100%"></label><label>Passwort<input id="onPw" type="password" style="width:100%"></label></div><p id="onDlgSt" style="font-size:13px;color:var(--mut)"></p>
      <div class="row"><button class="btn pri" id="onGo" type="button">Anmelden</button><button class="btn" id="onOut" type="button">Abmelden</button><button class="btn" id="onNo" type="button">Schließen</button></div></div></dialog>
      <dialog id="dlgOnJN"><div class="in" style="max-width:min(480px,92vw)"><p id="onJNTxt"></p><div class="row"><button class="btn pri" id="onJa" type="button">Ja, hier weiterarbeiten</button><button class="btn" id="onNein" type="button">Nein, abbrechen</button></div></div></dialog>
      <dialog id="dlgOnH"><div class="in" style="max-width:min(560px,92vw)"><p><b>Status zwischenzeitlich auch anderweitig gemeldet</b></p><div id="onHTxt" style="font-size:14px"></div><div class="row"><button class="btn pri" id="onHOk" type="button">Verstanden</button></div></div></dialog>
      <dialog id="dlgOnK"><div class="in" style="max-width:min(520px,92vw)"><p><b>Zwischenzeitlich geändert</b></p><p id="onKTxt"></p><div class="row"><button class="btn pri" id="onKMein" type="button">Meine Änderung behalten</button><button class="btn" id="onKAnd" type="button"></button></div></div></dialog>`);
    const sb=$("#bSync"); if(sb) sb.hidden=true;
    const md=document.querySelector(".modes"); (md||sb)&&(md||sb).insertAdjacentHTML("afterend",`<button class="btn on-st" id="onSt" title="Angemeldeter Benutzer und Speicherstand – antippen zum Abmelden oder Anmelden" style="margin-left:12px"></button><span id="onWer" style="margin:0 auto 0 12px;font-size:13px;font-weight:600;align-self:center"></span>`);
    $("#onSt").onclick=dialog; $("#onGo").onclick=anmelden; $("#onNo").onclick=()=>$("#dlgOn").close(); $("#onOut").onclick=async()=>{ await abmelden(); $("#dlgOn").close(); };
    $("#onHOk").onclick=()=>{ $("#dlgOnH").close(); hinweise(); neuZeichnen(true); };
    $("#onPw").addEventListener("keydown",e=>{ if(e.key==="Enter") anmelden(); });
    window.addEventListener("online",()=>lauf(false)); window.addEventListener("offline",anzeigen);
    document.addEventListener("visibilitychange",()=>{ if(!document.hidden) lauf(false); });
    // auch im Hintergrund weiter abgleichen (Fenster verdeckt, anderer Tab, Wechsel zwischen Rechnern) – dann nur jede Minute
    let tick=0; setInterval(()=>{ tick++; if(!document.hidden||tick%3===0) lauf(false); },20000);
    kkStart();
    anzeigen(); if(SB.ses()) lauf(!meta.geladen); else dialog(); }

  return {start,pruefen,foto,anzeigen,isSb,alleBytes,
    async bilder(){ for(let i=0;i<900&&(PEND.size||[...document.querySelectorAll("#report img")].some(x=>x.dataset.sb&&x.getAttribute("src")&&!x.complete));i++) await new Promise(r=>setTimeout(r,100)); },
    _t:{get meta(){return meta},get Q(){return Q},get fehler(){return fehler},get wer(){return wer},lz:lebenszeichen,werZustand,vorhalten,get fotoStand(){return fotoStand},kk:KK,kkSenden,kkKontext,docs,holen,senden,pruefen,plaene}};
})();
/* Einhängen in die Surface-App */
{ const _save=save; save=function(){ _save(); clearTimeout(save.onT); save.onT=setTimeout(()=>ON.pruefen(),400); };
  let gestartet=false; const _init2=init2; init2=function(){ _init2(); if(!gestartet){ gestartet=true; ON.start(); } else ON.pruefen(); };
  const _small=small; small=async function(src,max,q){ return _small(ON.isSb(src)?await ON.foto(src.slice(3)):src,max,q); };
  lastExp=()=>Date.now();
  // „Fotos exportieren“: Fotos liegen als Pfad im Stand -> vorher als Bytes bereitstellen
  let EXP=null; const _b64=b64bytes; b64bytes=function(u){ return (EXP&&ON.isSb(u))?(EXP.get(u.slice(3))||new Uint8Array(0)):_b64(u); };
  const bz=document.getElementById("bZip"), _zip=bz&&bz.onclick;
  if(_zip) bz.onclick=async e=>{ toast("Fotos werden zusammengestellt …"); const {M,fehlt}=await ON.alleBytes();
    if(fehlt) toast(`${fehlt} Foto(s) nicht verfügbar (offline und nicht auf dem Gerät) – fehlen im ZIP`); EXP=M; try{ await _zip.call(bz,e); } finally{ EXP=null; } };   // „Sicherung fällig!“ entfällt: der Stand liegt in der Datenbank
  const _print=window.print.bind(window); window.print=function(){ toast("Fotos werden geladen …"); ON.bilder().then(_print); }; }

/* ---------- Start ---------- */

const dl2=document.createElement("datalist"); dl2.id="raeume"; dl2.innerHTML=["Flur","Wohnen/Essen/Kochen","Küche","Eltern","Kind","Kind 1","Kind 2","Bad","Bad 2","Abstell","Balkon","Loggia","Terrasse","Dachterrasse","Laubengang","Wohnungseingang"].map(g=>`<option value="${g}">`).join(""); document.body.appendChild(dl2);
function ensure(){ if(!S.cl) S.cl={items:{},bem:""}; CHECK.forEach(c=>{ if(!S.cl.items[c.nr]) S.cl.items[c.nr]={st:"",bis:c.termin&&c.termin!=="–"?c.termin:"",bem:"",photos:[]}; });  WES.forEach(k=>{ if(!S.we[k]) S.we[k]={items:[],bem:"",ohne:false}; }); if(!S.ue) S.ue={}; }
function init2(){ ensure(); SIGM.clear(); stampMods(true); $("#datum").value=iso(S.datum); $("#tln").value=S.tln||""; showOv(); setMode(MODE); }
{ const o=GWF.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join(""); $("#fGw").innerHTML+='' ; $("#fGw").insertAdjacentHTML("beforeend",o); $("#aGw").insertAdjacentHTML("beforeend",o); $("#aBe").insertAdjacentHTML("beforeend",WES.map(k=>`<option value="${k}">${esc(TABN(k))}</option>`).join("")); }
function modeWahl(m){ if(m==="ab"||FREI[m]){ setMode(m); return; }
  const T={abn:["Abnahme","Hier werden neue Mängel aufgenommen und Text, Ort, Gewerk oder Fotos geändert. Mängel abarbeiten (erledigt melden, wieder öffnen, Status der Checkliste) geht nur in der Mängelabarbeitung."],
           ue:["Übergabe","Übergabe an Nutzer (Einzug/Mietbeginn) mit Protokoll und Unterschriften. Für die Mängelabarbeitung nicht benötigt."]}[m];
  const d=document.createElement("dialog"); d.innerHTML=`<div class="in"><p><b>${T[0]} ist gesperrt.</b></p><p>${T[1]}</p>
    <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0"><input type="checkbox" id="spOk" style="width:auto;margin-top:3px"> <span>Ich möchte bewusst in „${T[0]}“ arbeiten.</span></label>
    <div class="row"><button class="btn pri" id="spGo" disabled>${T[0]} entsperren</button><button class="btn" id="spNo">In Mängelabarbeitung bleiben</button></div></div>`;
  document.body.appendChild(d); const zu=()=>{ d.close(); d.remove(); };
  d.querySelector("#spOk").onchange=e=>{ d.querySelector("#spGo").disabled=!e.target.checked; };
  d.querySelector("#spGo").onclick=()=>{ zu(); FREI[m]=true; sperrUI(); setMode(m); };
  d.querySelector("#spNo").onclick=zu; d.showModal(); }
function sperrUI(){ $("#mAbn").textContent="Abnahme"+(FREI.abn?"":" 🔒"); $("#mUe").textContent="Übergabe"+(FREI.ue?"":" 🔒"); }
/* Abarbeiten nur in der Mängelabarbeitung: aus anderen Modi mit Abfrage dorthin wechseln, an dieselbe Stelle */
function zurAbarbeitung(txt,lab,fn){ askYes(txt,lab||"Zur Mängelabarbeitung",()=>{ setMode("ab"); if(fn) fn(); }); }
$("#mAbn").onclick=()=>modeWahl("abn"); $("#mAb").onclick=()=>modeWahl("ab"); $("#mUe").onclick=()=>modeWahl("ue"); sperrUI();
$("#fSt").onchange=e=>{FST=e.target.value; render();}; $("#fGw").onchange=e=>{FGW=e.target.value; render();};
$("#bNext").onclick=()=>nextOpen(selId||"");
["aSt","aGw","aBe"].forEach(id=>$("#"+id).onchange=renderAL); $("#bGwPdf").onclick=gwPdf;
/* Sprung aus Leitwerk direkt in einen Mangel (app.html?p=…&r=<ref>): Mängelabarbeitung, Bereich öffnen, Position markieren */
function springeZu(ref){ if(ref.startsWith("cl:")){ showCL(); return; } let n=0; const t=setInterval(()=>{ const f=findItem(ref); n++;
  if(f){ clearInterval(t); if(MODE!=="ab") setMode("ab"); FST=f.it.done?"":"o"; FGW=""; try{ $("#fSt").value=FST; $("#fGw").value=""; }catch(e){} cur=f.k; selId=ref; showMain(); render(); setTimeout(()=>{ select(ref); const e=$("#it_"+ref); if(e){ e.scrollIntoView({block:"center"}); e.classList.add("lwSprung"); setTimeout(()=>e.classList.remove("lwSprung"),4000); } },120); toast(`${TABN(f.k)} · Pos. ${f.it.no} geöffnet`); }
  else if(n>=60){ clearInterval(t); toast("Position nicht gefunden – bitte in der Liste suchen"); } },300); }
(async()=>{ await openDB(); S=await dbGet("state")||fresh(); init2(); if(window.LW&&LW.REF) springeZu(LW.REF); if(!idb) toast("Achtung: Browser-Speicher nicht verfügbar – regelmäßig Sicherung speichern"); })();
window.addEventListener("beforeunload",()=>{ stampMods(); if(idb) dbPut("state",S); });
