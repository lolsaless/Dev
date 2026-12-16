import {apiUrl, byId, link, node, request} from './api.js';

const fieldNames = {title: '제목', doc_number: '문서번호', revision: '개정번호', revised: '개정일',
  issued: '제정일', team: '작성팀', author: '작성자', kind: '문서 유형', copy_type: '관리 구분',
  control_number: '관리번호', body_pt: '본문 글자 크기', body_bold: '본문 굵기',
  header_pt: '머리말 글자 크기', header_bold: '머리말 굵기',
  heading_pt: '제목 글자 크기', heading_bold: '제목 굵기', indent_pt: '들여쓰기',
  standard_headings: '공통 장절 적용'};
const before = byId('compare-before');
const after = byId('compare-after');
const previous = byId('compare-prev');
const next = byId('compare-next');
let currentDoc;
let serial = 0;
let runCompare;
let refreshTimer;

function fill(select, choices, selected) {
  select.replaceChildren(...choices.map(([value, label]) => {
    const option = node('option', label);
    option.value = value;
    return option;
  }));
  if (choices.some(([value]) => value === selected)) select.value = selected;
}

function describe(change) {
  const display = value => typeof value === 'boolean' ? (value ? '사용' : '해제') : (value ?? '기록 없음');
  return (fieldNames[change.key] || change.key) + ' · ' + display(change.before) + ' → ' + display(change.after);
}

function paint(result) {
  const lines = result.lines;
  byId('compare-meta').textContent = result.before + ' → ' + result.after + ' · '
    + (lines.length ? '추가 ' + lines.filter(line => line.startsWith('+') && !line.startsWith('+++')).length
      + '줄, 삭제 ' + lines.filter(line => line.startsWith('-') && !line.startsWith('---')).length + '줄' : '본문 변경 없음')
    + (result.truncated ? ' · 변경 내역 앞 2,000줄까지 표시' : '');
  const fields = [...result.fields, ...result.format].map(change => node('p', describe(change)));
  for (const [key, label] of [['added', '추가 사진'], ['removed', '삭제 사진']]) {
    if (result.photos[key].length) fields.push(node('p', label + ' · ' + result.photos[key].join(', ')));
  }
  byId('compare-fields').replaceChildren(...fields);
  const diff = byId('compare-lines');
  diff.hidden = !lines.length;
  diff.replaceChildren(...lines.map(line => node('span', line || ' ',
    line[0] === '+' ? 'diff-add' : line[0] === '-' ? 'diff-delete' : undefined)));
}

export function refreshDraftComparison() {
  clearTimeout(refreshTimer);
  if (after.value === 'draft') refreshTimer = setTimeout(() => runCompare?.(), 450);
}

export function renderHistory(state, getDraft, report) {
  serial++;
  const switched = currentDoc !== state.id;
  currentDoc = state.id;
  const list = byId('history-list');
  list.replaceChildren();
  const revisions = state.revisions;
  const legacy = state.legacy_history || [];
  byId('history-jump').textContent = '개정 이력' + (revisions.length ? ' · ' + revisions.length : '');
  byId('history-count').textContent = '보관본 ' + revisions.length + '건'
    + (legacy.length ? ' · 기존 기록 ' + legacy.length + '건' : '');
  for (const version of legacy) {
    const row = node('li');
    const info = node('details');
    info.append(node('summary', '기존 기록 · 개정 ' + version.revision + ' · ' + version.date));
    for (const change of version.changes) info.append(node('p', change));
    row.append(info);
    list.append(row);
  }
  byId('compare-controls').hidden = !revisions.length;
  if (!revisions.length) {
    runCompare = undefined;
    byId('compare-meta').textContent = legacy.length
      ? '기존 기록은 왼쪽에서 열 수 있습니다. 본문 비교는 보관본을 만들면 사용할 수 있습니다.'
      : '개정본을 보관하면 이전 버전과 이후 버전을 비교할 수 있습니다.';
    byId('compare-lines').hidden = true;
    byId('compare-version').hidden = true;
    byId('compare-fields').replaceChildren();
    if (!legacy.length) list.append(node('li', '보관된 개정본이 없습니다.', 'muted'));
    return;
  }
  const ordered = [...revisions].reverse();
  const versions = ordered.map(item => [item.id, '개정 ' + item.meta.revision + ' · ' + item.meta.revised]);
  const beforeChoices = [...versions, ['draft', '현재 초안']];
  fill(before, beforeChoices, switched ? revisions[0].id : before.value || revisions[0].id);
  fill(after, [...versions, ['draft', '현재 초안']], switched ? 'draft' : after.value || 'draft');
  const later = id => ordered[ordered.findIndex(item => item.id === id) + 1]?.id || 'draft';
  for (const rev of revisions) {
    const item = node('li');
    item.append(node('strong', '개정 ' + rev.meta.revision + ' · ' + rev.meta.revised), node('span', rev.reason));
    const controls = node('div', undefined, 'history-utilities');
    const name = rev.meta.doc_number + '_개정' + rev.meta.revision;
    controls.append(link('HWPX', apiUrl('download', {doc: state.id, id: rev.id, kind: 'revision', name})),
      link('원고 ZIP', apiUrl('download', {doc: state.id, id: rev.id, kind: 'source', name})));
    const button = node('button', '이후 변경 보기', 'secondary');
    button.onclick = () => { before.value = rev.id; after.value = later(rev.id); runCompare(); };
    controls.append(button);
    item.append(controls);
    list.append(item);
  }
  const navigable = [...ordered.map(item => item.id), 'draft'];
  runCompare = async () => {
    const requestId = ++serial;
    const index = navigable.indexOf(after.value);
    previous.disabled = index <= 0;
    next.disabled = index >= navigable.length - 1;
    try {
      const pair = {before: before.value, after: after.value};
      const draft = getDraft();
      const [result, version] = await Promise.all([
        request('compare', {doc: state.id, ...pair, draft}),
        pair.after === 'draft' ? Promise.resolve(draft) : request('version', undefined, {doc: state.id, id: pair.after}),
      ]);
      if (requestId !== serial) return;
      paint(result);
      byId('compare-version').hidden = false;
      byId('version-text').textContent = version.markdown;
    } catch (error) {
      if (requestId === serial) report(error.message, true);
    }
  };
  function move(step) {
    const index = navigable.indexOf(after.value) + step;
    if (navigable[index] === undefined) return;
    after.value = navigable[index];
    before.value = navigable[Math.max(0, index - 1)];
    runCompare();
  }
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  before.onchange = after.onchange = runCompare;
  runCompare();
}
