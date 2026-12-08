const number = (s) => Number(s.trim().replace(/[\s\u00a0\u202f]/g,"").replace(",","."));
const single = (xs) => {const a=[...new Set(xs.filter(Number.isFinite))];return a.length===1 ? a[0] : null;};
const unrelated = /\breklama\b|\breklamin|\bsponsor|\bfinansavim|\blizing|\bpradin[ėe]\s+[įi]mok|\bpristatym|\bskambink|\btel\.|\btelefonas\b|\bel\.\s*pašt|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+370|00370)\s*\d/i;
export function fieldsFor(text, maxYear = new Date().getFullYear()+1) {
  const clean = text.normalize("NFC").replace(/\u00a0|\u202f/g, " ");
  const lines=clean.split(/\r?\n/).map(x=>x.trim()).filter(x=>x && !unrelated.test(x));
  const title=lines.find(x=>/^(?:automobilis|pavadinimas|markė ir modelis|marke ir modelis)\s*[:–-]\s*\S/i.test(x));
  const make=lines.find(x=>/^mark[ėe]\s*[:–-]\s*\S/i.test(x));
  const model=lines.find(x=>/^modelis\s*[:–-]\s*\S/i.test(x));
  const val=(x)=>x?.replace(/^[^:–-]+[:–-]\s*/,"");
  const brandTitle=lines.find(x=>/^(?:orion|audi|bmw|citro[eë]n|ford|honda|hyundai|kia|mazda|mercedes(?:-benz)?|nissan|opel|peugeot|renault|seat|skoda|škoda|subaru|toyota|volkswagen|volvo|vw)\s+[\w\p{L}]/iu.test(x)
    && !/[€]|kaina|rida|\d\s*km\b/i.test(x) && x.length<=95);
  let name=(val(title) || (make && model ? val(make)+" "+val(model) : brandTitle) || "").split(/\s*[|•;,]\s*/)[0].trim().slice(0,100);
  const fromLabel=lines.flatMap(x=>[...x.matchAll(/^(?:pagaminimo metai|gamybos metai|metai)\s*[:–-]?\s*(19\d{2}|20\d{2})\b/ig)].map(m=>Number(m[1])));
  const fromDate=lines.flatMap(x=>[...x.matchAll(/^pirma registracija\s*[:–-]?\s*(19\d{2}|20\d{2})\b/ig)].map(m=>Number(m[1])));
  const fromName=[...name.matchAll(/\b(19\d{2}|20\d{2})\b/g)].map(m=>Number(m[1]));
  const year=single((fromLabel.length?fromLabel:fromDate.length?fromDate:fromName).filter(y=>y>=1950&&y<=maxYear));
  if(year) name=name.replace(new RegExp("\\s+"+year+"$"),"");
  const digits=String.raw`(\d{1,3}(?: \d{3})+|\d+)`;
  const fits=(x,a,b)=>x>=a&&x<=b;
  const km=lines.flatMap(x=>[...x.matchAll(new RegExp("^"+digits+"\\s*km$","ig"))].map(m=>number(m[1])));
  const kmLabel=lines.flatMap(x=>[...x.matchAll(new RegExp("^rida\\s*[:–-]?\\s*"+digits,"ig"))].map(m=>number(m[1])));
  const distance=single((kmLabel.length?kmLabel:km).filter(x=>fits(x,0,5000000)));
  const eligible=lines.filter(x=>!/finansavim|pradin[eė]\s+[įi]mok|lizing|\/\s*m[eė]n|m[eė]n(?:\.|\b)|be pvm/i.test(x));
  const euros=(x)=>[...x.matchAll(new RegExp("("+digits.slice(1,-1)+")(?:,([0-9]{2}))?\\s*(?:€|eur\\b)","ig"))].map(m=>number(m[1]+(m[2]?","+m[2]:"")));
  const labeled=eligible.filter(x=>/(?:^|\s)kaina\s*[:–-]/i.test(x)).flatMap(euros);
  const price=single((labeled.length?labeled:eligible.filter(x=>/^(?:\d[\d ,]*)\s*(?:€|eur)\.?$/i.test(x)).flatMap(euros)).filter(x=>fits(x,1,1000000)));
  return {name,year,distance,price};
}

/** One listing, several frames. Never pick an arbitrary winner for conflicting data. */
export function combineFields(readings) {
  const values = {name:"", year:null, distance:null, price:null};
  const conflicts = [];
  for (const key of Object.keys(values)) {
    const seen = new Map();
    for (const r of readings) {
      const v = r?.[key];
      if (key === "name") {
        if (typeof v !== "string" || !v.trim()) continue;
        const id = v.normalize("NFC").toLocaleLowerCase("lt").trim().replace(/\s+/g," ");
        if (!seen.has(id)) seen.set(id,v.trim());
      } else if (Number.isFinite(v)) {
        seen.set(v,v);
      }
    }
    if (seen.size === 1) values[key] = seen.values().next().value;
    if (seen.size > 1) conflicts.push(key);
  }
  return {values, conflicts};
}
