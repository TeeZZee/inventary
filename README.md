# Инвентарь

Курсовой проект «Разработка REST API для системы выдачи и возврата учебного оборудования». Приложение учитывает инвентарные единицы, получателей, заявки, сроки выдачи и возвраты. Русскоязычный интерфейс работает через тот же API.

| Роль | Возможности |
| --- | --- |
| Гость | Открытый каталог, фильтры, карточки, вход и регистрация |
| Студент | Каталог, собственные заявки, отмена открытой заявки, история своих операций |
| Сотрудник | Общий журнал, выдача, подтверждение и отмена заявок, возврат, поиск получателя |
| Администратор | Возможности сотрудника, управление каталогом, загрузка изображений и назначение ролей |

## Локальный запуск

Требования — Node.js 24 LTS, npm и PostgreSQL 16 или новее. Для запуска PostgreSQL можно использовать Docker.

```bash
docker run -d --name inventary-postgres \
  -e POSTGRES_USER=inventary -e POSTGRES_PASSWORD=local-dev-only \
  -e POSTGRES_DB=inventary -p 127.0.0.1:5432:5432 postgres:16-alpine
```

1. Скопируйте `.env.example` в `.env`. При запуске через приведённую команду задайте `DATABASE_URL=postgresql://inventary:local-dev-only@127.0.0.1:5432/inventary?schema=public`.
2. Для `JWT_SECRET` используйте случайное значение, например из команды `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
3. Для учебной демонстрации задайте `DEMO_MODE=true`. Seed добавит 24 единицы техники, тестовых пользователей и историю операций. Для самостоятельного входа администратора задайте собственные `ADMIN_EMAIL` и `ADMIN_PASSWORD` до первого запуска seed. В рабочем развёртывании установите `DEMO_MODE=false`.
4. Выполните следующие команды из папки проекта.

```bash
npm ci
npm run generate
npm run migrate
npm run seed
npm start
```

Откройте [сайт на localhost:3000](http://localhost:3000). В демонстрационном режиме нажмите «Гость» → «Демо-вход» и выберите роль. Чтобы пройти полный сценарий, отправьте заявку от студента, затем смените роль в профиле, подтвердите выдачу и оформите возврат. При возврате укажите, можно ли снова выдавать оборудование или ему требуется обслуживание.

## REST API

Описание и пробный запрос доступны в разделе «Документация API» (`/docs`). [Спецификацию OpenAPI 3.1](public/openapi.json) можно импортировать в Postman, Insomnia или Swagger Editor. Доступ к защищённым маршрутам требует заголовка `Authorization: Bearer <token>`. Списки поддерживают `q`, `page` и `limit`. Формат ошибки — `{"error":"Сообщение"}`.

| Метод | Маршрут | Назначение |
| --- | --- | --- |
| GET | `/api/health` | Проверить API и PostgreSQL |
| GET | `/api/settings` | Получить публичные настройки интерфейса |
| GET | `/api/overview` | Получить сводку и последние операции |
| POST | `/api/auth/register` | Создать аккаунт студента и открыть сеанс |
| POST | `/api/auth/login` | Получить JWT |
| POST | `/api/auth/demo` | Открыть демонстрационный сеанс |
| GET | `/api/auth/me` | Получить текущий профиль |
| POST | `/api/auth/logout` | Отозвать JWT текущего сеанса |
| GET | `/api/equipment` | Каталог с фильтрами `category` и `status` |
| GET | `/api/equipment/:id` | Получить карточку по UUID |
| POST | `/api/equipment` | Добавить оборудование |
| PATCH | `/api/equipment/:id` | Изменить карточку |
| DELETE | `/api/equipment/:id` | Перенести карточку в архив |
| GET, PUT | `/api/equipment/:id/image` | Получить или загрузить изображение |
| GET | `/api/loans` | Журнал с фильтрами `status` и `mine` |
| GET | `/api/loans/:id` | Получить операцию |
| POST | `/api/loans` | Подать заявку или оформить выдачу |
| POST | `/api/loans/:id/approve` | Подтвердить выдачу по заявке |
| POST | `/api/loans/:id/return` | Оформить возврат |
| POST | `/api/loans/:id/cancel` | Отменить открытую заявку |
| GET | `/api/users` | Найти получателей |
| PATCH | `/api/users/:id/role` | Назначить роль |

Команды ниже проверяют состояние API и браузерного приложения.

```bash
curl -fsS http://localhost:3000/api/health
./deploy/smoke.sh http://localhost:3000
```

## Тесты и архитектура

Jest запускает 15 модульных тестов сервисов и 20 интеграционных тестов Supertest. Для интеграционных тестов создайте отдельную PostgreSQL-базу с суффиксом `_test` и примените миграции. Для контейнера из примера подойдут следующие команды.

```bash
docker exec inventary-postgres createdb -U inventary inventary_test
export TEST_DATABASE_URL='postgresql://inventary:local-dev-only@127.0.0.1:5432/inventary_test?schema=public'
DATABASE_URL="$TEST_DATABASE_URL" npm run migrate
npm test
```

Workflow GitHub Actions поднимает отдельную PostgreSQL, устанавливает зависимости, генерирует Prisma Client, применяет миграции и запускает тесты на push и pull request.

- `public/` — клиентское приложение на HTML, CSS и JavaScript и спецификация API.
- `src/routes/`, `src/controllers/`, `src/middleware/` — HTTP-слой, маршруты, авторизация и обработка ошибок.
- `src/services/` — бизнес-правила, валидация данных и транзакции.
- `prisma/` — модель PostgreSQL, миграция и seed.
- `tests/` — модульные и интеграционные тесты.
- `deploy/` — службы, конфигурация прокси и smoke-проверки.

Пароли хешируются bcrypt. JWT подписывается с секретом окружения, а выход отзывает серверный сеанс. Клиент хранит JWT в localStorage и удаляет его при выходе или при получении 401 от защищённого маршрута. Helmet задаёт политику безопасности содержимого, CORS ограничивает внешние источники, Rate Limit ограничивает частоту запросов. Загрузка принимает JPEG, PNG и WebP размером до 2 МБ. Сервер проверяет формат и перекодирует изображение в WebP. Изображение получает адрес по UUID оборудования и хранится в БД.

[Схема базы данных](docs/database.md) · [Развёртывание на Render и Ubuntu](docs/deployment.md) · [Отчёт по практике](docs/practice-report.pdf)
