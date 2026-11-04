# PhotoGen: первый запуск на новом VPS

Комплект для чистого Ubuntu 24.04, Node.js 24 LTS, PM2 и существующего workflow
`.github/workflows/deploy.yml`. Команды ниже выполняет оператор только при
восстановлении. Они не создают VPS и не меняют DNS. Bootstrap требует доступа
к Ubuntu, NodeSource и npm. Не запускать его на старом production-сервере.

## 1. Система и доступ

Передать эту папку на новый VPS и выполнить от root:

```bash
bash bootstrap.sh
```

Установить публичный ключ GitHub Actions в
`/home/photogen/.ssh/authorized_keys` (владелец photogen, режим 0600).
Отдельно настроить read-only deploy key для чтения GitHub-репозитория от
photogen и проверенный `known_hosts`; не отключать проверку host key.
На firewall VPS/провайдера разрешить SSH, 80 и 443; запретить внешние 3001/3002
(существующий start-production.sh не ограничивает интерфейс прослушивания).
Пользователю photogen sudo не требуется.

## 2. Репозиторий, env и первый релиз

Войти как photogen (`sudo -iu photogen`). Подставить URL репозитория и полный
проверенный SHA восстанавливаемой версии; не считать локальный origin/main
доказательством последнего production SHA.

```bash
export REPO_URL='REPLACE_WITH_GIT_SSH_URL'
export RELEASE_SHA='REPLACE_WITH_FULL_COMMIT_SHA'
git clone "$REPO_URL" /srv/photogen/repo
```

Заполнить `/srv/photogen/shared/.env.local` по `production.env.example`
через приватный источник. Не хранить секреты в Git или командах shell.
Все строки примера пустые; необязательные параметры можно оставить пустыми.
В частности, OPENAI_API_KEY нужен только выбранному OpenAI-провайдеру,
DATABASE_URL — прямым операциям с БД, PINTEREST_FEED_HMAC_SECRET — RSS.
Сохранить фактический режим AI и платежей; не включать экспериментальные режимы.
Для нового S3 проверить права, private ACL и path-style совместимость.
Данные Supabase и S3 восстанавливаются отдельно; новый пустой bucket старые фото
не вернёт. Старые абсолютные Beget URL могут потребовать отдельного переноса.

Далее в одной Bash-сессии от photogen (не запускает миграции или AI):

```bash
set -euo pipefail
export PM2_HOME=/home/photogen/.pm2
test -s /srv/photogen/shared/.env.local
[[ "$RELEASE_SHA" =~ ^[0-9a-f]{40}$ ]]
release="/srv/photogen/releases/initial-$RELEASE_SHA"
git -C /srv/photogen/repo cat-file -e "$RELEASE_SHA^{commit}"
git -C /srv/photogen/repo worktree add --detach "$release" "$RELEASE_SHA"
ln -s /srv/photogen/shared/.env.local "$release/.env.local"
cd "$release"
npm ci --no-audit --no-fund
node --env-file=.env.local scripts/verify-production-env.mjs
npm run build
test -f .next/BUILD_ID
# Предварительно убедиться, что 3002 свободен.
if ss -ltnH 'sport = :3002' | grep -q .; then exit 1; fi
PORT=3002 bash scripts/start-production.sh > /srv/photogen/candidate.log 2>&1 &
candidate_pid=$!
trap 'kill "$candidate_pid" 2>/dev/null || true' EXIT
ready=0
for attempt in $(seq 1 30); do
  kill -0 "$candidate_pid"
  if curl --fail --silent http://127.0.0.1:3002/ >/dev/null; then ready=1; break; fi
  sleep 1
done
test "$ready" -eq 1
kill "$candidate_pid"
wait "$candidate_pid" 2>/dev/null || true
trap - EXIT
test ! -e /srv/photogen/current
test ! -L /srv/photogen/current
ln -s "$release" /srv/photogen/.current.next
mv -Tf /srv/photogen/.current.next /srv/photogen/current
/usr/bin/pm2 start /srv/photogen/current/scripts/start-production.sh --name photogen --interpreter /usr/bin/bash
ready=0
for attempt in $(seq 1 30); do
  if curl --fail --silent http://127.0.0.1:3001/ >/dev/null; then ready=1; break; fi
  sleep 1
done
test "$ready" -eq 1
/usr/bin/pm2 save
```

При ошибке первого запуска не включать внешний трафик: изучить candidate.log
или `pm2 logs photogen --lines 50`. Предыдущего релиза для отката ещё нет.

## 3. HTTPS и следующие деплои

Только после отдельного решения о DNS, когда домен уже указывает на новый VPS
и порт 80 доступен, выполнить от root. Для другого домена заменить имя также
в nginx.conf и NEXT_PUBLIC_SITE_URL до сборки.

```bash
systemctl stop nginx
certbot certonly --standalone -d photogenlab.ru
install -d /etc/letsencrypt/renewal-hooks/pre /etc/letsencrypt/renewal-hooks/post
printf '#!/bin/sh\nsystemctl stop nginx\n' > /etc/letsencrypt/renewal-hooks/pre/nginx-stop
printf '#!/bin/sh\nsystemctl start nginx\n' > /etc/letsencrypt/renewal-hooks/post/nginx-start
chmod 0755 /etc/letsencrypt/renewal-hooks/{pre/nginx-stop,post/nginx-start}
# Выполнять из папки комплекта.
install -m 0644 nginx.conf /etc/nginx/sites-available/photogen
ln -s /etc/nginx/sites-available/photogen /etc/nginx/sites-enabled/photogen
nginx -t
systemctl enable --now nginx certbot.timer
```

Продление standalone-сертификата кратко останавливает Nginx через hooks.
После первого запуска существующий workflow работает без изменений.
В GitHub настроить secrets `VPS_IP`, `VPS_SSH_KEY`, `VPS_HOST_FINGERPRINT`
(fingerprint проверить через доверенную консоль VPS), vars
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_YANDEX_METRIKA_ID`; значения vars должны
совпадать с production env. Workflow срабатывает при push в main:
не делать такой push в рамках подготовки комплекта.
Проверить отдельно настройки webhook/redirect в Supabase, Replicate,
CloudPayments и расписание вызова internal/cloudpayments-generation:
фактическое production-расписание в этом комплекте не восстанавливается.

## 4. Откат после последующих деплоев

Workflow сам откатывает неудачное переключение и сохраняет предыдущий релиз.
Для ручного отката выбрать существующий проверенный каталог, от photogen:

```bash
set -euo pipefail
export PM2_HOME=/home/photogen/.pm2
target='/srv/photogen/releases/REPLACE_WITH_RETAINED_RELEASE'
[[ "$target" == /srv/photogen/releases/* ]]
test "$(dirname -- "$target")" = /srv/photogen/releases
test ! -L "$target"
test -f "$target/.next/BUILD_ID"
test -s "$target/.env.local"
ln -sfn "$target" /srv/photogen/.current.next
mv -Tf /srv/photogen/.current.next /srv/photogen/current
/usr/bin/pm2 delete photogen
/usr/bin/pm2 start /srv/photogen/current/scripts/start-production.sh --name photogen --interpreter /usr/bin/bash
ready=0
for attempt in $(seq 1 30); do
  if curl --fail --silent http://127.0.0.1:3001/ >/dev/null; then ready=1; break; fi
  sleep 1
done
test "$ready" -eq 1
/usr/bin/pm2 save
```

Откат меняет код; общий env, данные БД и S3 не откатываются.
