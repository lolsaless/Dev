import {apiUrl, byId, link, node, readFile, request} from './api.js';
import {renderLibrary} from './library.js';
import {pickPhoto, replaceReference, uploadPhoto} from './photos.js';
import {focusRange, headings, insertionOffset, linkedImagesStillMatch, loadFields, paintTitle,
  position, renderHistory, selectTab, showPhotos, values} from './editor.js';

const edit = byId('editor');
const form = byId('meta-form');
const status = byId('status');
const metaNames = {title: '제목', doc_number: '문서번호', revision: '개정번호', revised: '개정일',
  issued: '제정일', team: '작성팀', author: '작성자', kind: '문서 유형',
  copy_type: '관리 구분', control_number: '관리번호'};
let library = {documents: [], catalog: [], engine: ''};
let state;
let assets = new Set();
let dirty = false;
let busy = false;
let statusTimer;
let renderTimer;

function message(text, error = false, temporary = true) {
  clearTimeout(statusTimer);
  status.textContent = text;
  status.hidden = !text;
  status.dataset.error = String(error);
  if (temporary && text) statusTimer = setTimeout(() => { status.hidden = true; }, error ? 10000 : 4800);
}

async function task(label, action) {
  if (busy) return;
  busy = true;
  edit.readOnly = true;
  const controls = Array.from(document.querySelectorAll(
    '.work-actions button, .library-actions button, #meta-form input, #meta-form select, dialog button'
  )).filter(control => !control.disabled);
  for (const control of controls) control.disabled = true;
  message(label, false, false);
  try {
    await action();
  } catch (error) {
    message(error.message, true);
  } finally {
    busy = false;
    edit.readOnly = false;
    for (const control of controls) control.disabled = false;
  }
}

function payload() {
  // Form controls are locked during requests. Read values directly from the named controls.
  return {doc: state.id, version: state.version, markdown: edit.value,
    meta: Object.fromEntries(Array.from(form.elements).map(field => [field.name, field.value]))};
}

function canSwitch() {
  return !dirty || window.confirm('현재 초안에 저장하지 않은 내용이 있습니다. 다른 문서를 열까요?');
}

function activate(next) {
  state = next;
  assets = new Set(next.assets);
  dirty = false;
  loadFields(next);
  byId('empty').hidden = true;
  byId('workspace').hidden = false;
  byId('generation').hidden = true;
  const notes = byId('import-notes');
  notes.replaceChildren(...state.warnings.map(warning => node('li', warning)));
  notes.hidden = state.warnings.length === 0;
  selectTab(false, state, assets);
  sync();
  renderHistory(state, compare);
  drawLibrary();
}

function update(next) {
  state = next;
  assets = new Set(next.assets);
  dirty = false;
  renderHistory(state, compare);
  sync();
}

function drawLibrary() {
  renderLibrary(library, state?.id, open, importOriginal);
}

async function refreshLibrary() {
  library = await request('library');
  drawLibrary();
}

function remember(next) {
  library.documents = [{id: next.id, name: next.meta.title || next.name, updated: next.updated},
    ...library.documents.filter(item => item.id !== next.id)];
  drawLibrary();
}

function sync() {
  paintTitle(dirty);
  headings();
  position();
  showPhotos(state, assets, reveal, replacePhoto);
  if (!byId('preview-panel').hidden) selectTab(true, state, assets);
}

function markDirty() {
  dirty = true;
  paintTitle(dirty);
  position();
  clearTimeout(renderTimer);
  renderTimer = setTimeout(sync, 130);
}

function open(id) {
  if (state?.id === id || !canSwitch()) return;
  task('초안을 불러오는 중입니다.', async () => {
    activate(await request('document', undefined, {doc: id}));
    message('');
  });
}

function importOriginal(id) {
  if (state?.id === id || !canSwitch()) return;
  task('Markdown과 원본 사진을 불러오는 중입니다.', async () => {
    const next = await request('import-catalog', {doc: id});
    activate(next);
    remember(next);
    message('문서를 불러왔습니다.');
  });
}

function reveal(start, end) {
  selectTab(false, state, assets);
  focusRange(start, end);
}

async function replacePhoto(entry) {
  if (busy) return;
  const file = await pickPhoto();
  if (!file || busy || !linkedImagesStillMatch(entry)) return;
  task('사진을 연결하는 중입니다.', async () => {
    const reference = await uploadPhoto(state.id, file);
    assets.add(reference);
    edit.setRangeText(replaceReference(entry, reference), entry.start, entry.end, 'end');
    markDirty();
    sync();
    message('사진을 연결했습니다. 초안을 저장하면 본문에 반영됩니다.');
  });
}

function insertPhotos(files) {
  if (!files.length || busy || !state) return;
  const at = insertionOffset(edit.value, edit.selectionStart);
  const caption = byId('caption').value.trim().replace(/\]/g, ')');
  task('사진을 가져오는 중입니다.', async () => {
    const paragraphs = [];
    for (const file of files) {
      const reference = await uploadPhoto(state.id, file);
      assets.add(reference);
      paragraphs.push('![' + (caption || '사진') + '](' + reference + ')' + (caption ? '\n\n' + caption : ''));
    }
    edit.setRangeText('\n\n' + paragraphs.join('\n\n') + '\n\n', at, at, 'end');
    selectTab(false, state, assets);
    markDirty();
    sync();
    byId('caption').value = '';
    message(paragraphs.length + '장 삽입했습니다.');
  });
}

function save() {
  task('초안을 저장하는 중입니다.', async () => {
    update(await request('save', payload()));
    remember(state);
    message('초안을 저장했습니다.');
  });
}

function exportDocument(record, reason = '') {
  if (!form.reportValidity()) return;
  task('HWPX를 생성하고 구조를 확인하는 중입니다.', async () => {
    const result = await request(record ? 'revision' : 'preview', {...payload(), reason});
    update(result.state);
    remember(state);
    if (record) byId('revision-dialog').close();
    const box = byId('generation');
    const counts = result.result;
    const title = state.meta.doc_number + '_개정' + state.meta.revision;
    const url = apiUrl('download', {doc: state.id, id: result.id, kind: record ? 'revision' : 'preview', name: title});
    box.replaceChildren(node('strong', record ? '개정본을 보관했습니다.' : '다운로드용 HWPX를 생성했습니다.'),
      node('p', '사진 ' + counts.pictures + '장 · 표 ' + counts.tables + '개 · 수식 ' + counts.equations
        + '개 · 첨자 ' + counts.scripts + '건'),
      link('HWPX 다운로드', url));
    if (counts.warnings.length) box.append(node('p', counts.warnings.join(' · '), 'missing'));
    box.hidden = false;
    message(record ? '개정본을 보관했습니다.' : 'HWPX를 생성했습니다.');
    if (!record) box.querySelector('a').click();
  });
}

function compare(id) {
  task('변경 내역을 확인하는 중입니다.', async () => {
    if (dirty) {
      update(await request('save', payload()));
      remember(state);
    }
    const result = await request('compare', undefined, {doc: state.id, id});
    byId('compare-meta').textContent = (result.meta.length ? '변경된 문서정보 · '
      + result.meta.map(key => metaNames[key] || key).join(', ') : '문서정보 변경 없음')
      + (result.truncated ? ' · 본문 변경 앞 2,000줄 표시' : '');
    const lines = result.lines.length ? result.lines : ['본문 변경 없음'];
    byId('compare-lines').replaceChildren(...lines.map(line => node('span', line || ' ',
      line[0] === '+' ? 'diff-add' : line[0] === '-' ? 'diff-delete' : undefined)));
    byId('compare-dialog').showModal();
    message('');
  });
}

byId('search').oninput = drawLibrary;
byId('import').onclick = () => {
  if (!busy && canSwitch()) byId('import-dialog').showModal();
};
byId('new').onclick = () => {
  if (!canSwitch()) return;
  task('새 문서를 준비하는 중입니다.', async () => {
    const next = await request('new', {});
    activate(next);
    remember(next);
    message('');
  });
};
byId('import-form').onsubmit = event => {
  event.preventDefault();
  const file = byId('source-file').files[0];
  const original = byId('paired-file').files[0];
  task('선택한 파일을 불러오는 중입니다.', async () => {
    if (file.size + (original?.size || 0) > 41_000_000) throw new Error('파일 합계가 41MB를 넘습니다.');
    const next = await request('import-file', {file: await readFile(file), original: original ? await readFile(original) : null});
    byId('import-dialog').close();
    event.target.reset();
    activate(next);
    remember(next);
    message('가져오기를 마쳤습니다.');
  });
};
document.querySelectorAll('[data-close]').forEach(button => {
  button.onclick = () => button.closest('dialog').close();
});
byId('save').onclick = save;
byId('export').onclick = () => exportDocument(false);
byId('revision').onclick = () => {
  if (form.reportValidity()) {
    byId('reason').value = '';
    byId('revision-dialog').showModal();
  }
};
byId('revision-form').onsubmit = event => {
  event.preventDefault();
  exportDocument(true, byId('reason').value);
};
edit.oninput = markDirty;
form.oninput = markDirty;
for (const event of ['keyup', 'click', 'select']) edit.addEventListener(event, position);
byId('edit-tab').onclick = () => selectTab(false, state, assets);
byId('preview-tab').onclick = () => selectTab(true, state, assets);
byId('headings').onchange = event => {
  if (event.target.value !== '') reveal(Number(event.target.value));
};
const picker = byId('insert-photo');
picker.onchange = () => { insertPhotos(Array.from(picker.files)); picker.value = ''; };
const drop = byId('dropzone');
drop.onkeydown = event => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); picker.click(); }
};
drop.ondragover = event => { event.preventDefault(); drop.classList.add('dragover'); };
drop.ondragleave = () => drop.classList.remove('dragover');
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove('dragover');
  insertPhotos(Array.from(event.dataTransfer.files));
};
window.addEventListener('beforeunload', event => {
  if (dirty) { event.preventDefault(); event.returnValue = ''; }
});
document.addEventListener('keydown', event => {
  if (state && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    save();
  }
});
refreshLibrary().catch(error => message(error.message, true));
