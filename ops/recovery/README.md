# PhotoGen: первый запуск на новом VPS

Комплект для подготовленного Ubuntu 24.04/26.04, Node.js 24 LTS, PM2 и существующего workflow
`.github/workflows/deploy.yml`. Команды ниже выполняет оператор только при
восстановлении. Они не создают VPS и не меняют DNS. Bootstrap требует доступа
к Ubuntu, NodeSource и npm. Не запускать его на старом production-сервере.

## 1. Система и доступ

Цель: Beget, x86-64, 1 vCPU / 2 ГБ RAM / 15 ГБ NVMe, Ubuntu 26.04.1 LTS,
swap 2 ГБ. Пользователи photogen-admin (sudo), photogen (без sudo), swap и UFW
уже настроены. Bootstrap проверяет эти предпосылки, не создаёт пользователей,
не меняет firewall или swap. Входящие разрешены только на SSH; 80/443/3001/3002
должны оставаться закрытыми. Выполнять через sudo администратора.
Bootstrap требует сети; он не выполнялся при подготовке комплекта.

Передать эту папку на новый VPS и выполнить от root:

```bash
sudo bash bootstrap.sh
```

Установить публичный ключ GitHub Actions в
`/home/photogen/.ssh/authorized_keys` (владелец photogen, режим 0600).
Отдельно настроить read-only deploy key для чтения GitHub-репозитория от
photogen и проверенный `known_hosts`; не отключать проверку host key.
До открытия сайта разрешить только SSH; запретить внешние 80/443 и 3001/3002
(существующий start-production.sh не ограничивает интерфейс прослушивания).
Пользователю photogen sudo не требуется.

## 2. Репозиторий, env и первый релиз

Удалённый main проверен: c3bafad58c4e383928d6534374ec5eb47b2b6d0e;
recovery/vps-kit отличается только ops/recovery и пока не опубликована.
Ubuntu предоставляет Nginx 1.28 и Certbot 4; NodeSource nodistro предоставляет
Node 24 amd64 (libc >=2.28, совместимо с Ubuntu 26.04). Штатный nodejs Ubuntu
имеет major 22, поэтому нужен именно NodeSource. PM2 6 устанавливается через npm.
Это проверка метаданных, не выполненная установка/проверка работы приложения.

Ресурсы: 8,5 ГБ свободно до установки компонентов; bootstrap требует минимум
6 ГиБ перед установкой. Оставлять минимум 2 ГиБ свободно после каждого этапа.
Размер node_modules/.next и пик RAM ещё не измерены: успешная сборка не гарантирована.
Собирать без работающего приложения/cron, один релиз за раз. На 1 CPU сборка
может быть медленной; swap не заменяет RAM. При OOM допустим NODE_OPTIONS=
--max-old-space-size=1024 для одной сборки, но это тоже может дать ошибку heap.
Для экономии: --no-install-recommends, npm ci --no-audit --no-fund, не переносить
старые node_modules/.next, не хранить архив backup.tar на VPS. После успешной
установки можно выполнить sudo apt-get clean. Не удалять серверный дамп.
Два релиза с зависимостями нужны для отката; перед вторым проверить фактический
размер первого (du -sh) и запас для ещё одной сборки плюс 2 ГиБ. Порог workflow
2 ГиБ сам по себе не гарантирует достаточного места. При нехватке остановиться,
не удалять текущий релиз ради сборки. Сборку в CI пока не вводить.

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
bash /PATH/TO/recovery/first-start.sh
```

При ошибке первого запуска не включать внешний трафик: изучить вывод процесса.
Предыдущего релиза для отката ещё нет.

## 3. HTTPS и следующие деплои

Первый запуск выполнять только через first-start.sh: loopback:3002, без PM2,
cron и публичного Nginx. Не переносить старые crontab, dump.pm2 и службы.
В production SHA c3bafad58c4e383928d6534374ec5eb47b2b6d0e не найден
автоматический запуск платёжного worker или генерации при старте Next.js.
Это статическая проверка, не гарантия отсутствия сетевых запросов при обработке
страниц: главная использует Supabase, браузер может загружать аналитику.
Для проверки самого процесса достаточно ss; не вызывать страницы/API, если
недопустимы даже запросы чтения Supabase. Не запускать hybrid-smoke-test.
Изоляция обеспечивается loopback и firewall, а не вымышленным env-флагом.

Перед открытием сайта: проверить незавершённые оплаты/генерации в Supabase
отдельным согласованным read-only этапом. Сначала новые SSH/deploy и S3 ключи,
затем согласованная замена Supabase server key/пароля БД, Replicate token и
webhook secret, CloudPayments secret, cron и Pinterest HMAC. Составить список
потребителей, обновить их, проверить и отозвать старые ключи; при отсутствии
параллельных ключей сохранять интеграцию выключенной на время замены.
Не выводить env. SUPABASE_DB_PASSWORD, WEBHOOK_SECRET и
DELETION_RECONCILE_SECRET не используются проверенным production-кодом.

После отдельного разрешения публичного запуска остановить first-start,
создать current и запустить PM2 по существующему workflow/инструкции запуска.
От photogen, после остановки first-start (Ctrl-C), в той же сессии с release:

```bash
test ! -e /srv/photogen/current
test ! -L /srv/photogen/current
ln -s "$release" /srv/photogen/current
/usr/bin/pm2 start /srv/photogen/current/scripts/start-production.sh --name photogen --interpreter /usr/bin/bash
/usr/bin/pm2 save
```

До включения Nginx временно добавить в HTTPS server конфигурации nginx.conf:
`location ^~ /api/ { return 503; }`. Это блокирует все API, включая платежи,
генерацию и webhook. Не открывать приложение полностью, пока интеграции
не сверены. Далее разрешать API только после согласования; cron — последним.
При открытии 80/443 удалить только добавленные bootstrap deny-правила этих
портов (по ufw status numbered), добавить allow 80/tcp и 443/tcp. Правила SSH
и запрет 3001/3002 сохранить. Проверить также IPv6 и firewall Beget.

Cron: установить cloudpayments-generation-cron.sh в shared/bin (0750),
создать shared/run с владельцем photogen и режимом 0700. Не устанавливать
cloudpayments-generation.cron.disabled в /etc/cron.d до сверки очереди.
После согласования установить его как /etc/cron.d/photogen-generation
(root:root, 0644), затем создать от photogen пустой
shared/run/cloudpayments-generation.enabled. До появления marker скрипт inert.
Использовать новый случайный cron-secret из 32+ символов A-Z/a-z/0-9/_/-.
Отключение: удалить marker и cron-файл; уже выполняющийся запрос этим не отменяется.
Расписание соответствует резервной копии: каждую минуту, flock, timeout 55 секунд.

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
шаблон расписания подготовлен, но по умолчанию не установлен и не активирован.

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
