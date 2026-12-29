import { enableOffline, offlineEnabled, removeDownloads } from "./storage.js";
import { venues, venueOrigin } from "./venues.js";
import { camera } from "./camera.js";
import { streetMap } from "./streets.js";
import { dataset, unpack, updateOffline } from "./dataset.js";
import { map, base, geometry, paint, markers, showStreets } from "./map.js";
const $ = (id) => document.getElementById(id),
  dlg = $("dialog"),
  body = dlg.querySelector("article"),
  mobile = matchMedia("(max-width:740px)");
const preferred = new URLSearchParams(location.hash.slice(1)).get("lang");
const pt = (
    preferred === "pt" || preferred === "en" ? preferred : navigator.language
  ).startsWith("pt"),
  t = (en, por) => (pt ? por : en),
  locale = pt ? "pt-PT" : "en-GB";
document.documentElement.lang = locale;
const paths = {
  ticket: "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 5v2m0 4v2m0 4v2",
  reset: "M4 10V4m0 6h6M5 9a8 8 0 1 1 0 7",
  locate:
    "M12 2v4m0 12v4M2 12h4m12 0h4M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  settings: "M3 7h3m5 0h10M3 17h10m5 0h3M6 4.5h5v5H6zM13 14.5h5v5h-5z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
  event: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M7 15h4",
  sim: "M3 6h4c6 0 4 12 10 12h4m-4-4 4 4-4 4M3 18h4c6 0 4-12 10-12h4m-4-4 4 4-4 4",
  search: "M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0m-2 5 6 6",
  right: "M9 5l7 7-7 7",
  list: "M3 5h18M3 12h18M3 19h18",
  play: "M6 3l14 9-14 9z",
  pause: "M7 4v16M17 4v16",
  share: "M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2",
  pin: "M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
  (k === "play" ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const companies = {
  cp: "CP Urbanos",
  cm: "Carris Metropolitana",
  carris: "Carris",
  fert: "Fertagus",
  mts: "Metro Sul do Tejo",
  stcp: "STCP",
  mobi: "MobiCascais",
  tcb: "TCB Barreiro",
  unir: "UNIR",
};
const pad = (n) => String(n).padStart(2, "0"),
  clock = (s) =>
    pad(Math.floor(s / 3600) % 24) + ":" + pad(Math.floor(s / 60) % 60),
  stamp = (s) =>
    clock(s) + (s % 60 ? ":" + pad(s % 60) : "") + (s >= 86400 ? " +1" : ""),
  toSec = (v) => v.split(":").reduce((n, k) => n * 60 + Number(k), 0) * 60;
const fmt = (n) => Math.round(n).toLocaleString(locale),
  approx = (n) => fmt(Math.round(n / 100) * 100);
const now = () =>
    new Date().toLocaleString("sv-SE", { timeZone: "Europe/Lisbon" }),
  ymd = (x) => x.slice(0, 4) + "-" + x.slice(4, 6) + "-" + x.slice(6);
const param = new URLSearchParams(location.hash.slice(1));
let reg = param.get("r") === "1" ? 1 : 0,
  info,
  summary,
  worker,
  job = 0,
  edit = null,
  task = "",
  pick = "",
  timer,
  toast,
  waiting,
  playing = false,
  layer = "reach",
  speed = 5,
  start = 72000,
  time = 83700,
  seriesKey = "",
  points = [],
  snap = 1,
  highlight,
  finals;
let opt = {
  day: 1,
  duration: 90,
  walk: 800,
  speed: 4.5,
  buffer: 3,
  transfers: 3,
  late: 5,
};
const opts = [
  [
    "duration",
    t("Journey limit (min)", "Duração máxima (min)"),
    [45, 60, 90, 120, 150],
  ],
  [
    "walk",
    t("Walk per end (m)", "A pé em cada ponta (m)"),
    [200, 400, 600, 800],
  ],
  ["speed", t("Pace (km/h)", "Velocidade (km/h)"), [3, 3.5, 4.5, 5]],
  ["transfers", t("Max changes", "Transbordos"), [0, 1, 2, 3]],
  [
    "buffer",
    t("Extra change time (min)", "Margem de ligação (min)"),
    [1, 2, 3, 5, 10],
  ],
  ["late", t("Late departure (min)", "Atraso na partida (min)"), [2, 5, 10]],
];
for (const [id, , ,] of opts) {
  let v = Number(param.get(id));
  if (param.has(id) && opts.find((x) => x[0] === id)[2].includes(v))
    opt[id] = v;
}
const say = (msg, keep = false) => {
  clearTimeout(toast);
  $("toast").textContent = msg;
  if (!keep) toast = setTimeout(() => ($("toast").textContent = ""), 3400);
};
const action = (id, label, fn, art = id) => {
  let b = $(id);
  b.innerHTML = icon(art);
  b.title = label;
  b.setAttribute("aria-label", label);
  b.onclick = fn;
};
function modal(title, html) {
  stop();
  $("dhead").querySelector("strong").textContent = title;
  body.innerHTML = html;
  dlg.showModal();
  dlg.scrollTop = 0;
}
$("close").onclick = () => dlg.close();
dlg.onclick = (e) => {
  if (e.target === dlg) dlg.close();
};
dlg.onclose = () => {
  if (task) {
    task = "";
    job++;
    seriesKey = "";
    query();
  }
};
function item(text, fn, small = "", host = body) {
  const b = document.createElement("button");
  b.className = "item";
  b.innerHTML =
    "<span>" +
    esc(text) +
    (small ? "<small>" + esc(small) + "</small>" : "") +
    "</span>" +
    icon("right");
  b.onclick = fn;
  host.append(b);
  return b;
}
function position(o) {
  if (o.venue) return [o.lon, o.lat];
  if (o.s != null) return info.s[o.s].slice(1, 3);
  return info.c[o.c].slice(0, 2);
}
const nice = (s) =>
  s
    .replace("Sodre", "Sodré")
    .replace("Sao ", "São ")
    .replace("Alcantara", "Alcântara");
const title = (o) =>
  o.venue
    ? o.venue
    : o.s != null
      ? nice(info.s[o.s][0])
      : info.n[info.c[o.c][3]] + " · " + t("map", "mapa");
const sheet = () => (mobile.matches ? $("panel").offsetHeight : 0);
const view = camera(map, sheet);
let streets,
  loadingStreets,
  streetError = false;
function detail() {
  if (!loadingStreets) {
    streetError = false;
    loadingStreets = streetMap(reg)
      .then((data) => {
        streets = data;
        showStreets(data);
      })
      .catch(() => {
        streetError = true;
        loadingStreets = null;
        say(
          t(
            "Street detail unavailable. Zoom again to retry.",
            "Ruas indisponíveis. Volte a ampliar para tentar novamente.",
          ),
        );
      })
      .finally(() => $("search")?.oninput?.());
  }
  return loadingStreets;
}
map.on("zoomend", () => {
  if (map.getZoom() >= 13) detail();
});
function reset() {
  map.invalidateSize();
  const center = reg ? [41.163, -8.613] : [38.741, -9.173];
  const z = mobile.matches
    ? 10.5
    : Math.min(11.5, Math.max(10.25, Math.log2(map.getSize().x / 800) + 11));
  const p = map.project(center, z);
  p.y += sheet() / 2;
  view.go(map.unproject(p, z), z);
}
function fit() {
  let p = [opt.origin, opt.dest]
    .filter(Boolean)
    .map((o) => position(o).reverse());
  view.bounds(p, {
    paddingTopLeft: [32, 64],
    paddingBottomRight: [50, Math.min(sheet() + 35, map.getSize().y - 90)],
    maxZoom: p.length === 1 ? (opt.origin.street ? 16.5 : 15) : 16,
  });
}
function sheetTo(n, shift = true) {
  document.body.classList.toggle("expanded", n === 2);
  const before = sheet();
  snap = n;
  document.documentElement.style.setProperty(
    "--sheet",
    n === 2 ? "calc(88dvh - var(--top))" : n === 0 ? "79px" : "",
  );
  const after = sheet();
  if (shift && map._loaded && mobile.matches) view.slide((after - before) / 2);
  $("inside").scrollTop = 0;
}
let drag;
$("grip").onpointerdown = (e) => {
  drag = e.clientY;
  e.target.setPointerCapture(e.pointerId);
};
$("grip").onpointerup = (e) => {
  let dy = e.clientY - drag;
  sheetTo(
    Math.abs(dy) < 15
      ? snap === 2
        ? 1
        : snap + 1
      : Math.max(0, Math.min(2, snap + (dy > 0 ? -1 : 1))),
  );
};
$("grip").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") sheetTo(snap === 2 ? 1 : snap + 1);
};
$("region").value = reg;
$("region").onchange = () => {
  newSession($("region").value);
};
$("plus").onclick = () => view.zoom(1);
$("minus").onclick = () => view.zoom(-1);
action("reset", t("Reset view", "Repor mapa"), reset);
const privacyPath = t("/privacy.html", "/privacidade.html");
const privacyTitle = t(
  "Privacy and offline data",
  "Privacidade e dados offline",
);
const policyLink =
  '<a href="' +
  privacyPath +
  '" rel="noopener noreferrer" target="_blank">' +
  t("Privacy notice", "Aviso de privacidade") +
  "</a>";
$("privacy").href = privacyPath;
$("privacy").textContent = t("Privacy", "Privacidade");
$("privacy").onclick = (e) => {
  if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
    e.preventDefault();
    privacyChoices();
  }
};
$("close").ariaLabel = t("Close", "Fechar");
let requestNumber = 0,
  changingStorage = false;
function newSession(region = reg, lang = pt ? "pt" : "en") {
  requestNumber++;
  stop();
  clearTimeout(waiting);
  worker?.terminate();
  history.replaceState(null, "", "/#r=" + region + "&lang=" + lang);
  location.reload();
}
function locationChoice() {
  if (!info) return say(t("Wait for the map to load.", "Aguarde pelo mapa."));
  modal(
    t("Use your location once?", "Usar a localização uma vez?"),
    "<p>" +
      t(
        "With your consent, your browser will give this page your position to find a nearby departure point. The app keeps only the matched point in this tab and sends no coordinates to our servers.",
        "Com o seu consentimento, o navegador comunica a sua posição a esta página para encontrar um ponto de partida próximo. A aplicação mantém apenas o ponto escolhido neste separador e não envia coordenadas para os nossos servidores.",
      ) +
      "</p><p>" +
      t(
        "Your device may use a location provider. Clear the journey in Privacy at any time. If you are under 13 in Portugal, or below the local age of digital consent, choose manually.",
        "O dispositivo pode usar um serviço de localização. Pode limpar o percurso em Privacidade a qualquer momento. Se tem menos de 13 anos em Portugal ou ainda não atingiu a idade de consentimento digital no seu país, escolha manualmente.",
      ) +
      "</p>" +
      policyLink +
      '<div class="choices"><button id="manual">' +
      t("Choose manually", "Escolher manualmente") +
      '</button><button id="allowOnce">' +
      t("Use location once", "Usar uma vez") +
      '</button></div><p role="status" id="locationStatus"></p>',
  );
  $("manual").onclick = () => {
    requestNumber++;
    search("origin");
  };
  $("allowOnce").onclick = () => {
    const number = ++requestNumber;
    const node = $("locationStatus");
    const valid = () =>
      number === requestNumber && dlg.open && node.isConnected;
    const unavailable = () => {
      if (!valid()) return;
      node.textContent = t(
        "Location unavailable. Choose a stop, venue or map point.",
        "Localização indisponível. Escolha uma paragem, recinto ou ponto no mapa.",
      );
      $("allowOnce").disabled = false;
    };
    if (!navigator.geolocation) return unavailable();
    $("allowOnce").disabled = true;
    node.textContent = t(
      "Waiting for your device…",
      "A aguardar o dispositivo…",
    );
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (!valid()) return;
          dlg.close();
          selectPoint(p.coords.longitude, p.coords.latitude, "origin", true);
        },
        unavailable,
        { maximumAge: 0, enableHighAccuracy: false, timeout: 12000 },
      );
    } catch {
      unavailable();
    }
  };
}
function privacyChoices() {
  modal(
    privacyTitle,
    "<p>" +
      t(
        "Search and journey calculations stay in this tab. The host receives technical requests, including your IP address and the selected region. Google Analytics is optional. Manage it under Cookies in the map panel.",
        "As pesquisas e os cálculos de percursos ficam neste separador. O alojamento recebe pedidos técnicos, incluindo o endereço IP e a região escolhida. O Google Analytics é opcional. Pode alterar a escolha em Cookies no painel do mapa.",
      ) +
      "</p>" +
      policyLink +
      "<h3>" +
      t("Your journey", "O seu percurso") +
      "</h3><p>" +
      t(
        "Clear the selected points and any shared journey in the current address. To revoke device permission, open the browser’s site settings.",
        "Limpe os pontos selecionados e o percurso partilhado no endereço atual. Para retirar a permissão de localização, abra as definições do site no navegador.",
      ) +
      '</p><button class="item" id="forget">' +
      t("Clear journey", "Limpar percurso") +
      "</button>" +
      "<h3>" +
      t("Offline maps", "Mapas offline") +
      "</h3><p>" +
      t(
        "You can save the app, maps and timetables for both regions on this device (24 MB, plus changes saved when updating). The public copy stays until removed or cleared by the browser. The online map works without it.",
        "Pode guardar a aplicação, os mapas e os horários das duas regiões neste dispositivo (24 MB, mais as alterações guardadas ao atualizar). A cópia pública fica guardada até ser removida por si ou pelo navegador. O mapa online funciona sem a cópia.",
      ) +
      "</p>" +
      '<button class="item" id="offlineAction" disabled></button><button class="item" id="renew" hidden></button><p id="storageStatus" role="status"></p>',
  );
  $("forget").onclick = () => newSession();
  const button = $("offlineAction"),
    status = $("storageStatus");
  const update = async () => {
    if (!button.isConnected) return;
    button.disabled = true;
    try {
      const on = await offlineEnabled();
      const renew = $("renew");
      if (!button.isConnected) return;
      renew.style.display = on ? "flex" : "none";
      renew.hidden = !on;
      renew.textContent = t(
        "Update offline maps and timetables",
        "Atualizar mapas e horários offline",
      );
      renew.disabled = changingStorage;
      renew.onclick = async () => {
        if (changingStorage) return;
        changingStorage = true;
        renew.disabled = button.disabled = true;
        status.textContent = t("Updating…", "A atualizar…");
        try {
          await updateOffline();
          status.textContent = t(
            "Offline files updated. Reload to use them.",
            "Ficheiros offline atualizados. Recarregue para os usar.",
          );
        } catch {
          status.textContent = t(
            "Update failed. Check your connection.",
            "Falha na atualização. Verifique a ligação.",
          );
        } finally {
          changingStorage = false;
          if (button.isConnected) await update();
          else if ($("offlineAction")) privacyChoices();
        }
      };
      button.textContent = on
        ? t("Remove offline data", "Remover dados offline")
        : t("Download for offline use", "Descarregar para uso offline");
      button.disabled =
        changingStorage ||
        !("serviceWorker" in navigator) ||
        !("caches" in window);
      button.onclick = async () => {
        if (changingStorage) return;
        changingStorage = true;
        button.disabled = true;
        status.textContent = on
          ? t("Removing…", "A remover…")
          : t("Downloading…", "A descarregar…");
        try {
          if (on) await removeDownloads();
          else {
            await enableOffline();
            try {
              await updateOffline();
            } catch {
              status.textContent = t(
                "Saved the bundled copy. Retry the update to get newer data.",
                "Cópia incluída guardada. Tente atualizar novamente para obter dados recentes.",
              );
              return;
            }
          }
          status.textContent = on
            ? t("Offline copy removed.", "Cópia offline removida.")
            : t("Ready for offline use.", "Disponível offline.");
        } catch {
          status.textContent = t(
            "Could not change offline data. Check your connection and site storage settings.",
            "Não foi possível alterar os dados offline. Verifique a ligação e as definições de armazenamento.",
          );
        } finally {
          changingStorage = false;
          if (button.isConnected) await update();
          else if ($("offlineAction")) privacyChoices();
        }
      };
    } catch {
      button.textContent = t(
        "Offline storage unavailable",
        "Armazenamento offline indisponível",
      );
    }
  };
  update();
}
action("locate", t("Use my location", "Usar localização"), locationChoice);
action("settings", t("Settings", "Definições"), settings);
$("slider").ariaLabel = $("time").ariaLabel = t(
  "Departure time",
  "Hora de partida",
);
$("date").ariaLabel = t("Service date", "Data");
$("now").textContent = t("Now", "Agora");
const venueLabel = t("Event venues", "Recintos");
$("venues").innerHTML = icon("ticket") + venueLabel;
$("venues").onclick = () => search("origin");
$("origin").onclick = () => search("origin");
$("dest").onclick = () => search("dest");
function places() {
  for (let k of ["origin", "dest"]) {
    $(k).className = opt[k] ? "" : "blank";
    $(k).innerHTML =
      "<span>" +
      esc(opt[k] ? title(opt[k]) : t("Destination", "Destino")) +
      "</span>" +
      icon("search");
    $(k).ariaLabel =
      (k === "origin" ? t("From", "Partida") : t("To", "Destino")) +
      " " +
      $(k).innerText;
  }
  points = [opt.origin, opt.dest]
    .filter(Boolean)
    .map((o) => [...position(o), title(o)]);
  markers(points);
}
function choose(k, o) {
  dlg.close();
  pick = "";
  opt[k] = o;
  highlight = null;
  edit = null;
  places();
  if (mobile.matches) sheetTo(1, false);
  fit();
  query();
}
function selectPoint(x, y, k, device = false) {
  if (!info) return;
  let min = Infinity,
    idx,
    field;
  function test(a, b, i, f) {
    const dist = Math.hypot((a - x) * 85000, (b - y) * 111200);
    if (dist < min) {
      min = dist;
      idx = i;
      field = f;
    }
  }
  info.s.forEach((s, i) => test(s[1], s[2], i, "s"));
  if (min > 50) info.c.forEach((c, i) => test(c[0], c[1], i, "c"));
  if (min > 210) {
    say(
      t(
        "No sampled path within 210 m. Try a stop.",
        "Sem ponto num raio de 210 m. Escolha uma paragem.",
      ),
    );
    return;
  }
  choose(k, { [field]: idx, device });
  say(
    t("Matched to a network point", "Ponto da rede mais próximo") +
      " · " +
      Math.round(min) +
      " m",
  );
}
let tap;
map.on("click", (e) => {
  clearTimeout(tap);
  tap = setTimeout(
    () => selectPoint(e.latlng.lng, e.latlng.lat, pick || "dest"),
    280,
  );
});
map.on("dblclick dragstart zoomstart", () => clearTimeout(tap));
function search(k) {
  if (!info) return;
  streetError = false;
  modal(
    k === "origin"
      ? t("Leave from", "Partir de")
      : t("Get home to", "Chegar a"),
    '<input type="search" autocorrect="off" autocomplete="off" spellcheck="false" id="search" placeholder="' +
      (k === "origin"
        ? t("Venue, street or stop", "Recinto, rua ou paragem")
        : t("Street, stop or station", "Rua, paragem ou estação")) +
      '">',
  );
  item(t("Choose on the map", "Escolher no mapa"), () => {
    dlg.close();
    pick = k;
    sheetTo(0);
    say(t("Tap a point on the map", "Toque num ponto no mapa"), true);
  });
  if (k === "dest" && opt.dest)
    item(t("Clear destination", "Limpar destino"), () => choose(k, null));
  const list = document.createElement("div");
  body.append(list);
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  let limit = 10;
  const load = () => {
    const q = norm($("search").value);
    list.innerHTML = "";
    const matches =
      k === "origin"
        ? venues[reg].filter(([name, area, , , alias]) =>
            norm([name, area, alias].join(" ")).includes(q),
          )
        : [];
    if (matches.length) {
      const label = document.createElement("h3");
      label.textContent = t("Concerts and events", "Concertos e eventos");
      list.append(label);
      for (const v of matches) {
        item(
          v[0],
          () => {
            const origin = venueOrigin(v, info.c);
            if (!origin) {
              dlg.close();
              say(
                t(
                  "No nearby path. Choose an exit on the map.",
                  "Sem percurso próximo. Escolha uma saída no mapa.",
                ),
              );
              return;
            }
            choose(k, origin);
            say(
              t(
                "Approximate starting point. Allow time to exit.",
                "Partida aproximada. Reserve tempo para sair do recinto.",
              ),
            );
          },
          v[1],
          list,
        );
      }
    }
    const streetHits = streets?.lookup(q, limit + 1, map.getCenter()) || [];
    if (q.length >= 2 && !streets && !streetError) detail();
    if (streetHits.length || (q.length >= 2 && !streets)) {
      const heading = document.createElement("h3");
      heading.textContent = streets
        ? t("Streets", "Ruas")
        : streetError
          ? t("Streets unavailable", "Ruas indisponíveis")
          : t("Loading streets…", "A carregar ruas…");
      list.append(heading);
      for (const row of streetHits.slice(0, limit)) {
        item(
          row.name,
          () => {
            const point = venueOrigin(
              [row.name, row.area, row.lon, row.lat],
              info.c,
            );
            if (!point) {
              dlg.close();
              sheetTo(0, false);
              const center = map.project([row.lat, row.lon], 17);
              center.y += sheet() / 2;
              view.go(map.unproject(center, 17), 17);
              say(
                t(
                  "No nearby walking sample. Pick a stop on the map.",
                  "Sem ponto pedonal próximo. Escolha uma paragem no mapa.",
                ),
              );
              return;
            }
            choose(k, { ...point, street: true });
            say(
              t(
                "Approximate street point · " +
                  point.gap +
                  " m to walking network",
                "Ponto aproximado · " + point.gap + " m até à rede pedonal",
              ),
            );
          },
          row.area,
          list,
        );
      }
      if (streetHits.length > limit)
        item(
          t("More streets", "Mais ruas"),
          () => {
            limit += 30;
            load();
          },
          "",
          list,
        );
    }
    let hits = info.s
      .map((s, i) => [i, norm(s[0] + " " + companies[s[3]]).indexOf(q)])
      .filter((x) => x[1] >= 0)
      .sort((a, b) => a[1] - b[1]);
    if (!q) {
      const fav = reg
        ? [
            "porto sao bento",
            "porto campanha",
            "espinho",
            "vila nova de gaia",
            "trindade",
            "matosinhos",
            "maia",
            "boavista",
          ]
        : [
            "cais do sodre",
            "lisboa oriente",
            "cascais",
            "sintra",
            "rossio",
            "estoril",
            "oeiras",
            "sete rios",
            "almada",
          ];
      hits = fav
        .map((f) => [info.s.findIndex((s) => norm(s[0]).includes(f))])
        .filter(([i]) => i >= 0);
    }
    if ((matches.length || streetHits.length || q.length >= 2) && hits.length) {
      const h = document.createElement("h3");
      h.textContent = t("Stops and stations", "Paragens e estações");
      list.append(h);
    }
    for (const [i] of hits.slice(0, 60)) {
      let s = info.s[i];
      item(
        nice(s[0]),
        () => choose(k, { s: i }),
        companies[s[3]] + " · " + s[2].toFixed(4) + ", " + s[1].toFixed(4),
        list,
      );
    }
    if (
      !hits.length &&
      !matches.length &&
      !streetHits.length &&
      (streets || q.length < 2)
    )
      list.textContent = t(
        "No stop found. Choose on the map.",
        "Sem resultados. Escolha no mapa.",
      );
  };
  $("search").oninput = () => {
    limit = 10;
    load();
  };
  load();
  if (mobile.matches && k === "origin") $("close").focus();
  else $("search").focus();
}
function setTime(v, manual = false) {
  if (!info) return;
  if (manual) highlight = null;
  if (manual) stop();
  if (v < 0) {
    if (opt.day <= 1) return;
    opt.day--;
    v += 86400;
    edit = null;
  }
  if (v > 100800) {
    if (opt.day >= info.dates.length - 2) return;
    opt.day++;
    v -= 86400;
    edit = null;
  }
  time = v;
  if (v < start || v > start + 21600)
    start = Math.max(0, Math.min(79200, Math.floor(v / 3600 - 3) * 3600));
  $("time").value = clock(time);
  $("read").textContent = clock(time) + (time % 60 ? ":" + pad(time % 60) : "");
  $("read").style.fontSize = time % 60 ? "28px" : "";
  $("slider").value = (time - start) / 60;
  $("stick").style.left = (time - start) / 216 + "%";
  $("ticks").innerHTML = Array.from(
    { length: 7 },
    (_, i) => "<span>" + clock(start + i * 3600) + "</span>",
  ).join("");
  const d = ymd(info.dates[opt.day + (time >= 86400 ? 1 : 0)]);
  $("date").value = d;
  $("cal").querySelector("span").textContent = new Date(
    d + "T12:00Z",
  ).toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Europe/Lisbon",
  });
  $("cal").querySelector("svg")?.remove();
  $("cal").insertAdjacentHTML("afterbegin", icon("event"));
  query();
}
$("time").onchange = (e) => {
  if (e.target.value)
    setTime(
      toSec(e.target.value) +
        (start >= 64800 && toSec(e.target.value) <= 14400 ? 86400 : 0),
      true,
    );
};
$("date").onchange = (e) => {
  let d = info.dates.indexOf(e.target.value.replaceAll("-", ""));
  if (d < 1 || d > info.dates.length - 2) return;
  opt.day = d;
  edit = null;
  setTime(time % 86400, true);
};
$("slider").oninput = (e) => setTime(start + 60 * +e.target.value, true);
$("now").onclick = () => {
  let d = info.dates.indexOf(now().slice(0, 10).replaceAll("-", ""));
  if (d <= 0 || d > info.dates.length - 2)
    return say(
      t(
        "Today is outside the data window",
        "Hoje está fora do período disponível",
      ),
    );
  opt.day = d;
  edit = null;
  setTime(toSec(now().slice(11, 16)), true);
};
$("back").onclick = () => setTime(time - 300, true);
$("next").onclick = () => setTime(time + 300, true);
function playLabel() {
  $("play").innerHTML =
    icon(playing ? "pause" : "play") +
    (playing ? t("Pause", "Pausa") : t("Play", "Reproduzir"));
}
function stop() {
  playing = false;
  clearTimeout(timer);
  playLabel();
}
function advance() {
  if (time >= start + 21600) return stop();
  setTime(Math.min(time + speed * 60, start + 21600));
}
$("play").onclick = () => {
  if (playing) return stop();
  playing = true;
  playLabel();
  advance();
};
playLabel();
window.onkeydown = (e) => {
  if (
    !dlg.open &&
    !e.target.matches("input,select") &&
    info &&
    ["ArrowRight", "ArrowLeft"].includes(e.key)
  )
    setTime(time + (e.key === "ArrowRight" ? 300 : -300), true);
};
function legend() {
  $("partial").textContent = t("Partial network", "Rede parcial");
  $("partial").onclick = statusPage;
  let entries =
    highlight != null
      ? [["#b03340", t("Last departure", "Última partida")]]
      : edit
        ? [
            ["#20a780", t("Gained", "Ganho")],
            ["#b03340", t("Lost", "Perda")],
          ]
        : layer === "duration"
          ? [
              ["#113c96", "≤30"],
              ["#537edf", "≤60"],
              ["#92b4ef", ">60 min"],
            ]
          : [["#2553c8", t("Reachable", "Acessível")]];
  entries.push(
    ["#e38721", t("Lost at +", "Perda aos +") + opt.late + " min"],
    ["#98a0a9", t("Unconfirmed", "Por confirmar")],
  );
  $("key").innerHTML = entries
    .map(
      ([col, label]) =>
        '<span><i style="background:' + col + '"></i>' + label + "</span>",
    )
    .join("");
}
function query(type = "", range = null) {
  if (!info) return;
  task = type;
  const id = ++job;
  clearTimeout(waiting);
  if (!type) {
    const k = JSON.stringify([{ ...opt, dest: null }, edit, start]);
    if (seriesKey !== k || !$("chart").querySelector("svg").innerHTML) {
      range = [start, start + 21600];
      if (seriesKey !== k) $("chart").querySelector("svg").innerHTML = "";
      seriesKey = k;
    }
  }
  waiting = setTimeout(
    () => worker.postMessage({ opt, time, edit, task, range, job: id }),
    type ? 0 : 38,
  );
}
function journey(r) {
  return (
    "<h3>" +
    t("Arrive", "Chegada") +
    " " +
    stamp(r.arrival) +
    "</h3>" +
    r.legs
      .map(
        (l) =>
          '<div class="leg"><small>' +
          l.dist +
          " m " +
          t("on foot", "a pé") +
          " · " +
          Math.floor(l.margin / 60) +
          " min " +
          t("spare", "de margem") +
          "</small><b>" +
          stamp(l.dep) +
          " " +
          esc(title({ s: l.nodes[0] })) +
          "</b><br>" +
          esc(
            companies[info.s[l.nodes[0]][3]] + " " + l.line + " " + l.trip.code,
          ) +
          (l.trip.changed ? " *" : "") +
          "<br>" +
          stamp(l.at) +
          " " +
          esc(title({ s: l.nodes.at(-1) })) +
          "</div>",
      )
      .join("") +
    (r.walk
      ? "<small>" + r.walk + " m " + t("on foot", "a pé") + "</small>"
      : "")
  );
}
function render(r) {
  summary = r;
  paint(r.mask, layer, finals, highlight);
  legend();
  $("result").innerHTML =
    "<div><strong>≈ " +
    approx(r.pop) +
    "</strong><span>" +
    t("residents in reach", "residentes abrangidos") +
    "</span></div><div><strong>" +
    (edit
      ? "+" + approx(r.gain) + " / −" + approx(r.loss)
      : "≈ " + approx(r.risk)) +
    "</strong><span>" +
    (edit
      ? t("gained / lost", "ganho / perda")
      : t("lost at +", "perda aos +") + opt.late + " min") +
    "</span></div>";
  const j = $("journey");
  j.innerHTML = "";
  if (edit || highlight != null)
    item(
      (edit
        ? t("Simulation", "Simulação") + " · " + edit.line
        : t("Last departure", "Última partida")) +
        " · " +
        t("Reset", "Repor"),
      () => {
        edit = null;
        highlight = null;
        query();
      },
      "",
      j,
    );
  if (opt.dest) {
    j.insertAdjacentHTML(
      "beforeend",
      r.route
        ? journey(r.route)
        : "<p>" +
            t(
              "No journey found in the included services.",
              "Sem percurso nos serviços incluídos.",
            ) +
            "</p>",
    );
    item(t("Latest departure", "Última partida"), last, "", j);
  }
  markers(
    points,
    r.route?.legs.map((l) => l.nodes.map((i) => position({ s: i }).reverse())),
  );
  $("status").textContent =
    t(
      "Partial network · Scheduled services",
      "Rede parcial · Horários planeados",
    ) +
    " (" +
    Object.values(info.meta).filter(
      (m) => (m >>> (opt.day + Number(time >= 86400))) & 1,
    ).length +
    ")";
  if (playing) timer = setTimeout(advance, 420);
}
function chart(rows) {
  const max = Math.max(...rows, 1),
    p = rows.map((n, i) => i * 10 + "," + (51 - (n / max) * 48)).join(" ");
  $("chart").querySelector("svg").innerHTML =
    '<polygon points="0,52 ' +
    p +
    ' 360,52" fill="#164bcd" opacity=".14"/><polyline points="' +
    p +
    '" stroke="#164bcd" fill="none" stroke-width="1.8"/>';
}
const names = {
  clock: t("Last connections", "Últimas ligações"),
  sim: t("Test a timetable change", "Simular alterações"),
  event: t("Event finish times", "Fim de um evento"),
  list: t("Areas and stops", "Concelhos e paragens"),
  share: t("Share and export", "Partilhar e exportar"),
};
const loading = t("Calculating…", "A calcular…");
function last() {
  edit = null;
  highlight = null;
  modal(
    names.clock,
    "<p>" +
      t(
        "Last feasible departures within the displayed six hours. Baseline schedule only.",
        "Últimas partidas possíveis nas seis horas do gráfico. Horário original.",
      ) +
      "</p><p>" +
      clock(start) +
      " / " +
      stamp(start + 21600) +
      '</p><div id="rows">' +
      loading +
      "</div>",
  );
  query("last", [start, start + 21600]);
}
function showCuts(d) {
  let box = $("rows");
  if (!box) return;
  finals = d.final;
  box.innerHTML = "";
  if (d.latest) {
    const at = d.latest.t;
    box.innerHTML =
      "<h3>" +
      esc(title(opt.dest)) +
      " · " +
      stamp(at) +
      "</h3>" +
      journey(d.latest.route);
    item(
      t("Show journey", "Mostrar percurso"),
      () => {
        dlg.close();
        setTime(at);
        sheetTo(1);
        fit();
      },
      "",
      box,
    );
  } else if (opt.dest)
    box.textContent = t(
      "No journey in this window.",
      "Sem percurso neste intervalo.",
    );
  box.insertAdjacentHTML(
    "beforeend",
    "<h3>" +
      t("Largest losses by municipality", "Maiores perdas por concelho") +
      "</h3><small>" +
      t(
        "Residents in affected cells, grouped by the last possible second. Tap to highlight all cells sharing that time.",
        "Residentes afetados, agrupados pelo último segundo possível. Toque para ver os pontos com a mesma hora.",
      ) +
      "</small>",
  );
  if (!d.cuts.length)
    box.append(t("No final losses found.", "Sem perdas finais."));
  for (let x of d.cuts.slice(0, 40))
    item(
      stamp(x.t) + " · " + info.n[x.id],
      () => {
        dlg.close();
        highlight = x.t;
        setTime(x.t);
      },
      "≈ " + fmt(x.pop) + " " + t("residents", "residentes"),
      box,
    );
}
function simulation() {
  let a = summary.options
    .slice()
    .sort(
      (x, y) => Math.abs(time - 600 - x.last) - Math.abs(time - 600 - y.last),
    );
  modal(
    names.sim,
    "<p>" +
      t(
        "Shift a whole trip, cancel it or add a copy. Changes apply only to this model. Fleet and crew constraints are unknown.",
        "Altere uma viagem inteira, suprima-a ou acrescente uma cópia. A simulação não verifica frota ou pessoal.",
      ) +
      "</p>",
  );
  if (edit)
    item(t("Restore schedule", "Repor horário"), () => {
      edit = null;
      dlg.close();
      query();
    });
  const desc = (x) =>
    stamp(x.dep) +
    " · " +
    companies[info.s[x.i][3]] +
    " " +
    x.line +
    " → " +
    title({ s: x.to });
  const apply = (x) => {
    edit = x;
    highlight = null;
    dlg.close();
    sheetTo(1);
    query();
  };
  if (!a.length) {
    body.append(
      t(
        "No nearby departures within this time window.",
        "Sem partidas próximas neste intervalo.",
      ),
    );
    return;
  }
  body.insertAdjacentHTML(
    "beforeend",
    '<select id="trip" aria-label="Trip">' +
      a
        .map(
          (x, i) => '<option value="' + i + '">' + esc(desc(x)) + "</option>",
        )
        .join("") +
      "</select><label>" +
      t("Action", "Ação") +
      '<select id="kind"><option value="shift">' +
      t("Shift", "Alterar") +
      '</option><option value="extra">' +
      t("Duplicate", "Duplicar") +
      '</option><option value="cancel">' +
      t("Cancel", "Suprimir") +
      '</option></select></label><label>Min<input id="offset" type="number" min="-30" max="60" value="10"></label><button class="primary" id="apply">' +
      t("Compare on map", "Comparar no mapa") +
      "</button><h3>" +
      t("Find useful delays", "Procurar ajustes úteis") +
      "</h3><small>" +
      t(
        "Test up to 15 recently missed departures at +5, 10, 15, 20 and 30 min. Rank by net residents reached.",
        "Testar até 15 partidas perdidas com ajustes de 5, 10, 15, 20 e 30 min. Ordenar pelo ganho líquido de residentes.",
      ) +
      '</small><div id="rows"></div>',
  );
  $("apply").onclick = () => {
    if (!$("offset").reportValidity()) return;
    apply({
      ...a[+$("trip").value],
      shift: +$("offset").value,
      cancel: $("kind").value === "cancel",
      extra: $("kind").value === "extra",
    });
  };
  item(
    t("Run comparison", "Comparar cenários"),
    () => {
      $("rows").textContent = loading;
      query("sim");
    },
    "",
    $("rows"),
  );
}
function eventMode() {
  modal(
    names.event,
    "<p>" +
      t(
        "Compare finish times every five minutes. The estimate includes time to exit the venue.",
        "Compare finais de cinco em cinco minutos, incluindo o tempo para sair do recinto.",
      ) +
      "</p><label>" +
      t("Earliest", "Início") +
      '<input type="time" id="early" value="' +
      clock(Math.max(0, time - 3600)) +
      '"></label><label>' +
      t("Latest", "Fim") +
      '<input type="time" id="late" value="' +
      clock(time + 3600) +
      '"></label><label>' +
      t("Exit time (min)", "Saída (min)") +
      '<input id="exit" type="number" min="0" max="60" value="10"></label><button class="primary" id="compare">' +
      t("Compare finish times", "Comparar horários") +
      '</button><div id="rows"></div>',
  );
  $("compare").onclick = () => {
    let a = toSec($("early").value),
      b = toSec($("late").value),
      e = +$("exit").value * 60;
    if (time >= 86400 && a <= 14400) a += 86400;
    if (b < a) b += 86400;
    if (
      b - a > 21600 ||
      b + e > 100800 ||
      !$("early").value ||
      !$("late").value ||
      !$("exit").reportValidity()
    )
      return ($("rows").textContent = t(
        "Choose up to 6 hours, ending by 04:00 next day.",
        "Escolha até 6 horas, no máximo até às 04:00 do dia seguinte.",
      ));
    $("rows").textContent = loading;
    edit = null;
    query("event", [a, b, e]);
  };
}
function areas() {
  modal(
    names.list,
    "<p>" +
      t(
        "Estimated residents reached in each municipality. Other services may be available.",
        "Estimativa de residentes abrangidos por concelho. Podem existir outros serviços.",
      ) +
      "</p>",
  );
  const pop = info.n.map(() => 0);
  info.c.forEach((v, i) => {
    if (summary.arr[i] < 1e8) pop[v[3]] += v[2];
  });
  info.n.forEach((v, i) =>
    item(v + " · ≈ " + approx(pop[i]), () => {
      let a = info.c.filter((x) => x[3] === i).map((x) => [x[1], x[0]]);
      dlg.close();
      sheetTo(0, false);
      view.bounds(a, { paddingBottomRight: [12, sheet() + 12] });
    }),
  );
  body.insertAdjacentHTML(
    "beforeend",
    "<h3>" +
      fmt(summary.stops) +
      " " +
      t("reachable stops", "paragens acessíveis") +
      '</h3><input id="filter" type="search" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="' +
      t("Filter stops", "Filtrar paragens") +
      '"><div id="matches"></div>',
  );
  const update = () => {
    $("matches").innerHTML = "";
    info.s
      .map((s, i) => i)
      .filter(
        (i) =>
          summary.best[i] < 1e8 &&
          title({ s: i })
            .toLowerCase()
            .includes($("filter").value.toLowerCase()),
      )
      .sort((a, b) => summary.best[a] - summary.best[b])
      .slice(0, 100)
      .forEach((i) =>
        item(
          stamp(summary.best[i]) + " · " + title({ s: i }),
          () => choose("dest", { s: i }),
          companies[info.s[i][3]],
          $("matches"),
        ),
      );
  };
  $("filter").oninput = update;
  update();
}
function exportMenu() {
  modal(
    names.share,
    "<p>" +
      t(
        "Links include a public departure stop, date, time and journey settings. Links are unavailable for device locations. Files include the time and simulated results. Sharing them can reveal where you started.",
        "A ligação inclui uma paragem pública, data, hora e definições. Não pode criar uma ligação com a localização do dispositivo. Os ficheiros incluem a hora e os resultados simulados. A partilha pode revelar o ponto de partida.",
      ) +
      "</p>",
  );
  if (opt.origin.s != null && !opt.origin.device)
    item(t("Copy baseline link", "Copiar ligação original"), async () => {
      let hash = new URLSearchParams({
        r: reg,
        s: opt.origin.s,
        date: info.dates[opt.day],
        t: time,
        v: Object.values(info.hash)
          .map((x) => x.slice(0, 8))
          .join("."),
      });
      opts.forEach(([k]) => hash.set(k, opt[k]));
      const url = location.origin + "/#" + hash;
      try {
        await navigator.clipboard.writeText(url);
        dlg.close();
        say(t("Copied", "Copiado"));
      } catch {
        body.append(url);
      }
    });
  const download = (file, mime, content) => {
    let a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  item(t("Municipal totals · CSV", "Totais por concelho · CSV"), () => {
    let pop = info.n.map(() => 0);
    info.c.forEach((v, i) => {
      if (summary.arr[i] < 1e8) pop[v[3]] += v[2];
    });
    download(
      "reach.csv",
      "text/csv",
      "municipality,date,time,estimated_reached,scenario\n" +
        info.n
          .map((v, i) =>
            [
              v,
              info.dates[opt.day],
              stamp(time),
              Math.round(pop[i]),
              edit ? "modified" : "baseline",
            ].join(","),
          )
          .join("\n"),
    );
  });
  item(t("Reached points · GeoJSON", "Pontos acessíveis · GeoJSON"), () =>
    download(
      "access.geojson",
      "application/geo+json",
      JSON.stringify({
        type: "FeatureCollection",
        credit:
          "Eurostat Census 2021 · © EuroGeographics for the administrative boundaries · © OpenStreetMap contributors",
        date: info.dates[opt.day],
        time,
        hash: info.hash,
        edit,
        features: info.c.flatMap(([x, y, p, n], i) =>
          summary.arr[i] < 1e8
            ? [
                {
                  type: "Feature",
                  geometry: { type: "Point", coordinates: [x, y] },
                  properties: {
                    municipality: info.n[n],
                    population: p,
                    seconds: summary.arr[i] - time,
                  },
                },
              ]
            : [],
        ),
      }),
    ),
  );
}
function settings() {
  modal(
    t("Journey settings", "Definições"),
    opts
      .map(
        ([k, l, a]) =>
          "<label>" +
          l +
          '<select id="' +
          k +
          '">' +
          a
            .map(
              (v) =>
                "<option " +
                (opt[k] === v ? "selected" : "") +
                ">" +
                v +
                "</option>",
            )
            .join("") +
          "</select></label>",
      )
      .join("") +
      "<label>" +
      t("Map", "Mapa") +
      '<select id="layer"><option value="reach">' +
      t("Access", "Acesso") +
      '</option><option value="duration">' +
      t("Travel time", "Duração") +
      "</option></select></label><label>" +
      t("Playback step", "Passo") +
      '<select id="speedPlay"><option>1</option><option>5</option><option>10</option></select></label><button class="primary" id="save">' +
      t("Apply", "Aplicar") +
      "</button>",
  );
  $("speedPlay").value = speed;
  $("layer").value = layer;
  $("save").onclick = () => {
    for (const [k] of opts) opt[k] = +$(k).value;
    speed = +$("speedPlay").value;
    layer = $("layer").value;
    highlight = null;
    dlg.close();
    query();
  };
  item(privacyTitle, privacyChoices);
  item(t("Data and method", "Dados e método"), statusPage);
  item(pt ? "English" : "Português", () => {
    newSession(reg, pt ? "en" : "pt");
  });
}
function statusPage() {
  const day = opt.day + Number(time >= 86400);
  if (!info) return;
  modal(
    t("Data and method", "Dados e método"),
    "<b>" +
      ymd(info.dates[day]) +
      " · Europe/Lisbon</b><p>" +
      t(
        "Published schedules only. Check the operator before travelling. Strikes, delays, capacity and cancellations are not included.",
        "Apenas horários previstos. Confirme com o operador. Greves, atrasos, lotação e supressões não estão incluídos.",
      ) +
      "</p>" +
      Object.entries(info.meta)
        .map(
          ([k, m]) =>
            "<p>" +
            companies[k] +
            " · " +
            ((m >>> day) & 1
              ? t("scheduled", "previsto")
              : t("unavailable", "indisponível")) +
            "<small>GTFS " +
            info.hash[k].slice(0, 12) +
            " · " +
            t("through", "até") +
            " " +
            ymd(info.dates[31 - Math.clz32(m)]) +
            "</small></p>",
        )
        .join("") +
      "<b>" +
      t("Missing", "Sem dados") +
      "</b><p>" +
      (reg
        ? ["Metro do Porto", ...(!info.meta.unir ? ["UNIR"] : [])]
        : [
            "Metro de Lisboa",
            "Transtejo Soflusa",
            ...["mobi", "tcb"]
              .filter((k) => !info.meta[k])
              .map((k) => companies[k]),
          ]
      ).join(", ") +
      "</p><p>" +
      t(
        "Schedules are checked every six hours and streets weekly. Reload to check for a new release. Street searches use an approximate point per parish.",
        "Verificamos os horários a cada seis horas e as ruas semanalmente. Recarregue para verificar se há atualizações. A pesquisa usa um ponto aproximado por rua e freguesia.",
      ) +
      (reg
        ? " UNIR · TMP / TML GO Hub · <a href='https://github.com/bquelhas/brutemaps-data/tree/main/gtfs/unir'>brute maps</a> (CC BY 4.0)."
        : "") +
      "</p><h3>" +
      t("What the dots mean", "O que representam os pontos") +
      "</h3><p>" +
      t(
        "Each dot is a walking network point within a 200 m square. We divide the Eurostat 2021 population of each 1 km cell equally among its sampled squares. These are estimates, not passenger counts. Grey means no verified journey under these settings.",
        "Cada ponto representa a rede pedonal num quadrado de 200 m. Distribuímos a população de cada célula de 1 km do Eurostat 2021 pelos quadrados amostrados. São estimativas, não contagens de passageiros. Cinzento indica ausência de percurso verificado.",
      ) +
      "</p><p>" +
      t(
        "Transfers allow up to 600 m on foot. Station points can be approximate. The line connects successive stops. A later departure can also reveal new journeys.",
        "Transbordos permitem até 600 m a pé. A localização das estações é aproximada. A linha une paragens sucessivas. Uma partida mais tarde pode revelar novos percursos.",
      ) +
      '</p><small>© EuroGeographics for the administrative boundaries · Eurostat GISCO 2024 · <a href="https://openfreemap.org/">OpenFreeMap</a> · OpenMapTiles · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · Geofabrik · Leaflet</small><p><a href="https://github.com/PedroMariaSousa8/last-train-home">GitHub · Last Train Home ↗</a></p>',
  );
}
$("status").onclick = $("credit").onclick = statusPage;
for (let [k, fn] of Object.entries({
  clock: last,
  sim: simulation,
  event: eventMode,
  list: areas,
  share: exportMenu,
})) {
  const b = document.createElement("button");
  b.id = "tool_" + k;
  b.innerHTML = icon(k) + names[k] + icon("right");
  b.onclick = () => {
    if (summary) fn();
  };
  $("actions").append(b);
}
function handle({ data: d }) {
  if (d.error) return say(d.error, true);
  if (d.info) {
    info = d.info;
    geometry(info);
    const supplied =
      param.has("s") &&
      info.s[+param.get("s")] &&
      param.get("v") ===
        Object.values(info.hash)
          .map((x) => x.slice(0, 8))
          .join(".");
    opt.origin = {
      s: supplied
        ? +param.get("s")
        : Math.max(
            0,
            info.s.findIndex(
              (s) => s[0] === (reg ? "Porto Sao Bento" : "Cais do Sodre"),
            ),
          ),
    };
    // Guide links carry only a catalogue index, never journey coordinates.
    const venue = param.get("venue");
    const start = !param.has("s") && /^[0-9]$/.test(venue)
      ? venueOrigin(venues[reg][Number(venue)], info.c) : null;
    if (start) opt.origin = start;
    opt.day = info.dates.indexOf(
      supplied ? param.get("date") : now().slice(0, 10).replaceAll("-", ""),
    );
    if (opt.day < 1 || opt.day > info.dates.length - 2) {
      opt.day = 1;
      say(
        t(
          "Archive date selected. Check availability.",
          "Data de arquivo. Verifique a disponibilidade.",
        ),
      );
    } else say("");
    if (param.has("s") && !supplied)
      say(
        t(
          "Schedule changed. Showing the default station.",
          "Horário alterado. A mostrar estação inicial.",
        ),
      );
    $("date").min = ymd(info.dates[1]);
    $("date").max = ymd(info.dates.at(-2));
    places();
    setTime(
      supplied ? Math.min(100800, Math.max(0, +param.get("t") || 0)) : time,
    );
    if (supplied || start) {
      fit();
      history.replaceState(
        null,
        "",
        "/#r=" + reg + "&lang=" + (pt ? "pt" : "en"),
      );
    }
    return;
  }
  if (d.job !== job) return;
  if (d.progress != null && $("rows"))
    $("rows").textContent = loading + " " + d.progress + "%";
  if (d.early && $("rows"))
    $("rows").innerHTML =
      "<h3>" +
      esc(title(opt.dest)) +
      " · " +
      stamp(d.early.t) +
      "</h3>" +
      journey(d.early.route) +
      "<small>" +
      loading +
      "</small>";
  if (d.summary) render(d.summary);
  if (d.series) chart(d.series);
  if (d.cuts) showCuts(d);
  if (d.rows && $("rows")) {
    $("rows").textContent =
      d.rows.length + " " + t("scenarios tested", "cenários testados");
    for (let x of d.rows.slice(0, 10))
      item(
        stamp(x.dep) +
          " · " +
          x.line +
          " → " +
          title({ s: x.to }) +
          " (+" +
          x.shift +
          " min)",
        () => {
          edit = x;
          dlg.close();
          sheetTo(1);
          query();
        },
        "+" + fmt(x.add) + " / −" + fmt(x.drop),
        $("rows"),
      );
  }
  if (d.events && $("rows")) {
    let max = Math.max(...d.events.map((x) => x.pop)),
      e = +$("exit").value * 60;
    $("rows").textContent =
      t("Highest estimated coverage", "Maior cobertura estimada") +
      " · " +
      stamp(d.events.find((x) => x.pop === max).time);
    for (let x of d.events)
      item(
        stamp(x.time) + " · ≈ " + approx(x.pop),
        () => {
          dlg.close();
          setTime(x.time + e, true);
        },
        fmt(x.stops) + " " + t("stops", "paragens"),
        $("rows"),
      );
  }
}
reset();
legend();
say(t("Loading local timetables…", "A carregar horários…"), true);
worker = new Worker("worker.js", { type: "module" });
worker.onmessage = handle;
worker.onerror = () =>
  say(
    t(
      "Routing failed. Reload the page.",
      "Erro no cálculo. Recarregue a página.",
    ),
    true,
  );
worker.postMessage({ region: reg });
dataset([reg + ".m"])
  .then((bytes) => unpack(bytes).arrayBuffer())
  .then(base)
  .catch(() => say(t("Basemap unavailable", "Mapa indisponível")));

// Do not resurrect a previous itinerary from the browser back/forward cache.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) newSession();
});
