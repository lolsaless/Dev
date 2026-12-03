// ─── Navigation & Presenter Notes ─────────────────────────────
function renderNotes() {
  const sc = PRES.scripts[curStep - 1];
  document.getElementById("ndTitle").textContent = `STEP ${sc.step} · ${sc.title}`;
  document.getElementById("ndMeta").textContent = `소요시간: ${sc.time}  |  ${sc.pages}`;
  document.getElementById("ndActions").innerHTML = sc.actions.map(a => `<li>${a}</li>`).join("");
  document.getElementById("ndScript").innerHTML = sc.script.map(p => `<p class="script-p">${p}</p>`).join("");
}

function toggleNotes() {
  const d = document.getElementById("notesDrawer");
  const b = document.getElementById("btnNotes");
  const on = d.classList.toggle("open");
  b.classList.toggle("on", on);
  setTimeout(() => {
    Object.values(maps).forEach(m => m.map.invalidateSize());
    Object.values(chartInst).forEach(c => c.resize());
  }, 80);
}

function stopPlay4() {
  if (s4Timer) { clearInterval(s4Timer); s4Timer = null; }
  document.getElementById("btnPlay4").textContent = "▶ 월별 자동재생";
  document.getElementById("btnPlay4").classList.remove("active");
}

function goStep(n) {
  if (n < 1 || n > 6) return;
  if (curStep === 4 && n !== 4) stopPlay4();
  curStep = n;
  document.querySelectorAll(".slide").forEach((el, idx) => el.classList.toggle("active", idx + 1 === n));
  document.querySelectorAll("#stepper button").forEach((el, idx) => el.classList.toggle("active", idx + 1 === n));
  renderNotes();
  if (n === 1) renderStep1();
  else if (n === 2) renderStep2();
  else if (n === 3) renderStep3();
  else if (n === 4) { renderStep4Map(); renderStep4Right(); }
  else if (n === 5) renderStep5();
  else if (n === 6) renderStep6();
  setTimeout(() => Object.values(chartInst).forEach(c => c.resize()), 80);
}

