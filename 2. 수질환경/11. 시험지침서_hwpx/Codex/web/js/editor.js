import {apiUrl, byId, link, node} from './api.js';
import {buildPhotoList, imageRefs} from './photos.js';
import {renderPreview} from './preview.js';

const editor = byId('editor');
const form = byId('meta-form');

export function values() {
  return {markdown: editor.value, meta: Object.fromEntries(Array.from(form.elements, field => [field.name, field.value]))};
}

export function loadFields(state) {
  editor.value = state.markdown;
  editor.setSelectionRange(0, 0);
  editor.scrollTop = 0;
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

export function selectTab(preview, state, assets) {
  byId('edit-tab').setAttribute('aria-selected', String(!preview));
  byId('preview-tab').setAttribute('aria-selected', String(preview));
  byId('edit-panel').hidden = preview;
  byId('preview-panel').hidden = !preview;
  if (preview) renderPreview(byId('markdown-preview'), editor.value, state.id, assets);
}

export function showPhotos(state, assets, reveal, replace) {
  const counts = buildPhotoList(byId('photo-list'), editor.value, state.id, assets, reveal, replace);
  byId('photo-count').textContent = counts.total + '장' + (counts.missing ? ' · 누락 ' + counts.missing : '');
  return counts;
}

export function renderHistory(state, compare) {
  const list = byId('history-list');
  list.replaceChildren();
  byId('history-count').textContent = state.revisions.length + '건';
  if (!state.revisions.length) list.append(node('li', '보관된 개정본이 없습니다.', 'muted'));
  for (const rev of state.revisions) {
    const item = node('li');
    item.append(node('strong', '개정 ' + rev.meta.revision + ' · ' + rev.meta.revised));
    item.append(node('span', rev.reason));
    const controls = node('div', undefined, 'history-utilities');
    const name = rev.meta.doc_number + '_개정' + rev.meta.revision;
    controls.append(link('HWPX', apiUrl('download', {doc: state.id, id: rev.id, kind: 'revision', name})),
      link('원고 ZIP', apiUrl('download', {doc: state.id, id: rev.id, kind: 'source', name})));
    const button = node('button', '변경 비교', 'secondary');
    button.onclick = () => compare(rev.id);
    controls.append(button);
    item.append(controls);
    list.append(item);
  }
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
