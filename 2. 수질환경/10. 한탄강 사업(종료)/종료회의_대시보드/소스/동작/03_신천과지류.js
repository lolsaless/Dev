// ─── STEP 3: Sincheon Profile & Tributary Issues ──────────────
function renderStep3() {
  const sts = PRES.sincheonOrder.map(nm => stByName[nm]);
  const xs = sts.map(s => s.name);
  const chP = getChart("ch3Prof");

  if (s3ProfMode === "org") {
    document.getElementById("s3LeftTitle").textContent = "신천 상·하류 TOC·BOD·색도 종단 변화 (2026년)";
    chP.setOption({
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      grid: { top: 44, right: 48, bottom: 48, left: 42 },
      xAxis: { type: "category", data: xs, axisLabel: { rotate: 32, fontWeight: 700, fontSize: 11 } },
      yAxis: [
        { type: "value", name: "mg/L", max: 8.5, splitLine: { lineStyle: { color: "#e2e8f0" } } },
        { type: "value", name: "색도(도)", max: 80, splitLine: { show: false } }
      ],
      series: [
        { name: "색도 (우)", type: "bar", yAxisIndex: 1, barWidth: "46%", data: sts.map(s => s.m26["색도"]),
           itemStyle: { color: p => p.value >= 50 ? "rgba(239,68,68,0.28)" : "rgba(148,163,184,0.28)", borderRadius: [4,4,0,0] } },
        { name: "TOC (좌)", type: "line", data: sts.map(s => s.m26.TOC), smooth: false, symbolSize: 8,
           lineStyle: { width: 3, color: "#1d5ba3" }, itemStyle: { color: "#1d5ba3" },
           label: { show: true, position: "top", formatter: p => p.value.toFixed(1), fontWeight: 800, color: "#1d5ba3", fontSize: 11 },
           markLine: { symbol: "none", silent: true, lineStyle: { color: "#1d5ba3", type: "dashed" }, data: [{ yAxis: 4.0, label: { formatter: "TOC Ⅱ(4.0)" } }] } },
        { name: "BOD (좌)", type: "line", data: sts.map(s => s.m26.BOD), smooth: false, symbolSize: 7,
           lineStyle: { width: 2.5, color: "#dc2626" }, itemStyle: { color: "#dc2626" },
           label: { show: true, position: "bottom", formatter: p => p.value.toFixed(1), fontWeight: 700, color: "#dc2626", fontSize: 10.5 },
           markLine: { symbol: "none", silent: true, lineStyle: { color: "#dc2626", type: "dotted" }, data: [{ yAxis: 3.0, label: { formatter: "BOD Ⅱ(3.0)" } }] } }
      ]
    }, true);
    document.getElementById("s3LeftNote").innerHTML = `
      <b>핵심 포인트:</b> 상류 신천1(TOC 4.0)에서 중·하류로 갈수록 TOC가 <b>신천중류 6.2 → 신천17 7.1(본류 최고) → 신천20 6.2</b>로 상승.
      신천15~20 구간은 <b>BOD(3.1~4.5, 보통) 대비 TOC(6.2~7.1, 나쁨)</b>가 높아 난분해성 유기물·처리장 방류 영향이 뚜렷함.
    `;
  } else {
    document.getElementById("s3LeftTitle").textContent = "신천 상·하류 T-N(좌)·T-P(우) 종단 변화 (2026년)";
    chP.setOption({
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      grid: { top: 44, right: 52, bottom: 48, left: 46 },
      xAxis: { type: "category", data: xs, axisLabel: { rotate: 32, fontWeight: 700, fontSize: 11 } },
      yAxis: [
        { type: "value", name: "T-N(mg/L)", max: 14, splitLine: { lineStyle: { color: "#e2e8f0" } } },
        { type: "value", name: "T-P(mg/L)", max: 0.16, splitLine: { show: false } }
      ],
      series: [
        { name: "T-N (좌)", type: "line", data: sts.map(s => s.m26["T-N"]), symbolSize: 8,
           lineStyle: { width: 3, color: "#ea580c" }, itemStyle: { color: "#ea580c" },
           label: { show: true, position: "top", formatter: p => p.value.toFixed(1), fontWeight: 700, color: "#c2410c", fontSize: 10.5 } },
        { name: "T-P (우)", type: "line", yAxisIndex: 1, data: sts.map(s => s.m26["T-P"]), symbolSize: 8,
           lineStyle: { width: 2.8, color: "#7c3aed" }, itemStyle: { color: "#7c3aed" },
           label: { show: true, position: "bottom", formatter: p => p.value.toFixed(3), fontWeight: 700, color: "#6d28d9", fontSize: 10 },
           markLine: { symbol: "none", silent: true, lineStyle: { color: "#7c3aed", type: "dashed" }, data: [{ yAxis: 0.100, label: { formatter: "T-P Ⅱ(0.100)" } }] } }
      ]
    }, true);
    document.getElementById("s3LeftNote").innerHTML = `
      <b>핵심 포인트:</b> 상류 <b>신천5에서 국지 피크(T-N 11.6, T-P 0.137)</b> 후 중류(용암교~신천13)에서 완화되었으며,
      처리시설 방류 후 신천15~18-1 구간에서 재상승했다가 최하류 <b>신천20(T-P 0.077, Ⅱ등급 회복)</b>에서 다시 감소함.
    `;
  }

  const chT = getChart("ch3Trib");
  const yrs = PRES.cont33.years;
  if (s3TribMode === "tn") {
    document.getElementById("s3RightTitle").textContent = "영양염류(T-N) 국지 급등 지류 (2020~2026 연평균)";
    chT.setOption({
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      grid: { top: 38, right: 20, bottom: 28, left: 46 },
      xAxis: { type: "category", data: yrs, axisLabel: { fontWeight: 700 } },
      yAxis: { type: "value", name: "T-N (mg/L)" },
      series: [
        { name: "능안천(양주)", type: "line", data: yrs.map(y => stByName["능안천"].yrMean["T-N"][y]), lineStyle: { width: 3.5, color: "#dc2626" }, itemStyle: { color: "#dc2626" }, symbolSize: 8, label: { show: true, position: "top", fontWeight: 800 } },
        { name: "외북천2(포천)", type: "line", data: yrs.map(y => stByName["외북천2"].yrMean["T-N"][y]), lineStyle: { width: 2.5, color: "#d97706" }, itemStyle: { color: "#d97706" }, symbolSize: 7 },
        { name: "외북천3(포천)", type: "line", data: yrs.map(y => stByName["외북천3"].yrMean["T-N"][y]), lineStyle: { width: 2.5, color: "#0d9488" }, itemStyle: { color: "#0d9488" }, symbolSize: 7 },
        { name: "전체 중앙값", type: "line", data: PRES.cont33.TN_med, lineStyle: { width: 2, type: "dashed", color: "#64748b" }, itemStyle: { color: "#64748b" } }
      ]
    }, true);
    document.getElementById("s3RightNote").innerHTML = `
      <b>핵심 포인트:</b> 수계 T-N 중앙값(6.08 mg/L)은 안정적이나 <b>양주 능안천(13.6→53.1, 7년 새 3.9배)</b>과 <b>포천 외북천2·3(18.05·17.24)</b>의 국지 급등이 전체 평균(7.85)을 끌어올림.
    `;
  } else if (s3TribMode === "org") {
    document.getElementById("s3RightTitle").textContent = "고농도 지류(상패천·효촌천·능안천) BOD 변화 (2020~2026)";
    chT.setOption({
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      grid: { top: 38, right: 20, bottom: 28, left: 46 },
      xAxis: { type: "category", data: yrs, axisLabel: { fontWeight: 700 } },
      yAxis: { type: "value", name: "BOD (mg/L)" },
      series: [
        { name: "상패천(동두천)", type: "line", data: yrs.map(y => stByName["상패천"].yrMean.BOD[y]), lineStyle: { width: 3.5, color: "#dc2626" }, itemStyle: { color: "#dc2626" }, symbolSize: 8, label: { show: true, position: "top", fontWeight: 800 } },
        { name: "효촌천(양주)", type: "line", data: yrs.map(y => stByName["효촌천"].yrMean.BOD[y]), lineStyle: { width: 2.5, color: "#7c3aed" }, itemStyle: { color: "#7c3aed" }, symbolSize: 7 },
        { name: "능안천(양주)", type: "line", data: yrs.map(y => stByName["능안천"].yrMean.BOD[y]), lineStyle: { width: 2.5, color: "#0d9488" }, itemStyle: { color: "#0d9488" }, symbolSize: 7,
           markLine: { symbol: "none", silent: true, lineStyle: { color: "#1d5ba3", type: "dashed" }, data: [{ yAxis: 3.0, label: { formatter: "BOD Ⅱ(3.0)" } }] } }
      ]
    }, true);
    document.getElementById("s3RightNote").innerHTML = `
      <b>핵심 포인트:</b> <b>동두천 상패천</b>은 전년 대비 BOD +168%(2.9→7.8)·TOC +145%(4.3→10.6)로 급등한 반면, <b>양주 능안천</b>은 BOD -37%(7.6→4.9)·TOC -22%(12.0→9.4)로 개선. 효촌천은 TOC 12.6·T-P 0.170으로 전체 최고.
    `;
  } else {
    document.getElementById("s3RightTitle").textContent = "청담천 · 신천 중류 2026년 월별 부유물질(SS) 추이";
    const mLabels = Array.from({length: 11}, (_, i) => `${i+1}월`);
    const get26 = (nm) => mLabels.map((_, i) => {
      const idx = PRES.months.indexOf(`2026-${String(i+1).padStart(2,"0")}`);
      return idx >= 0 ? stByName[nm].series.SS[idx] : null;
    });
    chT.setOption({
      tooltip: { trigger: "axis" },
      legend: { top: 0 },
      grid: { top: 38, right: 20, bottom: 28, left: 46 },
      xAxis: { type: "category", data: mLabels, axisLabel: { fontWeight: 700 } },
      yAxis: { type: "value", name: "SS (mg/L)" },
      series: [
        { name: "청담천(양주)", type: "line", data: get26("청담천"), lineStyle: { width: 3.5, color: "#dc2626" }, itemStyle: { color: "#dc2626" }, symbolSize: 8,
           label: { show: true, position: "top", formatter: p => p.value >= 50 ? Math.round(p.value) : "", fontWeight: 800, color: "#dc2626" } },
        { name: "신천9(양주)", type: "line", data: get26("신천9"), lineStyle: { width: 2.5, color: "#1d5ba3" }, itemStyle: { color: "#1d5ba3" }, symbolSize: 7,
           label: { show: true, position: "top", formatter: p => p.value >= 50 ? Math.round(p.value) : "", fontWeight: 800, color: "#1d5ba3" } },
        { name: "신천중류(양주)", type: "line", data: get26("신천중류"), lineStyle: { width: 2, type: "dashed", color: "#64748b" }, itemStyle: { color: "#64748b" },
           markLine: { symbol: "none", silent: true, lineStyle: { color: "#dc2626", type: "dashed" }, data: [{ yAxis: 25, label: { formatter: "기준 25" } }] } }
      ]
    }, true);
    document.getElementById("s3RightNote").innerHTML = `
      <b>핵심 포인트:</b> <b>청담천</b>은 3월(186)·4월(125)·11월(58 mg/L) 일시 고탁수 영향이며 5~9월은 안정적이었고, <b>신천9</b>는 9월(77 mg/L) 강우·토사 유입 영향이 두드러짐.
    `;
  }
}

