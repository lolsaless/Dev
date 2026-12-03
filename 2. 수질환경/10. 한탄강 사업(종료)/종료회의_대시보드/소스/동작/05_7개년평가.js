// ─── STEP 5: 7-Year Summary & Comprehensive Evaluation ────────
function renderStep5() {
  const c = PRES.cont33;
  const chEl = document.getElementById("ch5Main");
  const facWrap = document.getElementById("s5FacWrap");

  if (s5Mode === "fac7") {
    chEl.style.display = "none";
    facWrap.style.display = "block";
    document.getElementById("s5LeftTitle").textContent = "공공하폐수처리시설 방류수 색도 7개년 추이 (도)";
    document.getElementById("s5LeftSub").textContent = "6개 시설 평균(신평 제외): 61 → 51(2024) → 62(2025) → 75(2026)";
    let html = `<table class="mini-tbl" style="font-size:13px"><thead><tr><th>시설명</th><th>방류하천</th>` +
      c.years.map(y => `<th>${y}</th>`).join("") + `<th>2026 상→하반기</th></tr></thead><tbody>`;
    PRES.facilities.forEach(f => {
      html += `<tr><td style="font-weight:800;text-align:left;padding-left:10px">${f.name}</td><td>${f.stream}</td>` +
        c.years.map(y => `<td>${f.yrMean["색도"][y] ?? "-"}</td>`).join("") +
        `<td style="font-weight:800;color:#15803d">${f.h1} → ${f.h2}도</td></tr>`;
    });
    html += `<tr style="background:#eff6ff;font-weight:900"><td colspan="2">6개 시설 평균 (신평 제외)</td>` +
      c.fac6_mean.map(v => `<td>${v}</td>`).join("") + `<td>전 시설 대폭 하락</td></tr></tbody></table>
      <div class="takeaway" style="margin-top:12px">
        <b>처리시설 요약:</b> 2020~2024년 6개 시설 평균이 <b>61→51도</b>로 지속 개선되었으며, 2026년 7~11월 평균을 2025년 같은 기간과 비교하면
        <b>양문(114→58)·신평(116→57)·청산대전(65→33)</b>이 큰 폭으로 낮아짐.
      </div>`;
    facWrap.innerHTML = html;
    return;
  }

  chEl.style.display = "block";
  facWrap.style.display = "none";
  const ch = getChart("ch5Main");

  if (s5Mode === "all4") {
    document.getElementById("s5LeftTitle").textContent = "연속 조사 33지점 7개년(2020~2026) 4대 물질군 변화";
    document.getElementById("s5LeftSub").textContent = "BOD -38% · TOC -16% · T-P -30%(Ⅱ 이내 27곳 최다) · SS -13%";
    ch.setOption({
      tooltip: { trigger: "axis" },
      title: [
        { text: "① 유기물 (TOC · BOD, mg/L)", left: "4%", top: "1%", textStyle: { fontSize: 12.5, color: "#0f3a6d" } },
        { text: "② 총질소 (T-N 평균·중앙값, mg/L)", left: "54%", top: "1%", textStyle: { fontSize: 12.5, color: "#0f3a6d" } },
        { text: "③ 총인 (T-P 평균 & Ⅱ 이내 지점 수)", left: "4%", top: "51%", textStyle: { fontSize: 12.5, color: "#0f3a6d" } },
        { text: "④ 색도(도) · 부유물질(SS, mg/L)", left: "54%", top: "51%", textStyle: { fontSize: 12.5, color: "#0f3a6d" } }
      ],
      grid: [
        { left: "6%", right: "54%", top: "11%", bottom: "56%" },
        { left: "56%", right: "4%", top: "11%", bottom: "56%" },
        { left: "6%", right: "54%", top: "61%", bottom: "7%" },
        { left: "56%", right: "4%", top: "61%", bottom: "7%" }
      ],
      xAxis: [0,1,2,3].map(i => ({ gridIndex: i, type: "category", data: c.years, axisLabel: { fontSize: 11, fontWeight: 700 } })),
      yAxis: [
        { gridIndex: 0, type: "value", max: 7 },
        { gridIndex: 1, type: "value", max: 9.5 },
        { gridIndex: 2, type: "value", max: 0.13 },
        { gridIndex: 3, type: "value", max: 28 }
      ],
      series: [
        { name: "TOC", type: "line", xAxisIndex: 0, yAxisIndex: 0, data: c.TOC, lineStyle: { width: 2.5, color: "#1d5ba3" }, itemStyle: { color: "#1d5ba3" }, label: { show: true, position: "top", fontSize: 10 } },
        { name: "BOD", type: "line", xAxisIndex: 0, yAxisIndex: 0, data: c.BOD, lineStyle: { width: 2.5, color: "#dc2626" }, itemStyle: { color: "#dc2626" }, label: { show: true, position: "bottom", fontSize: 10 } },
        { name: "T-N 평균", type: "line", xAxisIndex: 1, yAxisIndex: 1, data: c.TN_mean, lineStyle: { width: 2.5, color: "#ea580c" }, itemStyle: { color: "#ea580c" }, label: { show: true, position: "top", fontSize: 10 } },
        { name: "T-N 중앙", type: "line", xAxisIndex: 1, yAxisIndex: 1, data: c.TN_med, lineStyle: { width: 2, type: "dashed", color: "#64748b" }, itemStyle: { color: "#64748b" } },
        { name: "T-P 평균", type: "line", xAxisIndex: 2, yAxisIndex: 2, data: c.TP, lineStyle: { width: 2.8, color: "#7c3aed" }, itemStyle: { color: "#7c3aed" }, label: { show: true, position: "top", formatter: p => p.value.toFixed(3), fontSize: 10 },
           markLine: { symbol: "none", silent: true, lineStyle: { color: "#7c3aed", type: "dashed" }, data: [{ yAxis: 0.100 }] } },
        { name: "색도", type: "line", xAxisIndex: 3, yAxisIndex: 3, data: c.color_mean, lineStyle: { width: 2.8, color: "#0f3a6d" }, itemStyle: { color: "#0f3a6d" }, label: { show: true, position: "top", fontSize: 10 } },
        { name: "SS", type: "line", xAxisIndex: 3, yAxisIndex: 3, data: c.SS, lineStyle: { width: 2.2, type: "dashed", color: "#0d9488" }, itemStyle: { color: "#0d9488" }, label: { show: true, position: "bottom", fontSize: 10 } }
      ]
    }, true);
  } else {
    document.getElementById("s5LeftTitle").textContent = "연속 33지점 평균 색도 · 15도 이하 지점 수 및 세월교 7개년 추이";
    document.getElementById("s5LeftSub").textContent = "15도 이하 지점: 11 → 14 → 14 → 23 → 21 → 20 → 10곳";
    ch.setOption({
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      grid: { top: 42, right: 48, bottom: 32, left: 48 },
      xAxis: { type: "category", data: c.years, axisLabel: { fontWeight: 800 } },
      yAxis: [
        { type: "value", name: "색도 (도)", max: 30 },
        { type: "value", name: "지점 수 (33지점 중)", max: 33, splitLine: { show: false } }
      ],
      series: [
        { name: "15도 이하 지점 수 (우)", type: "bar", yAxisIndex: 1, barWidth: "42%", data: c.color_ok15,
           itemStyle: { color: "rgba(13, 148, 136, 0.28)", borderColor: "#0d9488", borderWidth: 1.2, borderRadius: [5,5,0,0] },
           label: { show: true, position: "insideBottom", formatter: "{c}곳", fontWeight: 800, color: "#0f766e", fontSize: 12 } },
        { name: "연속 33지점 평균 색도 (좌)", type: "line", data: c.color_mean, lineStyle: { width: 3.2, color: "#1d5ba3" }, itemStyle: { color: "#1d5ba3" }, symbolSize: 9,
           label: { show: true, position: "top", fontWeight: 800, color: "#1d5ba3" } },
        { name: "세월교(연4) 색도 (좌)", type: "line", data: c.sewol_mean, lineStyle: { width: 2.5, type: "dashed", color: "#0f766e" }, itemStyle: { color: "#0f766e" }, symbolSize: 8,
           label: { show: true, position: "bottom", fontWeight: 800, color: "#0f766e" },
           markLine: { symbol: "none", silent: true, lineStyle: { color: "#dc2626", type: "dashed" }, data: [{ yAxis: 15, label: { formatter: "목표 15도" } }] } }
      ]
    }, true);
  }
  setTimeout(() => ch.resize(), 40);
}

