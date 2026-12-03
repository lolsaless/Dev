// ─── STEP 4: Color Monthly Map + Sewol Heatmap + Facilities ───
function renderStep4Map() {
  const mObj = ensureMap("map4");
  mObj.mkLayer.clearLayers(); mObj.labLayer.clearLayers();
  const ym = `2026-${String(s4Month).padStart(2, "0")}`;
  const mi = PRES.months.indexOf(ym);

  const lbl = document.getElementById("m4MonthLabel");
  lbl.textContent = `2026년 ${s4Month}월`;
  lbl.style.color = s4Month <= 6 ? "#dc2626" : "#15803d";
  document.getElementById("m4Slider").value = s4Month;
  document.getElementById("btnPeak6").classList.toggle("active", s4Month === 6);
  document.getElementById("btnStable11").classList.toggle("active", s4Month === 11);

  const rivVals = [];
  PRES.stations.forEach(s => {
    if (!s.lat || !s.lon) return;
    const v = mi >= 0 ? s.series["색도"][mi] : null;
    if (v != null) rivVals.push(v);
    const t = v == null ? 0 : Math.min(1, Math.max(0, (v - 8) / 55));
    const fill = v == null ? "#cbd5e1" : (v <= 15 ? "#1d5ba3" : rampColor(0.35 + t * 0.65));
    const isTarget = s.name === "한탄강 연4";
    const mk = L.circleMarker([s.lat, s.lon], {
      radius: v == null ? 5 : (isTarget ? 11 : 6 + t * 8),
      color: isTarget ? "#facc15" : (v > 15 ? "#7f1d1d" : "#0f172a"),
      weight: isTarget ? 3.2 : 1.4,
      fillColor: fill, fillOpacity: 0.92
    });
    mk.bindTooltip(`<b>${s.name}</b> (${s4Month}월): ${v != null ? Math.round(v)+"도" : "미채취"}`, { direction: "top" });
    mk.addTo(mObj.mkLayer);
    if (isTarget || (v != null && v >= 35)) {
      L.marker([s.lat, s.lon], {
        interactive: false,
        icon: L.divIcon({ className: "", iconSize: [0,0],
          html: `<span class="vlab ${v>15?"over":""}" style="${isTarget?"background:#fef3c7;border-color:#d97706;":""}">${isTarget?"★세월교":s.name} ${v!=null?Math.round(v):""}</span>` })
      }).addTo(mObj.labLayer);
    }
  });

  const facVals = [];
  PRES.facilities.forEach(f => {
    if (!f.lat || !f.lon) return;
    const v = mi >= 0 ? f.series["색도"][mi] : null;
    if (v != null) facVals.push(v);
    const t = v == null ? 0 : Math.min(1, Math.max(0, (v - 20) / 140));
    const mk = L.marker([f.lat, f.lon], { icon: facIcon(facRamp(t), 7 + t * 5), zIndexOffset: 250 });
    mk.bindTooltip(`<b>${f.name}</b> [처리시설] ${s4Month}월: ${v != null ? v+"도" : "-"}`, { direction: "top" });
    mk.addTo(mObj.mkLayer);
    if (v != null) {
      L.marker([f.lat, f.lon], {
        interactive: false,
        icon: L.divIcon({ className: "", iconSize: [0,0], html: `<span class="vlab fac">${f.short} ${v}</span>` })
      }).addTo(mObj.labLayer);
    }
  });

  const sewolV = stByName["한탄강 연4"].series["색도"][mi];
  const rivAvg = rivVals.length ? (rivVals.reduce((a,b)=>a+b,0) / rivVals.length) : null;
  const facAvg = facVals.length ? (facVals.reduce((a,b)=>a+b,0) / facVals.length) : null;
  const ok15 = rivVals.filter(v => Math.round(v) <= 15).length;

  document.getElementById("map4Stat").innerHTML = `
    <div class="ms-item"><span class="ms-lbl">세월교 (목표 15)</span><span class="ms-val" style="color:${sewolV<=15?"#4ade80":"#f87171"}">${sewolV!=null?Math.round(sewolV)+"도":"-"}</span></div>
    <div class="ms-item"><span class="ms-lbl">하천 37지점 평균</span><span class="ms-val" style="color:#38bdf8">${rivAvg!=null?rivAvg.toFixed(1)+"도":"-"}</span></div>
    <div class="ms-item"><span class="ms-lbl">15도 이하</span><span class="ms-val" style="color:#4ade80">${ok15}/${rivVals.length}</span></div>
    <div class="ms-item"><span class="ms-lbl">처리시설 7개 평균</span><span class="ms-val" style="color:#c4b5fd">${facAvg!=null?Math.round(facAvg)+"도":"-"}</span></div>
  `;
  setTimeout(() => mObj.map.invalidateSize(), 60);
}

function renderStep4Right() {
  const heatWrap = document.getElementById("s4HeatWrap");
  const chS = document.getElementById("ch4Sewol");
  if (s4SewolMode === "heat") {
    heatWrap.style.display = "flex";
    chS.style.display = "none";
    const yrs = PRES.cont33.years;
    let html = `<table class="hm-tbl"><thead><tr><th>연도</th>` +
      Array.from({length:12}, (_,i)=>`<th>${i+1}월</th>`).join("") + `<th>평균</th></tr></thead><tbody>`;
    yrs.forEach(y => {
      const row = PRES.sewolMatrix[y];
      const valid = row.filter(v => v != null);
      const avg = valid.length ? Math.round(valid.reduce((a,b)=>a+b,0)/valid.length) : "-";
      html += `<tr><td style="background:#f1f5f9;color:var(--navy)">${y}</td>`;
      row.forEach((v, idx) => {
        const c = colorCellBg(v);
        const okFrame = (y === "2026" && idx >= 6 && idx <= 10) ? "target-ok" : "";
        html += `<td class="${okFrame}" style="background:${c.bg};color:${c.fg}">${v ?? "-"}</td>`;
      });
      const ac = colorCellBg(typeof avg === "number" ? avg : null);
      html += `<td style="background:${ac.bg};color:${ac.fg};font-weight:900">${avg}</td></tr>`;
    });
    html += `</tbody></table><div style="font-size:11.5px;color:var(--ink-2);margin-top:6px;text-align:center">
      <b style="color:#15803d">초록 테두리(2026년 7~11월): 15·12·10·8·8도</b> — 5개월 연속 목표(15도) 이내 · 2025년 동기(16·18·17·13도)보다도 낮음
    </div>`;
    heatWrap.innerHTML = html;
  } else {
    heatWrap.style.display = "none";
    chS.style.display = "block";
    const ch = getChart("ch4Sewol");
    ch.setOption({
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      grid: { top: 34, right: 20, bottom: 24, left: 38 },
      xAxis: { type: "category", data: Array.from({length:12},(_,i)=>`${i+1}월`) },
      yAxis: { type: "value", max: 55 },
      series: [
        { name: "2025년", type: "line", data: PRES.sewolMatrix["2025"], lineStyle: { type: "dashed", color: "#94a3b8", width: 2 }, itemStyle: { color: "#94a3b8" } },
        { name: "2026년", type: "line", data: PRES.sewolMatrix["2026"], lineStyle: { color: "#0f766e", width: 3 }, itemStyle: { color: p => p.value > 15 ? "#dc2626" : "#15803d" }, symbolSize: 8,
           label: { show: true, position: "top", fontWeight: 800 },
           markLine: { symbol: "none", silent: true, lineStyle: { color: "#dc2626", type: "dashed" }, data: [{ yAxis: 15, label: { formatter: "목표 15도" } }] } }
      ]
    }, true);
    setTimeout(() => ch.resize(), 40);
  }

  // Facilities 2026 monthly chart
  const chF = getChart("ch4Fac");
  const m11 = Array.from({length:11}, (_,i)=>`${i+1}월`);
  const fCols = ["#dc2626","#ea580c","#d97706","#7c3aed","#2563eb","#0d9488","#15803d"];
  chF.setOption({
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { fontSize: 11 } },
    grid: { top: 38, right: 16, bottom: 24, left: 40 },
    xAxis: { type: "category", data: m11, axisLabel: { fontWeight: 700 } },
    yAxis: { type: "value", name: "색도(도)" },
    series: PRES.facilities.map((f, idx) => ({
      name: `${f.short}(${f.h1}→${f.h2})`,
      type: "line", smooth: false, symbolSize: 6,
      lineStyle: { width: 2.2, color: fCols[idx % fCols.length] },
      itemStyle: { color: fCols[idx % fCols.length] },
      data: m11.map((_, i) => {
        const mi = PRES.months.indexOf(`2026-${String(i+1).padStart(2,"0")}`);
        return mi >= 0 ? f.series["색도"][mi] : null;
      }),
      markArea: idx === 0 ? {
        silent: true, itemStyle: { color: "rgba(22, 163, 74, 0.08)" },
        data: [[{ xAxis: "7월" }, { xAxis: "11월" }]]
      } : undefined
    }))
  }, true);
}

