// ─── Init & Bindings ──────────────────────────────────────────
(function init() {
  document.getElementById("stepper").innerHTML = PRES.scripts.map(s =>
    `<button class="${s.step===1?"active":""}" onclick="goStep(${s.step})">${s.short}</button>`
  ).join("");

  document.getElementById("baseSel").onchange = e => {
    baseChoice = e.target.value;
    Object.values(maps).forEach(applyBasemap);
  };
  document.getElementById("btnRivers").onclick = () => {
    showRivers = !showRivers;
    document.getElementById("btnRivers").classList.toggle("on", showRivers);
    Object.values(maps).forEach(applyRiverVisibility);
  };
  document.getElementById("btnNotes").onclick = toggleNotes;
  document.getElementById("btnFull").onclick = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  // Step 2 bindings
  document.querySelectorAll("#s2Items button").forEach(b => b.onclick = () => {
    s2Item = b.dataset.it;
    document.querySelectorAll("#s2Items button").forEach(x => x.classList.toggle("active", x === b));
    renderStep2();
  });
  document.querySelectorAll("#s2Sigun button").forEach(b => b.onclick = () => {
    s2Sigun = b.dataset.sg;
    document.querySelectorAll("#s2Sigun button").forEach(x => x.classList.toggle("active", x === b));
    renderStep2();
  });

  // Step 3 bindings
  document.querySelectorAll("#s3ProfMode button").forEach(b => b.onclick = () => {
    s3ProfMode = b.dataset.m;
    document.querySelectorAll("#s3ProfMode button").forEach(x => x.classList.toggle("active", x === b));
    renderStep3();
  });
  document.querySelectorAll("#s3TribMode button").forEach(b => b.onclick = () => {
    s3TribMode = b.dataset.m;
    document.querySelectorAll("#s3TribMode button").forEach(x => x.classList.toggle("active", x === b));
    renderStep3();
  });

  // Step 4 bindings
  document.getElementById("m4Slider").oninput = e => { stopPlay4(); s4Month = +e.target.value; renderStep4Map(); };
  document.getElementById("btnPeak6").onclick = () => { stopPlay4(); s4Month = 6; renderStep4Map(); };
  document.getElementById("btnStable11").onclick = () => { stopPlay4(); s4Month = 11; renderStep4Map(); };
  document.getElementById("btnPlay4").onclick = () => {
    if (s4Timer) { stopPlay4(); return; }
    s4Month = 1; renderStep4Map();
    const btn = document.getElementById("btnPlay4");
    btn.textContent = "■ 재생 중지"; btn.classList.add("active");
    s4Timer = setInterval(() => {
      s4Month = s4Month >= 11 ? 1 : s4Month + 1;
      renderStep4Map();
    }, 1200);
  };
  document.querySelectorAll("#s4SewolMode button").forEach(b => b.onclick = () => {
    s4SewolMode = b.dataset.m;
    document.querySelectorAll("#s4SewolMode button").forEach(x => x.classList.toggle("active", x === b));
    renderStep4Right();
  });

  // Step 5 bindings
  document.querySelectorAll("#s5Mode button").forEach(b => b.onclick = () => {
    s5Mode = b.dataset.m;
    document.querySelectorAll("#s5Mode button").forEach(x => x.classList.toggle("active", x === b));
    renderStep5();
  });

  // Step 6 bindings
  document.querySelectorAll("#s6Sigun button").forEach(b => b.onclick = () => {
    s6Sigun = b.dataset.sg;
    document.querySelectorAll("#s6Sigun button").forEach(x => x.classList.toggle("active", x === b));
    const first = (QA_PRESETS[s6Sigun] || [])[0];
    if (first) qStation = first;
    renderStep6();
  });
  document.querySelectorAll("#qItemSeg button").forEach(b => b.onclick = () => { qItem = b.dataset.it; renderStep6(); });
  document.querySelectorAll("#qPerSeg button").forEach(b => b.onclick = () => { qPer = b.dataset.p; renderStep6(); });

  // Keyboard shortcuts
  window.addEventListener("keydown", e => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (e.key === "ArrowRight" || e.key === "PageDown") goStep(curStep + 1);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") goStep(curStep - 1);
    else if (e.key >= "1" && e.key <= "6") goStep(+e.key);
    else if (e.key === "n" || e.key === "N") toggleNotes();
    else if (e.key === "r" || e.key === "R") document.getElementById("btnRivers").click();
    else if (e.key === "f" || e.key === "F") document.getElementById("btnFull").click();
  });

  window.addEventListener("resize", () => {
    Object.values(maps).forEach(m => m.map.invalidateSize());
    Object.values(chartInst).forEach(c => c.resize());
  });

  goStep(1);
})();
