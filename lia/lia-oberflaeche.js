/* L.I.A. | Optionale eigenständige UI: keine Zugangsdaten, kein Backend, kein persistenter Speicher. */
(() => {
  "use strict";
  let serial = 0;
  const loginFAQ = Object.freeze([
    Object.freeze({ titel: "Wie erhalte ich Zugang?", antwort: "Ihren persönlichen Zugang erhalten Sie per Einladung von IGF. Wenn Sie noch keinen Zugang haben, wenden Sie sich bitte an Ihren Ansprechpartner." }),
    Object.freeze({ titel: "Passwort vergessen", antwort: "Bitte wenden Sie sich an Ihren Ansprechpartner bei IGF. Geben Sie hier keine Zugangsdaten ein." }),
    Object.freeze({ titel: "Was ist IGF Connect?", antwort: "IGF Connect dient der Übergabe, dem Nachweis und der Dokumentation freigegebener Gebäudeobjekte. Nach der Anmeldung stehen Ihnen die für Ihre Rolle vorgesehenen Funktionen zur Verfügung." })
  ]);
  function node(tag, klasse, text) {
    const n = document.createElement(tag);
    if (klasse) n.className = klasse;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function erstellen({ host = document.body, modus = "anmeldung", platz = "floating", kontext = {}, fragen = [] } = {}) {
    if (!["anmeldung","portal"].includes(modus)) throw new TypeError("Ungültiger Modus");
    if (!["floating","inline"].includes(platz)) throw new TypeError("Ungültige Platzierung");
    if (!host || typeof host.append !== "function") throw new TypeError("Host fehlt");
    if (!window.LIASphaere) throw new Error("lia-sphaere.js zuerst laden");
    // Login akzeptiert absichtlich weder benutzerdefinierte Fragen noch Kontext.
    const istLogin = modus === "anmeldung";
    const katalog = istLogin ? loginFAQ : fragen;
    if (!Array.isArray(katalog)) throw new TypeError("fragen muss ein Array sein");
    const id = "lia-ui-" + (++serial);
    const root = node("div","lia-oberflaeche");
    root.dataset.liaPlatz = platz;
    const launcher = node("button","lia-ui-launcher");
    launcher.type = "button";
    launcher.setAttribute("aria-expanded","false");
    launcher.setAttribute("aria-controls",id);
    launcher.setAttribute("aria-label","L.I.A. – Hilfe öffnen");
    const icon = LIASphaere.erstellen();
    icon.element.style.setProperty("--lia-size","54px");
    const name = node("span","lia-ui-name","L.I.A.");
    name.append(node("small","","Hilfe & Einstieg"));
    launcher.append(icon.element,name);
    const panel = node("section","lia-ui-panel");
    panel.id = id;
    panel.hidden = true;
    panel.setAttribute("aria-label","L.I.A. – Hilfe");
    const kopf = node("div","lia-ui-kopf");
    const mini = LIASphaere.erstellen();
    mini.element.style.setProperty("--lia-size","42px");
    mini.pause(true);
    const titel = node("div");
    titel.append(node("strong","","L.I.A."),node("small","","Digitale Assistenz"));
    const close = node("button","lia-ui-close","×");
    close.type = "button";
    close.setAttribute("aria-label","Hilfe schließen");
    kopf.append(mini.element,titel,close);
    const inhalt = node("div","lia-ui-inhalt");
    const intern = !istLogin && kontext.anrede === "du";
    inhalt.append(node("p","lia-ui-intro",istLogin ? "Guten Tag! Ich unterstütze Sie beim Einstieg in das Portal." :
      intern ? "Hallo! Ich helfe dir, dich im Portal zurechtzufinden. Was möchtest du tun?" :
      "Guten Tag! Ich helfe Ihnen bei der Bedienung des Portals. Was möchten Sie tun?"));
    const antwort = node("div","lia-ui-antwort");
    antwort.hidden = true;
    antwort.setAttribute("role","status");
    for (const f of katalog) {
      if (!f || typeof f.titel !== "string" || typeof f.antwort !== "string") continue;
      const b = node("button","lia-ui-frage",f.titel);
      b.type = "button";
      b.addEventListener("click",()=>zeigeText(f.antwort));
      inhalt.append(b);
    }
    inhalt.append(antwort);
    const fuss = node("div","lia-ui-fuss",istLogin ? "Lokale Einstiegshilfe · keine KI-Anfrage" : "Bedienungshilfe · keine fachlichen Entscheidungen");
    panel.append(kopf,inhalt,fuss);
    root.append(launcher,panel);
    host.append(root);
    let entfernt=false, sichtbar=true;
    function oeffnen(offen, fokus=true) {
      if(entfernt || (!sichtbar && offen)) return;
      panel.hidden=!offen;
      launcher.setAttribute("aria-expanded",String(offen));
      launcher.setAttribute("aria-label",offen?"L.I.A. – Hilfe schließen":"L.I.A. – Hilfe öffnen");
      mini.pause(!offen||!sichtbar);
      if(fokus && sichtbar) (offen?close:launcher).focus();
    }
    function zeigeText(text) {
      if(entfernt) return;
      antwort.textContent=String(text ?? "");
      antwort.hidden=false;
    }
    function setzeStatus(status) {
      if(entfernt || istLogin) return; // Anmeldung bleibt rein statisch, ohne KI-Zustände.
      icon.setzeStatus(status); mini.setzeStatus(status);
    }
    function setzeSichtbar(wert) {
      if(entfernt) return;
      sichtbar=Boolean(wert);
      if(!sichtbar) oeffnen(false,false);
      root.hidden=!sichtbar;
      icon.pause(!sichtbar);
      mini.pause(!sichtbar||panel.hidden);
    }
    function escape(e) { if(e.key==="Escape"&&!panel.hidden) oeffnen(false); }
    launcher.addEventListener("click",()=>oeffnen(panel.hidden));
    close.addEventListener("click",()=>oeffnen(false));
    root.addEventListener("keydown",escape);
    function entfernen() { if(entfernt)return; icon.pause(true);mini.pause(true);root.remove();entfernt=true; }
    return Object.freeze({element:root,setzeStatus,setzeSichtbar,oeffnen,zeigeText(text){if(!istLogin)zeigeText(text);},entfernen});
  }
  window.LIAOberflaeche = Object.freeze({erstellen});
})();
