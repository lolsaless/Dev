// HTML 엔진(src/engine.js)을 node 에서 돌려 결과 XML 을 JSON 으로 내보낸다. tests/test_parity.py 가 부른다.
// 사용: node parity_node.js <양식JSON> <md파일>...
"use strict";
const fs = require("fs");
const path = require("path");
const E = require(path.join(__dirname, "..", "src", "engine.js"));

const [tplPath, ...mds] = process.argv.slice(2);
const tplJson = JSON.parse(fs.readFileSync(tplPath, "utf8"));
const entries = {};
for (const [k, v] of Object.entries(tplJson.files)) entries[k] = new Uint8Array(Buffer.from(v, "base64"));
const ids = tplJson.ids, cfg = tplJson.config;
const dec = new TextDecoder();
const out = {};
for (const md of mds) {
  const text = fs.readFileSync(md, "utf8");
  const [, blocks] = E.parseMd(text);
  const images = {};
  for (const src of E.imageSources(blocks)) {
    const p = path.join(path.dirname(md), src);
    if (fs.existsSync(p) && fs.statSync(p).isFile()) images[src] = new Uint8Array(fs.readFileSync(p));
  }
  const r = E.buildEntries(text, images, entries, tplJson.order, ids, cfg, "2026-01-01T00:00:00Z");
  const o = {};
  for (const n of ["Contents/section0.xml", "Contents/section1.xml", "Contents/content.hpf", "Preview/PrvText.txt"]) o[n] = dec.decode(r.entries[n]);
  o.order = r.order;
  o.warn = r.warn;
  out[md] = o;
}
process.stdout.write(JSON.stringify(out));
