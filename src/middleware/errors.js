function notFound(req, res) {
  res.status(404).json({ error: 'Маршрут не найден.' });
}

function handleError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 'P2002') return res.status(409).json({ error: 'Такая запись уже существует.' });
  if (error.code === 'P2025') return res.status(404).json({ error: 'Запись не найдена.' });
  if (error.code === 'P2034') return res.status(409).json({ error: 'Данные изменились. Повторите операцию.' });
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Изображение должно быть не больше 2 МБ.' });
  if (error.name === 'MulterError') return res.status(400).json({ error: 'Прикрепите одно изображение в поле image.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Запрос слишком большой.' });
  if (error.status && error.status < 500) return res.status(error.status).json({ error: error.message });
  console.error('API request failed', error.code || error.name);
  return res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
}

module.exports = { notFound, handleError };
