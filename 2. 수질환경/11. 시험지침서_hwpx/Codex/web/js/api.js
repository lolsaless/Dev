export const byId = id => document.getElementById(id);

export function apiUrl(route, query = {}) {
  return '/api/' + route + (Object.keys(query).length ? '?' + new URLSearchParams(query) : '');
}

export async function request(route, data, query = {}) {
  const options = data === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data),
  };
  const response = await fetch(apiUrl(route, query), options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '요청을 처리할 수 없습니다.');
  return result;
}

export function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.onload = () => resolve({name: file.name, data: reader.result.split(',')[1]});
    reader.readAsDataURL(file);
  });
}

export function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function link(text, href) {
  const anchor = node('a', text);
  anchor.href = href;
  return anchor;
}
