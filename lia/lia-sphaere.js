/* L.I.A. | Final 1.0 – HUD 3.1 – DOM-Modul, kein Netzwerk, kein Timer, kein Speicher. */
(() => {
  "use strict";
  const ns = "http://www.w3.org/2000/svg";
  const zustaende = new Set(["bereit", "denkt", "antwortet", "fehler"]);
  let counter = 0;
  function e(tag, attrs = {}, parent) {
    const n = document.createElementNS(ns, tag);
    for (const [k,v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (parent) parent.append(n);
    return n;
  }
  function erstellen(status = "bereit") {
    const sphaere = document.createElement("span");
    sphaere.className = "lia-sphaere";
    sphaere.setAttribute("aria-hidden", "true");
    const id = "lia-hud-" + (++counter);
    const svg = e("svg",{viewBox:"0 0 120 120",class:"lia-hud-svg",focusable:"false"},sphaere);
    const defs = e("defs",{},svg);
    function gradient(name, stops, extra = {}) {
      const g = e("radialGradient",{id:id+"-"+name,...extra},defs);
      for(const [offset,color,opacity] of stops)
        e("stop",{offset,"stop-color":color,"stop-opacity":opacity},g);
      return "url(#"+id+"-"+name+")";
    }
    const face = gradient("face",[[0,"#163039",1],[.62,"var(--lia-deep)",1],[1,"#040e16",1]],{cx:".48",cy:".46",r:".62"});
    const halo = gradient("halo",[[0,"var(--lia-main)",.72],[.45,"var(--lia-main)",.36],[1,"var(--lia-main)",0]]);
    const core = gradient("core",[[0,"#f3ffff",1],[.21,"var(--lia-bright)",1],[.54,"var(--lia-main)",.94],[.82,"var(--lia-muted)",.45],[1,"var(--lia-deep)",0]]);
    function ring(parent,r,stroke,width,attrs={}) {
      return e("circle",{cx:60,cy:60,r,fill:"none",stroke,"stroke-width":width,...attrs},parent);
    }
    // Grundkörper – auf weißem Portalgrund eindeutig erkennbar.
    e("circle",{cx:60,cy:60,r:57.5,fill:face,stroke:"#526168","stroke-width":.8},svg);
    ring(svg,54.7,"var(--lia-muted)",.9,{opacity:.78});
    const ticks=e("g",{class:"lia-hud-ticks"},svg);
    ring(ticks,51.6,"var(--lia-main)",1.5,{"stroke-dasharray":"2 4.75",opacity:.78});
    const segments=e("g",{class:"lia-hud-segments"},svg);
    ring(segments,46.7,"var(--lia-muted)",5.1,{"stroke-dasharray":"22 7 6 8 15 9",opacity:.88});
    ring(segments,46.7,"var(--lia-main)",5.1,{"stroke-dasharray":"27 120","stroke-dashoffset":-9,opacity:.93});
    const arcs=e("g",{class:"lia-hud-arcs"},svg);
    ring(arcs,40.5,"var(--lia-main)",3.8,{"stroke-dasharray":"81 28 33 112","stroke-linecap":"round",opacity:.24});
    ring(arcs,40.5,"var(--lia-bright)",2.6,{"stroke-dasharray":"81 28 33 112","stroke-linecap":"round"});
    const inner=e("g",{class:"lia-hud-inner"},svg);
    ring(inner,35.8,"var(--lia-accent)",1.35,{"stroke-dasharray":"25 9 10 69", "stroke-linecap":"round",opacity:.91});
    ring(svg,33.2,"var(--lia-muted)",.65,{opacity:.7});
    // 28 radial angeordnete Signalbalken. Keine Audio-/Nutzerdaten.
    for(let i=0;i<28;i++) {
      const a=e("g",{transform:"translate(60 60) rotate("+(i*360/28)+")"},svg);
      const h=5.1+(i%4)*.65;
      const line=e("path",{d:"M0 -25.4 V"+(-25.4-h),stroke:"var(--lia-bright)","stroke-width":1.8,"stroke-linecap":"round",class:"lia-hud-bar"},a);
      line.style.setProperty("--lia-delay",(-i*.129-(i%5)*.064).toFixed(3)+"s");
    }
    e("circle",{cx:60,cy:60,r:29,fill:halo,class:"lia-hud-halo"},svg);
    ring(svg,23.2,"var(--lia-main)",1,{opacity:.8});
    const center=e("g",{class:"lia-hud-core"},svg);
    e("circle",{cx:60,cy:60,r:21.5,fill:core},center);
    // Eigenes reduziertes LIA-Kernzeichen: drei Linien laufen in einen Lichtpunkt.
    e("path",{d:"M60 48 V60 L70.4 66 M60 60 L49.6 66",fill:"none",stroke:"#eaffff","stroke-width":2.15,"stroke-linecap":"round",opacity:.93},center);
    e("circle",{cx:60,cy:60,r:2.9,fill:"#f4ffff"},center);
    function setzeStatus(neu) {
      if(!zustaende.has(neu)) throw new TypeError("Unbekannter LIA-Status");
      sphaere.dataset.liaStatus=neu;
    }
    function pause(aktiv=true) { sphaere.dataset.liaRuhe=String(Boolean(aktiv)); }
    function setzeFarbe(farbe) {
      if(!["graphit","cyan","igf"].includes(farbe)) throw new TypeError("Unbekannte LIA-Farbvariante");
      sphaere.dataset.liaFarbe=farbe;
    }
    setzeFarbe("graphit");
    setzeStatus(status);
    return Object.freeze({element:sphaere,setzeStatus,pause,setzeFarbe});
  }
  window.LIASphaere=Object.freeze({erstellen});
})();
