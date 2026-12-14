import {apiUrl, node, readFile, request} from './api.js';

const imagePattern = /!\[([^\]\n]*)\]\(\s*(?:<([^>\n]+)>|([^\)\n]+))\)|<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')[^>]*>/gi;

function decodeReference(value) {
  const normalized = value.trim().replaceAll('&amp;', '&').replaceAll('&quot;', '"');
  try { return decodeURIComponent(normalized); } catch { return normalized; }
}

export function imageRefs(text) {
  return Array.from(text.matchAll(imagePattern), match => {
    const path = match.slice(2, 6).find(value => value !== undefined);
    const original = match[0];
    return {ref: decodeReference(path), path, start: match.index, end: match.index + original.length,
      raw: original, alt: match[1] || original.match(/\balt=["']([^"']+)/i)?.[1] || ''};
  });
}

export function assetUrl(doc, ref) {
  return apiUrl('asset', {doc, ref});
}

export function buildPhotoList(container, text, doc, assets, reveal, replace) {
  const refs = imageRefs(text);
  const missing = refs.filter(({ref}) => !assets.has(ref)).length;
  container.replaceChildren();
  if (!refs.length) container.append(node('li', '삽입된 사진이 없습니다.', 'muted'));
  for (const entry of refs) {
    const item = node('li');
    const linked = assets.has(entry.ref);
    let thumbnail = node('span', linked ? '사진' : '누락', 'photo-placeholder');
    if (linked) {
      const picture = node('img');
      picture.loading = 'lazy';
      picture.alt = '';
      picture.src = assetUrl(doc, entry.ref);
      picture.addEventListener('error', () => picture.replaceWith(thumbnail));
      item.append(picture);
    } else {
      item.append(thumbnail);
    }
    const filename = entry.ref.split('/').at(-1);
    const label = node('button', entry.alt && entry.alt !== 'image' ? entry.alt : filename,
      linked ? 'photo-label' : 'photo-label missing');
    label.title = entry.ref;
    label.onclick = () => reveal(entry.start, entry.end);
    const action = node('button', linked ? '교체' : '연결', 'secondary photo-action');
    action.setAttribute('aria-label', action.textContent + ' ' + filename);
    action.onclick = () => replace(entry);
    item.append(label, action);
    container.append(item);
  }
  return {total: refs.length, missing};
}

export function pickPhoto() {
  const input = node('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/bmp,image/gif,image/webp';
  return new Promise(resolve => {
    input.onchange = () => resolve(input.files[0]);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function uploadPhoto(doc, file) {
  if (file.size > 15_000_000) throw new Error('사진 한 장은 15MB 이하여야 합니다.');
  const result = await request('asset', {doc, file: await readFile(file)});
  return result.reference;
}

export function replaceReference(entry, reference) {
  const index = entry.raw.lastIndexOf(entry.path);
  return entry.raw.slice(0, index) + reference + entry.raw.slice(index + entry.path.length);
}
