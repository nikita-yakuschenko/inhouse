# Smartcut — сервис технологического раскроя

Next.js 16 (App Router), React 19, Prisma 7 с адаптером `pg`, PostgreSQL.

## Запуск

```bash
npm install
cp .env.example .env.local   # и заполнить значения
npm run db:push              # схема применяется через db push, миграций в проекте нет
npm run dev
```

Приложение откроется на [http://localhost:3000](http://localhost:3000) — без сессии оно
перенаправит на `/login`.

## Вход через Битрикс24

Вход только для сотрудников портала Битрикс24 (локальное приложение, полный протокол
OAuth 2.0). Пароли в приложении не используются.

- `GET /login` — страница входа с кнопкой «Войти через Битрикс24»;
- `GET /api/auth/b24/start` — редирект на `<B24_PORTAL_URL>/oauth/authorize/` с `client_id`,
  `response_type=code`, `redirect_uri` и `state`;
- `GET /api/auth/b24/callback` — обмен кода на токен на сервере авторизации
  `https://oauth.bitrix24.tech/oauth/token/`, запрос профиля `user.current`, поиск или
  создание сотрудника, установка сессии;
- `POST /api/auth/logout` — выход, очистка cookie и возврат на `/login`.

Сессия — cookie `smartcut_session` (`HttpOnly`, `SameSite=Lax`, `Secure` при HTTPS, 7 дней)
со значением, подписанным HMAC-SHA256 на `AUTH_SECRET`. Проверка сессии — `lib/auth/session.ts`,
подпись — `lib/auth/session-token.ts`. `proxy.ts` закрывает всё, кроме `/login`,
`/api/auth/*` и статики.

### Переменные окружения

| Переменная | Обязательно | Описание |
| --- | --- | --- |
| `DATABASE_URL` | да | строка подключения PostgreSQL |
| `B24_PORTAL_URL` | да | адрес портала, например `https://example.bitrix24.ru` |
| `B24_CLIENT_ID` | да | `client_id` приложения |
| `B24_CLIENT_SECRET` | да | `client_secret` приложения, уходит только на `oauth.bitrix24.tech` |
| `AUTH_SECRET` | да | ключ подписи сессии, не короче 32 символов |
| `B24_REDIRECT_URI` | нет | по умолчанию `https://<хост запроса>/api/auth/b24/callback` |

Ключи и секреты хранятся только в переменных окружения, в репозитории их нет.

### Роли

Роль хранится в `users.role` и читается только на сервере. Вид интерфейса подстраивается
под роль через cookie `app_role`, которую сервер выставляет при входе из базы. Клиентского
переключателя роли нет.

Допустимые значения: `estimator` (сметчик), `operator` (оператор). Смена роли — правкой
записи в базе, после чего достаточно перелогиниться:

```sql
UPDATE users SET role = 'operator' WHERE email = 'ivanov@example.com';
```

Новый сотрудник при первом входе создаётся в первой организации (по `created_at`) с ролью
`estimator`. Сотрудник с `users.is_active = false` или неактивный в портале не войдёт.

## Проверки

```bash
npm test       # vitest
npm run lint   # eslint
npm run build  # production-сборка
```
