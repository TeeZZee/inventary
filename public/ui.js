const paths = {
  logo: '<path d="m12 2.7 8.5 4.8v9L12 21.3l-8.5-4.8v-9L12 2.7Z"/><path d="m3.8 7.7 8.2 4.6 8.2-4.6M12 12.3v8.5M7.8 5.2l8.8 4.9v3.5"/>',
  overview: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12M7.5 4.3l9 5.2"/>',
  clipboard: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V7a2 2 0 0 0-2-2h-2M8 12h8m-8 4h6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9"/><circle cx="9" cy="7" r="4"/><path d="M16 3.2a4 4 0 0 1 0 7.6"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.4 4.4"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.3 2.3 4.8-4.8"/>',
  repeat: '<path d="M4 7h15l-4-4m5 14H5l4 4M20 7l-5 5M4 17l5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/>',
  laptop: '<rect x="5" y="4" width="14" height="12" rx="1.5"/><path d="M3 19h18m-15 0h12"/>',
  microscope: '<path d="M6 19h13M5 22h15M9 3h4v8H9zM10 11v3m2-11V1m-1 18a7 7 0 0 0 3-13M5 15h8"/>',
  projector: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="15.8" cy="12" r="2.6"/><path d="M6 10h3m-3 4h3m-3 4v2m12-2v2"/>',
  camera: '<path d="M8 6l1.5-2h5L16 6h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4" rx=".5"/><path d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3"/>',
  plug: '<path d="M8 3v5m8-5v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3"/>',
  map: '<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m8 0v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  login: '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5m-2-4 4-4-4-4m4 4H3"/>',
  logout: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m2-4 4-4-4-4m4 4H8"/>',
  edit: '<path d="m13 6 5 5M4 20l4.8-.9L20 7.9 16.1 4 5 15.2 4 20z"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8m-9 4h4"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  shield: '<path d="m12 2 8 4v6c0 4-4 7.8-8 10-4-2.2-8-6-8-10V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>'
};

export const icon = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.box}</svg>`;

const escaped = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const e = value => String(value ?? '').replace(/[&<>"']/g, character => escaped[character]);
export const categories = {
  COMPUTER: ['Компьютерная техника', 'laptop', 'violet'],
  LAB: ['Лабораторное', 'microscope', 'mint'],
  MEDIA: ['Мультимедиа', 'projector', 'blue'],
  ACCESSORIES: ['Аксессуары', 'plug', 'amber']
};
export const roles = { USER: 'Студент', STAFF: 'Сотрудник', ADMIN: 'Администратор' };
export const statusText = {
  AVAILABLE: ['Доступно', 'green'], ISSUED: ['Выдано', 'purple'], MAINTENANCE: ['На обслуживании', 'amber'],
  ARCHIVED: ['В архиве', 'neutral'], REQUESTED: ['Ожидает выдачи', 'amber'], ACTIVE: ['Выдано', 'purple'],
  RETURNED: ['Возвращено', 'green'], CANCELLED: ['Отменено', 'neutral'], OVERDUE: ['Просрочено', 'red']
};

export function badge(status) {
  const [label, color] = statusText[status];
  return `<span class="badge ${color}"><span></span>${label}</span>`;
}

export function equipmentIcon(item, size = 19) {
  let [, glyph, color] = categories[item.category] || ['Оборудование', 'box', 'violet'];
  if (/камера/i.test(item.name)) [glyph, color] = ['camera', 'rose'];
  if (/Arduino|Raspberry/i.test(item.name)) [glyph, color] = ['chip', 'amber'];
  if (item.imageUrl) return `<span class="equipment-thumb ${color}"><img src="${e(item.imageUrl)}" alt="" loading="lazy"></span>`;
  return `<span class="equipment-thumb ${color}">${icon(glyph, size)}</span>`;
}

export const initials = name => name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
export const shortDate = value => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(value));
export const dateTime = value => new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
}).format(new Date(value));

export const today = () => new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Qyzylorda'
}).format(new Date());

export function selectOptions(labels, current, first) {
  return (first ? `<option value="">${e(first)}</option>` : '') + Object.entries(labels).map(([value, label]) =>
    `<option value="${e(value)}"${value === current ? ' selected' : ''}>${e(Array.isArray(label) ? label[0] : label)}</option>`
  ).join('');
}

export function empty(glyph, title, body) {
  return `<div class="empty"><span class="empty-icon">${icon(glyph, 24)}</span><strong>${e(title)}</strong><p>${e(body)}</p></div>`;
}

export function pagination(data) {
  const pages = Math.ceil(data.total / data.limit);
  if (pages < 2) return '';
  return `<div class="pagination">
    <span>Страница ${data.page} из ${pages}</span>
    <button class="icon-button" data-page="${data.page - 1}" aria-label="Предыдущая страница" ${data.page <= 1 ? 'disabled' : ''}>${icon('left', 17)}</button>
    <button class="icon-button" data-page="${data.page + 1}" aria-label="Следующая страница" ${data.page >= pages ? 'disabled' : ''}>${icon('right', 17)}</button>
  </div>`;
}

export const searchField = (label, value = '') => `<label class="search-input">${icon('search', 17)}
  <input name="q" type="search" aria-label="${e(label)}" placeholder="${e(label)}" value="${e(value)}">
</label>`;
