import {byId, node} from './api.js';

function entry(label, id, active, open) {
  const button = node('button', label, 'library-item');
  if (id === active) button.setAttribute('aria-current', 'true');
  button.onclick = open;
  return button;
}

export function renderLibrary(data, active, open, importOriginal) {
  const query = byId('search').value.trim().normalize('NFC').toLocaleLowerCase();
  const match = item => item.name.toLocaleLowerCase().includes(query);
  const container = byId('library-list');
  const remembered = new Map([...container.querySelectorAll('details')].map(el => [el.dataset.group, el.open]));
  container.replaceChildren();
  const workspace = node('section');
  workspace.append(node('h2', '내 작업 문서'));
  const documents = data.documents.filter(match);
  for (const item of documents) workspace.append(entry(item.name, item.id, active, () => open(item.id)));
  if (!documents.length) workspace.append(node('p', '표시할 작업 문서가 없습니다.', 'library-item'));
  container.append(workspace);

  const originals = new Map();
  const ordered = data.catalog.filter(match).sort((a, b) => a.name.localeCompare(b.name, 'ko', {numeric: true}));
  for (const item of ordered) {
    if (!originals.has(item.group)) originals.set(item.group, []);
    originals.get(item.group).push(item);
  }
  for (const group of [...originals.keys()].sort()) {
    const details = node('details');
    details.dataset.group = group;
    details.open = Boolean(query) || (remembered.get(group) ?? (!group || group.startsWith("작업 폴더")));
    details.append(node('summary', (!group ? '프로젝트 원본' : group.startsWith('작업 폴더') ? group : '보관 자료') + ' · ' + originals.get(group).length));
    for (const item of originals.get(group)) {
      details.append(entry(item.name, item.id, active, () => importOriginal(item.id)));
    }
    container.append(details);
  }
  const samples = byId('samples');
  samples.replaceChildren();
  for (const prefix of ['26_', '12_', '29_', '0_']) {
    const found = data.catalog.find(item => !item.group && item.name.startsWith(prefix));
    if (!found) continue;
    const button = node('button', found.name.replace(/^\d+_/, '').replace(/\(\d+\)$/, ''), 'secondary');
    button.onclick = () => importOriginal(found.id);
    samples.append(button);
  }
  byId('engine').textContent = data.engine ? 'kordoc ' + data.engine + ' · 로컬 실행' : 'kordoc 설치가 필요합니다';
}
