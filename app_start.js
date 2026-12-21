/* IGF Leitwerk – Start der Abnahme-App für ein Objekt (app.html?p=<Objekt-Nr.>).
   Lädt das Startpaket aus objekt_daten (Einstellungen, Pläne, Räume, Geschosse, Checkliste, Gutachtenbilder),
   übernimmt die Leitwerk-Anmeldung und startet danach die gewohnte App (app.js). Nur Code, keine Daten. */
(function(){
const SB="https://nsmpdpvlrgkmjjpxvwlw.supabase.co";
// Öffentlicher Schlüssel (publishable), für den Browser vorgesehen; geschützt wird über Anmeldung, Sitzungsregel und Zugriffsregeln.
const KEY="sb_publishable_7t4LreFuSLby4nNzJe_kEQ_tArlNadD";
const SK="igfsb_ses";   // gemeinsame Sitzung von Leitwerk-Übersicht und App (gleiche Adresse)
const enc=encodeURIComponent;
const P=new URLSearchParams(location.search).get("p")||"", REF=new URLSearchParams(location.search).get("r")||"";   // r: Position, in die gesprungen wird (aus Leitwerk)
const box=document.createElement("div");
box.id="lwLaden"; box.innerHTML='<div><b>IGF Leitwerk</b><br><span id="lwLadenTxt">Objekt wird geladen …</span></div>';
document.body.appendChild(box);
const txt=t=>{ const e=document.getElementById("lwLadenTxt"); if(e) e.textContent=t; };
const zurueck=(msg)=>{ if(msg) sessionStorage.setItem("lw_hinweis",msg); location.href="./"; };
let SES=null; try{ SES=JSON.parse(localStorage.getItem(SK)||"null"); }catch(e){}
if(!SES||!P){ zurueck(P?"Bitte zuerst anmelden.":""); return; }
async function token(){
  if(Date.now()<SES.exp) return SES.at;
  const r=await fetch(SB+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:SES.rt})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){ localStorage.removeItem(SK); throw Object.assign(new Error("Sitzung abgelaufen – bitte neu anmelden"),{weg:true}); }
  SES=Object.assign(SES,{at:j.access_token,rt:j.refresh_token,exp:Date.now()+((j.expires_in||3600)-60)*1000}); localStorage.setItem(SK,JSON.stringify(SES)); return SES.at; }
async function J(path){ const t=await token(); const r=await fetch(SB+path,{headers:{apikey:KEY,Authorization:"Bearer "+t}}); if(!r.ok) throw new Error(r.status+" "+(await r.text()).slice(0,160)); return r.json(); }
async function bildData(pfad){ const t=await token(); const r=await fetch(SB+"/storage/v1/object/authenticated/fotos/"+pfad,{headers:{apikey:KEY,Authorization:"Bearer "+t}});
  if(!r.ok) return null; const b=await r.blob(); return await new Promise(res=>{ const f=new FileReader(); f.onload=()=>res(f.result); f.onerror=()=>res(null); f.readAsDataURL(b); }); }

(async()=>{ try{
  const nu=(await J(`/rest/v1/nutzer?select=email,name,kuerzel,rolle,aktiv&email=eq.${enc(SES.email)}`)).find(x=>x.aktiv!==false);
  if(!nu) return zurueck("Abgemeldet: Mit deinem Zugang wurde sich auf einem anderen Gerät angemeldet, oder der Zugang ist gesperrt.");
  if(nu.rolle!=="admin") return zurueck("IGF Leitwerk ist noch nicht für dich freigeschaltet.");
  const od=(await J(`/rest/v1/objekt_daten?projekt=eq.${enc(P)}&select=*`))[0];
  if(!od) return zurueck(`Für ${P} ist noch kein Startpaket in der Datenbank.`);
  // Bilder (Grundrisse, Geschosspläne, Gutachtenbilder) aus dem Speicher holen
  const pfade=new Set(); const sb=s=>typeof s==="string"&&s.startsWith("sb:");
  Object.values(od.plans||{}).forEach(v=>sb(v.src)&&pfade.add(v.src.slice(3)));
  (od.floors||[]).forEach(f=>sb(f.src)&&pfade.add(f.src.slice(3)));
  Object.values(od.gut||{}).forEach(v=>sb(v)&&pfade.add(v.slice(3)));
  const D={}, L=[...pfade]; let n=0, fehl=0;
  const lauf=async()=>{ while(L.length){ const p=L.shift(); D[p]=await bildData(p); if(!D[p]) fehl++; n++; txt(`Pläne und Bilder ${n}/${pfade.size} …`); } };
  await Promise.all([lauf(),lauf(),lauf(),lauf()]);
  const res=s=>sb(s)?(D[s.slice(3)]||""):s;
  const PLANS={}; for(const k in od.plans) PLANS[k]={src:res(od.plans[k].src)};
  const FLOORS=(od.floors||[]).map(f=>Object.assign({},f,{src:res(f.src)}));
  const GUT={}, GUTPFAD={}; for(const k in od.gut){ GUT[k]=res(od.gut[k]); if(sb(od.gut[k])) GUTPFAD[k]=od.gut[k].slice(3); if(!GUT[k]) delete GUT[k]; }
  const ver=(await (await fetch("app_version.txt",{cache:"no-cache"})).text()).trim();
  const cfg=Object.assign({},od.cfg);
  cfg.app=Object.assign({},cfg.app||{},{version:ver,stand:new Date(od.aktualisiert).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).replace(",","")});
  cfg.online=true; cfg.leitwerk=true; cfg.sync={url:SB,key:KEY}; cfg.speicherName=(cfg.speicherName||("igf"+P.replace(/\W/g,"")))+"lw";
  window.LW={REF,CFG:cfg,PLANS,ROOMS:od.rooms||{},FLOORS,CHECK:od.check||[],GUT,GUTPFAD,NUTZER:nu};
  // Anmeldung an die App übergeben (gleiche Sitzung, keine zweite Anmeldung)
  localStorage.setItem("igfsb_mail",SES.email);
  localStorage.setItem("igfon_nutzer",JSON.stringify({name:nu.name,kuerzel:nu.kuerzel,rolle:nu.rolle}));
  txt("App wird gestartet …");
  let code=await (await fetch("app.js",{cache:"no-cache"})).text();
  code=code.split("§ENTW§").join(String((cfg.app&&cfg.app.entwickelt)||"IGF"));
  const s=document.createElement("script"); s.textContent=code; document.body.appendChild(s);
  document.title=`${cfg.projekt.nr} ${cfg.projekt.kurz||""} – IGF Leitwerk`;
  const a=document.getElementById("hAdr"); if(a) a.textContent=cfg.projekt.adresse||cfg.projekt.ort||"";
  kopf(cfg,nu);
  if(fehl) console.warn("Leitwerk: Bilder nicht geladen:",fehl);
  box.remove();
}catch(e){ if(e.weg) return zurueck(e.message); txt("Fehler beim Laden: "+e.message); } })();

function kopf(cfg,nu){ const h=document.querySelector("header"); if(!h) return;
  const d=document.createElement("div"); d.className="lwbar";
  d.innerHTML=`<a href="./" title="zur Übersicht"><img src="igf_logo_weiss.svg" alt="IGF"></a><a class="wm" href="./"><svg viewBox="0 0 100 100" fill="none" stroke-linejoin="round" stroke-linecap="round"><polygon points="50,6 88,92 50,72 12,92" stroke="#fff" stroke-width="6"/><polyline points="21,80 50,50 79,80" stroke="#BFBFBF" stroke-width="6"/></svg>LEITWERK</a><span class="kr"><a href="./">Übersicht</a> › <span></span></span><span class="sp"></span><span class="ich"></span> <a class="ab" href="#">Abmelden</a>`;
  d.querySelector(".kr span").textContent=`${cfg.projekt.nr} ${cfg.projekt.kurz||""}`;
  d.querySelector(".ich").textContent=`${nu.name||SES.email} (${nu.kuerzel||""})`;
  d.querySelector(".ab").onclick=async ev=>{ ev.preventDefault(); if(!confirm("Von Leitwerk abmelden?")) return;
    try{ const s=JSON.parse(localStorage.getItem(SK)||"null"); if(s){ let sid=null; try{ sid=JSON.parse(atob(s.at.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).session_id; }catch(e){}
      await fetch(SB+`/rest/v1/sitzungen?email=eq.${enc(s.email.toLowerCase())}&session_id=eq.${enc(sid||"")}`,{method:"DELETE",headers:{apikey:KEY,Authorization:"Bearer "+s.at,Prefer:"return=minimal"}}).catch(()=>{});
      fetch(SB+"/auth/v1/logout?scope=local",{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.at}}).catch(()=>{}); } }catch(e){}
    localStorage.removeItem(SK); location.href="./"; };
  h.insertBefore(d,h.firstChild); }
})();
