// ─── STEP 6: City Q&A Interactive Map & Real-time Inspector ───
const QA_PRESETS = {
  "전체": ["한탄강 연4", "능안천", "효촌천", "외북천2", "상패천", "청담천", "신천17"],
  "양주시": ["능안천", "효촌천", "청담천", "신천중류", "신천9", "신천5", "회암천_중"],
  "포천시": ["외북천2", "외북천3", "금현천", "송우천", "영평천3", "포천천2", "한탄강1"],
  "동두천시": ["상패천", "신천17", "신천17-2", "신천15", "신천13"],
  "연천군": ["한탄강 연4", "한탄강 연1", "한탄강 연2", "신천18-1", "신천18", "신천20"],
  "처리시설": PRES.facilities.map(f => f.name)
};

function renderStep6() {
  const mObj = ensureMap("map6");
  mObj.mkLayer.clearLayers(); mObj.labLayer.clearLayers();
  const showRiv = s6Sigun !== "처리시설";
  const showFac = s6Sigun === "전체" || s6Sigun === "처리시설";
  const pts = [];

  if (showRiv) {
    PRES.stations.filter(s => s6Sigun === "전체" || s.sigun === s6Sigun).forEach(s => {
      if (!s.lat || !s.lon) return;
      pts.push([s.lat, s.lon]);
      const sel = s.name === qStation;
      const fill = s.ok3 ? "#1d5ba3" : "#ea580c";
      const mk = L.circleMarker([s.lat, s.lon], {
        radius: sel ? 11 : 7,
        color: sel ? "#facc15" : "#0f172a",
        weight: sel ? 3.5 : 1.5,
        fillColor: fill, fillOpacity: 0.94
      });
      mk.bindTooltip(`<b>${s.name}</b> (${s.sigun}) — 클릭해 상세 보기`, { direction: "top" });
      mk.on("click", () => { qStation = s.name; renderStep6(); });
      mk.addTo(mObj.mkLayer);
      if (sel || s6Sigun !== "전체") {
        L.marker([s.lat, s.lon], {
          interactive: false,
          icon: L.divIcon({ className: "", iconSize: [0,0], html: `<span class="vlab ${sel?"over":""}" style="${sel?"background:#fef3c7;border-color:#d97706;color:#0f172a":""}">${s.name}</span>` })
        }).addTo(mObj.labLayer);
      }
    });
  }
  if (showFac) {
    PRES.facilities.forEach(f => {
      if (!f.lat || !f.lon) return;
      pts.push([f.lat, f.lon]);
      const sel = f.name === qStation;
      const mk = L.marker([f.lat, f.lon], { icon: facIcon(sel ? "#facc15" : "#7c3aed", sel ? 11 : 7.5, sel ? "#0f172a" : "#4c1d95"), zIndexOffset: 300 });
      mk.bindTooltip(`<b>${f.name}</b> (${f.sigun}) — 클릭해 상세 보기`, { direction: "top" });
      mk.on("click", () => { qStation = f.name; qItem = "색도"; renderStep6(); });
      mk.addTo(mObj.mkLayer);
      if (sel || s6Sigun === "처리시설") {
        L.marker([f.lat, f.lon], {
          interactive: false,
          icon: L.divIcon({ className: "", iconSize: [0,0], html: `<span class="vlab fac">${f.short}</span>` })
        }).addTo(mObj.labLayer);
      }
    });
  }
  if (pts.length) mObj.map.fitBounds(pts, { padding: [44, 44], maxZoom: 12 });
  setTimeout(() => mObj.map.invalidateSize(), 60);

  // Quick pick chips
  const picks = QA_PRESETS[s6Sigun] || QA_PRESETS["전체"];
  document.getElementById("qQuickPicks").innerHTML = picks.map(nm => {
    const label = facByName[nm] ? facByName[nm].short + "(시설)" : nm;
    return `<button class="chip-btn ${nm===qStation?"active":""}" onclick="selectQA('${nm}')">${label}</button>`;
  }).join("");

  // Inspector detail
  const obj = allByName[qStation] || stByName["한탄강 연4"];
  const isFac = obj.org === "facility";
  if (isFac) qItem = "색도";

  document.getElementById("qName").textContent = obj.name;
  document.getElementById("qMeta").textContent = isFac
    ? `${obj.sigun} · 방류하천 ${obj.stream} · ${obj.cap} · 2026 상→하반기 ${obj.h1}→${obj.h2}도`
    : `${obj.river} · ${obj.sigun} · ${obj.addr}`;

  document.querySelectorAll("#qItemSeg button").forEach(b => {
    b.style.display = (isFac && b.dataset.it !== "색도") ? "none" : "";
    b.classList.toggle("active", b.dataset.it === qItem);
  });
  document.querySelectorAll("#qPerSeg button").forEach(b => b.classList.toggle("active", b.dataset.p === qPer));

  // Metric boxes
  const mBox = document.getElementById("qMetrics");
  if (isFac) {
    mBox.style.gridTemplateColumns = "repeat(4, 1fr)";
    mBox.innerHTML = `
      <div class="m-box"><div class="ml">2026 색도</div><div class="mv">${obj.m26["색도"]}도</div><span class="mg g-neu">평균</span></div>
      <div class="m-box"><div class="ml">상반기(1~6월)</div><div class="mv" style="color:#dc2626">${obj.h1}도</div><span class="mg g-bad">고색도기</span></div>
      <div class="m-box"><div class="ml">하반기(7~11월)</div><div class="mv" style="color:#15803d">${obj.h2}도</div><span class="mg g-ok">안정화</span></div>
      <div class="m-box"><div class="ml">2026 범위</div><div class="mv" style="font-size:13px">${obj.rng26[0]}~${obj.rng26[1]}</div><span class="mg g-neu">도</span></div>
    `;
  } else {
    mBox.style.gridTemplateColumns = "repeat(6, 1fr)";
    const items6 = [
      ["BOD", obj.grades.BOD], ["TOC", obj.grades.TOC], ["T-P", obj.grades["T-P"]],
      ["SS", obj.m26.SS <= 25 ? "양호" : "초과"], ["T-N", "참고"], ["색도", obj.m26["색도"] <= 15 ? "≤15" : ">15"]
    ];
    mBox.innerHTML = items6.map(([it, g]) => {
      const cls = it === "SS" ? (g === "양호" ? "g-ok" : "g-bad")
                : it === "색도" ? (g === "≤15" ? "g-ok" : "g-mid")
                : it === "T-N" ? "g-neu" : gradeBadgeClass(g);
      return `<div class="m-box" style="cursor:pointer;${it===qItem?"border-color:var(--navy);background:#eff6ff":""}" onclick="setQItem('${it}')">
        <div class="ml">${it}</div><div class="mv">${fmt(obj.m26[it], it)}</div><span class="mg ${cls}">${g}</span>
      </div>`;
    }).join("");
  }

  // Chart
  const ch = getChart("ch6Detail");
  const idxList = qPer === "2026"
    ? PRES.months.map((m,i) => m.startsWith("2026-") ? i : -1).filter(i => i >= 0)
    : PRES.months.map((_,i) => i);
  const xs = idxList.map(i => qPer === "2026" ? `${+PRES.months[i].slice(5)}월` : PRES.months[i].slice(2));
  const ys = idxList.map(i => obj.series[qItem][i]);
  const lim = isFac ? 50 : LIM2[qItem];

  ch.setOption({
    tooltip: { trigger: "axis" },
    grid: { top: 30, right: 20, bottom: 32, left: 46 },
    xAxis: { type: "category", data: xs, axisLabel: { fontSize: 10.5 } },
    yAxis: { type: "value", name: `${qItem} (${UNIT[qItem]})`, splitLine: { lineStyle: { color: "#e2e8f0" } } },
    series: [{
      name: `${obj.name} ${qItem}`,
      type: "line", data: ys, symbolSize: qPer === "2026" ? 8 : 4,
      lineStyle: { width: 2.8, color: isFac ? "#7c3aed" : "#1d5ba3" },
      itemStyle: { color: isFac ? "#7c3aed" : "#1d5ba3" },
      areaStyle: { color: isFac ? "rgba(124,58,237,0.08)" : "rgba(29,91,163,0.08)" },
      label: { show: qPer === "2026", position: "top", formatter: p => fmt(p.value, qItem), fontWeight: 700, fontSize: 11 },
      markLine: lim != null ? {
        symbol: "none", silent: true,
        lineStyle: { color: "#dc2626", type: "dashed", width: 1.6 },
        data: [{ yAxis: lim, label: { formatter: isFac ? "방류 목표 50" : `기준 ${lim}`, position: "insideEndTop", color: "#dc2626", fontWeight: 700 } }]
      } : undefined
    }]
  }, true);
  setTimeout(() => ch.resize(), 40);
}

function selectQA(nm) { qStation = nm; renderStep6(); }
function setQItem(it) { qItem = it; renderStep6(); }
function jumpToQA(nm) {
  qStation = nm;
  s6Sigun = stByName[nm] ? stByName[nm].sigun : "전체";
  document.querySelectorAll("#s6Sigun button").forEach(b => b.classList.toggle("active", b.dataset.sg === s6Sigun));
  goStep(6);
}

