// ─── STEP 2: 2026 Spatial Distribution ────────────────────────
function renderStep2() {
  const mObj = ensureMap("map2");
  mObj.mkLayer.clearLayers(); mObj.labLayer.clearLayers();
  const list = PRES.stations.filter(s => s2Sigun === "전체" || s.sigun === s2Sigun);
  const vals = list.map(s => s.m26[s2Item]).filter(v => v != null);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const lim = LIM2[s2Item];

  list.forEach(s => {
    if (!s.lat || !s.lon) return;
    const v = s.m26[s2Item];
    const t = hi > lo ? (v - lo) / (hi - lo) : 0.2;
    const fill = rampColor(t);
    const over = lim != null && v > lim;
    const rad = 6 + t * 9;
    const mk = L.circleMarker([s.lat, s.lon], {
      radius: rad, color: over ? "#7f1d1d" : "#0f172a", weight: over ? 2.2 : 1.3,
      fillColor: fill, fillOpacity: 0.92
    });
    mk.bindPopup(`<b>${s.name}</b> (${s.river} · ${s.sigun})<br>
      <span style="font-size:13px;color:var(--navy)"><b>${s2Item}: ${fmt(v, s2Item)} ${UNIT[s2Item]}</b></span><br>
      BOD ${fmt(s.m26.BOD,"BOD")} · TOC ${fmt(s.m26.TOC,"TOC")} · SS ${fmt(s.m26.SS,"SS")}<br>
      T-N ${fmt(s.m26["T-N"],"T-N")} · T-P ${fmt(s.m26["T-P"],"T-P")} · 색도 ${fmt(s.m26["색도"],"색도")}도<br>
      <a href="#" onclick="jumpToQA('${s.name}');return false;" style="color:#1d5ba3;font-weight:700">→ 7개년 상세 시계열 보기</a>`);
    mk.bindTooltip(`<b>${s.name}</b> ${fmt(v, s2Item)} ${UNIT[s2Item]}`, { direction: "top", offset: [0, -6] });
    mk.addTo(mObj.mkLayer);

    // Show value label for top / exceedance or filtered city
    const showLab = s2Sigun !== "전체" || over || v >= lo + (hi - lo) * 0.55 || s.name === "한탄강 연4";
    if (showLab) {
      L.marker([s.lat, s.lon], {
        interactive: false,
        icon: L.divIcon({ className: "", iconSize: [0,0], html: `<span class="vlab ${over?"over":""}">${s.name} ${fmt(v, s2Item)}</span>` })
      }).addTo(mObj.labLayer);
    }
  });

  if (list.length) {
    mObj.map.fitBounds(list.map(s => [s.lat, s.lon]), { padding: [42, 42], maxZoom: 12 });
  }
  setTimeout(() => mObj.map.invalidateSize(), 60);

  const avg = vals.reduce((a,b)=>a+b,0) / vals.length;
  const overCnt = lim != null ? vals.filter(v => v > lim).length : null;
  document.getElementById("map2Legend").innerHTML = `
    <b>${s2Item} (${UNIT[s2Item]})</b> &nbsp; 낮음(${fmt(lo,s2Item)})
    <span style="display:inline-block;width:72px;height:9px;vertical-align:middle;border-radius:4px;background:linear-gradient(90deg,#1d5ba3,#0d9488,#eab308,#ea580c,#dc2626)"></span>
    높음(${fmt(hi,s2Item)})
    ${lim != null ? ` &nbsp;|&nbsp; <b style="color:#dc2626">빨간 라벨</b>: 기준(${lim}) 초과` : ""}
  `;
  document.getElementById("map2Stat").innerHTML = `
    <div class="ms-item"><span class="ms-lbl">${s2Sigun} 지점</span><span class="ms-val">${list.length}곳</span></div>
    <div class="ms-item"><span class="ms-lbl">${s2Item} 평균</span><span class="ms-val" style="color:#38bdf8">${fmt(avg, s2Item)}</span></div>
    <div class="ms-item"><span class="ms-lbl">최고 지점</span><span class="ms-val" style="color:#fbbf24">${fmt(hi, s2Item)}</span></div>
    ${overCnt != null ? `<div class="ms-item"><span class="ms-lbl">기준 이내</span><span class="ms-val" style="color:#4ade80">${list.length - overCnt}/${list.length}</span></div>` : ""}
  `;

  // Grade stacked bar (exact report p.4: BOD 14/5/16/2, TOC 9/8/7/3/7/3, T-P 6/24/7)
  const chG = getChart("ch2Grade");
  chG.setOption({
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    legend: { top: 0, textStyle: { fontSize: 11 } },
    grid: { top: 28, right: 16, bottom: 20, left: 42 },
    xAxis: { type: "value", max: 37 },
    yAxis: { type: "category", data: ["T-P", "TOC", "BOD"], axisLabel: { fontWeight: 800 } },
    series: [
      { name: "좋음(Ⅰb)", type: "bar", stack: "g", data: [6, 9, 14], itemStyle: { color: "#2563eb" }, label: { show: true, formatter: p=>p.value||"", color:"#fff", fontWeight:700 } },
      { name: "약간좋음(Ⅱ)", type: "bar", stack: "g", data: [24, 8, 5], itemStyle: { color: "#10b981" }, label: { show: true, formatter: p=>p.value||"", color:"#fff", fontWeight:700 } },
      { name: "보통(Ⅲ)", type: "bar", stack: "g", data: [7, 7, 16], itemStyle: { color: "#f59e0b" }, label: { show: true, formatter: p=>p.value||"", color:"#fff", fontWeight:700 } },
      { name: "약간나쁨(Ⅳ)", type: "bar", stack: "g", data: [0, 3, 2], itemStyle: { color: "#f97316" }, label: { show: true, formatter: p=>p.value||"", color:"#fff", fontWeight:700 } },
      { name: "나쁨(Ⅴ)", type: "bar", stack: "g", data: [0, 7, 0], itemStyle: { color: "#ef4444" }, label: { show: true, formatter: p=>p.value||"", color:"#fff", fontWeight:700 } },
      { name: "매우나쁨(Ⅵ)", type: "bar", stack: "g", data: [0, 3, 0], itemStyle: { color: "#991b1b" }, label: { show: true, formatter: p=>p.value||"", color:"#fff", fontWeight:700 } },
    ]
  });

  // Top 10 horizontal bar for selected item
  const sorted = list.slice().sort((a,b) => (b.m26[s2Item]||0) - (a.m26[s2Item]||0)).slice(0, 10).reverse();
  document.getElementById("ch2TopTitle").textContent = `${s2Sigun} ${s2Item} 고농도 상위 ${sorted.length}지점 (${UNIT[s2Item]})`;
  const chT = getChart("ch2Top");
  chT.setOption({
    grid: { top: 10, right: 44, bottom: 22, left: 74 },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: { type: "value", splitLine: { lineStyle: { color: "#e2e8f0" } } },
    yAxis: { type: "category", data: sorted.map(s => s.name), axisLabel: { fontWeight: 700, fontSize: 11.5 } },
    series: [{
      type: "bar", barWidth: "60%",
      data: sorted.map(s => ({
        value: s.m26[s2Item],
        itemStyle: { color: (lim != null && s.m26[s2Item] > lim) ? "#dc2626" : "#1d5ba3", borderRadius: [0,4,4,0] }
      })),
      label: { show: true, position: "right", formatter: p => fmt(p.value, s2Item), fontWeight: 800, fontSize: 11 },
      markLine: lim != null ? {
        symbol: "none", silent: true,
        lineStyle: { color: "#0f766e", type: "dashed", width: 1.6 },
        label: { formatter: `기준 ${lim}`, position: "insideEndTop", color: "#0f766e", fontWeight: 700 },
        data: [{ xAxis: lim }]
      } : undefined
    }]
  }, true);
}

