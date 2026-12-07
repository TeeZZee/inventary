import { icon, e, categories, roles, selectOptions, equipmentIcon, badge, empty, searchField } from './ui.js';
import * as views from './views.js';

const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const sessionKey = 'inventary.session';
const state = {
  user: null, token: localStorage.getItem(sessionKey), demo: false, downloads: false, overdue: 0,
  recent: [], renderId: 0, item: null, userList: [], returnTo: ''
};
let toastTimer;
let searchTimer;
let pendingAction;

function session(data) {
  state.token = data?.token || null;
  state.user = data?.user || null;
  if (data) localStorage.setItem(sessionKey, data.token);
  else {
    localStorage.removeItem(sessionKey);
    state.overdue = 0;
    state.recent = [];
  }
}

async function api(path, options = {}) {
  const { method = 'GET', body, handleUnauthorized = true } = options;
  const headers = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`/api${path}`, {
    method, headers, body: body && !(body instanceof FormData) ? JSON.stringify(body) : body
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (response.ok) return data;
  if (response.status === 401 && handleUnauthorized) {
    state.returnTo = location.pathname + location.search;
    session(null);
    closeDialog();
    navigate('/login', true);
  }
  const error = new Error(data.error || 'Запрос не выполнен.');
  error.status = response.status;
  throw error;
}

function notify(message, error = false) {
  clearTimeout(toastTimer);
  toast.classList.toggle('error', error);
  toast.innerHTML = `${icon(error ? 'alert' : 'checkCircle', 19)}<span>${e(message)}</span>
    <button class="icon-button icon-quiet" data-action="dismiss" aria-label="Закрыть уведомление">${icon('close', 15)}</button>`;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4800);
}

function sectionName() {
  return location.pathname.split('/')[1] || 'overview';
}

function chrome(section) {
  document.querySelector('#sidebar').innerHTML = views.sidebar(section, state.user, state.demo);
  document.querySelector('#topbar').innerHTML = views.topbar(section, state.user, state.overdue);
}

function setMenu(open) {
  document.querySelector('.shell').classList.toggle('nav-open', open);
  document.querySelector('.backdrop').hidden = !open;
  document.querySelector('.mobile-menu')?.setAttribute('aria-expanded', String(open));
}

function closeDialog() {
  if (dialog.open) dialog.close();
}

function navigate(url, replace = false) {
  closeDialog();
  setMenu(false);
  if (url !== location.pathname + location.search) {
    history[replace ? 'replaceState' : 'pushState']({}, '', url);
    window.scrollTo(0, 0);
  }
  render();
}

function drawDonut(data) {
  const chart = document.querySelector('#donut');
  if (!chart || !data.total) return;
  const parts = [[data.available, '#7757ec'], [data.issued, '#a896f5'], [data.maintenance, '#f3b65f']]
    .filter(([count]) => count);
  let start = 0;
  const stops = parts.flatMap(([count, color]) => {
    const end = start + count * 360 / data.total;
    const gap = parts.length > 1 ? Math.min(2.4, (end - start) / 3) : 0;
    const segment = [`${color} ${start}deg ${end - gap}deg`];
    if (gap) segment.push(`white ${end - gap}deg ${end}deg`);
    start = end;
    return segment;
  });
  chart.style.backgroundImage = `conic-gradient(from 1deg, ${stops.join(', ')})`;
}

async function render() {
  const renderId = ++state.renderId;
  const section = sectionName();
  const id = location.pathname.split('/')[2];
  const filters = new URLSearchParams(location.search);
  const paging = new URLSearchParams(filters);
  paging.set('limit', section === 'catalog' ? '12' : '15');
  const user = state.user;
  document.title = `${views.titleFor(section, user)} — Инвентарь`;
  chrome(section);
  main.setAttribute('aria-busy', 'true');
  try {
    let html;
    let summary;
    if (section === 'overview') {
      summary = await api('/overview');
      html = views.overview(summary, user);
    } else if (section === 'catalog' && id) {
      const item = await api(`/equipment/${encodeURIComponent(id)}`);
      if (renderId !== state.renderId) return;
      state.item = item;
      html = views.equipmentDetail(item, user);
    } else if (section === 'catalog') {
      html = views.catalog(await api(`/equipment?${paging}`), filters, user?.role === 'ADMIN');
    } else if (section === 'loans' && user) {
      html = views.loans(await api(`/loans?${paging}`), filters, user);
    } else if (section === 'users' && user && user.role !== 'USER') {
      const result = await api(`/users?${paging}`);
      if (renderId !== state.renderId) return;
      state.userList = result.items;
      html = views.users(result, filters, user.role === 'ADMIN');
    } else if (section === 'docs') {
      html = views.docs(state.downloads);
    } else if (['login', 'register'].includes(section)) {
      html = views.loginPage(section === 'register', state.demo);
    } else if (['loans', 'users'].includes(section) && !user) {
      state.returnTo = location.pathname + location.search;
      navigate('/login', true);
      return;
    } else {
      html = `<div class="panel">${empty('shield', 'Раздел недоступен', 'Проверьте адрес или войдите с другой ролью.')}</div>`;
    }
    if (renderId !== state.renderId) return;
    if (summary) {
      state.overdue = summary.overdue;
      state.recent = summary.recent;
      document.querySelector('#topbar').innerHTML = views.topbar(section, user, state.overdue);
    }
    main.innerHTML = html;
    if (summary) drawDonut(summary);
  } catch (error) {
    if (renderId !== state.renderId) return;
    main.innerHTML = `<div class="panel">${empty('alert', 'Не удалось открыть раздел', error.message)}
      <div class="empty-actions"><button class="button secondary" data-action="retry">Повторить</button></div></div>`;
  } finally {
    if (renderId === state.renderId) main.removeAttribute('aria-busy');
  }
}

function modal(title, content, options = {}) {
  dialog.classList.toggle('wide', Boolean(options.wide));
  dialog.innerHTML = `<div class="dialog-inner">
    <div class="dialog-heading"><h2 id="dialog-title">${e(title)}</h2>
    <button class="icon-button icon-quiet" data-action="close-dialog" aria-label="Закрыть">${icon('close', 21)}</button></div>
    ${content}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[autofocus]')?.focus();
}

const formError = '<p class="form-error" role="alert" hidden></p>';
const cancel = '<button type="button" class="button secondary" data-action="close-dialog">Отмена</button>';
const modalActions = (label, danger = false) => `${formError}<div class="modal-actions">${cancel}
  <button type="submit" class="button ${danger ? 'danger' : 'primary'}">${label}</button></div>`;

function askAuth(action) {
  pendingAction = action;
  modal('Вход в систему', `<form class="form-stack" data-form="login">${views.authFields(false)}
    ${modalActions('Войти')}</form>
    <div class="dialog-footer"><a href="/register" data-link>Зарегистрироваться</a>
    ${state.demo ? '<button class="button secondary small" data-action="demo-select">Демо-вход</button>' : ''}</div>`);
}

function demoSelect() {
  modal('Демонстрационный вход', `<p class="muted dialog-copy">Выберите роль для проверки возможностей системы.</p>
    <div class="demo-roles">${Object.entries(roles).reverse().map(([role, label], index) =>
      `<button class="demo-role" data-action="demo-login" data-role="${role}">
        <span class="stat-icon ${['violet', 'blue', 'mint'][index]}">${icon(['shield', 'clipboard', 'users'][index], 20)}</span>
        <span><strong>${label}</strong><small>${['Каталог, выдача и управление', 'Выдача и возврат оборудования', 'Каталог и собственные заявки'][index]}</small></span>
        ${icon('right', 17)}
      </button>`).join('')}</div>`);
}

async function signedIn(data) {
  const callback = pendingAction;
  const target = state.returnTo;
  pendingAction = undefined;
  state.returnTo = '';
  session(data);
  closeDialog();
  if (['login', 'register'].includes(sectionName())) {
    if (target.startsWith('/users') && data.user.role === 'USER') navigate('/');
    else navigate(target || '/');
  } else await render();
  notify(`Вы вошли как ${data.user.name}.`);
  if (callback) await callback();
}

function profile() {
  if (!state.user) {
    askAuth();
    return;
  }
  modal('Ваш профиль', `<div class="account-card"><span class="avatar">${icon('users', 20)}</span>
    <div><strong>${e(state.user.name)}</strong><p>${e(state.user.email)}</p><small>${roles[state.user.role]}</small></div></div>
    <div class="modal-actions">${state.demo ? '<button class="button secondary" data-action="switch-demo">Сменить роль</button>' : ''}
    <button class="button primary" data-action="logout">${icon('logout', 17)}Выйти</button></div>`);
}

function toLocalInput(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function picker(name, label, rows, current = '') {
  const people = name === 'borrowerId';
  return `<div class="picker">
    <label class="picker-search">${people ? 'Поиск получателя' : 'Поиск оборудования'}
      <input type="search" data-picker="${name}" placeholder="${people ? 'Имя или группа' : 'Название или номер'}" autocomplete="off"></label>
    <label>${label}<select name="${name}" required>${pickerOptions(name, rows, current)}</select></label>
  </div>`;
}

function pickerOptions(name, rows, current) {
  const labels = Object.fromEntries(rows.map(item => [
    item.id, name === 'borrowerId' ? [item.name, item.group].filter(Boolean).join(' · ') : `${item.name} · ${item.code}`
  ]));
  return selectOptions(labels, current, rows.length ? 'Выберите из списка' : 'Совпадений нет');
}

async function newLoan(id) {
  if (!state.user) return askAuth(() => newLoan(id));
  const operator = state.user.role !== 'USER';
  const [items, people] = await Promise.all([
    id ? api(`/equipment/${id}`).then(item => ({ items: [item] })) : api('/equipment?status=AVAILABLE&limit=30'),
    operator ? api('/users?limit=30') : null
  ]);
  if (id && items.items[0].status !== 'AVAILABLE') throw new Error('Оборудование уже недоступно.');
  const equipmentInput = id
    ? `<input type="hidden" name="equipmentId" value="${e(id)}">
       <div class="loan-summary">${equipmentIcon(items.items[0])}<span><strong>${e(items.items[0].name)}</strong><small>${e(items.items[0].code)}</small></span></div>`
    : picker('equipmentId', 'Оборудование', items.items);
  const now = new Date();
  const due = new Date(now.getTime() + 7 * 86400000);
  modal(operator ? 'Оформить выдачу' : 'Подать заявку', `<form class="form-stack" data-form="new-loan">
    ${equipmentInput}
    ${operator ? picker('borrowerId', 'Получатель', people.items) : ''}
    <label>Срок возврата<input name="dueAt" type="datetime-local" required min="${toLocalInput(now)}" value="${toLocalInput(due)}"></label>
    <label>Цель использования <span class="optional">(необязательно)</span><textarea name="purpose" maxlength="500" rows="2"></textarea></label>
    ${modalActions(operator ? 'Выдать оборудование' : 'Подать заявку')}
  </form>`);
}

async function openLoan(id) {
  const row = state.user ? await api(`/loans/${id}`) : state.recent.find(item => item.id === id);
  if (!row) return askAuth(() => openLoan(id));
  modal('Операция с оборудованием', views.loanDetail(row, state.user));
}

function returnLoan(id) {
  modal('Оформить возврат', `<form class="form-stack" data-form="return-loan" data-id="${e(id)}">
    <label>Состояние после возврата<select name="condition">
      <option value="AVAILABLE">Исправно — доступно для выдачи</option><option value="MAINTENANCE">Требуется обслуживание</option>
    </select></label>
    <label>Примечание <span class="optional">(необязательно)</span><textarea name="note" maxlength="500" rows="3"></textarea></label>
    ${modalActions('Подтвердить возврат')}</form>`);
}

async function editItem(id) {
  const item = id ? await api(`/equipment/${id}`) : {};
  modal(id ? 'Редактировать оборудование' : 'Добавить оборудование', `<form class="form-stack" data-form="item-edit" data-id="${e(id)}">
    <label>Название<input name="name" value="${e(item.name)}" maxlength="120" required autofocus></label>
    <div class="form-row"><label>Инвентарный номер<input name="code" value="${e(item.code)}" maxlength="32" required></label>
      <label>Категория<select name="category" required>${selectOptions(categories, item.category, 'Выберите категорию')}</select></label></div>
    <div class="form-row"><label>Место хранения<input name="location" value="${e(item.location)}" maxlength="100" required></label>
    ${item.status === 'ISSUED' ? '' : `<label>Статус<select name="status">${selectOptions({ AVAILABLE: 'Доступно', MAINTENANCE: 'На обслуживании' }, item.status)}</select></label>`}</div>
    <label>Описание<textarea name="description" maxlength="2000" rows="3">${e(item.description)}</textarea></label>
    <label>Изображение <span class="optional">(PNG, JPEG, WebP до 2 МБ)</span><input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>
    ${modalActions('Сохранить')}</form>`, { wide: true });
}

function confirmAction(title, text, form, label, id) {
  modal(title, `<p class="dialog-copy muted">${text}</p>
    <form data-form="${form}" data-id="${e(id)}">${modalActions(label, true)}</form>`);
}

function searchModal() {
  modal('Поиск оборудования', `<form data-form="search" class="form-stack">
    ${searchField('Название, номер или место хранения')}
    <div id="search-results"><p class="muted dialog-copy">Введите название или инвентарный номер.</p></div>
    <div class="modal-actions"><button class="button primary" type="submit">Открыть результаты</button></div>
  </form>`);
  dialog.querySelector('input').focus();
}

async function notifications() {
  if (!state.user && !state.demo) return askAuth(notifications);
  const records = state.user
    ? (await api('/loans?status=OVERDUE&limit=5')).items
    : (await api('/overview')).recent.filter(loan => loan.overdue);
  modal('Уведомления', records.length
    ? `<div class="search-results">${records.map(row => `<button class="search-result" data-action="loan-detail" data-id="${row.id}">
      ${equipmentIcon(row.equipment)}<span><strong>${e(row.equipment.name)}</strong><small>${e(row.borrower.name)}</small></span>
      ${badge('OVERDUE')}</button>`).join('')}</div>
      <div class="modal-actions"><a href="/loans?status=OVERDUE" class="button secondary" data-link>Все просроченные выдачи</a></div>`
    : empty('bell', 'Нет просроченных выдач', 'Здесь появятся записи, если истечёт срок возврата.'));
}
async function logout() {
  await api('/auth/logout', { method: 'POST' });
  session(null);
  pendingAction = undefined;
  state.returnTo = '';
  navigate(state.demo ? '/' : '/login');
  notify('Сеанс завершён.');
}

async function health() {
  const response = await fetch('/api/health');
  const data = await response.json();
  const output = document.querySelector('#health-output');
  if (!output) return;
  output.hidden = false;
  output.textContent = `HTTP ${response.status}\n${JSON.stringify(data, null, 2)}`;
}

const actions = {
  'open-menu': () => setMenu(true),
  'close-menu': () => setMenu(false),
  'close-dialog': () => { pendingAction = undefined; closeDialog(); },
  'dismiss': () => { toast.hidden = true; },
  retry: render,
  profile,
  search: searchModal,
  notifications,
  health,
  'demo-select': demoSelect,
  'switch-demo': demoSelect,
  'demo-login': async ({ role }) => {
    const data = await api('/auth/demo', { method: 'POST', body: { role }, handleUnauthorized: false });
    if (state.token) {
      try {
        await api('/auth/logout', { method: 'POST', handleUnauthorized: false });
      } catch (error) {
        if (error.status !== 401) throw error;
      }
    }
    await signedIn(data);
  },
  logout,
  'new-loan': ({ id }) => newLoan(id),
  'loan-detail': ({ id }) => openLoan(id),
  'return-loan': ({ id }) => returnLoan(id),
  'cancel-loan': ({ id }) => confirmAction('Отменить заявку?', 'Запись останется в журнале со статусом «Отменено».', 'cancel-loan', 'Отменить заявку', id),
  'item-edit': ({ id }) => editItem(id),
  archive: ({ id }) => confirmAction('Перенести оборудование в архив?', 'Устройство исчезнет из открытого каталога. История выдач сохранится.', 'archive', 'Перенести в архив', id),
  role: ({ id, role }) => {
    const user = state.userList.find(entry => entry.id === id);
    modal('Изменить роль', `<form class="form-stack" data-form="role" data-id="${e(id)}">
      <label>${e(user?.name)}<select name="role">${selectOptions(roles, role)}</select></label>
      ${modalActions('Сохранить роль')}</form>`);
  }
};

const post = (path, body) => api(path, { method: 'POST', body });
const operation = async (form, task, message) => {
  await task();
  closeDialog();
  await render();
  notify(message);
};

const submits = {
  async login(form, data) {
    await signedIn(await api('/auth/login', { method: 'POST', body: data, handleUnauthorized: false }));
  },
  async register(form, data) {
    await signedIn(await api('/auth/register', { method: 'POST', body: data, handleUnauthorized: false }));
  },
  search(form, data) {
    const params = new URLSearchParams();
    if (data.q.trim()) params.set('q', data.q.trim());
    navigate(`/catalog${params.size ? `?${params}` : ''}`);
  },
  async 'new-loan'(form, data) {
    data.dueAt = new Date(data.dueAt).toISOString();
    await operation(form, () => post('/loans', data),
      state.user.role === 'USER' ? 'Заявка отправлена.' : 'Выдача оформлена.');
  },
  'approve-loan': form => operation(form, () => post(`/loans/${form.dataset.id}/approve`), 'Выдача подтверждена.'),
  'return-loan': (form, data) => operation(form, () => post(`/loans/${form.dataset.id}/return`, data), 'Возврат оформлен.'),
  'cancel-loan': form => operation(form, () => post(`/loans/${form.dataset.id}/cancel`), 'Заявка отменена.'),
  async 'item-edit'(form, data) {
    const image = data.image;
    const id = form.dataset.id;
    delete data.image;
    if (image?.size > 2 * 1024 * 1024) throw new Error('Изображение должно быть не больше 2 МБ.');
    const item = await api(id ? `/equipment/${id}` : '/equipment', { method: id ? 'PATCH' : 'POST', body: data });
    form.dataset.id = item.id;
    if (image?.size) {
      const body = new FormData();
      body.append('image', image);
      try {
        await api(`/equipment/${item.id}/image`, { method: 'PUT', body });
      } catch (error) {
        throw new Error(`Карточка сохранена. Изображение не загружено. ${error.message}`);
      }
    }
    navigate(`/catalog/${item.id}`);
    notify('Карточка оборудования сохранена.');
  },
  async archive(form) {
    await api(`/equipment/${form.dataset.id}`, { method: 'DELETE' });
    navigate('/catalog');
    notify('Оборудование перенесено в архив.');
  },
  role: (form, data) => operation(form,
    () => api(`/users/${form.dataset.id}/role`, { method: 'PATCH', body: data }), 'Роль сохранена.')
};

function applyFilters(form) {
  const params = new URLSearchParams();
  for (const [name, value] of new FormData(form)) {
    if (value.trim()) params.set(name, value.trim());
  }
  navigate(`${location.pathname}${params.size ? `?${params}` : ''}`);
}

document.addEventListener('click', async event => {
  const link = event.target.closest('a[data-link]');
  if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    pendingAction = undefined;
    navigate(link.getAttribute('href'));
    return;
  }
  const page = event.target.closest('button[data-page]');
  if (page) {
    const params = new URLSearchParams(location.search);
    params.set('page', page.dataset.page);
    navigate(`${location.pathname}?${params}`);
    return;
  }
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  event.preventDefault();
  button.disabled = true;
  try {
    await actions[button.dataset.action]?.(button.dataset);
  } catch (error) {
    if (error.status !== 401) notify(error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id === 'filters') {
    event.preventDefault();
    applyFilters(form);
    return;
  }
  const submit = submits[form.dataset.form];
  if (!submit) return;
  event.preventDefault();
  if (form.classList.contains('is-busy')) return;
  form.classList.add('is-busy');
  const button = event.submitter;
  const errorField = form.querySelector('.form-error');
  if (button) button.disabled = true;
  if (errorField) errorField.hidden = true;
  try {
    await submit(form, Object.fromEntries(new FormData(form)));
  } catch (error) {
    if (errorField) {
      errorField.hidden = false;
      errorField.textContent = error.message;
    } else notify(error.message, true);
  } finally {
    form.classList.remove('is-busy');
    if (button) button.disabled = false;
  }
});

document.addEventListener('change', event => {
  const control = event.target;
  if (control.matches('#filters select')) applyFilters(control.form);
});

dialog.addEventListener('input', event => {
  const control = event.target;
  if (!control.matches('[data-picker], [data-form="search"] input')) return;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    const query = control.value.trim();
    const name = control.dataset.picker;
    try {
      const endpoint = name === 'borrowerId' ? '/users' : '/equipment';
      const status = name === 'equipmentId' ? '&status=AVAILABLE' : '';
      const result = await api(`${endpoint}?q=${encodeURIComponent(query)}&limit=${name ? 30 : 5}${status}`);
      if (!control.isConnected || !dialog.open || query !== control.value.trim()) return;
      if (name) {
        const select = control.form.elements[name];
        select.innerHTML = pickerOptions(name, result.items, select.value);
      } else {
        const output = dialog.querySelector('#search-results');
        output.innerHTML = !query ? '<p class="muted dialog-copy">Введите название или инвентарный номер.</p>'
          : result.items.length ? result.items.map(item => `<a class="search-result" href="/catalog/${item.id}" data-link>
            ${equipmentIcon(item)}<span><strong>${e(item.name)}</strong><small>${e(item.code)}</small></span>${icon('right', 17)}</a>`).join('')
          : '<p class="muted dialog-copy">Совпадений нет.</p>';
      }
    } catch (error) {
      if (error.status !== 401) notify(error.message, true);
    }
  }, 230);
});

dialog.addEventListener('cancel', () => { pendingAction = undefined; });
window.addEventListener('popstate', () => {
  pendingAction = undefined;
  closeDialog();
  setMenu(false);
  render();
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    searchModal();
  }
});

async function start() {
  const [settings, user] = await Promise.allSettled([
    api('/settings', { handleUnauthorized: false }),
    state.token ? api('/auth/me', { handleUnauthorized: false }) : Promise.resolve(null)
  ]);
  state.demo = Boolean(settings.value?.demo);
  state.downloads = Boolean(settings.value?.downloads);
  if (user.status === 'rejected' && user.reason.status === 401) {
    session(null);
    state.returnTo = location.pathname + location.search;
    navigate('/login', true);
    return;
  }
  state.user = user.value;
  await render();
}

start();
