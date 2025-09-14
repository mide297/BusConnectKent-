/* ===============================
   BusConnect Kent+ — Supercharged
   =============================== */

// ----------------------------
// Mock Data (routes, stops, schedules, alerts)
// ----------------------------
const ROUTES = [
  {
    id: "191",
    name: "Chatham → RGS",
    color: "#39d98a",
    stops: [
      { id: "chatham_hs", name: "Chatham High St", lat: 51.3812, lng: 0.5269 },
      { id: "rochester_hc", name: "Rochester High St", lat: 51.3883, lng: 0.5054 },
      { id: "rgs_gate", name: "RGS Gate", lat: 51.3809, lng: 0.5003 }
    ],
    times: ["07:25", "07:40", "07:55", "08:10"]
  },
  {
    id: "192",
    name: "Strood → RGS",
    color: "#f7b955",
    stops: [
      { id: "strood_sta", name: "Strood Station", lat: 51.3957, lng: 0.5005 },
      { id: "rochester_br", name: "Rochester Bridge", lat: 51.3899, lng: 0.5059 },
      { id: "rgs_gate", name: "RGS Gate", lat: 51.3809, lng: 0.5003 }
    ],
    times: ["07:30", "07:45", "08:00", "08:15"]
  },
  {
    id: "193",
    name: "Rainham → RGS",
    color: "#ff6b6b",
    stops: [
      { id: "rainham_hs", name: "Rainham High St", lat: 51.3658, lng: 0.6110 },
      { id: "gillingham", name: "Gillingham", lat: 51.3860, lng: 0.5486 },
      { id: "rgs_gate", name: "RGS Gate", lat: 51.3809, lng: 0.5003 }
    ],
    times: ["07:20", "07:50", "08:05", "08:25"]
  }
];

const ALERTS = [
  { route: "192", type: "divert", msg: "Diverted via Borstal Hill due to roadworks" },
  { route: "191", type: "delay",  msg: "Running ~6 minutes late near Rochester High St" },
  { route: "193", type: "ok",     msg: "Operating normally" },
  { route: "191", type: "delay",  msg: "Heavy traffic by Chatham High St" }
];

// ----------------------------
// Utilities
// ----------------------------
const qs = (s, r = document) => r.querySelector(s);
const qsa = (s, r = document) => [...r.querySelectorAll(s)];
const fmt2 = n => n.toString().padStart(2, "0");

function parseTimeHHMM(str){
  const [h,m] = str.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

function minutesUntil(timeStr) {
  const now = new Date();
  const t = parseTimeHHMM(timeStr);
  let diff = Math.floor((t - now) / 60000);
  if (diff < 0) diff += 24*60; // next day wrap
  return diff;
}

function getNextTime(times){
  const withDiff = times.map(t => ({ t, m: minutesUntil(t) }));
  withDiff.sort((a,b) => a.m - b.m);
  return withDiff[0]; // soonest
}

function notify(title, body){
  if (!("Notification" in window)) return;
  if (Notification.permission === "granted"){
    new Notification(title, { body });
  }
}

// ----------------------------
// Theme (light/dark) + Year
// ----------------------------
(function initTheme(){
  const hour = new Date().getHours();
  const isNight = hour < 7 || hour >= 19;
  if(isNight) document.body.classList.remove("light");
  else document.body.classList.add("light");
  qs("#themeToggle")?.addEventListener("click", ()=>{
    document.body.classList.toggle("light");
  });
  qs("#year").textContent = new Date().getFullYear();
})();

// ----------------------------
// Stats in hero
// ----------------------------
(function initStats(){
  const delays = ALERTS.filter(a=>a.type==="delay").length;
  const diverts = ALERTS.filter(a=>a.type==="divert").length;
  const total = ALERTS.length;
  const ok = ALERTS.filter(a=>a.type==="ok").length;
  const onTimePct = total ? Math.round((ok/total)*100) : 100;
  qs("#statOnTime").textContent = `${onTimePct}%`;
  qs("#statDelays").textContent = delays;
  qs("#statDiversions").textContent = diverts;
})();

// ----------------------------
// Populate selects (routes/stops)
// ----------------------------
function populateSelects(){
  const routeSel = qs("#favRoute");
  const stopSel  = qs("#favStop");
  const alertFilter = qs("#alertRouteFilter");
  const prefRoute = qs("#prefRoute");
  const fareFrom = qs("#fareFrom");
  const fareTo = qs("#fareTo");
  const postRoute = qs("#postRoute");
  const lostRoute = qs("#lostRoute");

  [routeSel, alertFilter, prefRoute, postRoute, lostRoute].forEach(sel=>{
    ROUTES.forEach(r=>{
      const opt = document.createElement("option");
      opt.value = r.id; opt.textContent = `${r.id} — ${r.name}`;
      sel.appendChild(opt);
    });
  });

  // Build stops list for fare selects and fav stop, merging unique by id
  const allStops = [];
  ROUTES.forEach(r => r.stops.forEach(s=>{
    if(!allStops.find(x=>x.id===s.id)) allStops.push(s);
  }));
  allStops.forEach(s=>{
    [fareFrom,fareTo].forEach(sel=>{
      const opt = document.createElement("option");
      opt.value = s.id; opt.textContent = s.name;
      sel.appendChild(opt);
    });
  });

  // Default favRoute stops
  function updateFavStops(){
    stopSel.innerHTML = "";
    const r = ROUTES.find(x=>x.id === routeSel.value) || ROUTES[0];
    r.stops.forEach(s=>{
      const opt = document.createElement("option");
      opt.value = s.id; opt.textContent = s.name;
      stopSel.appendChild(opt);
    });
  }
  routeSel.addEventListener("change", updateFavStops);
  updateFavStops();
}
populateSelects();

// ----------------------------
// Save/Load favourites
// ----------------------------
(function favs(){
  const routeSel = qs("#favRoute");
  const stopSel = qs("#favStop");
  const saveBtn = qs("#saveFav");

  // load
  const fav = JSON.parse(localStorage.getItem("fav") || "{}");
  if(fav.route){
    routeSel.value = fav.route;
    routeSel.dispatchEvent(new Event("change"));
  }
  if(fav.stop) stopSel.value = fav.stop;

  saveBtn.addEventListener("click", ()=>{
    const data = { route: routeSel.value, stop: stopSel.value };
    localStorage.setItem("fav", JSON.stringify(data));
    saveBtn.textContent = "Saved ✓";
    setTimeout(()=> saveBtn.textContent="Save", 900);
  });
})();

// ----------------------------
// Live cards (3 tiles) with countdown and predicted delay
// ----------------------------
function renderLiveCards(){
  const container = qs("#liveCards");
  container.innerHTML = "";
  ROUTES.slice(0,3).forEach(route=>{
    const next = getNextTime(route.times);
    const predictedDelay = predictDelay(route.id); // 0–8 min mock
    const badgeClass = predictedDelay >= 6 ? "bad" : predictedDelay >= 3 ? "warn" : "good";
    const el = document.createElement("div");
    el.className = "card live-card in-view";
    el.innerHTML = `
      <div class="row">
        <strong>${route.id}</strong> — ${route.name}
      </div>
      <div class="eta" data-route="${route.id}">${fmt2(Math.max(next.m,0))}m 00s</div>
      <div class="row">
        <span class="badge ${badgeClass}">Predicted delay: ${predictedDelay}m</span>
      </div>
    `;
    container.appendChild(el);
  });
}
renderLiveCards();

// Tick countdowns each second
setInterval(()=>{
  qsa(".eta").forEach(el=>{
    const rid = el.getAttribute("data-route");
    const r = ROUTES.find(x=>x.id===rid);
    if(!r) return;
    const { t, m } = getNextTime(r.times);
    const now = new Date();
    const target = parseTimeHHMM(t);
    let diff = Math.max(0, Math.floor((target - now)/1000));
    let mm = Math.floor(diff/60), ss = diff%60;
    el.textContent = `${fmt2(mm)}m ${fmt2(ss)}s`;
  });
}, 1000);

// Delay predictor: simple demo using alert history
function predictDelay(routeId){
  const related = ALERTS.filter(a=>a.route===routeId && a.type!=="ok");
  const base = related.length * 2; // 0, 2, 4, 6, 8…
  return Math.min(8, base);
}

// ----------------------------
// Notification permission
// ----------------------------
qs("#notifyBtn")?.addEventListener("click", async ()=>{
  if (!("Notification" in window)) return alert("Notifications not supported on this browser");
  const perm = await Notification.requestPermission();
  if(perm==="granted"){
    notify("BusConnect Kent+", "You’ll now receive delay alerts for your favourite route.");
  }
});

// ----------------------------
// Alerts carousel + filtering
// ----------------------------
let alertIndex = 0;
let alertTimer = null;
const alertViewport = qs("#alertViewport");
const alertFilterSel = qs("#alertRouteFilter");

function buildAlertsTrack(list){
  alertViewport.innerHTML = "";
  const track = document.createElement("div");
  track.className = "alert-track";
  list.forEach(a=>{
    const div = document.createElement("div");
    div.className = `alert ${a.type}`;
    const label = a.type==="ok" ? "On time" : a.type==="delay" ? "Delay" : "Diversion";
    div.innerHTML = `<div class="route">${a.route} — ${label}</div><p>${a.msg}</p>`;
    track.appendChild(div);
  });
  alertViewport.appendChild(track);
}
let filteredAlerts = [...ALERTS];
buildAlertsTrack(filteredAlerts);

function moveAlerts(idx){
  const track = qs(".alert-track", alertViewport);
  if(!track) return;
  alertIndex = (idx + filteredAlerts.length) % filteredAlerts.length;
  track.style.transform = `translateX(-${alertIndex*100}%)`;
}
function playAlerts(){
  if(alertTimer) clearInterval(alertTimer);
  alertTimer = setInterval(()=> moveAlerts(alertIndex+1), 4500);
}
function pauseAlerts(){
  if(alertTimer) clearInterval(alertTimer);
}
qs("#prevAlert").addEventListener("click", ()=>moveAlerts(alertIndex-1));
qs("#nextAlert").addEventListener("click", ()=>moveAlerts(alertIndex+1));
qs("#pauseAlerts").addEventListener("click", pauseAlerts);
qs("#playAlerts").addEventListener("click", playAlerts);
qs("#clearAlertFilter").addEventListener("click", ()=>{
  alertFilterSel.value = ROUTES[0].id;
  filteredAlerts = [...ALERTS];
  buildAlertsTrack(filteredAlerts);
  alertIndex = 0; moveAlerts(0);
});
alertFilterSel.addEventListener("change", ()=>{
  const val = alertFilterSel.value;
  filteredAlerts = ALERTS.filter(a=>a.route===val);
  if(filteredAlerts.length===0) filteredAlerts = [{route:val,type:"ok",msg:"No alerts for this route"}];
  buildAlertsTrack(filteredAlerts);
  alertIndex = 0; moveAlerts(0);
});
playAlerts();

// Also push a browser notification if favourite route has severe alert
(function favDelayNotifier(){
  const fav = JSON.parse(localStorage.getItem("fav")||"{}");
  if(!fav.route) return;
  const severe = ALERTS.find(a=>a.route===fav.route && a.type!=="ok");
  if(severe) notify(`Route ${fav.route} Update`, severe.msg);
})();

// ----------------------------
// IntersectionObserver (scroll animations)
const io = new IntersectionObserver((entries)=>{
  entries.forEach(e=>{
    if(e.isIntersecting) e.target.classList.add("in-view");
  });
},{ threshold:.15 });
qsa(".section, .card").forEach(el=> io.observe(el));

// ----------------------------
// Map + Simulated moving buses
let map;
(function initMap(){
  map = L.map("map",{ scrollWheelZoom:false }).setView([51.386, 0.52], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  // Draw routes & stops
  ROUTES.forEach(r=>{
    const latlngs = r.stops.map(s=>[s.lat,s.lng]);
    L.polyline(latlngs, { color: r.color, weight: 4, opacity: .8 }).addTo(map);
    r.stops.forEach(s=>{
      const mk = L.circleMarker([s.lat,s.lng],{ radius:6, color:"#fff", fillColor:r.color, fillOpacity:1 });
      mk.addTo(map).bindPopup(`<strong>${s.name}</strong><br/>Route ${r.id}`);
      mk.on("click", ()=>{
        const next = getNextTime(r.times);
        mk.bindPopup(`<strong>${s.name}</strong><br/>Route ${r.id}<br/>ETA: ${next.m} min`).openPopup();
      });
    });
  });

  // Simulate bus markers moving from first stop to last stop, loop
  const buses = ROUTES.map(r=>{
    return {
      route: r,
      idx: 0,
      marker: L.marker([r.stops[0].lat, r.stops[0].lng], { title:`Bus ${r.id}` })
        .addTo(map)
        .bindTooltip(`Bus ${r.id}`,{permanent:false})
    };
  });

  setInterval(()=>{
    buses.forEach(b=>{
      const s1 = b.route.stops[b.idx];
      const s2 = b.route.stops[(b.idx+1)%b.route.stops.length];
      // interpolate position
      const step = 0.2; // movement fraction per tick
      const lat = s1.lat + (s2.lat - s1.lat)*step;
      const lng = s1.lng + (s2.lng - s1.lng)*step;
      b.marker.setLatLng([lat,lng]);
      // Randomly progress to next segment
      if(Math.random()>.7) b.idx = (b.idx+1)%b.route.stops.length;
    });
  }, 1200);
})();

// ----------------------------
// Flippable route health cards
function renderRouteCards(){
  const box = qs("#routeCards");
  box.innerHTML = "";
  ROUTES.forEach(r=>{
    const alerts = ALERTS.filter(a=>a.route===r.id);
    const status = alerts.find(a=>a.type==="divert") ? "Diverted" :
                   alerts.find(a=>a.type==="delay") ? "Delayed" : "On time";
    const color = status==="On time" ? "good" : status==="Delayed" ? "warn" : "bad";
    const card = document.createElement("div");
    card.className = "flip";
    card.innerHTML = `
      <div class="flip-inner">
        <div class="flip-front">
          <strong>${r.id}</strong> — ${r.name}
          <div class="badge ${color}" style="margin-top:10px">${status}</div>
          <p class="muted" style="margin-top:8px">Hover for details</p>
        </div>
        <div class="flip-back">
          <p><strong>Next bus:</strong> ${getNextTime(r.times).t}</p>
          <p><strong>Stops:</strong> ${r.stops.map(s=>s.name).join(" → ")}</p>
        </div>
      </div>
    `;
    box.appendChild(card);
  });
}
renderRouteCards();

// ----------------------------
// Trip Planner (smart) + Schedule download
qs("#planBtn").addEventListener("click", ()=>{
  const start = qs("#start").value.trim();
  const end = qs("#end").value.trim();
  const t = qs("#prefTime").value;
  const pref = qs("#prefRoute").value || null;
  const out = qs("#tripResults");
  out.innerHTML = "";

  if(!start || !end || !t){
    out.innerHTML = `<div class="post">Please fill in all fields.</div>`;
    return;
  }

  // Find best 2 options across routes, prioritising preferred route if present
  const pool = pref ? ROUTES.filter(r=>r.id===pref) : ROUTES;
  const options = pool.map(r=>{
    const next = getNextTime(r.times);
    // If route has severe alert, add penalty to ETA
    const sev = ALERTS.find(a=>a.route===r.id && a.type!=="ok");
    const penalty = sev ? (sev.type==="divert" ? 7 : 4) : 0;
    return { route:r, eta: next.m + penalty, when: next.t, penalty, sev };
  }).sort((a,b)=>a.eta-b.eta).slice(0,2);

  options.forEach(opt=>{
    const status = opt.sev ? (opt.sev.type==="divert"?"Diverted":"Delayed") : "On time";
    const cls = opt.sev ? (opt.sev.type==="divert"?"bad":"warn") : "good";
    const div = document.createElement("div");
    div.className = "post";
    div.innerHTML = `
      <div class="meta">Route ${opt.route.id} — ${opt.route.name}</div>
      <p><strong>Leave in:</strong> ~${opt.eta} min (scheduled ${opt.when})</p>
      <p class="badge ${cls}">${status}${opt.penalty?` (+${opt.penalty}m)`:``}</p>
      <button class="btn btn-light" data-save-route="${opt.route.id}">Pin Route</button>
    `;
    out.appendChild(div);
  });

  // Auto-suggest alternate if top is delayed/diverted
  if(options[0]?.sev){
    const alt = ROUTES.find(r => r.id !== options[0].route.id);
    if(alt){
      const altNext = getNextTime(alt.times);
      const altDiv = document.createElement("div");
      altDiv.className = "post";
      altDiv.innerHTML = `
        <div class="meta">Alternate Suggestion</div>
        <p>Try Route <strong>${alt.id}</strong> — leaves in ~${altNext.m} min.</p>
      `;
      out.appendChild(altDiv);
      notify("Alternate Route Ready", `Route ${alt.id} leaves in ${altNext.m}m.`);
    }
  }
});

// pin route from results
qs("#tripResults").addEventListener("click",(e)=>{
  const btn = e.target.closest("[data-save-route]");
  if(!btn) return;
  const routeId = btn.getAttribute("data-save-route");
  const fav = JSON.parse(localStorage.getItem("fav")||"{}");
  fav.route = routeId;
  // default stop: last stop (school gate) on that route
  const r = ROUTES.find(x=>x.id===routeId);
  if(r) fav.stop = r.stops[r.stops.length-1].id;
  localStorage.setItem("fav", JSON.stringify(fav));
  btn.textContent = "Pinned ✓";
});

// download schedule
qs("#downloadSchedule").addEventListener("click", ()=>{
  const lines = ROUTES.map(r=> `Route ${r.id} (${r.name})\n  Times: ${r.times.join(", ")}\n`).join("\n");
  const blob = new Blob([lines], {type:"text/plain"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "my_bus_schedule.txt";
  a.click();
  URL.revokeObjectURL(a.href);
});

// ----------------------------
// Fare Calculator (mock zones + distance-ish)
qs("#fareCalc").addEventListener("click", ()=>{
  const from = qs("#fareFrom").value;
  const to = qs("#fareTo").value;
  const type = qs("#fareType").value;

  if(from===to){ qs("#fareResult").textContent = "You're already there 😊"; return; }

  // find simple pseudo-distance by lat/lng diff
  const allStops = [];
  ROUTES.forEach(r=>r.stops.forEach(s=>{ if(!allStops.find(x=>x.id===s.id)) allStops.push(s); }));
  const A = allStops.find(s=>s.id===from);
  const B = allStops.find(s=>s.id===to);
  if(!A||!B) return;

  const dist = Math.sqrt( Math.pow(A.lat-B.lat,2) + Math.pow(A.lng-B.lng,2) );
  let price = 1.2 + dist*18; // mock base + “distance multiplier”
  if(type==="student") price *= 0.7;
  if(type==="senior") price *= 0.6;

  qs("#fareResult").textContent = `Estimated fare: £${price.toFixed(2)}`;
});

// ----------------------------
// Community Board & Lost+Found (stored in-memory + localStorage)
const POSTS_KEY = "bck_posts";
const LOST_KEY = "bck_lost";

function loadLS(key){ return JSON.parse(localStorage.getItem(key) || "[]"); }
function saveLS(key, val){ localStorage.setItem(key, JSON.stringify(val)); }

function renderPosts(){
  const wrap = qs("#posts"); wrap.innerHTML="";
  const posts = loadLS(POSTS_KEY).slice(-8).reverse();
  if(posts.length===0){ wrap.innerHTML = `<div class="post">No posts yet. Be the first!</div>`; return; }
  posts.forEach(p=>{
    const div = document.createElement("div");
    div.className = "post";
    const when = new Date(p.ts).toLocaleTimeString();
    div.innerHTML = `<div class="meta">Route ${p.route} • ${when}</div><p>${p.msg}</p>`;
    wrap.appendChild(div);
  });
}
function renderLost(){
  const wrap = qs("#lostList"); wrap.innerHTML="";
  const items = loadLS(LOST_KEY).slice(-8).reverse();
  if(items.length===0){ wrap.innerHTML = `<div class="lost-item">No items reported.</div>`; return; }
  items.forEach(it=>{
    const div = document.createElement("div");
    div.className = "lost-item";
    const when = new Date(it.ts).toLocaleString();
    div.innerHTML = `<div class="meta">Route ${it.route} • ${when}</div><p>Item: ${it.item}</p>`;
    wrap.appendChild(div);
  });
}
renderPosts(); renderLost();

qs("#postBtn").addEventListener("click", ()=>{
  const route = qs("#postRoute").value;
  const msg = qs("#postMsg").value.trim();
  if(!msg) return;
  const posts = loadLS(POSTS_KEY);
  posts.push({route, msg, ts: Date.now()});
  saveLS(POSTS_KEY, posts);
  qs("#postMsg").value = "";
  renderPosts();
});

qs("#lostBtn").addEventListener("click", ()=>{
  const route = qs("#lostRoute").value;
  const item = qs("#lostItem").value.trim();
  if(!item) return;
  const lost = loadLS(LOST_KEY);
  lost.push({route, item, ts: Date.now()});
  saveLS(LOST_KEY, lost);
  qs("#lostItem").value = "";
  renderLost();
});

