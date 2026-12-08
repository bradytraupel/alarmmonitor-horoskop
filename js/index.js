// Relevante Orte für die Sperrungsanzeige (Autobahn und TomTom)
const relevanteStichwoerter = ["Mainz", "Rüsselsheim", "Wiesbaden", "Darmstadt", "Raunheim", "Groß-Gerau", "Büttelborn", "Bischofsheim", "Mörfelden-Walldorf", "Mörfelden", "Walldorf", "Langen", "Weiterstadt", "Ginsheim-Gustavsburg", "Mainz -> Wiesbaden"];

// --- Karte für die Sperrungen (Leaflet + OpenStreetMap) ---
const closuresMapEl = document.getElementById("closures-map");
const closuresMap = window.L && closuresMapEl
  ? L.map(closuresMapEl, { zoomControl: false }).setView([49.995, 8.315], 13)
  : null;
if (closuresMap) {
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap-Mitwirkende",
  }).addTo(closuresMap);
}
const closuresLayer = closuresMap ? L.layerGroup().addTo(closuresMap) : null;
let closureNr = 0;

// Zeichnet die Sperrung (GeoJSON-Linie oder -Punkt) rot ein und gibt ihre Nummer für die Liste zurück
function addClosureToMap(geometry) {
  if (!closuresLayer || !geometry) return null;
  const nr = ++closureNr;
  L.geoJSON(geometry, {
    style: { color: "#d00000", weight: 6, opacity: 0.85 },
    pointToLayer: (f, latlng) => L.circleMarker(latlng, { radius: 8, color: "#d00000" }),
  }).bindTooltip(String(nr), { permanent: true, direction: "center", className: "closure-nr" })
    .addTo(closuresLayer);
  return nr;
}

function closureNrHtml(nr) {
  return nr ? `<span class="closure-nr">${nr}</span> ` : "";
}

// Gleiche Sperrung nur einmal behalten (z. B. beide Fahrtrichtungen); keyFn liefert den Vergleichsschlüssel
function uniqueBy(items, keyFn) {
  const seen = new Map();
  items.forEach(item => {
    const key = keyFn(item);
    if (seen.has(key)) seen.get(key).doppelt = true;
    else seen.set(key, item);
  });
  return [...seen.values()];
}

// Am Monitor kann niemand scrollen: Schrift der Liste verkleinern, bis alles in die Höhe der Karte passt
function fitClosureList() {
  const el = document.getElementById("autobahn-closures");
  if (!el) return;
  let size = 85;
  el.style.fontSize = size + "%";
  while (el.scrollHeight > el.clientHeight && size > 50) {
    size -= 5;
    el.style.fontSize = size + "%";
  }
}

// --- Autobahn App API Beispiel: Sperrungen auf der A671 abrufen ---
function showCurrentClosures(autobahn) {
  const url = `https://verkehr.autobahn.de/o/autobahn/${autobahn}/services/closure`;
  fetch(url)
    .then(response => {
      if (!response.ok) throw new Error('Netzwerkantwort war nicht ok');
      return response.json();
    })
    .then(data => {
      // Die API liefert ein Objekt mit "closure"-Array
      const closures = Array.isArray(data.closure) ? data.closure : [];
      // Filtere nur aktuelle Sperrungen (future === false)
      const active = closures.filter(item => item && item.future === false);
      const relevant = uniqueBy(active.filter(item =>
        relevanteStichwoerter.some(kw =>
          (item.title && item.title.includes(kw)) ||
          (item.subtitle && item.subtitle.includes(kw)) ||
          (item.description && item.description.some(line => line.includes(kw)))
        )
      ), item => { // Einträge zusammenfassen, die auf dem Monitor gleich aussehen würden (Titel, Untertitel, Beginn, Ende)
        const d = item.description || [];
        return [item.title, item.subtitle, d[1], d[2]].join("|");
      });
      // Für jede Autobahn ein eigenes Ausgabefeld
      const elId = `autobahn-closures-${autobahn}`;
      let el = document.getElementById(elId);
      if (!el) {
        // Falls das Element noch nicht existiert, erstelle es unterhalb von autobahn-closures (Sammelcontainer)
        const container = document.getElementById("autobahn-closures");
        if (container) {
          el = document.createElement("div");
          el.id = elId;
          el.style.marginBottom = "1em";
          container.appendChild(el);
        }
      }
      if (el) {
        if (relevant.length === 0) {
          // el.innerHTML += "Keine aktuellen Sperrungen.";
        } else {
          //el.innerHTML = `<h3>${autobahn}</h3>`;
          el.innerHTML += relevant.map(item => {
            let beginn = '';
            let ende = '';
            if (item.description && item.description.length > 3) {
              beginn = item.description[1]; // Zeile 2: Beginn
              ende = item.description[2];   // Zeile 3: Ende
            }
            const nr = addClosureToMap(item.geometry);
            return `<div>
              ${closureNrHtml(nr)}<strong>${item.title || "Sperrung"}</strong><!-- <br> -->
              ${item.subtitle ? item.subtitle + '<br>' : ''}
              ${beginn ? '<b>' + beginn + '</b><!-- <br> -->' : ''}
              ${ende ? '<b>' + ende + '</b><br>' : ''}
            </div>`;
          }).join("<hr>");
        }
      }
      fitClosureList();
    })
    .catch(error => {
      console.error(`Fehler beim Abrufen für ${autobahn}:`, error);
    });
}

// Beispielaufrufe:
// --- Ende Autobahn App API Beispiel ---

// --- TomTom: Sperrungen in Orten und auf Land-/Bundesstraßen (über tomtom.php) ---
function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s == null ? "" : String(s);
  return d.innerHTML;
}

function showTomTomClosures() {
  fetch("tomtom.php")
    .then(response => {
      if (!response.ok) throw new Error('Netzwerkantwort war nicht ok');
      return response.json();
    })
    .then(data => {
      const incidents = Array.isArray(data.incidents) ? data.incidents : [];
      // Karte auf das Gebiet aus config.php ausrichten (minLon,minLat,maxLon,maxLat)
      const b = String(data.bbox || "").split(",").map(Number);
      if (closuresMap && b.length === 4 && b.every(Number.isFinite)) {
        closuresMap.fitBounds([[b[1], b[0]], [b[3], b[2]]]);
      }
      // Alle Sperrungen im Gebiet aus config.php; Autobahnen kommen schon über die Bundes-API
      const ohneAutobahn = incidents
        .filter(i => !((i.properties || {}).roadNumbers || []).some(r => /^A\s?\d/.test(r)));
      // Beide Fahrtrichtungen derselben Strecke zusammenfassen (von/nach vertauscht)
      const closures = uniqueBy(ohneAutobahn, i => {
        const p = i.properties || {};
        return [p.ort, (p.roadNumbers || []).join(","), [p.from, p.to].sort().join("|")].join("|");
      }).map(i => ({ ...(i.properties || {}), doppelt: i.doppelt, nr: addClosureToMap(i.geometry) }));
      const container = document.getElementById("autobahn-closures");
      if (!container || closures.length === 0) return;
      const fmt = t => t ? new Date(t).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "";
      const el = document.createElement("div");
      el.id = "tomtom-closures";
      el.style.marginBottom = "1em";
      el.innerHTML = closures.map(p => {
        const strasse = (p.roadNumbers || []).join(", ");
        const grund = (p.events || []).map(e => e.description).join(", ");
        return `<div>
          ${closureNrHtml(p.nr)}<strong>${escapeHtml(p.ort ? p.ort + ", " : "")}${escapeHtml(strasse ? strasse + ": " : "")}${escapeHtml(p.from)} → ${escapeHtml(p.to)}</strong>
          ${grund ? escapeHtml(grund) : ''}${p.doppelt ? ' (beide Richtungen)' : ''}<br>
          ${p.startTime ? '<b>Beginn: ' + escapeHtml(fmt(p.startTime)) + '</b> ' : ''}
          ${p.endTime ? '<b>Ende: ' + escapeHtml(fmt(p.endTime)) + '</b><br>' : ''}
        </div>`;
      }).join("<hr>");
      container.appendChild(el);
      fitClosureList();
    })
    .catch(error => {
      console.error("Fehler beim Abrufen der TomTom-Sperrungen:", error);
    });
}

// --- Ende TomTom ---

// Alle Sperrungen laden; alter Inhalt wird geleert, die Funktionen legen ihre Bereiche neu an
function refreshClosures() {
  const container = document.getElementById("autobahn-closures");
  if (container) container.innerHTML = "";
  if (closuresLayer) closuresLayer.clearLayers();
  closureNr = 0;
  ['A3', 'A5', 'A60', 'A67', 'A671'].forEach(showCurrentClosures);
  showTomTomClosures();
}

refreshClosures();
setInterval(refreshClosures, 10 * 60 * 1000); // alle 10 Minuten

function hashStringToInt(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h ^= str.charCodeAt(i), h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dayKeyWithCutoff(cutoffHourLocal = 5) {
  const now = new Date();
  // If current local time is before cutoff, use previous calendar day
  const d = new Date(now);
  if (d.getHours() < cutoffHourLocal) {
    d.setDate(d.getDate() - 1);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function loadHoroscopes() {
  const res = await fetch("horoskop.csv");
  if (!res.ok) throw new Error("CSV konnte nicht geladen werden");
  const raw = await res.text();
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const hasHeader = /überschrift/i.test(lines[0]) && /text/i.test(lines[0]);
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const items = dataLines
    .map((l) => {
      const parts = l.split(";");
      if (parts.length < 2) return null;
      const title = parts[0].trim();
      const text = parts.slice(1).join(";").trim();
      if (!title || !text) return null;
      return { title, text };
    })
    .filter(Boolean);

  return items;
}

function pickDaily(items) {
  if (!items || items.length === 0) return null;
  const seed = hashStringToInt(dayKeyWithCutoff(5));
  const rnd = mulberry32(seed);
  const idx = Math.floor(rnd() * items.length);
  return items[idx];
}

function msUntilNextCutoff(cutoffHourLocal = 5) {
  const now = new Date();
  const next = new Date(now);
  next.setHours(cutoffHourLocal, 0, 0, 0);
  if (now >= next) {
    next.setDate(next.getDate() + 1);
  }
  return next - now;
}

function scheduleDailyReload(cutoffHourLocal = 5) {
  const ms = msUntilNextCutoff(cutoffHourLocal);
  if (ms > 0 && Number.isFinite(ms)) {
    setTimeout(() => {
      // Reload the page to pick up the new daily selection
      location.reload();
    }, ms);
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("de-DE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function fetchJson(url, { signal } = {}) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status} für ${url}`);
  return res.json();
}

function parseDashboardEntry(entry) {
  const id = entry?.id;
  const payload = entry?.payload || {};
  const data = payload?.data || {};
  return {
    id,
    provider: data?.provider || payload?.data?.provider || payload?.provider,
    severity: data?.severity || payload?.data?.severity || payload?.severity,
    msgType: data?.msgType || payload?.data?.msgType || payload?.msgType,
    headline: data?.headline || entry?.i18nTitle?.de || payload?.i18nTitle?.de,
    sent: entry?.sent || data?.sent || payload?.sent,
    areaType: data?.area?.type,
    areaData: data?.area?.data,
    event: data?.transKeys?.event,
  };
}

function isProbablyCancelled(item) {
  const msg = String(item?.msgType || "").toLowerCase();
  return msg === "cancel";
}

function renderHoroscope(itemOrMessage) {
  const el = document.getElementById("horoskop-content");
  if (!el) return;
  // If a string is provided, render it as a message
  if (typeof itemOrMessage === "string") {
    el.textContent = itemOrMessage;
    return;
  }
  const item = itemOrMessage;
  if (!item) {
    el.textContent = "Keine Horoskope gefunden.";
    return;
  }
  el.innerHTML = `<div class="fw-semibold">${item.title}</div><div>${item.text}</div>`;
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const items = await loadHoroscopes();
    const selection = pickDaily(items);
    renderHoroscope(selection);
  } catch (e) {
    renderHoroscope("Fehler beim Laden des Horoskops.");
  }
  // Auto-reload at the next cutoff (05:00 local time)
  scheduleDailyReload(5);

  // Set QR code and link to feedback page
  try {
    const feedbackUrl = new URL("feedback.html", location.href).toString();
    const qr = document.getElementById("feedback-qr");
    if (qr) {
      const size = 200;
      const api = "https://api.qrserver.com/v1/create-qr-code/";
      qr.src = `${api}?size=${size}x${size}&data=${encodeURIComponent(feedbackUrl)}`;
    }
    const link = document.getElementById("feedback-link");
    if (link) link.href = feedbackUrl;
  } catch (_) {
    // ignore QR/link errors
  }
});

