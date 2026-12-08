"use strict";
const gyvas = "https://marijus-skaitmeniniai-irankiai.tonedpeanut4.chatgpt.site/";
function susietiGyvaPuslapi(laikiklis) {
  for (const a of laikiklis.querySelectorAll("a[href]")) {
    const adresas = a.getAttribute("href");
    if (adresas === "skelbimas.html") a.href = "index.html";
    else if (adresas.startsWith("../")) a.href = new URL(adresas.slice(3), gyvas).href;
    else if (/^(palyginimas|paslauga|mano-patikros|sertifikatas|rezultatas)\.html(?:[#?].*)?$/.test(adresas)
      || /^patikra-[a-z_]+\.html(?:[#?].*)?$/.test(adresas)) {
      a.href = new URL("tikra-verte/" + adresas.replace(/\?is=skelbimo$/, ""), gyvas).href;
    }
  }
}
susietiGyvaPuslapi(document);
const rezultatai = document.getElementById("skelbimoRezultatas");
new MutationObserver(() => susietiGyvaPuslapi(rezultatai)).observe(rezultatai, {childList:true, subtree:true});
