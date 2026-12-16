import {node} from './api.js';
import {assetUrl, imageRefs} from './photos.js';

const HTML_TAGS = new Set(['TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH',
  'BR', 'SUP', 'SUB', 'STRONG', 'B', 'EM', 'I', 'U', 'DEL', 'CODE', 'P', 'IMG']);

function picture(doc, ref, alt, assets) {
  if (!assets.has(ref)) return node('span', '[사진 없음: ' + ref + ']', 'missing');
  const image = node('img');
  image.alt = alt || '본문 사진';
  image.loading = 'lazy';
  image.src = assetUrl(doc, ref);
  image.addEventListener('error', () => image.replaceWith(node('span', '[사진: ' + ref + ']', 'muted')));
  return image;
}

function textStyles(container, text) {
  const pattern = /(\*\*([^*]+)\*\*|<sub>([^<]*)<\/sub>|<sup>([^<]*)<\/sup>|<br\s*\/?>|`([^`]+)`)/gi;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    container.append(text.slice(cursor, match.index));
    const [strong, sub, sup, code] = match.slice(2);
    const tag = strong ? 'strong' : sub !== undefined ? 'sub' : sup !== undefined ? 'sup' : code ? 'code' : 'br';
    container.append(node(tag, strong ?? sub ?? sup ?? code));
    cursor = match.index + match[0].length;
  }
  container.append(text.slice(cursor));
}

function inline(container, text, doc, assets) {
  let cursor = 0;
  for (const entry of imageRefs(text)) {
    textStyles(container, text.slice(cursor, entry.start));
    container.append(picture(doc, entry.ref, entry.alt, assets));
    cursor = entry.end;
  }
  textStyles(container, text.slice(cursor));
}

function renderHtml(source, doc, assets) {
  const template = node('template');
  template.innerHTML = source;
  function clean(item) {
    if (item.nodeType === Node.TEXT_NODE) return document.createTextNode(item.textContent);
    if (!HTML_TAGS.has(item.nodeName)) return document.createTextNode('');
    if (item.nodeName === 'IMG') {
      const reference = imageRefs(item.outerHTML)[0];
      return reference ? picture(doc, reference.ref, reference.alt, assets) : document.createTextNode('');
    }
    const element = node(item.nodeName.toLowerCase());
    for (const attribute of ['colspan', 'rowspan']) {
      const value = item.getAttribute(attribute);
      if (value && /^\d{1,2}$/.test(value)) element.setAttribute(attribute, value);
    }
    for (const part of item.childNodes) element.append(clean(part));
    return element;
  }
  return Array.from(template.content.childNodes, clean);
}

function cells(line) {
  return line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(part => part.trim());
}

export function renderPreview(container, text, doc, assets) {
  container.replaceChildren();
  const lines = text.split('\n');
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim()) continue;
    if (/^\s*<table\b/i.test(line)) {
      const fragments = [line];
      let depth = (line.match(/<table\b/gi) || []).length - (line.match(/<\/table>/gi) || []).length;
      while (depth > 0 && index + 1 < lines.length) {
        const next = lines[++index];
        fragments.push(next);
        depth += (next.match(/<table\b/gi) || []).length - (next.match(/<\/table>/gi) || []).length;
      }
      container.append(...renderHtml(fragments.join('\n'), doc, assets));
      continue;
    }
    if (/^\s*\|/.test(line) && /^\s*\|\s*:?-{2,}/.test(lines[index + 1] || '')) {
      const table = node('table');
      const row = table.insertRow();
      for (const value of cells(line)) {
        const cell = node('th');
        inline(cell, value, doc, assets);
        row.append(cell);
      }
      index++;
      while (/^\s*\|/.test(lines[index + 1] || '')) {
        const current = table.insertRow();
        for (const value of cells(lines[++index])) inline(current.insertCell(), value, doc, assets);
      }
      container.append(table);
      continue;
    }
    const standalone = imageRefs(line.trim())[0];
    if (standalone && standalone.raw === line.trim()) {
      const frame = node('table', undefined, 'photo-block');
      frame.insertRow().insertCell().append(picture(doc, standalone.ref, standalone.alt, assets));
      container.append(frame);
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const element = node(heading ? 'h' + Math.min(6, heading[1].length + 1) : 'p');
    inline(element, heading ? heading[2] : line, doc, assets);
    container.append(element);
  }
}
