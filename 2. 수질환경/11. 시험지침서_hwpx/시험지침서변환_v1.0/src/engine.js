/* 시험지침서변환 공통 엔진 (HTML·node 판).
 * python/hwpxkit.py 와 같은 규칙으로 정규 MD → hwpx 를 만든다.
 * tests/test_parity.py 가 두 엔진이 만든 section0·section1·content.hpf 가 글자 하나까지 같은지 대조한다.
 * 고칠 때는 hwpxkit.py 와 함께 고치고 대조 시험을 다시 돌린다.
 */
(function (root) {
  "use strict";
  const META_KEYS = ["문서번호", "항목명", "제정일자", "개정일자", "개정번호", "작성팀", "작성자"];
  const enc = new TextEncoder();
  const dec = new TextDecoder("utf-8");

  const esc = (s) => String(s).split("&").join("&amp;").split("<").join("&lt;").split(">").join("&gt;").split('"').join("&quot;");
  const iround = (x) => Math.floor(x + 0.5);
  const idiv = (a, b) => Math.floor(a / b);
  const rep = (s, a, b) => s.split(a).join(b);
  const clen = (s) => Array.from(s).length; // Python len() 과 같게(코드 포인트 수)

  // ------------------------------------------------------------ 그림 크기
  function imageSize(b) {
    if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
      const w = ((b[16] << 24) >>> 0) + (b[17] << 16) + (b[18] << 8) + b[19];
      const h = ((b[20] << 24) >>> 0) + (b[21] << 16) + (b[22] << 8) + b[23];
      return [w, h, "png"];
    }
    if (b.length >= 2 && b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) { i += 1; continue; }
        const m = b[i + 1];
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
        const ln = (b[i + 2] << 8) | b[i + 3];
        if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(m)) {
          const h = (b[i + 5] << 8) | b[i + 6];
          const w = (b[i + 7] << 8) | b[i + 8];
          return [w, h, "jpg"];
        }
        i += 2 + ln;
      }
      return null;
    }
    if (b.length > 26 && b[0] === 0x42 && b[1] === 0x4d) {
      const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
      return [Math.abs(dv.getInt32(18, true)), Math.abs(dv.getInt32(22, true)), "bmp"];
    }
    if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
      return [b[6] | (b[7] << 8), b[8] | (b[9] << 8), "gif"];
    }
    return null;
  }

  // ------------------------------------------------------------ 간단 YAML
  function unquote(v) {
    if (v.length >= 2 && v[0] === '"' && v[v.length - 1] === '"') return rep(v.slice(1, -1), '\\"', '"');
    return v;
  }

  function parseFront(text) {
    text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (text.startsWith("﻿")) text = text.slice(1);
    const meta = {};
    if (!text.startsWith("---\n")) return [meta, text];
    const end = text.indexOf("\n---\n", 3);
    if (end < 0) return [meta, text];
    const head = text.slice(4, end).split("\n");
    const body = text.slice(end + 5);
    let curList = null, curItem = null;
    for (const line of head) {
      if (!line.trim() || line.trimStart().startsWith("#")) continue;
      if (!line.startsWith(" ") && !line.startsWith("-")) {
        const p = line.indexOf(":");
        const k = (p < 0 ? line : line.slice(0, p)).trim();
        const v = (p < 0 ? "" : line.slice(p + 1)).trim();
        if (v === "") { meta[k] = []; curList = meta[k]; } else { meta[k] = unquote(v); curList = null; }
        curItem = null;
        continue;
      }
      let s = line.trim();
      if (curList === null) continue;
      if (s.startsWith("- ")) {
        s = s.slice(2).trim();
        const m = !s.startsWith('"') ? /^([^:\s][^:]*):\s(.*)$/.exec(s) : null;
        if (m) { curItem = {}; curItem[m[1].trim()] = unquote(m[2].trim()); curList.push(curItem); }
        else { curItem = null; curList.push(unquote(s)); }
      } else if (curItem !== null) {
        const m = /^([^:]+):\s?(.*)$/.exec(s);
        if (m) curItem[m[1].trim()] = unquote(m[2].trim());
      }
    }
    return [meta, body];
  }

  function yamlValue(v) {
    v = String(v);
    if (v === "" || /(^[\s\-"\[{>|*&!%@`#])|(: )|(\s$)/.test(v)) return '"' + rep(v, '"', '\\"') + '"';
    return v;
  }

  function dumpFront(meta) {
    const out = ["---"];
    for (const k of Object.keys(meta)) {
      const v = meta[k];
      if (Array.isArray(v)) {
        out.push(`${k}:`);
        for (const it of v) {
          if (it && typeof it === "object") {
            let first = true;
            for (const kk of Object.keys(it)) { out.push((first ? "  - " : "    ") + `${kk}: ${yamlValue(it[kk])}`); first = false; }
          } else out.push(`  - ${yamlValue(it)}`);
        }
      } else out.push(`${k}: ${yamlValue(v)}`);
    }
    out.push("---");
    return out.join("\n") + "\n";
  }

  // ------------------------------------------------------------ MD 파서
  const IMG_SRC = "!\\[([^\\]]*)\\]\\(([^)]*)\\)(\\{[^}]*\\})?";
  const IMG_STICKY = new RegExp(IMG_SRC, "y");
  const IMG_FULL = new RegExp("^" + IMG_SRC + "$");

  function parseImgAttr(a) {
    if (!a) return null;
    const m = /너비\s*=\s*([0-9.]+)\s*mm/.exec(a);
    return m ? parseFloat(m[1]) : null;
  }

  const unent = (s) => rep(rep(rep(rep(s, "&lt;", "<"), "&gt;", ">"), "&quot;", '"'), "&amp;", "&");

  function parseInline(s) {
    const toks = [];
    let bold = false, v = "n", buf = [], i = 0;
    const n = s.length;
    const flush = () => {
      if (buf.length) {
        const t = unent(buf.join(""));
        const last = toks[toks.length - 1];
        if (last && last.k === "t" && last.b === bold && last.v === v) last.s += t;
        else toks.push({ k: "t", s: t, b: bold, v: v });
        buf = [];
      }
    };
    while (i < n) {
      const c = s[i];
      if (s.startsWith("**", i)) { flush(); bold = !bold; i += 2; continue; }
      if (c === "<") {
        const m = /^<(\/?)(sub|sup|br\s*\/?)>/.exec(s.slice(i));
        if (m) {
          flush();
          const tag = m[2];
          if (tag.startsWith("br")) toks.push({ k: "br" });
          else if (m[1]) v = "n";
          else v = tag;
          i += m[0].length;
          continue;
        }
      }
      if (s.startsWith("$$", i)) {
        const j = s.indexOf("$$", i + 2);
        if (j > i) { flush(); toks.push({ k: "eq", s: unent(s.slice(i + 2, j)) }); i = j + 2; continue; }
      }
      if (s.startsWith("![", i)) {
        IMG_STICKY.lastIndex = i;
        const m = IMG_STICKY.exec(s);
        if (m) {
          flush();
          toks.push({ k: "img", cap: m[1], src: m[2].trim(), w: parseImgAttr(m[3]) });
          i = IMG_STICKY.lastIndex;
          continue;
        }
      }
      if (c === "\\" && i + 1 < n && "*|\\<$!#-[".includes(s[i + 1])) { buf.push(s[i + 1]); i += 2; continue; }
      buf.push(c);
      i += 1;
    }
    flush();
    return toks;
  }

  function splitPipeRow(line) {
    let s = line.trim();
    if (s.startsWith("|")) s = s.slice(1);
    if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
    const cells = [];
    let cur = [], i = 0;
    while (i < s.length) {
      if (s[i] === "\\" && i + 1 < s.length && s[i + 1] === "|") { cur.push("\\|"); i += 2; continue; }
      if (s[i] === "|") { cells.push(cur.join("").trim()); cur = []; } else cur.push(s[i]);
      i += 1;
    }
    cells.push(cur.join("").trim());
    return cells;
  }

  const cellParas = (content) => content.split(/<br\s*\/?>/).map((p) => parseInline(p.trim()));

  function parseHtmlTable(html) {
    const m = /<table([^>]*)>/.exec(html);
    let cls = "";
    if (m) { const cm = /class="([^"]*)"/.exec(m[1]); cls = cm ? cm[1] : ""; }
    const rows = [];
    const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
    let tr;
    while ((tr = trRe.exec(html))) {
      const row = [];
      const tdRe = /<(td|th)([^>]*)>([\s\S]*?)<\/\1>/g;
      let td;
      while ((td = tdRe.exec(tr[1]))) {
        const rs = /rowspan="(\d+)"/.exec(td[2]);
        const cs = /colspan="(\d+)"/.exec(td[2]);
        row.push({ rs: rs ? parseInt(rs[1], 10) : 1, cs: cs ? parseInt(cs[1], 10) : 1, th: td[1] === "th", paras: cellParas(td[3].trim()) });
      }
      rows.push(row);
    }
    return { cls, rows };
  }

  function parseMd(text) {
    const [meta, body] = parseFront(text);
    const lines = body.split("\n");
    const blocks = [];
    let para = [], pendingCap = null, i = 0;
    const endPara = () => {
      if (para.length) { blocks.push({ t: "p", inl: parseInline(para.map((x) => x.trim()).join(" ")) }); para = []; }
    };
    while (i < lines.length) {
      const line = lines[i];
      const st = line.trim();
      let m;
      if (st.startsWith("<!--")) {
        endPara();
        let j = i;
        while (j < lines.length && !lines[j].includes("-->")) j += 1;
        const comment = lines.slice(i, j + 1).join(" ");
        if (/^\s*<!--\s*쪽나눔\s*-->\s*$/.test(comment)) blocks.push({ t: "pb" });
        i = j + 1;
        continue;
      }
      if (st === "") { endPara(); i += 1; continue; }
      if ((m = /^(#{1,6})\s+(.*)$/.exec(st))) {
        endPara();
        blocks.push({ t: "h", lv: m[1].length, inl: parseInline(m[2].trim()) });
        i += 1;
        continue;
      }
      if ((m = /^\[표\]\s*(.*)$/.exec(st))) { endPara(); pendingCap = m[1].trim(); i += 1; continue; }
      if (st.startsWith("|")) {
        endPara();
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          const cells = splitPipeRow(lines[i]);
          if (!cells.every((c) => /^:?-{3,}:?$/.test(c))) rows.push(cells);
          i += 1;
        }
        const trows = rows.map((r, ri) => r.map((c) => ({ rs: 1, cs: 1, th: ri === 0, paras: cellParas(c) })));
        blocks.push({ t: "tbl", cap: pendingCap, cls: "", rows: trows });
        pendingCap = null;
        continue;
      }
      if (st.startsWith("<table")) {
        endPara();
        const buf = [];
        let depth = 0;
        while (i < lines.length) {
          buf.push(lines[i]);
          depth += lines[i].split("<table").length - 1 - (lines[i].split("</table>").length - 1);
          i += 1;
          if (depth <= 0) break;
        }
        const t = parseHtmlTable(buf.join("\n"));
        blocks.push({ t: "tbl", cap: pendingCap, cls: t.cls, rows: t.rows });
        pendingCap = null;
        continue;
      }
      if ((m = /^( *)[-*]\s+(.*)$/.exec(line))) {
        endPara();
        blocks.push({ t: "li", d: Math.min(idiv(m[1].length, 2), 2), inl: parseInline(m[2].trim()) });
        i += 1;
        continue;
      }
      if ((m = IMG_FULL.exec(st))) {
        endPara();
        blocks.push({ t: "img", cap: m[1].trim(), src: m[2].trim(), w: parseImgAttr(m[3]) });
        i += 1;
        continue;
      }
      para.push(line);
      i += 1;
    }
    endPara();
    return [meta, blocks];
  }

  // ------------------------------------------------------------ 번호
  const GA = "가나다라마바사아자차카타파하";
  const circled = (n) => (n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : `(${n})`);

  function fmtNumber(fmt, counters) {
    return fmt.replace(/\{(\d)(?::(원|가))?\}/g, (_, k, kind) => {
      k = parseInt(k, 10);
      const n = k < counters.length ? counters[k] : 0;
      if (kind === "원") return circled(n);
      if (kind === "가") return n >= 1 && n <= GA.length ? GA[n - 1] : String(n);
      return String(n);
    });
  }

  function scale6(a, b) {
    const q = idiv(a * 1000000 + idiv(b, 2), b);
    return `${idiv(q, 1000000)}.${String(q % 1000000).padStart(6, "0")}`;
  }

  function inlLen(toks) {
    let n = 0;
    for (const t of toks) {
      if (t.k === "t") n += clen(t.s);
      else if (t.k === "img") n += 10;
      else if (t.k === "eq") n += 6;
    }
    return n;
  }

  // ------------------------------------------------------------ 생성
  class Gen {
    constructor(ids, cfg, images) {
      this.ids = ids; this.cfg = cfg; this.images = images;
      this.out = []; this.counters = [0, 0, 0, 0, 0, 0, 0]; this.level = 0;
      this.fig = 0; this.tbl = 0; this.oid = 1000; this.z = 100; this.pb = false;
      this.bins = []; this.binBySrc = new Map(); this.warn = [];
      this.textW = iround(cfg["본문폭mm"] * 7200 / 25.4);
    }
    nid() { this.oid += 1; this.z += 1; return [this.oid, this.z]; }
    cp(role, b, v) { return this.ids.charPr[`${role}_${b ? "b" : "n"}_${v}`]; }

    runs(toks, role, forceBold = false, cellW = null) {
      const x = [];
      for (const t of toks) {
        if (t.k === "t") {
          if (t.s === "") continue;
          x.push(`<hp:run charPrIDRef="${this.cp(role, t.b || forceBold, t.v)}"><hp:t>${esc(t.s)}</hp:t></hp:run>`);
        } else if (t.k === "br") {
          x.push(`<hp:run charPrIDRef="${this.cp(role, false, "n")}"><hp:t><hp:lineBreak/></hp:t></hp:run>`);
        } else if (t.k === "eq") {
          x.push(`<hp:run charPrIDRef="${this.cp(role, false, "n")}">${this.equation(t.s)}</hp:run>`);
        } else if (t.k === "img") {
          x.push(this.imgRun(t, cellW));
        }
      }
      return x.join("");
    }

    para(pp, st, inner) {
      const pb = this.pb ? "1" : "0";
      this.pb = false;
      return `<hp:p id="0" paraPrIDRef="${this.ids.paraPr[pp]}" styleIDRef="${this.ids.style[st]}" pageBreak="${pb}" columnBreak="0" merged="0">${inner}</hp:p>`;
    }

    equation(script) {
      const [i, z] = this.nid();
      const w = Math.max(1000, clen(script) * 550);
      return `<hp:equation id="${i}" zOrder="${z}" numberingType="EQUATION" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" ` +
        `lock="0" dropcapstyle="None" version="Equation Version 60" baseLine="85" textColor="#000000" baseUnit="1100" ` +
        `lineMode="CHAR" font="HYhwpEQ"><hp:sz width="${w}" widthRelTo="ABSOLUTE" height="1600" heightRelTo="ABSOLUTE" protect="0"/>` +
        `<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" ` +
        `horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>` +
        `<hp:outMargin left="56" right="56" top="0" bottom="0"/><hp:script>${esc(script)}</hp:script></hp:equation>`;
    }

    binFor(src) {
      if (this.binBySrc.has(src)) return this.binBySrc.get(src);
      const data = src.startsWith("사진:") ? null : this.images[src];
      if (!data || !data.length) { this.binBySrc.set(src, null); return null; }
      const sz = imageSize(data);
      if (!sz) { this.binBySrc.set(src, null); return null; }
      const n = this.bins.length + 3; // image1, image2 는 표지·머리말 로고
      const ext = sz[2];
      const bid = `image${n}`;
      this.bins.push([bid, `BinData/${bid}.${ext}`, data, "image/" + ext]);
      const r = [bid, sz[0], sz[1]];
      this.binBySrc.set(src, r);
      return r;
    }

    imgRun(t, maxW = null) {
      const b = this.binFor(t.src);
      if (!b) {
        const name = t.src.startsWith("사진:") ? t.src.slice(3) : t.src;
        this.warn.push(`사진 없음: ${name}`);
        return `<hp:run charPrIDRef="${this.cp("warn", false, "n")}"><hp:t>${esc("[확인 필요: 사진 없음 - " + name + "]")}</hp:t></hp:run>`;
      }
      const [bid, pw, ph] = b;
      const mm = t.w ? t.w : this.cfg["그림기본너비mm"];
      let W = iround(mm * 7200 / 25.4);
      const limit = maxW ? maxW : this.textW;
      if (W > limit) W = limit;
      let H = iround(W * ph / pw);
      const maxH = iround(200 * 7200 / 25.4);
      if (H > maxH) { H = maxH; W = iround(H * pw / ph); }
      const k = iround(7200 / this.cfg["그림해상도dpi"]);
      const ow = pw * k, oh = ph * k;
      const [i, z] = this.nid();
      const sx = scale6(W, ow), sy = scale6(H, oh);
      return `<hp:run charPrIDRef="${this.cp("body", false, "n")}"><hp:pic id="${i}" zOrder="${z}" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" ` +
        `textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${i}" reverse="0">` +
        `<hp:offset x="0" y="0"/><hp:orgSz width="${ow}" height="${oh}"/><hp:curSz width="${W}" height="${H}"/>` +
        `<hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="${idiv(W, 2)}" centerY="${idiv(H, 2)}" rotateimage="1"/>` +
        `<hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>` +
        `<hc:scaMatrix e1="${sx}" e2="0" e3="0" e4="0" e5="${sy}" e6="0"/><hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/></hp:renderingInfo>` +
        `<hc:img binaryItemIDRef="${bid}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/>` +
        `<hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${ow}" y="0"/><hc:pt2 x="${ow}" y="${oh}"/><hc:pt3 x="0" y="${oh}"/></hp:imgRect>` +
        `<hp:imgClip left="0" right="${ow}" top="0" bottom="${oh}"/><hp:inMargin left="0" right="0" top="0" bottom="0"/>` +
        `<hp:imgDim dimwidth="${ow}" dimheight="${oh}"/><hp:effects/>` +
        `<hp:sz width="${W}" widthRelTo="ABSOLUTE" height="${H}" heightRelTo="ABSOLUTE" protect="0"/>` +
        `<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" ` +
        `horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>` +
        `<hp:outMargin left="0" right="0" top="0" bottom="0"/></hp:pic></hp:run>`;
    }

    table(blk) {
      const rows = blk.rows;
      const layout = blk.cls === "배치";
      const occ = new Set();
      const key = (r, c) => r + "," + c;
      const placed = [];
      let ncol = 0;
      rows.forEach((row, r) => {
        let c = 0;
        for (const cell of row) {
          while (occ.has(key(r, c))) c += 1;
          for (let dr = 0; dr < cell.rs; dr++) for (let dc = 0; dc < cell.cs; dc++) occ.add(key(r + dr, c + dc));
          placed.push([r, c, cell]);
          c += cell.cs;
          ncol = Math.max(ncol, c);
        }
      });
      let nrow = rows.length;
      for (const k of occ) nrow = Math.max(nrow, parseInt(k.split(",")[0], 10) + 1);
      for (let r = 0; r < nrow; r++) for (let c = 0; c < ncol; c++) {
        if (!occ.has(key(r, c))) { occ.add(key(r, c)); placed.push([r, c, { rs: 1, cs: 1, th: false, paras: [[]] }]); }
      }
      if (ncol === 0) return "";
      const wts = new Array(ncol).fill(4);
      for (const [, c, cell] of placed) {
        if (cell.cs === 1) {
          const ln = Math.max(0, ...cell.paras.map(inlLen));
          wts[c] = Math.max(wts[c], Math.min(ln, 30));
        }
      }
      const total = this.textW - 280;
      const sw = wts.reduce((a, b) => a + b, 0);
      const widths = wts.map((w) => idiv(total * w, sw));
      widths[widths.length - 1] += total - widths.reduce((a, b) => a + b, 0);
      let rh = new Array(nrow).fill(0);
      for (const [r, , cell] of placed) if (cell.rs === 1) rh[r] = Math.max(rh[r], 282 + 1700 * Math.max(1, cell.paras.length));
      rh = rh.map((h) => (h ? h : 1982));
      placed.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const [i, z] = this.nid();
      const bfTbl = this.ids.borderFill[layout ? "none" : "cell"];
      const sum = (a) => a.reduce((x, y) => x + y, 0);
      const x = [`<hp:tbl id="${i}" zOrder="${z}" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" ` +
        `dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${nrow}" colCnt="${ncol}" cellSpacing="0" ` +
        `borderFillIDRef="${bfTbl}" noAdjust="0"><hp:sz width="${total}" widthRelTo="ABSOLUTE" height="${sum(rh)}" ` +
        `heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" ` +
        `holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>` +
        `<hp:outMargin left="140" right="140" top="140" bottom="140"/><hp:inMargin left="140" right="140" top="140" bottom="140"/>`];
      for (let r = 0; r < nrow; r++) {
        x.push("<hp:tr>");
        for (const [rr, c, cell] of placed) {
          if (rr !== r) continue;
          const w = sum(widths.slice(c, c + cell.cs));
          const h = sum(rh.slice(r, r + cell.rs));
          const head = cell.th && !layout;
          const bf = this.ids.borderFill[layout ? "none" : head ? "head" : "cell"];
          const ps = cell.paras.map((p) => this.para("cell", "표", this.runs(p, "table", head, w - 280)));
          x.push(`<hp:tc name="" header="${head ? 1 : 0}" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${bf}">` +
            `<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" ` +
            `linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${ps.join("")}</hp:subList>` +
            `<hp:cellAddr colAddr="${c}" rowAddr="${r}"/><hp:cellSpan colSpan="${cell.cs}" rowSpan="${cell.rs}"/>` +
            `<hp:cellSz width="${w}" height="${h}"/><hp:cellMargin left="140" right="140" top="140" bottom="140"/></hp:tc>`);
        }
        x.push("</hp:tr>");
      }
      x.push("</hp:tbl>");
      return x.join("");
    }

    render(blocks) {
      const fmts = this.cfg["번호형식"], bullets = this.cfg["글머리표"];
      for (const b of blocks) {
        const t = b.t;
        if (t === "pb") this.pb = true;
        else if (t === "h") {
          const lv = b.lv;
          this.counters[lv] += 1;
          for (let k = lv + 1; k < 7; k++) this.counters[k] = 0;
          const num = fmtNumber(fmts[lv - 1], this.counters);
          const role = lv === 1 ? "chapter" : "body";
          const bold = lv <= 2;
          const inner = `<hp:run charPrIDRef="${this.cp(role, bold, "n")}"><hp:t>${esc(num + " ")}</hp:t></hp:run>` + this.runs(b.inl, role, bold);
          this.out.push(this.para(`h${lv}`, `h${lv}`, inner));
          this.level = lv;
        } else if (t === "p") {
          this.out.push(this.para(`body${this.level}`, "본문", this.runs(b.inl, "body")));
        } else if (t === "li") {
          const d = b.d;
          const ch = d < bullets.length ? bullets[d] : bullets[bullets.length - 1];
          const inner = `<hp:run charPrIDRef="${this.cp("body", false, "n")}"><hp:t>${esc(ch + " ")}</hp:t></hp:run>` + this.runs(b.inl, "body");
          this.out.push(this.para(`bullet${this.level}_${d}`, "글머리표", inner));
        } else if (t === "img") {
          this.out.push(this.para("figure", "그림", this.imgRun(b)));
          if (b.cap) {
            this.fig += 1;
            const cap = rep(rep(this.cfg["그림캡션형식"], "{n}", String(this.fig)), "{캡션}", b.cap);
            this.out.push(this.para("caption_fig", "그림캡션", this.runs(parseInline(cap), "caption")));
          }
        } else if (t === "tbl") {
          if (b.cap) {
            this.tbl += 1;
            const cap = rep(rep(this.cfg["표캡션형식"], "{n}", String(this.tbl)), "{캡션}", b.cap);
            this.out.push(this.para("caption_tbl", "표캡션", this.runs(parseInline(cap), "caption")));
          }
          const tx = this.table(b);
          if (tx) this.out.push(this.para("tablepara", "본문", `<hp:run charPrIDRef="${this.cp("body", false, "n")}">${tx}<hp:t/></hp:run>`));
        }
      }
      return this.out.join("");
    }
  }

  const metaStr = (meta, k) => (typeof meta[k] === "string" ? meta[k] : "");

  function fillPlaceholders(s, vals) {
    for (const k of Object.keys(vals)) s = rep(s, "{" + k + "}", esc(String(vals[k])));
    return s;
  }

  /** 양식 항목(entries: 이름→Uint8Array)에 본문·그림·표지 값을 채운다. hwpxkit.build_entries 와 같다. */
  function buildEntries(mdText, images, entries, order, ids, cfg, nowIso) {
    entries = Object.assign({}, entries);
    order = order.slice();
    const [meta, blocks] = parseMd(mdText);
    const g = new Gen(ids, cfg, images);
    const xml = g.render(blocks);
    const vals = {};
    for (const k of META_KEYS) vals[k] = metaStr(meta, k);
    vals["제목"] = (vals["항목명"] + " 시험지침서").trim();
    vals["수정일시"] = nowIso;
    for (const name of ["Contents/section0.xml", "Contents/section1.xml", "Contents/content.hpf", "Preview/PrvText.txt"]) {
      let s = dec.decode(entries[name]);
      if (name === "Contents/section1.xml") s = rep(s, "<!--본문-->", xml);
      if (name === "Contents/content.hpf" && g.bins.length) {
        const items = g.bins.map(([bid, href, , mt]) => `<opf:item id="${bid}" href="${href}" media-type="${mt}" isEmbeded="1"/>`).join("");
        s = rep(s, "</opf:manifest>", items + "</opf:manifest>");
      }
      entries[name] = enc.encode(fillPlaceholders(s, vals));
    }
    for (const [, href, data] of g.bins) { entries[href] = data; order.push(href); }
    return { entries, order, meta, warn: g.warn, blocks };
  }

  function imageSources(blocks) {
    const out = [];
    const add = (src) => { if (src && !src.startsWith("사진:") && !out.includes(src)) out.push(src); };
    const walk = (toks) => { for (const t of toks) if (t.k === "img") add(t.src); };
    for (const b of blocks) {
      if (b.t === "img") add(b.src);
      else if (b.t === "tbl") { for (const row of b.rows) for (const cell of row) for (const p of cell.paras) walk(p); }
      else if (b.inl) walk(b.inl);
    }
    return out;
  }

  function outputName(meta, cfg, today, mdStem = "") {
    const num = metaStr(meta, "문서번호");
    const m = /-([0-9]+(?:-[0-9]+)?)$/.exec(num);
    let no;
    if (m) no = m[1];
    else { const m2 = /^(\d+(?:-\d+)?)/.exec(mdStem); no = m2 ? m2[1] : "00"; }
    const name = rep(rep(rep(rep(cfg["출력파일명형식"], "{번호}", no), "{항목명}", metaStr(meta, "항목명") || mdStem),
      "{개정번호}", metaStr(meta, "개정번호") || "0"), "{날짜}", today);
    return name.replace(/[\\/:*?"<>|]/g, "_");
  }

  // ------------------------------------------------------------ zip (hwpx)
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(b) {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  async function deflateRaw(data) {
    if (typeof CompressionStream === "undefined") return null;
    try {
      const cs = new CompressionStream("deflate-raw");
      const stream = new Blob([data]).stream().pipeThrough(cs);
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (e) {
      return null;
    }
  }

  /** mimetype 을 첫 항목·무압축으로 묶는다. 나머지는 브라우저가 지원하면 deflate, 아니면 무압축. */
  async function writeZip(entries, order, opts = {}) {
    const names = [];
    for (const n of ["mimetype", ...order, ...Object.keys(entries)]) if (n in entries && !names.includes(n)) names.push(n);
    const parts = [], central = [];
    let offset = 0;
    const DOS_TIME = 0, DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
    for (const name of names) {
      const data = entries[name];
      const nameB = enc.encode(name);
      const crc = crc32(data);
      let method = 0, body = data;
      if (name !== "mimetype" && !opts.stored) {
        const d = await deflateRaw(data);
        if (d && d.length < data.length) { method = 8; body = d; }
      }
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, method, true); lh.setUint16(10, DOS_TIME, true); lh.setUint16(12, DOS_DATE, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, body.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, nameB.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nameB, body);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, method, true); ch.setUint16(12, DOS_TIME, true); ch.setUint16(14, DOS_DATE, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, body.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, nameB.length, true); ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nameB);
      offset += 30 + nameB.length + body.length;
    }
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, names.length, true); end.setUint16(10, names.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    const all = [...parts, ...central, new Uint8Array(end.buffer)];
    const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
    let p = 0;
    for (const a of all) { out.set(a, p); p += a.length; }
    return out;
  }

  async function buildHwpx(mdText, images, tpl, ids, cfg, nowIso, opts) {
    const r = buildEntries(mdText, images, tpl.entries, tpl.order, ids, cfg, nowIso);
    r.data = await writeZip(r.entries, r.order, opts);
    return r;
  }

  const api = { META_KEYS, esc, iround, imageSize, parseFront, dumpFront, yamlValue, parseInline, parseMd, fmtNumber, scale6,
    Gen, buildEntries, buildHwpx, imageSources, outputName, crc32, writeZip, IMG_SRC };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.HwpxEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
