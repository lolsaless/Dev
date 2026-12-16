import {byId, node, request} from './api.js';
import {buildPhotoList, imageRefs} from './photos.js';
import {renderPreview} from './preview.js';

const editor = byId('editor');
const form = byId('meta-form');
const formatForm = byId('format-form');
let previewId = 0;

export function values() {
  const settings = [...formatForm.elements].filter(field => field.name);
  return {markdown: editor.value, meta: Object.fromEntries(Array.from(form.elements, field => [field.name, field.value])),
    format: Object.fromEntries(settings.map(field => [field.name, field.type === 'checkbox' ? field.checked : Number(field.value)]))};
}

export function loadFields(state) {
  editor.value = state.markdown;
  editor.setSelectionRange(0, 0);
  editor.scrollTop = 0;
  for (const [key, value] of Object.entries(state.format)) {
    const field = formatForm.elements.namedItem(key);
    if (!field) continue;
    if (field.type === 'checkbox') field.checked = value;
    else field.value = value;
  }
  for (const [key, text] of Object.entries(state.meta)) {
    if (form.elements.namedItem(key)) form.elements.namedItem(key).value = text;
  }
}

export function paintTitle(dirty) {
  const {meta} = values();
  byId('doc-title').textContent = meta.title || '제목 없는 시험지침서';
  byId('doc-code').textContent = [meta.doc_number, meta.revision && '개정 ' + meta.revision].filter(Boolean).join('  ·  ');
  byId('save-state').textContent = dirty ? '저장되지 않은 변경' : '저장됨';
}

export function position() {
  const before = editor.value.slice(0, editor.selectionStart).split('\n');
  byId('position').textContent = before.length + '행 ' + (before.at(-1).length + 1) + '열';
  byId('length').textContent = editor.value.length.toLocaleString('ko') + '자';
}

export function headings() {
  const list = byId('headings');
  list.replaceChildren(node('option', '제목으로 이동'));
  list.options[0].value = '';
  for (const match of editor.value.matchAll(/^(#{1,6})\s+([^\n]+)/gm)) {
    const option = node('option', '　'.repeat(Math.min(3, match[1].length - 1)) + match[2].slice(0, 65));
    option.value = String(match.index);
    list.append(option);
  }
}

export function focusRange(start, end = start) {
  editor.focus();
  editor.setSelectionRange(start, end);
  const rows = editor.value.slice(0, start).split('\n').length;
  editor.scrollTop = Math.max(0, (rows - 4) * parseFloat(getComputedStyle(editor).lineHeight));
  position();
}

export async function showPreview(state, assets) {
  const version = ++previewId;
  const draft = values();
  const {format, meta} = draft;
  let markdown = draft.markdown;
  if (format.standard_headings) {
    try {
      markdown = (await request('normalize', {markdown})).markdown;
    } catch {
      if (version === previewId) byId('markdown-preview').textContent = '미리보기 본문을 읽지 못했습니다.';
      return;
    }
  }
  if (version !== previewId) return;
  const preview = byId('markdown-preview');
  const running = byId('preview-header');
  running.style.fontSize = format.header_pt + 'pt';
  running.style.fontWeight = format.header_bold ? '700' : '400';
  running.replaceChildren(...['시험지침서', meta.doc_number, meta.title,
    [meta.revised, meta.revision && '개정 ' + meta.revision].filter(Boolean).join(' · ')].map(value => node('span', value)));
  renderPreview(preview, markdown, state.id, assets);
  preview.style.fontSize = format.body_pt + 'pt';
  preview.style.fontWeight = format.body_bold ? '700' : '400';
  for (const paragraph of preview.querySelectorAll(':scope > p')) {
    const procedure = /^\s*\d+\)\s/.test(paragraph.textContent);
    paragraph.style.textIndent = (procedure ? -format.indent_pt : format.indent_pt) + 'pt';
    paragraph.style.marginInlineStart = (procedure ? format.indent_pt : 0) + 'pt';
  }
  for (const heading of preview.querySelectorAll('h2,h3,h4,h5,h6')) {
    heading.style.fontSize = format.heading_pt + 'pt';
    heading.style.fontWeight = format.heading_bold ? '700' : '400';
  }
}

export function showPhotos(state, assets, reveal, replace) {
  const counts = buildPhotoList(byId('photo-list'), editor.value, state.id, assets, reveal, replace);
  byId('photo-count').textContent = counts.total + '장' + (counts.missing ? ' · 누락 ' + counts.missing : '');
  return counts;
}

export function insertionOffset(text, cursor) {
  const prefix = text.slice(0, cursor);
  const lines = prefix.split('\n');
  if (/^\s*\|/.test(text.slice(cursor - lines.at(-1).length).split('\n')[0])) {
    const remaining = text.slice(cursor).split('\n');
    let extra = remaining[0].length;
    for (let i = 1; i < remaining.length && /^\s*\|/.test(remaining[i]); i++) extra += remaining[i].length + 1;
    return cursor + extra;
  }
  const table = /<\/?table\b[^>]*>/gi;
  let depth = 0;
  for (const tag of prefix.matchAll(table)) depth += tag[0].startsWith('</') ? -1 : 1;
  if (depth > 0) {
    for (const tag of text.slice(cursor).matchAll(table)) {
      depth += tag[0].startsWith('</') ? -1 : 1;
      if (depth === 0) return cursor + tag.index + tag[0].length;
    }
    return text.length;
  }
  const end = text.indexOf('\n', cursor);
  return end < 0 ? text.length : end;
}

export function linkedImagesStillMatch(entry) {
  return imageRefs(editor.value).some(current => current.start === entry.start && current.raw === entry.raw);
}
