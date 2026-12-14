/* 시험지침서변환 화면. 엔진은 window.HwpxEngine(engine.js), 양식·설정은 BUNDLE(빌드 때 넣음). */
(function () {
  "use strict";
  const E = window.HwpxEngine;
  const CFG = BUNDLE.config, IDS = BUNDLE.ids;
  const $ = (id) => document.getElementById(id);
  const nfc = (s) => String(s).normalize("NFC");
  const enc = new TextEncoder(), dec = new TextDecoder("utf-8");
  const b64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const TPL = { order: BUNDLE.order, entries: {} };
  for (const k of Object.keys(BUNDLE.files)) TPL.entries[k] = b64(BUNDLE.files[k]);
  const hasFS = () => typeof window.showDirectoryPicker === "function";

  const st = { mode: null, root: null, files: null, outDir: null, docs: [], cur: null };

  // ---------------------------------------------------------- 기록
  function log(msg, kind) {
    const d = document.createElement("div");
    d.textContent = new Date().toLocaleTimeString() + "  " + msg;
    if (kind) d.className = "st-" + kind;
    $("log").prepend(d);
  }
  const pad = (n) => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const stamp = () => { const d = new Date(); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`; };

  // ---------------------------------------------------------- 파일 다루기
  async function dirAt(handle, parts, create) {
    let h = handle;
    for (const p of parts) if (p && p !== ".") h = await h.getDirectoryHandle(p, { create: !!create });
    return h;
  }
  async function exists(dir, name) {
    try { await dir.getFileHandle(name); return true; } catch (e) { return false; }
  }
  async function writeFile(dir, name, bytes) {
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(bytes);
    await w.close();
  }
  async function readFsFile(dir, name) {
    const fh = await dir.getFileHandle(name);
    return new Uint8Array(await (await fh.getFile()).arrayBuffer());
  }
  /** 같은 이름 파일을 dir/보관/<시각>/ 으로 옮긴다(덮어쓰기 금지). */
  async function archive(dir, name, sub) {
    if (!(await exists(dir, name))) return false;
    const data = await readFsFile(dir, name);
    const bak = await dirAt(dir, [CFG["보관폴더이름"], sub], true);
    await writeFile(bak, name, data);
    await dir.removeEntry(name);
    return true;
  }
  function download(bytes, name, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes], { type: type || "application/octet-stream" }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  const joinPath = (dirParts, rel) => {
    const out = dirParts.slice();
    for (const p of rel.split("/")) { if (p === "..") out.pop(); else if (p && p !== ".") out.push(p); }
    return out;
  };

  // ---------------------------------------------------------- 문서 목록
  async function scanFs(h, parts, out) {
    for await (const [name, child] of h.entries()) {
      const n = nfc(name);
      if (child.kind === "directory") {
        if (n === CFG["보관폴더이름"] || n === "images" || n.startsWith(".")) continue;
        await scanFs(child, parts.concat(n), out);
      } else if (n.toLowerCase().endsWith(".md")) out.push({ parts, name: n, handle: child });
    }
  }

  async function openFolder() {
    if (!hasFS()) { $("inDir").click(); return; }
    try {
      const h = await window.showDirectoryPicker({ mode: "readwrite" });
      const found = [];
      await scanFs(h, [], found);
      st.mode = "fs"; st.root = h;
      st.docs = found.sort((a, b) => (a.parts.join("/") + a.name).localeCompare(b.parts.join("/") + b.name, "ko"))
        .map((f) => ({ parts: f.parts, name: f.name, handle: f.handle, text: null, images: {}, pending: {}, dirty: false }));
      log(`폴더 ‘${nfc(h.name)}’ 열림: md ${st.docs.length}개`, "ok");
      renderDocList();
    } catch (e) {
      if (e.name !== "AbortError") log("폴더를 열지 못했습니다: " + e.message, "fail");
    }
  }

  function openFromInput(files) {
    st.mode = "ro"; st.files = new Map(); st.docs = [];
    for (const f of files) {
      const rel = nfc(f.webkitRelativePath || f.name).split("/");
      st.files.set(rel.join("/"), f);
      if (rel.some((p) => p === CFG["보관폴더이름"])) continue;
      if (f.name.toLowerCase().endsWith(".md")) st.docs.push({ parts: rel.slice(0, -1), name: rel[rel.length - 1], file: f, text: null, images: {}, pending: {}, dirty: false });
    }
    st.docs.sort((a, b) => (a.parts.join("/") + a.name).localeCompare(b.parts.join("/") + b.name, "ko"));
    log(`읽기 전용으로 열림(저장은 내려받기로): md ${st.docs.length}개`, "check");
    renderDocList();
  }

  function renderDocList() {
    const ul = $("docList");
    ul.innerHTML = "";
    $("docCount").textContent = st.docs.length ? `(${st.docs.length})` : "";
    if (!st.docs.length) { ul.innerHTML = '<li class="empty">md 파일이 없습니다.</li>'; return; }
    st.docs.forEach((d, i) => {
      const li = document.createElement("li");
      li.title = d.parts.concat(d.name).join("/");
      li.innerHTML = (d.dirty ? '<span class="dirty">● </span>' : "") + escH(d.name.replace(/\.md$/i, ""));
      if (d === st.cur) li.className = "on";
      li.onclick = () => selectDoc(i);
      ul.appendChild(li);
    });
  }

  async function readDocImage(d, src) {
    if (src in d.images) return d.images[src];
    let data = null;
    try {
      const parts = joinPath(d.parts, src);
      if (st.mode === "fs") data = await readFsFile(await dirAt(st.root, parts.slice(0, -1)), parts[parts.length - 1]);
      else { const f = st.files.get(parts.join("/")); if (f) data = new Uint8Array(await f.arrayBuffer()); }
    } catch (e) { data = null; }
    d.images[src] = data;
    return data;
  }

  async function selectDoc(i) {
    const d = st.docs[i];
    if (d.text === null) {
      const f = d.handle ? await d.handle.getFile() : d.file;
      d.text = nfc(await f.text()).replace(/\r\n/g, "\n");
    }
    st.cur = d;
    $("editor").value = d.text;
    $("editor").disabled = false;
    for (const b of ["btnSave", "btnHwpx", "btnRev"]) $(b).disabled = false;
    $("docTitle").textContent = d.name;
    renderDocList();
    await refresh();
  }

  // ---------------------------------------------------------- 사진 칸
  function findSlots(text) {
    const re = new RegExp(E.IMG_SRC, "g");
    const out = [];
    let m;
    while ((m = re.exec(text))) {
      if (m.index > 0 && text[m.index - 1] === "\\") continue;
      const wm = m[3] ? /너비\s*=\s*([0-9.]+)\s*mm/.exec(m[3]) : null;
      out.push({ start: m.index, end: m.index + m[0].length, cap: m[1], src: m[2].trim(), w: wm ? parseFloat(wm[1]) : null });
    }
    return out;
  }
  const slotText = (cap, src, w) => `![${cap}](${src})` + (w ? `{너비=${w}mm}` : "");

  async function renderSlots() {
    const d = st.cur, ul = $("slotList");
    ul.innerHTML = "";
    const slots = findSlots(d.text);
    $("slotCount").textContent = `(${slots.length})`;
    const seen = new Set();
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const li = document.createElement("li");
      let cls = "fail", label = "없음", data = null;
      if (s.src.startsWith("사진:")) { cls = "check"; label = "지정 필요"; }
      else { data = await readDocImage(d, s.src); if (data) { cls = seen.has(s.src) ? "dup" : "ok"; label = ""; } }
      seen.add(s.src);
      li.className = "slot st-" + cls;
      li.title = "누르면 사진을 고릅니다. 사진 파일을 끌어 놓아도 됩니다.";
      const th = document.createElement("div");
      th.className = "thumb";
      if (data) th.style.backgroundImage = `url(${URL.createObjectURL(new Blob([data]))})`;
      else th.textContent = label;
      const meta = document.createElement("div");
      meta.className = "meta";
      meta.innerHTML = `<div class="cap">${i + 1}. ${escH(s.cap || "(캡션 없음)")}</div><div class="src">${escH(s.src)}</div>`;
      const wl = document.createElement("label");
      wl.innerHTML = "너비 ";
      const wi = document.createElement("input");
      wi.type = "number"; wi.min = "10"; wi.max = String(CFG["본문폭mm"]); wi.step = "5";
      wi.value = s.w || ""; wi.placeholder = String(CFG["그림기본너비mm"]);
      wi.onclick = (e) => e.stopPropagation();
      wi.onchange = () => setSlotWidth(i, wi.value);
      wl.append(wi, " mm");
      meta.appendChild(wl);
      li.append(th, meta);
      li.onclick = () => { pickFor = i; $("inPhoto").value = ""; $("inPhoto").click(); };
      li.ondragover = (e) => { e.preventDefault(); li.classList.add("drag"); };
      li.ondragleave = () => li.classList.remove("drag");
      li.ondrop = (e) => { e.preventDefault(); li.classList.remove("drag"); const f = e.dataTransfer.files[0]; if (f) assignPhoto(i, f); };
      ul.appendChild(li);
    }
    if (!slots.length) ul.innerHTML = '<li class="hint">사진 칸이 없습니다. md 에 ![캡션](사진:이름) 을 적으면 칸이 생깁니다.</li>';
  }
  let pickFor = -1;

  function replaceSlot(i, fn) {
    const d = st.cur;
    const s = findSlots(d.text)[i];
    if (!s) return;
    const t = fn(s);
    d.text = d.text.slice(0, s.start) + t + d.text.slice(s.end);
    $("editor").value = d.text;
    markDirty();
  }
  function setSlotWidth(i, v) {
    const w = parseFloat(v);
    replaceSlot(i, (s) => slotText(s.cap, s.src, w > 0 ? Math.min(w, CFG["본문폭mm"]) : null));
    refresh();
  }

  async function loadImage(bytes, type) {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    try {
      const img = new Image();
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
  /** BMP 는 PNG(또는 JPG)로, 큰 사진은 줄여서 JPG 로. */
  async function prepPhoto(file) {
    let bytes = new Uint8Array(await file.arrayBuffer());
    let ext = (file.name.split(".").pop() || "").toLowerCase();
    const sz = E.imageSize(bytes);
    if (!sz) throw new Error("PNG·JPG·BMP·GIF 사진만 넣을 수 있습니다");
    const big = Math.max(sz[0], sz[1]) > CFG["큰사진기준px"];
    const toJpg = $("optJpg").checked && (sz[2] === "bmp" || big);
    if (sz[2] === "bmp" || toJpg) {
      const img = await loadImage(bytes, file.type || "image/" + sz[2]);
      let w = img.naturalWidth, h = img.naturalHeight;
      if (toJpg && big) { const k = CFG["큰사진기준px"] / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      const type = toJpg ? "image/jpeg" : "image/png";
      const blob = await new Promise((ok) => cv.toBlob(ok, type, CFG["JPG품질"]));
      bytes = new Uint8Array(await blob.arrayBuffer());
      ext = toJpg ? "jpg" : "png";
    } else ext = sz[2];
    return { bytes, ext };
  }
  const safeName = (s) => nfc(s).replace(/[\\/:*?"<>|\s]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "사진";

  async function assignPhoto(i, file) {
    const d = st.cur;
    const s = findSlots(d.text)[i];
    if (!s) return;
    try {
      const { bytes, ext } = await prepPhoto(file);
      const base = safeName(s.src.startsWith("사진:") ? s.src.slice(3) : file.name.replace(/\.[^.]+$/, ""));
      let name = `${base}.${ext}`, k = 2;
      const taken = async (n) => {
        const src = "images/" + n;
        if (src in d.pending) return true;
        if (st.mode === "fs") { try { return await exists(await dirAt(st.root, d.parts.concat("images")), n); } catch (e) { return false; } }
        return st.files.has(d.parts.concat("images", n).join("/"));
      };
      while (await taken(name)) name = `${base}_${k++}.${ext}`;
      const src = "images/" + name;
      d.pending[src] = bytes;
      d.images[src] = bytes;
      replaceSlot(i, (x) => slotText(x.cap, src, x.w));
      log(`사진 지정: ${i + 1}번 칸 ← ${file.name} (${src}${ext === "jpg" && !/\.jpe?g$/i.test(file.name) ? ", JPG 변환" : ""})`, "ok");
      await refresh();
    } catch (e) {
      log(`사진을 넣지 못했습니다(${file.name}): ${e.message}`, "fail");
    }
  }

  // ---------------------------------------------------------- 목차·미리보기
  function escH(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function inlHtml(toks, d) {
    return toks.map((t) => {
      if (t.k === "t") { let h = escH(t.s); if (t.v !== "n") h = `<${t.v}>${h}</${t.v}>`; return t.b ? `<b>${h}</b>` : h; }
      if (t.k === "br") return "<br>";
      if (t.k === "eq") return `<span class="eq">${escH(t.s)}</span>`;
      if (t.k === "img") return imgHtml(t, d);
      return "";
    }).join("");
  }
  function imgHtml(t, d) {
    const data = t.src.startsWith("사진:") ? null : d.images[t.src];
    if (!data) return `<span class="warn">[확인 필요: 사진 없음 - ${escH(t.src.replace(/^사진:/, ""))}]</span>`;
    const w = Math.min(t.w || CFG["그림기본너비mm"], CFG["본문폭mm"]);
    return `<img src="${URL.createObjectURL(new Blob([data]))}" style="width:${(w / CFG["본문폭mm"]) * 100}%">`;
  }

  function renderPreview(meta, blocks) {
    const d = st.cur, out = [], toc = [];
    const counters = [0, 0, 0, 0, 0, 0, 0];
    let fig = 0, tbl = 0;
    const mv = (k) => (typeof meta[k] === "string" ? meta[k] : "");
    out.push(`<div class="cover"><b>${escH(mv("항목명"))} 시험지침서</b> · ${escH(mv("문서번호"))} · 제정 ${escH(mv("제정일자"))} · 개정 ${escH(mv("개정일자"))} (${escH(mv("개정번호"))}차) · ${escH(mv("작성팀"))} ${escH(mv("작성자"))}</div>`);
    if (meta["생성대상"] === "아니오") out.push('<p class="warn">이 문서는 생성 대상이 아닙니다(생성대상: 아니오).</p>');
    for (const b of blocks) {
      if (b.t === "pb") out.push('<div class="pb">쪽나눔</div>');
      else if (b.t === "h") {
        counters[b.lv] += 1;
        for (let k = b.lv + 1; k < 7; k++) counters[k] = 0;
        const num = E.fmtNumber(CFG["번호형식"][b.lv - 1], counters);
        const txt = b.inl.filter((t) => t.k === "t").map((t) => t.s).join("");
        const id = "h" + toc.length;
        toc.push({ lv: b.lv, label: num + " " + txt, id });
        out.push(`<h${b.lv} id="${id}">${escH(num)} ${inlHtml(b.inl, d)}</h${b.lv}>`);
      } else if (b.t === "p") out.push(`<p>${inlHtml(b.inl, d)}</p>`);
      else if (b.t === "li") out.push(`<ul style="margin-left:${b.d * 16}px"><li>${inlHtml(b.inl, d)}</li></ul>`);
      else if (b.t === "img") {
        out.push(imgHtml(b, d));
        if (b.cap) { fig += 1; out.push(`<div class="cap">${escH(CFG["그림캡션형식"].split("{n}").join(fig).split("{캡션}").join(b.cap))}</div>`); }
      } else if (b.t === "tbl") {
        if (b.cap) { tbl += 1; out.push(`<div class="cap">${escH(CFG["표캡션형식"].split("{n}").join(tbl).split("{캡션}").join(b.cap))}</div>`); }
        out.push(`<table class="${escH(b.cls)}">` + b.rows.map((r) => "<tr>" + r.map((c) => {
          const tag = c.th && b.cls !== "배치" ? "th" : "td";
          return `<${tag}${c.rs > 1 ? ` rowspan="${c.rs}"` : ""}${c.cs > 1 ? ` colspan="${c.cs}"` : ""}>${c.paras.map((p) => inlHtml(p, d)).join("<br>")}</${tag}>`;
        }).join("") + "</tr>").join("") + "</table>");
      }
    }
    $("preview").innerHTML = out.join("\n");
    const ul = $("toc");
    ul.innerHTML = "";
    for (const t of toc) {
      if (t.lv > 3) continue;
      const li = document.createElement("li");
      li.style.paddingLeft = (t.lv - 1) * 12 + 6 + "px";
      li.textContent = t.label;
      li.onclick = () => { const el = document.getElementById(t.id); if (el) el.scrollIntoView({ block: "start" }); };
      ul.appendChild(li);
    }
  }

  async function refresh() {
    const d = st.cur;
    if (!d) return;
    try {
      const [meta, blocks] = E.parseMd(d.text);
      for (const src of E.imageSources(blocks)) await readDocImage(d, src);
      renderPreview(meta, blocks);
      await renderSlots();
    } catch (e) {
      log("미리보기 오류: " + e.message, "fail");
    }
  }
  let timer = null;
  function markDirty() { if (st.cur && !st.cur.dirty) { st.cur.dirty = true; renderDocList(); } }
  $("editor").addEventListener("input", () => {
    st.cur.text = $("editor").value;
    markDirty();
    clearTimeout(timer);
    timer = setTimeout(refresh, 500);
  });

  // ---------------------------------------------------------- 저장
  async function saveMd() {
    const d = st.cur;
    const text = nfc(d.text);
    if (st.mode !== "fs") {
      download(enc.encode(text), d.name, "text/markdown");
      for (const [src, bytes] of Object.entries(d.pending)) download(bytes, src.split("/").pop());
      log(`읽기 전용이라 내려받기로 저장했습니다: ${d.name}` + (Object.keys(d.pending).length ? " + 사진(문서 폴더의 images 에 넣으세요)" : ""), "check");
      return;
    }
    try {
      const dir = await dirAt(st.root, d.parts);
      const sub = stamp();
      // 저장 전 백업: 문서폴더/보관/<시각>/문서.md
      if (await exists(dir, d.name)) {
        const old = await readFsFile(dir, d.name);
        await writeFile(await dirAt(dir, [CFG["보관폴더이름"], sub], true), d.name, old);
      }
      const n = Object.keys(d.pending).length;
      if (n) {
        const imgDir = await dirAt(dir, ["images"], true);
        for (const [src, bytes] of Object.entries(d.pending)) {
          const name = src.split("/").pop();
          if (await exists(imgDir, name)) { log(`이미 있는 사진은 덮어쓰지 않았습니다: ${name}`, "dup"); continue; }
          await writeFile(imgDir, name, bytes);
        }
        d.pending = {};
      }
      await writeFile(dir, d.name, enc.encode(text));
      d.dirty = false;
      renderDocList();
      log(`md 저장: ${d.parts.concat(d.name).join("/")}` + (n ? ` (사진 ${n}개 images 로 복사)` : "") + ` · 이전 판은 보관/${sub}`, "ok");
    } catch (e) {
      log("md 저장 실패: " + e.message, "fail");
    }
  }

  async function makeHwpx() {
    const d = st.cur;
    try {
      const [meta, blocks] = E.parseMd(d.text);
      if (meta["생성대상"] === "아니오") { log("생성대상: 아니오 문서라 만들지 않았습니다.", "dup"); return; }
      const images = {};
      for (const src of E.imageSources(blocks)) { const b = await readDocImage(d, src); if (b) images[src] = b; }
      const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
      const r = await E.buildHwpx(nfc(d.text), images, TPL, IDS, CFG, now);
      const name = E.outputName(r.meta, CFG, today(), d.name.replace(/\.md$/i, ""));
      const warnCnt = r.warn.length + (Array.isArray(meta["확인필요"]) ? meta["확인필요"].length : 0) + (d.text.split("<!-- 확인 필요").length - 1);
      if (st.outDir) {
        const sub = d.parts.length >= 2 ? d.parts.slice(0, -1) : [];
        const dir = await dirAt(st.outDir, sub, true);
        const moved = await archive(dir, name, stamp());
        await writeFile(dir, name, r.data);
        log(`hwpx 저장: ${sub.concat(name).join("/")}` + (moved ? " (이전 파일은 보관 폴더로)" : ""), warnCnt ? "check" : "ok");
      } else if (window.showSaveFilePicker) {
        try {
          const fh = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: "한글 문서", accept: { "application/hwp+zip": [".hwpx"] } }] });
          const w = await fh.createWritable(); await w.write(r.data); await w.close();
          log(`hwpx 저장: ${name}`, warnCnt ? "check" : "ok");
        } catch (e) { if (e.name !== "AbortError") throw e; return; }
      } else {
        download(r.data, name, "application/hwp+zip");
        log(`hwpx 내려받기: ${name}`, warnCnt ? "check" : "ok");
      }
      if (r.warn.length) log("확인 필요: " + r.warn.join(" / "), "check");
      if (warnCnt && !r.warn.length) log(`확인 필요 표시 ${warnCnt}개가 md 에 남아 있습니다(검토 후 지우세요).`, "check");
    } catch (e) {
      log("hwpx 만들기 실패: " + e.message, "fail");
    }
  }

  async function pickOut() {
    if (!hasFS()) { log("이 브라우저는 폴더 저장을 지원하지 않아 hwpx 는 내려받기로 저장됩니다.", "check"); return; }
    try {
      st.outDir = await window.showDirectoryPicker({ mode: "readwrite" });
      log(`출력 폴더: ${nfc(st.outDir.name)} (같은 이름이 있으면 보관 폴더로 옮긴 뒤 저장)`, "ok");
    } catch (e) { if (e.name !== "AbortError") log("출력 폴더 지정 실패: " + e.message, "fail"); }
  }

  // ---------------------------------------------------------- 개정 기록
  function openRev() {
    const [meta] = E.parseFront(st.cur.text);
    const no = parseInt(meta["개정번호"], 10);
    $("revNo").value = isNaN(no) ? "" : String(no + 1);
    const d = new Date();
    $("revDate").value = `${d.getFullYear()}. ${pad(d.getMonth() + 1)}. ${pad(d.getDate())}.`;
    $("revText").value = "";
    $("revDlg").showModal();
  }
  $("revDlg").addEventListener("close", () => {
    if ($("revDlg").returnValue !== "ok") return;
    const d = st.cur;
    const [meta, body] = E.parseFront(d.text);
    if (!Object.keys(meta).length) { log("앞부분(YAML)이 없는 md 라 개정 기록을 넣지 못했습니다.", "fail"); return; }
    meta["개정번호"] = $("revNo").value.trim();
    meta["개정일자"] = $("revDate").value.trim();
    const hist = Array.isArray(meta["개정이력"]) ? meta["개정이력"] : [];
    hist.push({ 개정번호: meta["개정번호"], 개정일자: meta["개정일자"], 내용: $("revText").value.trim().replace(/\s+/g, " ") });
    meta["개정이력"] = hist;
    d.text = E.dumpFront(meta) + "\n" + body.replace(/^\n/, "");
    $("editor").value = d.text;
    markDirty();
    refresh();
    log(`개정 기록 추가: ${meta["개정번호"]}차 (${meta["개정일자"]}) · md 저장을 눌러야 파일에 남습니다.`, "check");
  });

  // ---------------------------------------------------------- 연결
  $("btnFolder").onclick = openFolder;
  $("inDir").onchange = (e) => { if (e.target.files.length) openFromInput(e.target.files); };
  $("inPhoto").onchange = (e) => { const f = e.target.files[0]; if (f && pickFor >= 0) assignPhoto(pickFor, f); };
  $("btnOut").onclick = pickOut;
  $("btnSave").onclick = saveMd;
  $("btnHwpx").onclick = makeHwpx;
  $("btnRev").onclick = openRev;
  window.addEventListener("beforeunload", (e) => { if (st.docs.some((d) => d.dirty)) { e.preventDefault(); e.returnValue = ""; } });
  log(hasFS() ? "준비됨. ‘폴더 열기’로 _정규md 폴더를 고르고, ‘출력 폴더 지정’으로 _출력hwpx 를 고르세요." :
    "준비됨(이 브라우저는 폴더 저장 미지원: 읽기 전용으로 열고 결과는 내려받기로 저장합니다).", "ok");
})();
