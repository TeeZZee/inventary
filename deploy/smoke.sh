#!/usr/bin/env sh
set -eu

base="${1:?Укажите базовый URL приложения}"
base="${base%/}"

echo 'Проверка приложения и PostgreSQL'
curl -fsS --max-time 10 "$base/api/health" | node -e "let raw = ''; process.stdin.on('data', d => raw += d); process.stdin.on('end', () => { const data = JSON.parse(raw); if (data.status !== 'ok' || data.database !== 'up') process.exit(1); });"

echo 'Проверка открытого каталога'
curl -fsS --max-time 10 "$base/api/equipment?limit=1" | node -e "let raw = ''; process.stdin.on('data', d => raw += d); process.stdin.on('end', () => { const data = JSON.parse(raw); if (!Array.isArray(data.items)) process.exit(1); });"

echo 'Проверка защиты журнала'
test "$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "$base/api/loans")" = 401

echo 'Проверка клиентского приложения'
curl -fsS --max-time 10 "$base/" | grep -q 'Инвентарь'

echo 'Smoke-проверки пройдены.'
