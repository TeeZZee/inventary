import {
  icon, e, roles, categories, statusText, badge, equipmentIcon, initials, today,
  shortDate, dateTime, searchField, selectOptions, empty, pagination
} from './ui.js';

export const navigation = {
  overview: ['Обзор', 'overview', '/'],
  catalog: ['Каталог оборудования', 'box', '/catalog'],
  loans: ['Журнал выдачи', 'clipboard', '/loans'],
  users: ['Пользователи', 'users', '/users'],
  docs: ['Документация API', 'code', '/docs']
};

export function titleFor(section, user) {
  if (section === 'loans' && user?.role === 'USER') return 'Мои заявки';
  return navigation[section]?.[0] || (section === 'register' ? 'Регистрация' : 'Вход');
}

export function sidebar(section, user, demo) {
  const item = name => {
    const [, glyph, url] = navigation[name];
    return `<a href="${url}" data-link class="nav-link ${section === name ? 'active' : ''}"
      ${section === name ? 'aria-current="page"' : ''}>${icon(glyph, 19)}<span>${titleFor(name, user)}</span></a>`;
  };
  return `<a class="brand" href="/" data-link>
    <span class="brand-icon">${icon('logo', 26)}</span>
    <span><strong>Инвентарь</strong><small>Учебное оборудование</small></span>
  </a>
  <nav class="side-nav">
    <p>Рабочее пространство</p>
    ${item('overview')}${item('catalog')}${item('loans')}
    <p>Управление</p>
    ${user?.role === 'USER' ? '' : item('users')}${item('docs')}
  </nav>
  <div class="sidebar-bottom">
    ${demo ? '<div class="demo-note"><span></span>Демонстрационный режим</div>' : ''}
    <button class="profile" data-action="profile">
      <span class="avatar">${user ? e(initials(user.name)) : icon('users', 17)}</span>
      <span class="profile-text"><strong>${e(user?.name || 'Гость')}</strong><small>${user ? roles[user.role] : 'Войти в систему'}</small></span>
      ${icon('down', 15)}
    </button>
  </div>`;
}

export function topbar(section, user, overdue) {
  return `<div class="breadcrumbs">
    <button class="icon-button mobile-menu" data-action="open-menu" aria-label="Открыть меню" aria-controls="sidebar">${icon('menu')}</button>
    <span class="crumb-root">Рабочее пространство</span>${icon('right', 13)}<strong>${titleFor(section, user)}</strong>
  </div>
  <div class="top-actions">
    <button class="top-search" data-action="search" aria-label="Поиск оборудования">${icon('search', 18)}<span>Поиск оборудования</span><kbd>Ctrl K</kbd></button>
    <button class="icon-button bell" data-action="notifications" aria-label="Уведомления${overdue ? `, просроченных выдач: ${overdue}` : ''}">${icon('bell', 19)}${overdue ? '<span></span>' : ''}</button>
  </div>`;
}

export const pageHeading = (title, body, action = '') => `<div class="page-heading">
  <div><h1>${title}</h1>${body ? `<p>${body}</p>` : ''}</div>${action}
</div>`;

const rowStatus = loan => loan.overdue ? 'OVERDUE' : loan.status;

function loanRows(rows, overview) {
  if (!rows.length) return empty('clipboard', 'Операций пока нет', 'Заявки, выдачи и возвраты появятся здесь.');
  return `<div class="table-scroll">
    <table class="loan-table ${overview ? 'compact' : ''}">
      <thead><tr><th scope="col">Оборудование</th><th scope="col">Получатель</th>
        ${overview ? '' : '<th scope="col">Обновлено</th>'}
        <th scope="col">Срок возврата</th><th scope="col">Статус</th>${overview ? '' : '<th scope="col"><span class="sr-only">Действие</span></th>'}</tr></thead>
      <tbody>${rows.map(row => `<tr>
        <td><button class="item-cell" data-action="loan-detail" data-id="${row.id}">
          ${equipmentIcon(row.equipment)}<span><strong>${e(row.equipment.name)}</strong><small>${e(row.equipment.code)}</small></span>
        </button></td>
        <td><span class="borrower"><strong>${e(row.borrower.name)}</strong>${row.borrower.group ? `<small>${e(row.borrower.group)}</small>` : ''}</span></td>
        ${overview ? '' : `<td class="muted">${dateTime(row.updatedAt)}</td>`}
        <td class="due">${shortDate(row.dueAt)}</td><td>${badge(rowStatus(row))}</td>
        ${overview ? '' : `<td><button class="icon-button icon-quiet" data-action="loan-detail" data-id="${row.id}" aria-label="Открыть запись">${icon('right', 17)}</button></td>`}
      </tr>`).join('')}</tbody>
    </table>
  </div>`;
}

export function overview(data, user) {
  const stats = [
    ['Всего оборудования', data.total, 'box', 'violet', '/catalog'],
    ['Доступно', data.available, 'checkCircle', 'mint', '/catalog?status=AVAILABLE'],
    ['На руках', data.issued, 'repeat', 'blue', '/catalog?status=ISSUED'],
    ['Просрочено', data.overdue, 'clock', 'rose', '/loans?status=OVERDUE']
  ];
  const scale = [
    ['Доступно', data.available, 'available'],
    ['На руках', data.issued, 'issued'],
    ['На обслуживании', data.maintenance, 'maintenance']
  ];
  return `${pageHeading('Обзор', '', `<div class="today">${icon('calendar', 16)}${today()}</div>`)}
    <section class="hero" aria-labelledby="hero-heading">
      <div class="hero-art"></div>
      <div class="hero-content">
        <h2 id="hero-heading">Учебное оборудование<br>под контролем</h2>
        <p>Управляйте выдачей и возвратом, проверяйте наличие оборудования и сроки в одном месте.</p>
        <div class="hero-actions">
          <button class="button primary" data-action="new-loan">${icon('plus', 18)}${user?.role === 'USER' ? 'Подать заявку' : 'Оформить выдачу'}</button>
          <a href="/catalog" data-link class="button ghost">Открыть каталог ${icon('arrow', 16)}</a>
        </div>
      </div>
    </section>
    <section class="stats" aria-label="Показатели оборудования">${stats.map(([label, count, glyph, color, url]) => `
      <a class="stat panel" href="${url}" data-link>
        <span class="stat-icon ${color}">${icon(glyph, 21)}</span>
        <span class="stat-content"><span>${label}</span><strong>${count}</strong></span>
        <span class="stat-go">${icon('right', 16)}</span>
      </a>`).join('')}
    </section>
    <div class="dashboard-grid">
      <section class="panel activity">
        <div class="panel-heading"><div><h2>Последние операции</h2><p>Выдачи и возвраты оборудования</p></div>
          <a class="subtle-link" href="/loans" data-link>Весь журнал ${icon('arrow', 16)}</a>
        </div>
        ${loanRows(data.recent, true)}
      </section>
      <section class="panel inventory">
        <div class="panel-heading"><div><h2>Статус оборудования</h2><p>Текущее распределение</p></div></div>
        <div class="chart-wrap"><div class="donut" id="donut" aria-hidden="true">
          <div><strong>${data.total}</strong><small>Всего единиц</small></div>
        </div></div>
        <div class="chart-legend">${scale.map(([name, count, color]) =>
          `<div><span class="legend-dot ${color}"></span><span>${name}</span><strong>${count}</strong></div>`).join('')}</div>
      </section>
    </div>`;
}

export function catalog(data, filters, admin) {
  const statuses = Object.fromEntries(Object.entries(statusText).filter(([status]) =>
    ['AVAILABLE', 'ISSUED', 'MAINTENANCE', ...(admin ? ['ARCHIVED'] : [])].includes(status)));
  return `${pageHeading('Каталог оборудования', 'Поиск и учёт техники по инвентарным номерам.',
    admin ? `<button class="button primary" data-action="item-edit">${icon('plus', 18)}Добавить оборудование</button>` : '')}
    <form class="panel toolbar" id="filters">
      ${searchField('Название или инвентарный номер', filters.get('q'))}
      <select name="category" aria-label="Категория">${selectOptions(categories, filters.get('category'), 'Все категории')}</select>
      <select name="status" aria-label="Статус">${selectOptions(statuses, filters.get('status'), 'Все статусы')}</select>
      <button class="button secondary" type="submit">Найти</button>
    </form>
    <p class="result-count">Найдено: ${data.total}</p>
    ${data.items.length ? `<div class="catalog-grid">${data.items.map(item => `
      <article class="panel catalog-card">
        <a class="catalog-picture ${categories[item.category][2]}" href="/catalog/${item.id}" data-link aria-label="${e(item.name)}">
          ${item.imageUrl && item.status !== 'ARCHIVED' ? `<img src="${e(item.imageUrl)}" alt="" loading="lazy">` : icon(categories[item.category][1], 54)}
        </a>
        <div class="catalog-body">
          <div class="catalog-meta"><span class="item-code">${e(item.code)}</span>${badge(item.status)}</div>
          <h2><a href="/catalog/${item.id}" data-link>${e(item.name)}</a></h2>
          <p>${icon('map', 15)}${e(item.location)}</p>
        </div>
      </article>`).join('')}</div>` : `<div class="panel">${empty('search', 'Оборудование не найдено', 'Измените запрос или сбросьте фильтры.')}</div>`}
    ${pagination(data)}`;
}

export function equipmentDetail(item, user) {
  const [category, glyph, color] = categories[item.category];
  return `<a class="back-link" href="/catalog" data-link>${icon('left', 17)} Каталог оборудования</a>
    ${pageHeading(e(item.name), e(item.code))}
    <article class="panel item-detail">
      <div class="catalog-picture ${color}">${item.imageUrl && item.status !== 'ARCHIVED'
        ? `<img src="${e(item.imageUrl)}" alt="">` : icon(glyph, 88)}</div>
      <div class="item-detail-body">
        ${badge(item.status)}
        <h2>Об оборудовании</h2><p class="multiline">${e(item.description || 'Описание пока не добавлено.')}</p>
        <dl><div><dt>Категория</dt><dd>${e(category)}</dd></div><div><dt>Место хранения</dt><dd>${e(item.location)}</dd></div></dl>
        <div class="detail-actions">
          ${item.status === 'AVAILABLE' ? `<button class="button primary" data-action="new-loan" data-id="${item.id}">${icon('plus', 18)}${user?.role === 'USER' ? 'Подать заявку' : 'Оформить выдачу'}</button>` : ''}
          ${user?.role === 'ADMIN' && item.status !== 'ARCHIVED' ? `<button class="button secondary" data-action="item-edit" data-id="${item.id}">${icon('edit', 17)}Изменить</button>
          ${item.status !== 'ISSUED' ? `<button class="button danger-outline" data-action="archive" data-id="${item.id}">${icon('archive', 17)}В архив</button>` : ''}` : ''}
        </div>
      </div>
    </article>`;
}

export function loans(data, filters, user) {
  const labels = Object.fromEntries(Object.entries(statusText).filter(([status]) =>
    ['REQUESTED', 'ACTIVE', 'RETURNED', 'CANCELLED', 'OVERDUE'].includes(status)));
  return `${pageHeading(titleFor('loans', user), 'Заявки, сроки выдачи и история возвратов.',
    `<button class="button primary" data-action="new-loan">${icon('plus', 18)}${user.role === 'USER' ? 'Подать заявку' : 'Оформить выдачу'}</button>`)}
    <form class="panel toolbar" id="filters">
      ${searchField('Оборудование или получатель', filters.get('q'))}
      <select name="status" aria-label="Статус выдачи">${selectOptions(labels, filters.get('status'), 'Все статусы')}</select>
      ${user.role !== 'USER' ? `<select name="mine" aria-label="Получатель">${selectOptions({ true: 'Только мои' }, filters.get('mine'), 'Все получатели')}</select>` : ''}
      <button class="button secondary" type="submit">Найти</button>
    </form>
    <p class="result-count">Найдено: ${data.total}</p>
    <section class="panel">${loanRows(data.items, false)}</section>
    ${pagination(data)}`;
}

export function users(data, filters, admin) {
  return `${pageHeading('Пользователи', 'Получатели оборудования и сотрудники учёта.')}
    <form class="panel toolbar" id="filters">
      ${searchField('Имя или учебная группа', filters.get('q'))}
      <select name="role" aria-label="Роль">${selectOptions(roles, filters.get('role'), 'Все роли')}</select>
      <button class="button secondary" type="submit">Найти</button>
    </form>
    <p class="result-count">Найдено: ${data.total}</p>
    <section class="panel table-scroll">${data.items.length ? `<table class="user-table">
      <thead><tr><th scope="col">Имя</th><th scope="col">Группа</th>${admin ? '<th scope="col">Роль</th><th scope="col"><span class="sr-only">Действие</span></th>' : ''}</tr></thead>
      <tbody>${data.items.map(user => `<tr><td><span class="item-cell"><span class="avatar">${e(initials(user.name))}</span>
        <span><strong>${e(user.name)}</strong><small>${e(user.email)}</small></span></span></td><td>${e(user.group || '—')}</td>
        ${admin ? `<td>${roles[user.role]}</td><td><button class="button secondary small" data-action="role" data-id="${user.id}" data-role="${user.role}" ${user.email.endsWith('@inventary.demo') ? 'disabled' : ''}>Изменить роль</button></td>` : ''}
      </tr>`).join('')}</tbody>
    </table>` : empty('users', 'Пользователи не найдены', 'Попробуйте изменить запрос.')}</section>
    ${pagination(data)}`;
}

export function authFields(register) {
  return `${register ? `<label>Имя и фамилия<input name="name" required maxlength="100" autocomplete="name"></label>
      <label>Группа <span class="optional">(необязательно)</span><input name="group" maxlength="50"></label>` : ''}
    <label>Электронная почта<input name="email" type="email" required maxlength="200" autocomplete="username"></label>
    <label>Пароль<input name="password" type="password" required ${register ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'} maxlength="72"></label>`;
}

export function loginPage(register, demo) {
  const heading = register ? 'Регистрация' : 'Вход в систему';
  return `<section class="auth-page panel">
    <span class="brand-icon">${icon('logo', 26)}</span><h1>${heading}</h1>
    <form class="form-stack" data-form="${register ? 'register' : 'login'}">
      ${authFields(register)}
      <p class="form-error" role="alert" hidden></p>
      <button class="button primary" type="submit">${register ? 'Создать аккаунт' : 'Войти'}</button>
    </form>
    ${register ? '<p>Уже есть аккаунт? <a href="/login" data-link>Войти</a></p>' : '<p>Впервые здесь? <a href="/register" data-link>Зарегистрироваться</a></p>'}
    ${demo ? `<button class="button secondary" data-action="demo-select">${icon('login', 17)}Демонстрационный вход</button>` : ''}
  </section>`;
}

const docGroups = [
  ['Сеансы', [
    ['POST', '/api/auth/register', 'Регистрация студента'], ['POST', '/api/auth/login', 'Вход с электронной почтой и паролем'],
    ['GET', '/api/auth/me', 'Текущий пользователь'], ['POST', '/api/auth/logout', 'Завершение сеанса']
  ]],
  ['Оборудование', [
    ['GET', '/api/equipment', 'Каталог, поиск и фильтры'], ['GET', '/api/equipment/{id}', 'Карточка оборудования'],
    ['POST', '/api/equipment', 'Добавление инвентарной единицы'], ['PATCH', '/api/equipment/{id}', 'Редактирование карточки'],
    ['DELETE', '/api/equipment/{id}', 'Перенос в архив'], ['PUT', '/api/equipment/{id}/image', 'Загрузка изображения'],
    ['GET', '/api/equipment/{id}/image', 'Получение изображения']
  ]],
  ['Выдача и возврат', [
    ['GET', '/api/loans', 'Журнал с фильтрами'], ['GET', '/api/loans/{id}', 'Карточка операции'],
    ['POST', '/api/loans', 'Создание заявки или выдачи'], ['POST', '/api/loans/{id}/approve', 'Подтверждение выдачи'],
    ['POST', '/api/loans/{id}/return', 'Возврат оборудования'], ['POST', '/api/loans/{id}/cancel', 'Отмена заявки']
  ]],
  ['Управление и состояние', [
    ['GET', '/api/users', 'Поиск получателей'], ['PATCH', '/api/users/{id}/role', 'Изменение роли'],
    ['GET', '/api/overview', 'Сводка и последние операции'], ['GET', '/api/health', 'Проверка приложения и базы']
  ]]
];

export function docs(downloads) {
  return `${pageHeading('Документация API', 'Маршруты REST API для работы с учебным оборудованием.',
    `<div class="doc-downloads"><a class="button secondary" href="/openapi.json" download>${icon('download', 17)}OpenAPI</a>
    ${downloads ? `<a class="button secondary" href="/downloads/practice-report.pdf" download>${icon('download', 17)}Отчёт PDF</a>
    <a class="button primary" href="/downloads/inventary.zip" download>${icon('download', 17)}Скачать проект</a>` : ''}</div>`)}
    <section class="panel doc-intro"><div><h2>Проверка состояния</h2><p>Выполните открытый запрос к приложению и базе данных.</p></div>
      <button class="button primary" data-action="health">${icon('code', 17)}Выполнить GET /api/health</button>
      <pre class="health-output" id="health-output" aria-live="polite" hidden></pre>
    </section>
    <p class="api-auth">${icon('shield', 19)} Для защищённых маршрутов передавайте <code>Authorization: Bearer &lt;token&gt;</code>.</p>
    ${docGroups.map(([heading, routes]) => `<section class="panel doc-section">
      <div class="panel-heading"><h2>${heading}</h2></div>
      ${routes.map(([method, url, meaning]) => `<div class="api-route">
        <span class="method ${method.toLowerCase()}">${method}</span><code>${e(url)}</code><span>${meaning}</span>
      </div>`).join('')}
    </section>`).join('')}`;
}

export function loanDetail(row, user) {
  const operator = user && user.role !== 'USER';
  const actions = `${row.status === 'REQUESTED' && operator ? '<button type="submit" class="button primary">Подтвердить выдачу</button>' : ''}
    ${row.status === 'REQUESTED' && user ? `<button type="button" class="button secondary" data-action="cancel-loan" data-id="${row.id}">Отменить заявку</button>` : ''}
    ${row.status === 'ACTIVE' && operator ? `<button type="button" class="button primary" data-action="return-loan" data-id="${row.id}">${icon('repeat', 17)}Оформить возврат</button>` : ''}`;
  return `<div class="loan-summary">${equipmentIcon(row.equipment, 23)}
    <span><strong>${e(row.equipment.name)}</strong><small>${e(row.equipment.code)} · ${e(row.equipment.location)}</small></span>
    ${badge(rowStatus(row))}</div>
    <dl class="loan-details">
      <div><dt>Получатель</dt><dd>${e(row.borrower.name)}${row.borrower.group ? ` · ${e(row.borrower.group)}` : ''}</dd></div>
      <div><dt>Срок возврата</dt><dd>${dateTime(row.dueAt)}</dd></div>
      ${row.issuedAt ? `<div><dt>Выдано</dt><dd>${dateTime(row.issuedAt)} · ${e(row.issuer?.name)}</dd></div>` : ''}
      ${row.closedAt ? `<div><dt>Закрыто</dt><dd>${dateTime(row.closedAt)} · ${e(row.closer?.name)}</dd></div>` : ''}
      ${row.purpose ? `<div><dt>Цель</dt><dd class="multiline">${e(row.purpose)}</dd></div>` : ''}
      ${row.returnNote ? `<div><dt>Примечание</dt><dd class="multiline">${e(row.returnNote)}</dd></div>` : ''}
    </dl>
    ${actions ? `<form class="form-stack" data-form="approve-loan" data-id="${row.id}">
      <p class="form-error" role="alert" hidden></p><div class="modal-actions">${actions}</div>
    </form>` : ''}`;
}
