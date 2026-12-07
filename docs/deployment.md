# Развёртывание и обновление

## Linux-сервер Ubuntu

```mermaid
flowchart LR
    C["Браузер / REST-клиент"] -->|HTTPS 443| N["Nginx"]
    N -->|HTTP 127.0.0.1:3000| A["Express · systemd"]
    A -->|Prisma · TCP 5432| P[("PostgreSQL")]
    S["/etc/inventary/inventary.env"] --> A
```

1. Установите Git, Node.js 24 LTS, Nginx, PostgreSQL и curl. Для HTTPS настройте DNS домена и сертификат. Создайте системного пользователя `inventary` и отдельную базу с ролью, имеющей права на её схему.
2. Клонируйте репозиторий в `/opt/inventary`. Каталог и установленные зависимости должны быть доступны системному пользователю на чтение. Положите конфигурацию в `/etc/inventary/inventary.env`, ограничьте права до `0600` и установите владельца root. Для значений с пробелами используйте кавычки.
3. Задайте `HOST=127.0.0.1`, `PORT=3000`, `TRUST_PROXY=1`, `NODE_ENV=production`, `DEMO_MODE=false`, реальные `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL` и `ADMIN_PASSWORD`. Для браузерного клиента на отдельном домене задайте `CORS_ORIGINS`. Запустите установку, генерацию клиента, миграцию и seed. В следующих командах systemd передаёт закрытое окружение однократному процессу.

   ```bash
   cd /opt/inventary
   npm ci
   npm run generate
   sudo systemd-run --wait --pipe --collect --property=User=inventary \
     --property=WorkingDirectory=/opt/inventary \
     --property=EnvironmentFile=/etc/inventary/inventary.env /usr/bin/env npm run migrate
   sudo systemd-run --wait --pipe --collect --property=User=inventary \
     --property=WorkingDirectory=/opt/inventary \
     --property=EnvironmentFile=/etc/inventary/inventary.env /usr/bin/env npm run seed
   ```

4. Установите шаблоны сервиса и Nginx. Сначала замените домен в шаблоне и подключите TLS. Шаблон ниже слушает HTTP и служит основой конфигурации. Директивы проксирования также должны действовать на HTTPS-виртуальном хосте.

   ```bash
   sudo cp deploy/inventary.service /etc/systemd/system/
   sudo cp deploy/nginx.conf /etc/nginx/sites-available/inventary
   sudoedit /etc/nginx/sites-available/inventary
   sudo ln -s /etc/nginx/sites-available/inventary /etc/nginx/sites-enabled/inventary
   sudo systemctl daemon-reload
   sudo systemctl enable --now inventary
   sudo nginx -t
   sudo systemctl reload nginx
   ./deploy/smoke.sh https://inventary.example.org
   ```

## Render

Передайте проект в GitHub и создайте Blueprint из `render.yaml`. Укажите почту и пароль администратора в переменных Render. Blueprint описывает платные тарифы с поддержкой `preDeployCommand`: этап выполняет Prisma-миграции и seed до запуска приложения. JWT-секрет создаёт платформа, строка PostgreSQL поступает из приватного подключения. После успешного запуска проверьте `/api/health` и выполните `deploy/smoke.sh` с фактическим HTTPS-адресом. В репозитории находятся конфигурации. Запуск на внешних сервисах требует доступа владельца к аккаунту Render и Linux-серверу.

## Контрольный список обновления

- [ ] Сохранить резервную копию PostgreSQL и идентификатор текущего релиза.
- [ ] Проверить зелёный статус GitHub Actions для нового релиза.
- [ ] Получить выбранную версию. Установить зависимости по lock-файлу и сгенерировать Prisma Client.
- [ ] Применить миграции в окружении целевой базы. На Ubuntu использовать однократное выполнение через systemd, как при установке.
- [ ] Перезапустить процесс на Ubuntu или дождаться успешной проверки состояния в Render.
- [ ] Выполнить smoke-скрипт. Проверить вход, выдачу и возврат тестовой единицы через браузер на тестовом окружении.
- [ ] Проверить журналы процесса и прокси. При ошибке приложения вернуть совместимую версию кода. Если миграция изменила структуру несовместимо, восстановить БД из резервной копии по согласованному плану.
