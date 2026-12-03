// ─── STEP 1: Overview Map & History Chart ─────────────────────
function renderStep1() {
  const mObj = ensureMap("map1");
  mObj.mkLayer.clearLayers(); mObj.labLayer.clearLayers();
  PRES.stations.forEach(s => {
    if (!s.lat || !s.lon) return;
    const isTarget = s.name === "한탄강 연4";
    const fill = s.ok3 ? "#1d5ba3" : "#ea580c";
    const mk = L.circleMarker([s.lat, s.lon], {
      radius: isTarget ? 10 : 6.5,
      color: isTarget ? "#facc15" : "#0f172a",
      weight: isTarget ? 3.2 : 1.4,
      fillColor: fill, fillOpacity: 0.92
    });
    mk.bindPopup(`<b>${s.name}</b> (${s.river} · ${s.sigun})<br>
      BOD <b>${fmt(s.m26.BOD,"BOD")}</b>(${s.grades.BOD}) · TOC <b>${fmt(s.m26.TOC,"TOC")}</b>(${s.grades.TOC}) · T-P <b>${fmt(s.m26["T-P"],"T-P")}</b>(${s.grades["T-P"]})<br>
      SS <b>${fmt(s.m26.SS,"SS")}</b> · T-N <b>${fmt(s.m26["T-N"],"T-N")}</b> · 색도 <b>${fmt(s.m26["색도"],"색도")}도</b>`);
    mk.bindTooltip(`<b>${s.name}</b> ${s.ok3 ? "✓ 3항목 Ⅱ 이내" : "관리필요"}`, { direction: "top", offset: [0, -6] });
    mk.addTo(mObj.mkLayer);
    if (isTarget) {
      L.marker([s.lat, s.lon], {
        interactive: false,
        icon: L.divIcon({ className: "", iconSize: [0,0], html: `<span class="vlab" style="background:#fef3c7;border-color:#d97706;color:#92400e">★ 세월교(연4) 목표지점</span>` })
      }).addTo(mObj.labLayer);
    }
  });
  PRES.facilities.forEach(f => {
    if (!f.lat || !f.lon) return;
    const mk = L.marker([f.lat, f.lon], { icon: facIcon("#7c3aed", 7), zIndexOffset: 200 });
    mk.bindTooltip(`<b>${f.name}</b> [처리시설] 2026 색도 ${f.m26["색도"]}도`, { direction: "top", offset: [0, -6] });
    mk.addTo(mObj.mkLayer);
  });
  setTimeout(() => mObj.map.invalidateSize(), 60);

  const ch = getChart("ch1History");
  ch.setOption({
    grid: { top: 26, right: 16, bottom: 26, left: 36 },
    tooltip: { trigger: "axis" },
    xAxis: { type: "category", data: ["2020","2021","2022","2023","2024","2025","2026"], axisLabel: { fontWeight: 700 } },
    yAxis: { type: "value", max: 72, splitLine: { lineStyle: { color: "#e2e8f0" } } },
    series: [{
      type: "bar", barWidth: "52%",
      data: [59, 63, 60, 52, 51, 51, 37].map((v, i) => ({
        value: v,
        itemStyle: { color: i === 6 ? "#0f3a6d" : "#93c5fd", borderRadius: [5,5,0,0] }
      })),
      label: { show: true, position: "top", formatter: "{c}지점", fontWeight: 800, fontSize: 11.5, color: "#0f172a" }
    }]
  });
}

