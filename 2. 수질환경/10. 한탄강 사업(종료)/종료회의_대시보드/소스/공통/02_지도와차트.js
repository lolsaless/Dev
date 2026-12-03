// ─── Map Registry & Smart Basemap Loader ──────────────────────
const maps = {};
const chartInst = {};

function getChart(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  if (!chartInst[id]) chartInst[id] = echarts.init(el);
  return chartInst[id];
}

function applyBasemap(mObj) {
  if (!mObj) return;
  const { map, geoLayer } = mObj;
  if (mObj.tiles) mObj.tiles.forEach(t => map.removeLayer(t));
  mObj.tiles = [];
  const isHttp = location.protocol === "http:" || location.protocol === "https:";
  let mode = baseChoice;
  if (mode === "auto") {
    mode = (isHttp && PRES.vworldKey) ? "vworld_white" : "esri_gray";
  }
  const addTile = (url, attr, fallbackMode, isOverlay=false) => {
    let ok = 0, err = 0;
    const tl = L.tileLayer(url, { maxZoom: 18, attribution: attr });
    tl.on("tileload", () => ok++);
    tl.on("tileerror", () => {
      err++;
      if (err >= 4 && ok === 0 && !isOverlay) {
        map.removeLayer(tl);
        mObj.tiles = mObj.tiles.filter(x => x !== tl);
        if (fallbackMode === "esri_gray") {
          addTile("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", "© Esri", null);
        } else if (geoLayer) {
          geoLayer.setStyle(f => ({
            color: "#475569", weight: f.properties.focus ? 1.8 : 1,
            fillColor: f.properties.focus ? "#f1f5f9" : "#e2e8f0",
            fillOpacity: f.properties.focus ? 0.65 : 0.45
          }));
        }
      }
    });
    tl.addTo(map);
    if (!isOverlay) tl.bringToBack();
    mObj.tiles.push(tl);
  };

  if (mode === "vworld_white" && PRES.vworldKey) {
    addTile(`https://api.vworld.kr/req/wmts/1.0.0/${PRES.vworldKey}/white/{z}/{y}/{x}.png`, "© V월드", "esri_gray");
  } else if (mode === "vworld_base" && PRES.vworldKey) {
    addTile(`https://api.vworld.kr/req/wmts/1.0.0/${PRES.vworldKey}/Base/{z}/{y}/{x}.png`, "© V월드", "esri_gray");
  } else if (mode === "vworld_sat" && PRES.vworldKey) {
    addTile(`https://api.vworld.kr/req/wmts/1.0.0/${PRES.vworldKey}/Satellite/{z}/{y}/{x}.jpeg`, "© V월드", "esri_gray");
    addTile(`https://api.vworld.kr/req/wmts/1.0.0/${PRES.vworldKey}/Hybrid/{z}/{y}/{x}.png`, "", null, true);
  } else if (mode === "esri_gray") {
    addTile("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", "© Esri Light Gray", null);
  } else if (mode === "esri") {
    addTile("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", "© Esri", null);
  } else if (mode === "osm") {
    addTile("https://tile.openstreetmap.org/{z}/{x}/{y}.png", "© OpenStreetMap", "esri_gray");
  }
  if (geoLayer) {
    const hasTiles = mode !== "none";
    const isSat = mode === "vworld_sat";
    geoLayer.setStyle(f => ({
      color: isSat ? "#e2e8f0" : (f.properties.focus ? "#64748b" : "#94a3b8"),
      weight: f.properties.focus ? 1.5 : 0.8,
      dashArray: f.properties.focus ? "5 4" : "3 4",
      fillColor: f.properties.focus ? "#f8fafc" : "#e2e8f0",
      fillOpacity: hasTiles ? (f.properties.focus ? 0.04 : 0.12) : (f.properties.focus ? 0.72 : 0.45)
    }));
  }
}

function applyRiverVisibility(mObj) {
  if (!mObj || !mObj.riverLayer) return;
  if (showRivers) {
    if (!mObj.map.hasLayer(mObj.riverLayer)) mObj.riverLayer.addTo(mObj.map);
  } else {
    if (mObj.map.hasLayer(mObj.riverLayer)) mObj.map.removeLayer(mObj.riverLayer);
  }
}

function ensureMap(id) {
  if (maps[id]) return maps[id];
  const map = L.map(id, { zoomControl: false, attributionControl: true }).setView([37.94, 127.12], 10);
  L.control.zoom({ position: "bottomright" }).addTo(map);
  const geoLayer = window.GEO_SIGUNGU ? L.geoJSON(window.GEO_SIGUNGU, { interactive: false }).addTo(map) : null;

  // Real Hantan River basin stream network (two-pass: crisp white halo + tiered hydrological blue)
  const riverLayer = L.layerGroup();
  if (window.GEO_RIVERS) {
    L.geoJSON(window.GEO_RIVERS, {
      interactive: false,
      filter: f => f.properties.tier <= 2,
      style: f => ({
        color: "#ffffff",
        weight: f.properties.tier === 1 ? 6.4 : 4.6,
        opacity: 0.78, lineCap: "round", lineJoin: "round"
      })
    }).addTo(riverLayer);
    L.geoJSON(window.GEO_RIVERS, {
      style: f => {
        const t = f.properties.tier;
        if (t === 1) return { color: "#0284c7", weight: 3.8, opacity: 0.94, lineCap: "round", lineJoin: "round" };
        if (t === 2) return { color: "#0ea5e9", weight: 2.6, opacity: 0.90, lineCap: "round", lineJoin: "round" };
        if (t === 3) return { color: "#38bdf8", weight: 1.85, opacity: 0.85, lineCap: "round", lineJoin: "round" };
        return { color: "#7dd3fc", weight: 1.05, opacity: 0.52, lineCap: "round", lineJoin: "round" };
      },
      onEachFeature: (f, layer) => {
        if (f.properties.name) {
          layer.bindTooltip(f.properties.name, { sticky: true, direction: "top", opacity: 0.9 });
        }
      }
    }).addTo(riverLayer);
    const rvLabels = [
      ["한탄강", 38.042, 127.130],
      ["영평천", 38.012, 127.232],
      ["포천천", 37.905, 127.205],
      ["신천", 37.942, 127.068],
      ["외북천", 37.972, 127.168]
    ];
    rvLabels.forEach(([nm, la, lo]) => {
      L.marker([la, lo], {
        interactive: false,
        icon: L.divIcon({ className: "", iconSize: [0,0], html: `<span class="river-lbl">${nm}</span>` })
      }).addTo(riverLayer);
    });
  }
  if (showRivers) riverLayer.addTo(map);

  const sigunLayer = L.layerGroup().addTo(map);
  const centers = [
    ["연천군", 38.095, 127.075], ["포천시", 37.955, 127.275],
    ["동두천시", 37.906, 127.088], ["양주시", 37.805, 127.015]
  ];
  centers.forEach(([nm, la, lo]) => {
    L.marker([la, lo], {
      interactive: false,
      icon: L.divIcon({ className: "", iconSize: [0,0], html: `<span class="sigun-lbl">${nm}</span>` })
    }).addTo(sigunLayer);
  });
  const mkLayer = L.layerGroup().addTo(map);
  const labLayer = L.layerGroup().addTo(map);
  const mObj = { map, geoLayer, riverLayer, mkLayer, labLayer, tiles: [] };
  maps[id] = mObj;
  applyBasemap(mObj);
  const pts = PRES.stations.filter(s => s.lat && s.lon).map(s => [s.lat, s.lon]);
  if (pts.length) map.fitBounds(pts, { padding: [36, 36] });
  return mObj;
}

function facIcon(fill, size, stroke="#4c1d95") {
  const sz = size * 2 + 6, c = sz / 2, d = size;
  return L.divIcon({
    className: "", iconSize: [sz, sz], iconAnchor: [c, c],
    html: `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}"><polygon points="${c},${c-d} ${c+d},${c} ${c},${c+d} ${c-d},${c}" fill="${fill}" fill-opacity="0.93" stroke="${stroke}" stroke-width="1.8"/></svg>`
  });
}

