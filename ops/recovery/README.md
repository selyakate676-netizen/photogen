# PhotoGen: первый запуск на новом VPS

## Итог автономной подготовки — 29.11.2026 (приоритет над историей ниже)

### 30.11: P1 media UX и итоговая подготовка public launch

Существующие reference guards/order/payment protections и reupload через НОВУЮ
персону сохранены: старыеphoto rows/snapshots НЕ удалять, недоступные references
не оплачивать/не dispatch. Не добавлять новые фото в старую персону как обход:
её сохранённые missingreferences могут продолжить блокировать заказ. Рабочий путь
— новаяперсона/новыеuploads (ранее browser E2E PASS), историястарой остаётся.
Локально завершён остаточный UX: completedбезresults больше не подменяется картинкой
каталога, полная/частичная недоступность обозначена в history/detail, есть понятный
переход кперсонам/reupload. Сохранённые доступные результаты остаютсявидимыми;
данные/статусы/кошельки не изменяются. Уведомление в приложении, внешних писем нет.
2новых mockSSRtests сsyntheticdata PASS (0/partial/full results), TypeScript и
ESLint изменённыхстраниц PASS. P1 implementation готова локально; новыйUX НЕ deployed,
browserпроверка после будущего согласованного release ещё нужна. Не выдавать это
за окончательный productionP1PASS. Новых CI/build/payment/generation не запускали.

DNS30.11: Aroot иwww=141.133.201.64, AAAAroot/www отсутствуют, NS6серверовBeget;
DNS не меняли. Сертификат notAfter25.02.2027 12:51:33UTC; renewal authenticator
всё ещёmanual. Публичныйtemplate неустановлен. Ранее подготовленныйconfigure-tls-
renewal/HTTP01/rootdeployhook пригоден только ПОСЛЕ отдельного разрешения80 и
externalACMEvalidation; timer сам manualchallenge не решает. nginx-public.conf.disabled
— безопасный stagedшаблон со всё ещё закрытымиpaidroutes/ServerActions, не готовый
fullserviceallowlist. Для approvedинтеграций потребуется явный route/method allowlist,
не blanketразрешение/api. Проверенныйsyntax повторно не прогоняли, файлы не менялись.

Supabase credentials — статус/потребители без повторного чтения значений:
- Newpublishable/default + secretphotogen_production_recovery_20261125 проверены
  ранее, текущийCIbuild/runtime используют защищённыйsharedenv. CIworkflow APIkeys
  не принимает: только3SSHSecrets; SQL/backupиспользуют отдельный DBpassword.
- Старый secretphotogen_production_vps_rotation_2: отзыв не подтверждён владельцем;
  считать потенциально активным/скомпрометированным. Repo/running release не имеют
  отдельного потребителястарого значения, но внешниеconsumers не подтверждены.
- Legacyanon/service_rolekeys по последнемуDashboardподтверждению активны, свежий
  status агент не получал. Initialc3bafad artifact может содержать legacypublickey:
  послеотключенияlegacy НЕ использовать его как разрешённый rollback. Безопасный
  fallback — проверенный permanent0647a6e/currentCI, собранные сновымpublishable.
- JWTsigningkeys/secret не менять дляэтойротации: это отдельное влияние насессии.
  DBpassword уже заменён, повторнаяротация безновыхоснований не нужна.
Передотзывом: владелец подтверждает отсутствиевнешнихconsumers/старыхdeployments,
старыхjobs/админскихскриптов; обновитьзакладки/свежийbrowserbundle и fallback.
Сначала отозвать ТОЛЬКО старыйотдельныйsecret, затем отдельно согласоватьdisable
legacyapikeys. Новые Auth/data checks послекаждого фактического изменения нужны,
нынешниеуспешные проверки не повторять заранее. Никакого отзыва/измененияSupabase
сейчас не выполнялось; нельзя безданных гарантировать отсутствиевнешнихconsumers.

Публичный запуск (только после одобрения):
1. Закрыть ответы Replicate/CP и соответствующие testgates; интегрировать локальный
   P1UX в отдельный проверенныйrelease, без новыхфункций. Зафиксировать SHA/BUILD_ID
   нового и текущего исправного CIrollback. Финальный rollback НЕ initiallegacyc3.
2. Closedbrowser smoke missingmedia(сsyntheticfixtures)/newpersona/auth; платежи/
   генерация только уже отдельноодобренные маршруты. Не удалятьживые строки радиUX.
3. Backup закрытогоNginx/UFWcurrentrules/PM2dump безсекретныхкопий. Загрузить
   publicTLSconfig сначала с закрытымfirewall; canonicalwww, proxybuffers/upload,
   API/actionallowlist. Удалитьclosed-only nginx ExecStartPostsocketdropin, если
   publicконфиг не создаётUnixsocket. nginx-t + HTTPS черезSSHforward кloopback443.
4. После отдельного GO открытьтолько443 иACME80, SSH22сохранить,3001/3002неоткрывать.
   Выполнитьподготовленныйwebrootrenewal+stagingdryrun, проверкуdeployhook/timer.
5. В первые минуты проверять безопасныеstatus/errorcategories, login/session/media,
   не выполнятьповторнуюпокупку/генерацию. Приошибке немедленно закрыть443/80 через
   UFW, сохранив22, вернутьclosedNginx/socket/dropin и verifiedcurrentrollback сhealth.
   Данныезаказов/S3/ledger не откатывать/неудалять; jobs не перезапускать автоматически.

Короткий launch checklist:
[x] CI/CD, closedTLS, authE2E,14ownershipchecks,pollingE2E ранееPASS.
[x] Локальный mediaUX завершён иtargetedchecksPASS; исходные данные сохранены.
[ ] Согласованныйrelease P1UX иclosedbrowserпроверка его новыхсостояний.
[ ] Replicate signingsecret/штатнаяdelivery иCPтерминал/credentials/testgates.
[ ] ВнешниеSupabaseconsumers подтверждены, отдельное решениепоотзывустарыхkeys.
[ ] Approvedpublicallowlist + host/socketrollback + firewallGO.
[ ] ExternalACMEwebrootdryrun/hook/timer до25.02.2027.
Fullservice public launch покаNO-GO. НиDNS/firewall/интеграции, ниproductionenv,
нистарыеcredentials в этомэтапе не менялись. Нужны объединённые решения владельца:
ответыдвухпровайдеров, подтверждениевнешнихSupabaseconsumers/разрешениеотзыва,
затем разрешениеreleaseUX иpubliccutover. До них независимая подготовка завершена.

### 30.11: CI/CD восстановлен; CloudPayments — подготовка без включения

CI run46298030916 (#165) SUCCESS,1мин47с по GitHub. Main/runtimeSHA:
d29fc3494fc76bf34ec16458e6400effa0072129. Current:
/srv/photogen/releases/46298030916-1-d29fc3494fc76bf34ec16458e6400effa0072129,
BUILD_ID=HCo8uffCRTXNl0cdrZt8m. ПослеCI проверены trackedclean, PM2online/restarts0,
реальный cwd нового release, secret-free manager/dump0600, enabledresurrectstartup,
shared.env link, сохранённый bootstraprollback. Coldboot не тестировался.
ClosedHTTPS /,/catalog,/login200; ai/payments/webhook/ServerActions403. Последняя
недоделанная проверка настоящего SSH tunnel+TLShostname/login200 завершена30.11 PASS;
раньше она не исполнилась из-за лимита approvalreview, теперь лимит не препятствовал.
Повторного CI/build/generation не было. Этап CI/CD ЗАКРЫТ в закрытом режиме;
workflowmanual-only, публичный запуск этим не разрешён.

Точная причина предыдущего Gitfailure: config/standardknown_hosts отсутствовали,
а существующие github_recovery_ed25519/github_recovery_known_hosts не были подключены
к обычному gitfetch. Добавлен только userSSHconfig0600 с этими файлами, explicit
ED25519/StrictHostKeyCheckingyes. Existinghostkey совпал с официальным GitHub
SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU; gitlsremote черезреальныйCIkey
подтвердил main. Новыхключей/измененийGitHubSecrets не было.

Минимальный следующий сценарий CloudPayments (НЕ выполнен):
1. Получить от учебной платформы подтверждение режима ранее выданного терминала:
   действителен ли он, срок90дней/остаток10платежей, именноsandbox ли он, какие
   тестовые реквизиты/уведомления разрешены. Самостоятельно не считать terminal
   тестовым по названию. CLOUDPAYMENTS_RUB_CHECKOUT_MODE=test — лишь allowlist UUID,
   НЕ переключатель sandbox провайдера. До подтверждения внешних payment calls нет.
2. Оставить production env/checkoutoff/Nginxблокировки без изменений. Уже пройденные
   30mock/sourceпроверок не повторять. Для следующего отдельного локального harness
   использовать synthetic APIsecret, fake RPC/provider: check/pay/fail signature,
   amount/currency/invoice mismatch, duplicate/out-of-order events, unauthenticated
   отказ. Новые тесты нужны только при изменении кода/выявленном пробеле.
3. Подтверждённый sandbox E2E требует отдельного разрешения: новый отдельный заказ,
   test account allowlist, ручные consents; отдельная isolated session без Replicate
   token, cron/worker OFF. Секрет временно в памяти, не править prod env молча.
   Маршруты /api/payments/cloudpayments/create,status и check/pay/fail разрешать
   строго по необходимости. Запуск signed replay противproduction запрещён без
   отдельного разрешения: даже sandbox уведомление может изменить ledger/БД.
4. Проверять одну payment transaction, точную сумму/валюту/order linkage и
   идемпотентность; НИКОГДА не запускать generationworker в платёжном тесте.
   Realprovider webhook потребует отдельно разрешённого ingress; public сейчасзакрыт.
   При невозможности sandbox — только локальныйharness, livepayment readinessBLOCKED.
5. Ротация CP APIsecret отложена владельцем; не отзывать старые/не включать денежный
   контур, пока платформа не даст безопасное решение. Не обходить ограничение
   прямым SQL, mockPayment или новым terminal без разрешения.

Блокеры PUBLIC fullservice: ответ Replicate по signingsecret+штатная asyncdelivery;
подтверждение sandbox/действительности и безопасности CPcredentials; отдельный
paymentE2E/queue review доcron; окончательное разрешениеpublic443/ACME80 и
активацииautoTLSrenewal до25.02.2027. Media-loss guards подготовлены, но оповещение
затронутых пользователей/публичный UX требуют закрытия P1 перед publiclaunch.
Нужен один пакет владельца: запросить у учебной платформы сведения изп.1 и решение
по скомпрометированным реквизитам; передать ответ Replicate после получения.
Другие независимые действия не требуют повторного аудита/запуска платежей.

### Согласованный повторный CI: GitHub host-key verification FAILED

После обновления VPS_HOST_FINGERPRINT владельцем согласован РОВНО1повторный
dispatch из main=d29fc3494fc76bf34ec16458e6400effa0072129. Run46291924528:
https://github.com/selyakate676-netizen/photogen/actions/runs/46291924528 — FAILURE,
exit128. VPSfingerprint/SSHauth теперь проходят; ошибка на Git-доступе:
Host key verification failed при доступе кGitHub. Это проверка GitHub hostkey
в контексте remote userphotogen, НЕ предыдущий VPS_HOST_FINGERPRINT mismatch.
Причина конфигурации known_hosts/SSHcommand ещё не уточнялась; не выдавать это за
отзыв deploykey или неподтверждённую смену ключа GitHub. Лог классифицирован в памяти,
полный лог/секреты не выводились. Повторных dispatch/re-run не было.

Current сохранён на /srv/photogen/releases/candidate-0647a6e-permanent, PM2online,
closedHTTPS/login200. Cutover/newCIbuild не достигнуты, rollback-переключение не
нужно: исправный bootstrap не менялся. Его BUILD_ID2HwML93fOv5h6BSMY4MwX и ранее
проверенная persistence остаются bootstrap-состоянием, НЕ успешным CI release.
Production env/publicports/платежи/webhook/cron/генерации не менялись. ЭтапCI/CD
НЕ ЗАКРЫТ. Следующий отдельный шаг: точечно исправить проверку GitHub hostkey для
fetch из CI-контекста photogen на основе официальных ключей, без отключения
StrictHostKeyChecking; затем отдельное разрешение на ещё1CI. Сейчас остановка.

### Закрытый bootstrap PASS; единственный CI остановился до удалённых команд

После отдельного разрешения current указывает на candidate-0647a6e-permanent,
BUILD_ID2HwML93fOv5h6BSMY4MwX, appbuild0647a6e (не новый CI build). Originalc3bafad
сnEdeSTma3HQ0BdooyEcIU сохранён дляfallback. Rootkit взят из approvedmaind29fc34,
archiveSHA1340b5d8547302966ed1064304923307282eaac9b9900f2119eb588cb040d713.
АрхивWindows содержалCRLF: до запуска root switch-script нормализованLF, hash
666c55eda546417e38e4ece30bf21dd219ef7d20e084a13e4f6a76c0f655bbb4 совпал сgitshow.
Mainblob switch/start-production имеетLF; это упаковка rootkit, не дефект main.

PM2online/restarts0, loopback3001, secret-freejlist PASS. Штатный nginx.service
активирован с /etc/nginx/conf.d/photogen-closed.conf и proxy.inc; stock default
siteсlisten80/[::]:80 отключён сbackup в/root/photogen-bootstrap-d29fc34/
nginx-before-bootstrap. ВсеTCP nginx/app listeners127.0.0.1; SSH unixsocket прежний
0600admin. Старые временные app/nginx units остановлены. Главная/catalog/login200,
ai/payments/webhook/mockPayment403. Реальный отдельный SSH tunnel + HTTPS/SNIlogin
200 подтверждён; временный локальный туннель проверки закрыт. Его запуск требовал
выхода изnetwork sandbox, TLS-проверки не отключались. У владельца прежний tunnel
остаётсяприменимым. Production env/БД/cron/S3/payedгенерации не менялись.

GitHub main=d29fc3494fc76bf34ec16458e6400effa0072129/manual-only source подтверждены,
workflow включён; выполнен РОВНО1workflow_dispatch. Run46284879098:
https://github.com/selyakate676-netizen/photogen/actions/runs/46284879098 — FAILURE,
sshhostkeyfingerprint mismatch, ДО исполнения script/build/cutover. Никаких
повторных dispatch не было. Current остался на проверенном bootstrapcandidate,
поэтому дополнительное переключение rollback не требовалось. CI_SHA/BUILD_ID
нового релиза не появились; mainНЕ считать развернутым черезCI.

Исходники pinnedaction029f5b... используют drone-ssh1.7.3/easyssh1.5.0/xcrypto0.17,
клиент предпочитает ECDSA256 доED25519. СерверпредлагаетECDSA256; fingerprint его
publickey получен по уже доверенному adminSSH и отдельный CIkey login сstrict
pin ECDSA прошёл (командаtrue, не deployment). Ранее предложенный ED25519print
не соответствует этому порядку выбора. Следующий необходимый ручной шаг:
GitHub Environment production > VPS_HOST_FINGERPRINT заменить на
SHA256:5i2zXjUtEzQWmdyO02bxvGNMPKvqvN2bVFW5lZhB54o . Другие2Secrets не менять.
Проверку hostkey не отключать/SSHserver не перенастраивать. Значение самогоGitHub
Secret не читалось (APIне раскрывает), вывод сделан изошибки + точногоclientcode.
Источники: https://raw.githubusercontent.com/appleboy/drone-ssh/v1.7.3/go.mod и
https://raw.githubusercontent.com/golang/crypto/v0.17.0/ssh/common.go .
ПОСЛЕ изменения требуется отдельное разрешение одного новогоCI запуска.

Для сохранённого bootstrap: pm2save выполнен ПОСЛЕ secretguard, dump0600 проверен
безsecretvalues; pm2-photogen.service enabled/Userphotogen/ExecStartresurrect,
перезагрузка/повторныйresurrect не выполнялись. Это persistence конфигурации,
не доказательство coldboot. Nginxenabled; закрытый socket chown/chmod0600 после
старта закреплены в /etc/systemd/system/nginx.service.d/photogen-closed-socket.conf;
при будущем отдельном PUBLIC cutover убрать этотclosed-only dropin, если новый
конфиг перестанет создавать socket. Сейчасpublicports не открыты, PM2/Nginxhealthy.

### Согласованная интеграция через PR32 (без deployment)

Владелец согласовал push/PR/merge; НЕ согласованы Enable workflow, CIdeploy иcurrent.
GitHub API подтвердил deploy.yml disabled_manually и0runs со статусами queued,
in_progress,waiting,pending,requested. Main перед интеграциейc3bafad, как ожидалось.
Recoverybranch отправлена обычным push безforce; PR32:
https://github.com/selyakate676-netizen/photogen/pull/32 . На проверке PR mergeable=true,
mergeable_stateclean, обязательные statuschecks/branchrules отсутствуют; новых
checkruns не было. Это НЕ означает новый PASS tests: прежние проверки не повторяли.
Финальный mergeSHA и состояниеclosed/merged брать из PR32.merge_commit_sha иrefs/main;
после merge отдельно сверить disabledworkflow и отсутствие runs/deployments дляSHA.
Новый workflow manual-only, Environmentproduction,3SSHSecrets, noVariables;
workflow НЕ включать в рамках интеграции. На VPS никаких действий этого шага нет.

### План безопасной интеграции и ПЕРВОГО CI — выполнение НЕ согласовано

GitHub Environment production настроен владельцем: onlymain,3SSHSecrets,Variables
пустые. Read-only ls-remote подтвердил main=c3bafad58c4e383928d6534374ec5eb47b2b6d0e;
удалённой recovery/vps-kit пока нет. Main — предок recovery (25коммитов на момент
проверки до данного изменения), конфликтов по графу не требуется разрешать заранее.
Remote main deploy.yml всё ещё onpushmain. DB-tests запускается только вручную
или на2старыхfeaturebranches, не наrecovery/main/PR; автоматически его не запускать.
На VPS current ОТСУТСТВУЕТ; independentcandidate существует. Прямой CI сейчас
закончится fail-closed до сборки из-за отсутствия current, это ожидаемый gate.

Порядок после ОТДЕЛЬНОГО разрешения (сейчас не выполнять):
1. Владелец GitHub Actions > Deploy to VPS > ... > Disable workflow. Проверить
   queued/inprogress этого workflow и отменить их отдельно: disable не отменяет
   уже начатые runs. Не менять Secrets/branchpolicy и не включать старыйworkflow.
   Источник: https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows
2. Агент повторно сверяет только tipmain перед записью (если изменился — STOP и
   точечное согласование), push recovery/vps-kit безforce, PR вmain, reviewdiff.
   Обычный merge commit сохраняет историю проверенных fixes. Пока workflowdisabled,
   merge не запускает старыйdeployment. Не полагаться только на[skipci]. После merge
   проверить, что main содержит ИМЕННО workflow_dispatch-only + main/confirmgate,
   Environmentproduction и текущие3Secretsreferences. Лишь затем Enable workflow,
   пока НЕ Run workflow. Правило main само по себе не защищало старый onpushjob:
   у старой версии нет Environment binding, поэтому отключение до merge необходимо.
3. Агент под отдельным deploy/current разрешением устанавливает проверенный rootkit
   в/root (не rootexec из app-writable source). Останавливает только временные test
   процессы; сохраняет backups closedNginx, sharedenv symlink и оба rollbackартефакта.
   Bootstrap current: switch-release.sh --approved-switch
   /srv/photogen/releases/candidate-0647a6e-permanent 2HwML93fOv5h6BSMY4MwX
   /srv/photogen/releases/initial-c3bafad58c4e383928d6534374ec5eb47b2b6d0e.
   Rootkit предварительно сверить по согласованному commit/hash. Это первый closed
   promotion сPM2loopback3001, НЕ публичный запуск. Helperinstalled не нужно ставить
   повторно. До CI: healthlogin, PM2secretguard; persistence ещё не включать отдельно.
4. Перенаправить только standaloneclosedNginx upstream на127.0.0.1:3001, сохранив
   unixsocket0600 иTLS. ВсеServerActions/payments/ai/webhooks/cron закрыть, старый
   recovery actionallowlist не переносить. nginx-t иclosed HTTPS smoke. На этом
   этапе можно проверить вручную login/profile/photos без новых заказов/генераций.
5. Только после успешного bootstrap Run workflow: branchmain,
   confirm_production_deploy=true. Зафиксировать точный mergeSHA. Один запуск:
   SSH CIkey -> newdetachedrelease -> npmci -> bounded PrivateNetworkbuild ->
   candidate127.0.0.1:3002 smoke -> atomiccurrent -> PM2loopback3001 -> health +
   secret-freejlist -> PM2save. Job35мин, явныйSSHcommandtimeout32мин (раньше default
   action10мин был меньше build20мин). Порты/UFW/Nginxpublic/БД/cron job не меняет.
   PM2save НЕ равен разрешению включать startupservice; это отдельное решение.
6. В первом recovery CI старые релизы НЕ удалять: PRESERVE_RECOVERY_RELEASES=1
   подавляет pre/postretention. Diskpreflight>=3GiB иbuildstop<2GiB остаются.
   Удаление только собственного неуспешного newrelease после безопасного rollback,
   existingreleases/bindsources сохраняются до отдельного разрешения retention.
7. При failure до cutover current остаётся bootstrapcandidate; при failure после
   cutover workflow возвращает bootstrapcandidate и проверяетhealth,save только
   послеsecretguard. Rollbackfailed => STOP, не открывать доступ/не retry. Для
   позднего browserregression rollback вручную тем жеrootkit к сохранённому
   previousrelease. Заказы/S3/ledger rollback НЕ трогает. Сохранить CIlogs безсекретов,
   SHA/BUILDID/PM2health иbrowserresult; публичный доступ по-прежнему отдельным gate.

В этой подготовке не было push/merge/PRcreation/deploy/currentswitch. Только2новых
локальных safeguards workflow (retentionfreeze, SSHtimeout). Новый mocktest freeze
PASS, YAML/Bash/dispatch-only/envgate PASS; прежниеapp/SQL/generationтесты не повторялись.
Примечание: существующий pinnedappleboyaction используетDocker НА GitHubrunner;
на VPS/локальном компьютере Docker не нужен и не запускался. Запуск самого CI
потребует явного согласования и этого runnerмеханизма; DBtestDocker не запускать.

### CI-доступ настроен; остались три GitHub Environment Secrets

Helper /usr/local/sbin/photogen-build установленroot:root0755, sudoersroot0440,
hash/syntax/visudo проверены. Новым CI SSH key подтверждены loginphotogen,
единственное sudo разрешение helper, отказ общегоsudo/недопустимогоbuildpath,
запретTCPforwarding. Сборки/деплоя в этой проверке не было; повторять не требуется.
Найденный photogen_github_actions создан30.09 до аварии, не переиспользован.
Единственный новый privatekey C:\Users\Катя\.ssh\photogen_ci_recovery_20261129,
ACL только владелец/SYSTEM. На VPS установлен только publickey сrestrict;
fingerprint SHA256:42rSkTrqwhhcENUvNFPsJzviZh/jo0G+b079H6aAy2k.

В workflow удалены неиспользуемые NEXT_PUBLIC_* GitHub inputs: isolatedbuild читает
shared.env на VPS, требование обязательной Метрики было лишним. GitHub Variables
для deployment теперь НЕ нужны. YAML/Bash и перечень трёх Secrets проверены PASS
в предыдущем шаге; новый diff только удаляет эти inputs/проверки. diff-check PASS.

В GitHub репозитория: Settings > Environments > production (создать, если нет),
Deployment branches and tags: selectedmain. Environment secrets создать/обновить:
- VPS_IP:141.133.201.64 (заменить старыйIP).
- VPS_HOST_FINGERPRINT:SHA256:0dJVBaVcTqLeZ4cytdlw4tIorlOTBTztTJ09/wYz83o
  (новый ED25519hostfingerprint, подтверждён через уже доверенный SSH).
- VPS_SSH_KEY: содержимое НОВОГО privatefile photogen_ci_recovery_20261129,
  НЕ .pub, не admin key и не старый photogen_github_actions.
Для безопасного clipboard без вывода: Get-Content -Raw -LiteralPath
"$env:USERPROFILE\.ssh\photogen_ci_recovery_20261129" | Set-Clipboard;
вставить в Secret, сохранить, затем Set-Clipboard -Value "".
ОдноимённыеEnvironmentSecrets заменить; существующие repo-level дубликаты и
Variables не удалять без проверки других consumers — новый job использует
Environment production. Supabase/S3/Replicate/CP/DB secrets в GitHub не добавлять.
Настройки GitHub агент не менял. Если Environment недоступен из-за тарифа/прав,
сообщить это, не менять visibility/тариф самостоятельно. Actions пока НЕ запускать:
workflow/код ещё не push/merge, current не переключён. После сохранения сообщить
только имена трёх Secrets, без значений. E2E уже PASS, polling/mockPayment OFF.

### Постоянный offline candidate, CI/CD и публичные шаблоны подготовлены

Offlinecandidate дополнен ops/workflow из a123f2e и release-manifest.json0600
с SHA256 ops-файлов. App/build остаётся0647a6e: diff src/public/package/Nextconfig
между0647a6e иa123f2e пустой, поэтому повторная сборка не требовалась. Manifest
явно разделяет application_build_commit и recovery_ops_commit; не выдавать этот
артефакт за новую app-сборку. Только staging файлов, не deploy/start/promotion.

Без запуска/переключения создан /srv/photogen/releases/candidate-0647a6e-permanent:
app/build0647a6e и собственная копия уже проверенных dependencies. Манифесты и lock
совпадают с original кромеCRLF/LF (значимых изменений нет). node_modules НЕ symlink,
23внутренних symlinks остаются внутри, Next-файл имеет отдельный inode, BUILD_ID
тотже2HwML93fOv5h6BSMY4MwX. .env.local остаётся symlinkshared, env не копировался.
Размер709064KiB (~692.4MiB), свободно6599820KiB (~6.29GiB). Original и оба RC
сохранены; текущий closed stand не менялся, npm/build повторно не выполнялись.

Workflow теперь привязан к GitHub Environment production (раньше environment gate
был только инструкцией). Ручной dispatchmain/confirm=true сохранён, автодеплой OFF.
До cutover проверяются независимость deps, bounded build и health; до КАЖДОГО PM2
save выполняется verify-pm2-state.cjs через stdin из pm2jlist. Проверяет private
env keys/вложенный env и recoverymode, вывод только PASS/FAIL без значений. Релиз
и rollback сохраняются только после health и secret-free manager state. PM2 config
приведён к directNode --env-file, loopback3001; restartdelay5s/maxrestarts3,
clean env и RECOVERY_GENERATION_MODE='' предотвращают перенос тестового режима.
switch-release дополнительно проверяет rollback env/shared и внешние deps symlinks.

Новый nginx-public.conf.disabled НЕ установлен: TLS443/canonicalroot, www308,
unknown Host444,16m upload, cookiebuffers, confirmPolicyorigin; всеpaid API,
webhooks, cron/ServerActions остаются закрытыми. Это безопасный PUBLIC-READINESS
шаблон, не разрешение платежей/генерации. Загружать вместо closed template, не
одновременно (общие map/logformat). Реальная публичная активация отдельным шагом.
configure-tls-renewal.sh --approved-http01 подготовлен: только verified root kit
под/root, existingACMEwebroot и отдельно открытый80; installreloadhook,
certbotreconfigurewebroot, stagingrenew--dry-run--run-deploy-hooks, и ТОЛЬКО затем
certbot.timer. Сам порты/DNS/Nginxsites не меняет. Сейчас НЕ выполнялся/не установлен.
Источники: https://eff-certbot.readthedocs.io/en/stable/using.html и man/certbot.html.

Только проверки изменённых частей:5switch mockcases PASS (3регрессии изменённого
скрипта+2новых отказа),2workflow rollback cases PASS с новымsecretguardотказом,
4синтетических PM2 persistence cases PASS. Bash/YAML/Node syntax PASS;
nginx-t объединённого futureTLS443+HTTP01 шаблона PASS, без запускаlisteners.
Реальный PM2/cutover/ACMEdryrun НЕ запускались. Бизнес-код/БД/секреты не менялись.

Единый owner-пакет для следующего согласования:
1. GitHub production Environment: разрешённая mainbranch, доступные protection/
   requiredreviewer settings (не предполагать возможности тарифа). Secrets:
   VPS_IP=141.133.201.64; VPS_HOST_FINGERPRINT=ранее проверенный hostfingerprint;
   VPS_SSH_KEY=НОВЫЙ отдельный CI->VPS key дляphotogen, не admin и не GitHubpullkey.
   Variables: NEXT_PUBLIC_SUPABASE_URL=https://mwcrdfohhkfavezdfpcc.supabase.co,
   NEXT_PUBLIC_SUPABASE_ANON_KEY=новыйpublishable (публичный),
   NEXT_PUBLIC_SITE_URL=https://photogenlab.ru, NEXT_PUBLIC_YANDEX_METRIKA_ID=
   выбранный публичный ID (workflow требует непустое значение; определить до запуска).
   Новых private API keys/DB passwords в GitHub не копировать. Настройки/ключи агент
   не создавал: они требуют GitHub action владельца и одобрения установки CI key.
2. Одним разрешением: установка проверенного rootbuildhelper+visudosudoers,
   новогоCIauthorizedkey, проверка SSH CIkey; push/merge review, первая promotion с
   offlinecandidate и originalrollback. После закрытого smoke и PM2dumpguard —
   отдельно persistence; затем первый ручной workflow. Ничего из этого не применено.
3. Replicate Support: ротация defaultwebhooksecret перед productionasync;
   платформаCP: terminalactive/90days/10payments, ротацияsecret и testmode.
   При отсутствии ответа оплаты/cron/публичная генерация остаются OFF. Ранее30
   платежныхmock/sourceтестов не повторялись, livepayment readiness NOT PROVEN.
4. После выполнения launchgates — отдельное разрешение public443/ACME80 и запуска
   configure-tls-renewal; до этого сертификатmanualDNS01, истекает25.02.2027.

Самостоятельно доступная подготовка исчерпана; публичный full-service запуск NO-GO
до asyncwebhook/CPрешения и согласованных GitHub/install/cutover шагов. Контролируемая
генерация polling уже PASS, не повторять её и не переносить recoverymode вproduction.

### Контролируемая E2E генерация ЗАВЕРШЕНА; paid gate снова закрыт

Заказ8ad19dcb-ac3b-42dc-b30b-98117bf96c8a: владелец выполнил один mockPayment,
в UI две фотографии/Готово. Заключительная read-only проверка подтвердила completed,
payment_source=crystals,2уникальных generation IDs и2уникальных внутренних result keys.
Обе Replicate predictions succeeded, modelgoogle/nano-banana-2, image_output_count1
каждая, resolution_target1K. predict_time9.624887977s и8.971052941s (сумма18.59594s);
от первой created_at до второй completed_at21.590035102s. Полный app claim->completed
интервал по доступным полям не установлен; не приравнивать provider окно к нему.
Prediction API cost/pricing не предоставил (null): ФАКТИЧЕСКОЕ списание не установлено,
ожидаемые$0.134 остаются расчётом по тарифу, подтвердить владельцу Replicate Billing.

S3 HEAD+signed ranged GET: оба JPEG присутствуют,184946 и157820bytes; анонимный
GET обоих запрещён. Signed URLs/ключи/содержимое изображений в отчёт не выводились.
Ledger: ровно1debit -20 сreferencephotoshootэтогоID, balance_after0; test credit+20
сохранён отдельно какrecovery_test; текущий wallet0. ID-only log содержит ровно2
разные provider IDs, совпадающие с generation_id. Повторных успешных CREATE не
обнаружено; наличие одной credit/debit и claim/retry guards соответствует одному
dispatch. Независимого wire-level журнала всех HTTP CREATE попыток не велось.
Это PASS реальной цепочки через polling, НЕ PASS внешней доставки webhook/CP.

После проверки: exact paid Nginx config заменён прежним closed backup, nginx-t/HUP
PASS, mockPayment403. Unitphotogen-polling-0647a6e-armed остановлена (MainPID0;
SIGTERM завершился143, reset-failed выполнен), targetarmed=false/completed=true.
Namespace alias /run/photogen-polling-token-source удалён. Disarmed app запущена
без token/RECOVERY mode; фотографии/заказ/ledger не удалялись. Production env,
current, публичные ports, CP и cron не изменялись. Новых predictions не запускали.

### Следующий пакет CI/CD и платёжного контура — только подготовка

CI/CD, без повторных аудитов/тестов:
1. После отдельного согласования создать НОВЫЙ ключ Actions->VPS userphotogen
   (не admin key и не старые credentials); публичный ключ добавить только этому
   пользователю. GitHub repo read-only deploy key на VPS уже есть — не менять.
2. В GitHub Environment production настроить approval gate и новые Secrets:
   VPS_IP, VPS_SSH_KEY, VPS_HOST_FINGERPRINT. Vars только публичные SUPABASE_URL,
   publishable key под существующим NEXT_PUBLIC_SUPABASE_ANON_KEY, canonical SITE_URL
   и выбранный Metrika ID. Ни service_role, Replicate, S3 secret, ни DB password
   в Actions не копировать. Старые Actions/VPS keys отозвать после сверки consumers.
3. Одобрить root-owned install проверенного photogen-build и узкого sudoers из kit,
   visudo-cf до включения. Сейчас НЕ установлены. Никакого общего sudo photogen.
4. Push/merge и переключение current требуют отдельного разрешения. Workflow только
   workflow_dispatch main + confirm=true; будущий запуск НЕ выполнять автоматически
   вслед за push. Первая постоянная установка через switch-release с explicitrollback,
   затем Actions; текущий RC имеет bind dependencies — сначала самостоятельный
   node_modules из lock и контроль диска, старые релизы не удалять до этого.
5. В production env НЕ включать RECOVERY_GENERATION_*; defaultflow остаётся async.
   Перенести callback/confirm4b4d523, guards утраченных media, logout fixes,16m upload,
   proxy buffers и response policy. Закрытый smoke, health/rollback проверка, затем
   отдельное разрешение PM2 persistence/public listener. TLS renewal HTTP01 только
   после разрешения80; manual DNS01 не считать автоматическим продлением.

Платёжный контур, без внешних/платных вызовов:
1. Владелец запрашивает у учебной платформы в одном обращении: активен ли terminal,
   срок90дней/остаток10платежей, ротацию API Secret после утраты VPS, проверенные
   webhook URLs и возможность тестового режима. Без ответа checkout/CP/cron OFF.
2. Новый секрет только защищённый VPS env после согласования; HMAC rawbody доRPC,
   invoice/amount/currency/terminal consistency и duplicate/reordered notifications
   проверять целевыми mocks при изменениях. Пройденные30тестов не повторялись;
   они не заменяют проверку фактических production payment RPC/терминала.
3. Отдельно согласовать read-only сверку прежнего pending payment и queued-заказа
   без payment_source; ничего не повторно списывать/запускать. Worker dry-run сначала
   на allowlisted ID; cron marker не создавать до разбора очереди/возвратов.
4. Затем отдельно согласованный один payment E2E с бюджетом. До него никаких
   check/pay/fail replay в production: webhook POST может мутировать БД.
5. Replicate default signing secret всё ещё требует Support/ротации для штатного
   async production. Polling recovery не включать в production как молчаливый обход.

Оставшиеся owner actions одним пакетом: подтвердить фактическую стоимость Billing;
получить ответы Replicate Support/учебной платформы; затем согласовать Actions key,
helper install и release push/cutover. До этого public launch NO-GO, но регистрация,
изоляция персон и контролируемая polling E2E имеют подтверждённый PASS.

### Однократное тестовое начисление и готовность указанного заказа

По отдельному разрешению владельца выполнен ОДИН POST существующего credit_wallet:
20crystals только account1 для8ad19dcb-ac3b-42dc-b30b-98117bf96c8a. UUID/email/order
сверены, исходный баланс0. Idempotency key=recovery:test-credit:<orderUUID>:v1,
reference_type=recovery_test, reference_id=orderUUID; metadata test=true,
no_real_payment=true,purpose=recovery_polling_e2e,approved_crystals20. После RPC:
баланс20, ровно1ledger credit, delta20/balance_after20. Другие аккаунты/денежные
платежи/CP не затрагивались. Штатный credit_wallet использует транзакционные
advisory+row locks и проверку idempotency; прямого UPDATE wallet не было.

Точный order reference проверен HEAD в S3, объект непустой. Активна отдельная
unit photogen-polling-0647a6e-armed (app наloopback3003), прежняя disarmed app
остановлена; закрытый Nginx/SSHsocket сохранён. Target armed=true, maxCreates2,
deadline600s. Через namespace read-only alias исходного env (тот же inode,
НЕ копия файла) launcher берёт только существующий новый Replicate token в память,
затем execve с clean env. Next загружает только filtered test.env через bind mask.
Production env SHA до/после совпал. В startup env проверены exact user/order,
наличие token и отсутствие CP/webhook/OpenAI credentials; mount-mask подтверждён.
Alias /run/photogen-polling-token-source существует только в namespace unit,
RuntimeDirectory0700. Никаких значений секретов в argv/systemd Environment/логах.

Применён ранее проверенный Nginx exact UUID+mockPayment ID allowlist с660s timeout,
nginx-t PASS и HUP. Другие paid/API/webhook/training/cron пути остались403; валидный
payment POST агент НЕ отправлял. До reload сохранён отдельный closed config backup.
Для диагностики после provider CREATE prediction-diagnostics.cjs сохраняет только
exact order UUID + валидный provider ID в prediction-ids.log0600 (NOFOLLOW/fsync),
до попытки записи ID в БД. General stdout/stderr не сохраняются. Synthetic logger
test PASS, CJS syntax PASS. App-кандидат не пересобирался и current не менялся.

ГОТОВ к однократному ручному нажатию кристаллической оплаты ЭТОГО заказа через
SSH tunnel первым аккаунтом; refresh checkout для нового баланса. Это платный
trigger на2predictions (ожидаемо$0.134), пользователь решает о запуске кнопкой.
Не нажимать повторно/не вызыватьmvp-generate при задержке. Paid request NOT RUN
агентом; после запуска следить за IDs/status/results и закрыть gate/armed unit.

### Точный заказ8ad19dcb-ac3b-42dc-b30b-98117bf96c8a — НЕ активирован

Read-only проверки нового заказа: владелец account1, активная RECOVERY-TEST-1,
единственный snapshot reference совпадает с её photo row; packautumn-route,
requested_images_count2, package_snapshot.price_crystals20, statusawaiting_payment,
payment_source/payment_id/generation_id null, результатов0. Все4consents версии
2026-10-15 есть. Баланс кошелька0: BLOCKED_INSUFFICIENT_CRYSTALS, кнопку не нажимать.
Для personas использована временная user-session (service_role403 ожидаем);
после чтений выполнен logout scope=local только этой новой сессии, успешно.
Пароль/токены в вывод/файлы не записывались. Бизнес-данные не изменялись.

На VPS подготовлены0600photogen файлы в /home/photogen/recovery-polling-0647a6e:
target.json (только IDs/лимиты/armed=false, без ключей),
paid-proxy.inc.disabled (timeout660s только будущему точному payment location),
nginx.paid-proposed.conf.disabled (точный UUID+build-specific mockPayment ID).
nginx-t предложенного конфига PASS; НЕ применялся. Активный POST этого заказа
с mockPayment ID всё ещё403, paid credentials отсутствуют, production env неизменён.
Лимиты runner остаются max2CREATE (безSDK и retry), deadline600s/network30s,
сохранение IDs до polling; пройденные тесты не повторялись.

До активации нужен отдельно согласованный источник20кристаллов: нельзя молча
пополнять wallet SQL, менять payment/status или включать CloudPayments. После
решения баланса и разрешения единственного paid-test — скрытый ввод нового token
в launcher и применение только уже проверенного exact-target конфига. До этого
режим DISARMED. Повторно создавать заказ не требуется.

### Закрытый polling candidate 0647a6e — DISARMED

Кандидат /srv/photogen/releases/rc-polling-0647a6e собран ОДИН раз из archive0647a6e:
61с, exit0/Resultsuccess, MemoryPeak1500MiB, SwapPeak164048896bytes (~156MiB),
BUILD_ID=2HwML93fOv5h6BSMY4MwX. PrivateNetwork=yes при сборке,1500M/1500M,
Tasks128,20мин, disk-stop<2GiB. Свободно7309212KiB (~6.97GiB); .next120760KiB,
остальные файлы60172KiB (итого~176.7MiB без shared bind dependencies).
Содержимое547 archived files совпало; tar --compare сначала сообщил разницу
UID/GID/mode из-за извлечения app-пользователем, поэтому сравнение содержимого
выполнено отдельно через SHA256, несовпадений0. В35client files точных/URL-encoded
server secrets не найдено (не полный анализ всех преобразований секретов).

После истечения старой сессии запущены120мин units photogen-polling-0647a6e-app
и photogen-polling-0647a6e-nginx. Старый rc9e65bb8/original/dependencies сохранены,
current не менялся. App127.0.0.1:3003, Nginxloopback8445 + прежний unix socket
/home/photogen-admin/photogen-functional.sock0600admin. Конфиг/логи отдельно:
/home/photogen/recovery-polling-0647a6e. Masked env inode и cwd проверены,
startup preloader guard подключён; Replicate token/режим НЕ переданы.
Login200; anonymous dashboard/new307. nginx-t PASS (для длинного exact-action
ключа map_hash_bucket_size128). Единственный разрешённый Server Action сейчас
createPhotoshoot на POST /dashboard/new, ID4095ca0387d4c7e247a6745a6f4ed0bcd05c953731.
mockPayment ID40dc46d6b17c35c29ad024cb9874840410757e49eb ЗАПРЕЩЁН. Неверный action,
mvp-generate/webhooks/payments и mockPayment дали403 upstream=-. Анонимная
проверка allowed create action дала307 без authenticated мутаций.

Итого10целевых mock-tests PASS; TypeScript PASS; lint0errors/1прежнийwarning;
Python launcher ast и Node guard syntax PASS. DB/S3/provider в integration tests
подменены; реальная платная цепочка по-прежнему NOT RUN.

Следующее действие владельца без платных вызовов: через прежний SSH tunnel войти
account1, открыть https://photogenlab.ru/dashboard/new?style=autumn-route&payment=crystals,
выбрать RECOVERY-TEST-1, вручную принять generation consent, создать ОДИН заказ.
На странице оплаты ОСТАНОВИТЬСЯ, сообщить только UUID заказа (не cookies/URLtokens).
Создание заказа/consent агентом не выполнялось. После этого агент read-only проверит
target/баланс20crystals/refs и подготовит точное scope перед единичным разрешением.
Отдельно требуется подтверждение бюджета20crystals и ожидаемых$0.134 Replicate.

Только ПОСЛЕ разрешения paid-test: остановить disarmed app, оставить closed Nginx;
запустить новый app systemd --pty UIDphotogen cwdэтотrelease с прежними memory/task
ограничениями, RuntimeMaxSec1200, BindReadOnlyPaths original/node_modules и
filtered test.env:/srv/photogen/shared/.env.local. Exec /usr/bin/python3
ops/recovery/polling-token-launch.py --approve-one-order --user-id <verifiedUUID>
--photoshoot-id <verifiedOrderUUID>. Токен скрыто ввести в PTY, нигде не сохранять.
Проверить guard/target и безопасные отказы, затем точечно разрешить только POST
/dashboard/pay/<этотUUID> с указанным mockPayment action; proxy_read_timeout660s
только этой location, default блокировки не менять. Не открывать api/mvp-generate,
webhook/cron/training. Нажать кристаллы ОДИН раз; это единственный paid dispatch.
После завершения/timeout закрыть action, остановить armed app, очистить token
завершением процесса; IDs/частичные результаты сохранить, не retry/refund/delete.

### Recovery polling реализован (production по умолчанию без изменений)

Этап чужих мутаций персон/фото ЗАКРЫТ:14/14 PASS по результату владельца; не повторять.
Режим включается только RECOVERY_GENERATION_MODE=approved-polling-v1 и точными
RECOVERY_GENERATION_USER_ID/RECOVERY_GENERATION_PHOTOSHOOT_ID (UUID). Только
mockPayment может войти в recovery dispatch; API mvp-generate и worker не могут.
До оплаты проверяются target и autumn-route/count2/non-RUB; дополнительно adapter
запрещает уже заполненные generation_id/results и использует существующий DB claim.
Отдельный runner обходит SDK полностью: максимум2 CREATE, каждый ровно1 fetch,
никаких повторов429/5xx/transport/malformed. ID пишется в БД до GET/следующего CREATE,
также диагностируется только ID. Deadline10мин, каждый callback/network30с,
GET polling5с. Unknown/error сохраняет claim/известные IDs; никакого redispatch.
Два результата скачиваются через существующий валидатор, сохраняются private S3,
частичные result keys фиксируются существующим RPC, completed только при2keys.

10 целевых mock-тестов PASS (первые7 не повторяли без необходимости): runner,
SDK-free HTTP, bounded failures, persistence, actual adapter с fake DB/S3/sharp,
реальный output parser/download с fake fetch, повторный completed без CREATE,
prepayment guards и runtime guard. TypeScript --noEmit PASS; ESLint изменённых
TS/теста 0errors, одно прежнее unused предупреждение adapter. Paid E2E NOT RUN.

recovery-runtime-guard.cjs загружает Next env ПОСЛЕ bind-mask и проверяет forbidden
credentials; default DISARMED запрещает Replicate token. polling-token-launch.py —
будущий ручной запуск внутри systemd --pty mount namespace, UIDphotogen, exacttarget,
строгий TTY + getpass; токен только в памяти, не argv/файле/systemd Environment.
Его НЕ запускать до отдельного разрешения бюджета/генерации. Production env не менять.
Перед оплачиваемой сессией нужен новый ID заказа и проверенный ID тестового владельца;
без них runtime fails closed. Сначала закрытый DISARMED candidate, затем отдельно
разрешённый restart с launcher/target и точным allowlist Next-Action mockPayment.

### Полученный результат14 checks и уточнение polling E2E

Владелец передал rollback_test_json: checks14, authenticated, все14 PASS.
В обе стороны persona_update=ZERO_ROWS; photo_update/persona_delete/photo_delete
=42501; три RPC=P0002. Это подтверждает отрицательные проверки в данном тесте,
не только source-анализ. Поле rollback_required=true — указание завершить ROLLBACK,
а не самостоятельное доказательство завершения транзакции. Выполнять файл повторно
не нужно; требуется только подтверждение, что он выполнен целиком до ROLLBACK.

Polling без публичного webhook И без старого signing secret технически возможен
через существующий startMvpGenerationForPhotoshoot({waitForCompletion:true}):
он НЕ передаёт webhook при predictions.create, опрашивает predictions.get,
скачивает единственный output каждой prediction, сохраняет private S3 keys и
переводит photoshoot в completed после проверки количества. Но штатная цепочка
mockPayment -> startQueuedPhotoshootGeneration ЯВНО задаёт waitForCompletion:false.
Поэтому просто опрос /api/ai/status проблему не решает. Предыдущий общий webhook
blocker относится к штатному async режиму; отдельный sync recovery mode может его
обойти без изменения Auth/public ingress, но пока НЕ реализован/не протестирован.

Минимальный подготовленный сценарий: account1 + RECOVERY-TEST-1 и его новый S3
reference; pack autumn-route (2 фото/20 кристаллов), google/nano-banana-2,1K,2:3,jpg.
Один новый заказ => 2 последовательно создаваемые predictions => 2 результата.
Цена Replicate на момент проверки29.11: $0.067/output1K, ожидаемо $0.134 за2
успешных output (без налогов/комиссий/S3). Источник официальная карточка модели:
https://replicate.com/google/nano-banana-2 . Не считать это жёстким финансовым cap.
Баланс account1 и доступность пакета/фото проверять только перед согласованным
запуском, не списывать/пополнять сейчас. При недостатке20 кристаллов STOP.

Необходимая минимальная подготовка к sync-тесту (ещё НЕ применена):
- Явно opt-in mode только отдельной временной сессии; mockPayment остаётся
  ЕДИНСТВЕННЫМ dispatch и передаёт в adapter waitForCompletion:true. Не вызывать
  дополнительно /api/ai/mvp-generate, не менять status/payment_source SQL.
- Ограничить ожидание общим deadline, AbortSignal на каждый GET/download, общий
  unit timeout; nginx timeout должен учитывать оба последовательных predictions.
  Разрыв браузерного запроса не является отменой prediction/возвратом денег.
- Ограничить две успешные CREATE; отключить auto retry POST для этой сессии на
  ОБОИХ уровнях. В текущем adapter до5 попыток при429; установленный SDK1.4.0
  сам повторяет POST429 (maxRetries5), GET429/5xx тоже. Claim предотвращает
  конкурентный повтор заказа, но не является бюджетным ограничителем SDK.
  При неоднозначном ответе CREATE STOP, сверить provider IDs, не повторять dispatch.
- Целевые mock-тесты без сети: no webhook fields, ровно2 CREATE, failed/timeout
  не вызывает новый CREATE, повторный claim не dispatch, S3/DB complete ровно2.
- Filtered env отдельной сессии получает только новый Replicate token плюс
  Supabase/S3; signing secret и CloudPayments отсутствуют. Production env и
  действующий бесплатный стенд не менять. Public ingress/cron/training запрещены.
- После отдельного разрешения: generation consent вручную, создать1заказ,
  один mockPayment, дождаться2private results, проверить UI и доступ владельца;
  сохранить данные, остановить сессию, очистить runtime token.

На этом этапе только проверка кода/SDK и подготовка плана: исправления sync-mode,
ограничителей и mock-тесты ещё предстоят. Paid E2E NO-GO до их успешной проверки
и отдельного бюджета/разрешения. Ротация webhook остаётся задачей async production,
но не обязательной технической зависимостью отдельного sync E2E.

### Итог узкой проверки перед rollback-тестом

Получены настройки всех7 функций: RPC/internal helper принадлежат postgres,
SECURITY DEFINER с search_path=public; guard invoker с тем же path; set_updated_at
invoker без overrides; auth.uid invoker, владелец supabase_auth_admin. Посторонних
function settings нет. Вместе с совпавшими телами и ранее полученным scoped preflight
это подтверждает допустимость подготовленного отрицательного rollback-теста при
неизменной конфигурации. Не является результатом самих14 проверок: они NOT RUN.
foreign-mutations-rollback-editor.sql окончательно подготовлен для SQL Editor
postgres: выполнить весь файл после согласования запуска, не отдельный DO/SELECT.
Результат rollback_test_json содержит14 PASS только при пройденных checks; при
ошибке транзакция aborted, COMMIT отсутствует, заключительный ROLLBACK обязателен.
Добавлены fail-closed runtime guards на7 owners/definer/config и отпечатки;
search_path теста pg_catalog,public, claims/роль authenticated в обе стороны,
assertions включены/проверены. Проверки структуры PASS; SQL runtime NOT RUN.

### Техническая последовательность одного generation E2E (пока НЕ запускать)

1. Получить результат14 SQL checks; включить4b4d523 в согласованный конечный RC.
   Текущий бесплатный стенд не менять и не добавлять в него Replicate token.
2. После решения Support получить ротированный webhook signing secret безопасным
   ручным вводом, без старого значения. Без нового secret тест BLOCKED.
3. Выделить одну закрытую временную app-сессию с собственным filtered env:
   Supabase/S3 + новый Replicate token/signing secret; CP credentials отсутствуют,
   checkout=off, cron/worker/training выключены. Production env не редактировать.
   Использовать существующий guard только после точечной адаптации его allowlist
   для этой отдельной согласованной сессии; платные ключи не дублировать в файлы.
4. SSH-доступ владельца оставить закрытым; отдельно согласовать временный публичный
   ingress ТОЛЬКО POST /api/webhooks/replicate/generation (query photoshootId),
   TLS, ограничение тела, без логирования query/body/signature. Внутри приложения
   HMAC/timestamp проверяются ДО БД, затем принадлежность prediction к photoshoot.
   Без одобрения такого ingress доставка невозможна, paid request запрещён.
   Другие public routes, training webhook и CloudPayments остаются закрытыми.
5. Выбрать ОДНУ новую тестовую персону с доступными references, вручную принять
   generation consent. Согласовать модель, минимальный реально поддерживаемый
   пакетом requested_images_count, число predictions, рублёвый/валютный бюджет и
   deadline. Не считать один photoshoot одним prediction; не менять счётчики БД.
6. Создать заказ штатным flow существующих кристаллов тестового владельца, если
   баланса достаточно и расход согласован; иначе STOP, без SQL top-up и CP.
   Нужны только createPhotoshoot (src/app/dashboard/new/actions.ts) и mockPayment
   (src/app/dashboard/pay/[id]/actions.ts); их Next-Action IDs получить из manifest
   именно запускаемого build, точечно разрешить POST нужных страниц/этих IDs,
   остальные Server Actions оставить запрещёнными. ВАЖНО: mockPayment после
   списания кристаллов САМ вызывает startQueuedPhotoshootGeneration. Это платный
   trigger, не подготовительный шаг! Выполнить его только один раз после разрешения.
   POST /api/ai/mvp-generate оставить закрытым: дополнительный dispatch не нужен.
7. До единственного запуска проверить блокировки с невалидным synthetic запросом,
   отсутствие CP credentials, HMAC-reject без записи, пригодность references и
   бюджет. Вручную выполнить ОДИН согласованный mockPayment/dispatch; сохранять
   только IDs/статусы, без signed URL и секретов. При timeout не запускать заново.
8. Наблюдать ограниченный GET /api/ai/status/<ID> и GET history/detail; это UI/status,
   не считать их полноценным fallback ingestion. Webhook должен сохранить output
   в private S3 и result_images; подтвердить requested count, completed, signed
   просмотр владельцем, отказ чужому/анонимному. Не открывать training или pay.
9. При failed/unknown/timeout остановить новые запуски, сверить сохранённые prediction
   IDs; отмена у провайдера не гарантирует возврата стоимости. Сохранить тестовые
   данные и объекты, закрыть временный ingress/остановить отдельную сессию, очистить
   временные env credentials. Не удалять результаты и не выполнять refunds автоматически.

Здесь только порядок технических действий, без применения unit/env/маршрутов,
внешних API, заказа и списания кристаллов. Paid E2E NOT AUTHORIZED/NOT RUN.

### Разбор полученного полного preflight JSON

Все7 body_fingerprint действующей БД совпали с dump25.11 при RAW-byte извлечении
тел функций через доверенный pg_restore18 --schema-only без восстановления/файловой
копии схемы. Текстовый universal-newline режим сначала дал ложное отличие CRLF/LF;
окончательное сравнение без нормализации совпало для всех7, изменения тел не выявлены.
RPC delete_persona/delete_persona_photo/reorder_persona_photos проверяют auth.uid и
user_id владельца ДО мутаций. auth.uid читает claims, set_updated_at меняет NEW,
guard проверяет защищённые поля, persona_internal_write_on использует set_config
с transaction-local=true. В изученных цепочках нет HTTP/S3/очередей/sequence calls.
FK: persona_photos CASCADE транзакционен, photoshoots RESTRICT не каскадирует;
custom_rules=0, sequence_defaults=[], RLS включён, authenticated без bypass/super.

Остался узкий пробел: JSON содержит fingerprint тела, но не актуальные владельцы
и proconfig/search_path функций. Они могут меняться без изменения тела. Новый
foreign-mutations-function-settings-editor.sql читает ТОЛЬКО эти метаданные тех же7
функций одним JSON; значения сторонних settings не выводятся, только имена.
Запросить этот результат перед окончательным разрешением мутационного теста.
Полный preflight повторять не требуется. Dashboard rollback-файл подготовлен как
HOLD: все14 результатов в одном JSON, две стороны authenticated/claims, own-row
контроль, assertions on, проверка7 fingerprints, таймауты и ROLLBACK. Структурные
проверки PASS; SQL parser/runtime NOT RUN, production мутации не выполнялись.

### Завершение E2E новой регистрации и следующий SQL-этап

SQL Editor показал владельцу только последний SELECT прежнего preflight:
authenticated.rolsuper=false, rolbypassrls=false. Это НЕ подтверждение безопасности
мутационного теста. Тот же foreign-mutations-preflight-editor.sql преобразован
в один SELECT preflight_json с семью именованными массивами (пустые=[]):
scoped_tables, foreign_keys, rls_policies, triggers, functions, sequence_defaults,
authenticated_role. Семь исходных catalog queries сохранены без изменений;
BEGIN REPEATABLE READ READ ONLY, statement_timeout30s, ROLLBACK сохранены.
Структурные проверки PASS; новый файл в БД не выполнялся, SQL parser/runtime
не проверены. Вставить ВЕСЬ обновлённый файл в SQL Editor postgres и скопировать/
экспортировать целиком JSON-ячейку (не screenshot последнего поля).
После получения JSON агент разбирает side-effect flags и зависимости в прежнем
объёме; при недостаточности данных только точечное уточнение. Готовый Dashboard
rollback-тест выдаётся лишь после подтверждения безопасности. Пока NOT AUTHORIZED.

Третий тестовый аккаунт: владелец подтвердил успешный браузерный POST кнопки,
вход и переход к согласиям. Последующая read-only проверка Admin API:
email_confirmed_at заполнен, last_sign_in_at заполнен. Read-only REST:
offer/privacy/personal_data версии2026-10-15 сохранены, все3 типа присутствуют.
В app journal после применения policy совпадений otp_expired=0; журнал приложения
не доказывает отсутствие ошибок в Supabase Auth Logs, доступных владельцу.
P0 НОВОГО механизма регистрации на закрытом стенде ЗАКРЫТ по browser E2E + данным БД.
Причина СТАРОГО otp_expired НЕ доказана; её не приравнивать к дефекту Referrer-Policy.
Production пока не получил исправления: 4b4d523 обязательно включить в итоговый релиз
вместе с соответствующим Nginx response policy и проверить после закрытой выкладки.

Следующий ручной этап без pooler: Supabase Dashboard > SQL Editor > New query,
роль postgres. Вставить ЦЕЛИКОМ ops/recovery/foreign-mutations-preflight-editor.sql
и выполнить без выделения отдельных строк. Это только READ ONLY catalog preflight,
НЕ foreign-mutations-rollback-editor.sql. Сохранить все наборы результатов (таблицы,
FK, policies, triggers, функции/флаги) для точечного разбора; не публиковать секреты,
если они неожиданно обнаружатся в определениях функций. Пароль не требуется.
При ошибке сообщить только SQLSTATE/текст без чувствительных данных; rollback-тест
не запускать до разбора и отдельного разрешения. Production БД не изменялась.

### Диагностика 403 подтверждения третьего аккаунта

После отдельного согласования применён ТОЛЬКО policy /auth/confirm в закрытом
Nginx: proxy_hide_header Referrer-Policy и add_header Referrer-Policy origin always.
Backup на VPS: /home/photogen/recovery-rc-9e65bb8/nginx.conf.before-confirm-policy-20261129T095921997525Z.
nginx -t PASS, graceful HUP только master текущей closed-unit. Сразу после HUP
первое чтение ещё увидело прежний policy; последующая проверка после завершения
reload подтвердила ровно один Referrer-Policy: origin, synthetic GET200, login200.
Synthetic invalid POST: canonical400, null/foreign/absent403. Оба процесса active.
Токены не использовались, пользователь не подтверждался, app не пересобирался.
Policy origin исключает path/query из Referer по стандарту; фактический Referer
последующего браузерного POST ещё не измерен. Повторить открытие ссылки письма
(обновить документ, чтобы загрузить новый policy), затем нажать кнопку один раз.
Коммит 4b4d523 ОБЯЗАТЕЛЬНО включить в итоговый production-релиз: runtime RC пока
содержит старый route, исправление response header обеспечивается Nginx.

Read-only Admin API: email третьего alias по-прежнему НЕ подтверждён.
Безопасные POST с token_hash=invalid: canonical Origin ->400 upstream400;
null/отсутствующий/чужой/www Origin ->403 upstream403. Следовательно этот отказ
воспроизводится в приложении, Nginx пропускает POST. Host/X-Forwarded-Host заданы
proxy как photogenlab.ru, X-Forwarded-Proto=https; Origin/Referer не переписываются.
Redirect в коде canonical HTTPS, до него запрос с неканоническим Origin не доходит.
Исторический безопасный access log не содержит заголовков/метода/маршрута, поэтому
точный Origin последнего ручного POST не установлен; не считать его измеренным.

Найден дефект: no-referrer на HTML form navigation POST сериализует Origin как null
по https://fetch.spec.whatwg.org/#append-a-request-origin-header . Подготовлены
Referrer-Policy: origin в route и closed Nginx; proxy_hide_header исключает старый
upstream policy/дублирование. Передаётся только origin, не путь/query с token_hash.
Строгая проверка Origin, CSP form-action self и запреты Nginx сохранены.
Целевой handler-тест PASS (мок verifyOtp): GET не потребляет токен, чужой/null/
отсутствующий/http/www Origin запрещён, canonical POST подтверждает один раз и
даёт canonical303. Браузерная автоматизация в локальной среде завершилась таймаутом,
не является PASS и не подтверждает реальные заголовки браузера владельца.
Активный RC/конфигурация НЕ изменены, сборки не было. Следующий минимальный шаг:
применить только исправленный response policy к /auth/confirm в закрытом Nginx
после nginx -t, затем браузерный повтор; исходный route включить в будущий релиз.
Это не требует отключения CSRF или административного подтверждения/email resend.

### Независимое завершение подготовки запуска и отката

Дополнение: workflow сохраняет PM2 только ПОСЛЕ успешного health check; откат
теперь проверяет восстановленное приложение. При ошибке восстановления не сохраняет
нерабочий PM2 dump и не удаляет релизы. Все smoke HTTP-запросы ограничены connect2s/
total3s, проверяют /login; candidate запускается с чистым окружением. Общий лимит
job 35 минут оставляет время для установки зависимостей, bounded build до20мин и
отката. Это будущий production workflow, НЕ средство бесплатного тестового запуска:
его candidate получает production env, запуск допустим только после всех release gates.
Два новых теста реального shell-обработчика workflow с заглушками PASS: успешный откат
с save после health и три отказа (link/start/health) без save/cleanup. YAML/Bash syntax
и сетевые timeout-параметры PASS. Предыдущие 9 тестов не повторялись.

Пока владелец проверяет третью регистрацию, активный стенд и Auth не менялись.
Исправлен switch-release.sh: ERR наследуется внутри функций (`set -E`), иначе
неудачный старт мог обходить rollback; восстановленный релиз теперь проходит health check.
В workflow оба запуска (переключение и откат) используют прямой Next.js loopback
и очищенное окружение. Прерывание photogen-build останавливает всю build-unit через EXIT cleanup.

9/9 изолированных тестов tests/recovery-operations.test.py PASS: переключение,
ошибки старта/health, первоначальный rollback target, отсутствие зависимостей,
успех/ошибка сборки и оба порога диска. Bash syntax скриптов и встроенного workflow,
YAML и проверки loopback/clean env PASS. Только синтетические файлы и заглушки
PM2/systemd/curl в отдельном каталоге; production env не читался. Эти тесты не
подтверждают реальные привилегии sudo/systemd, запуск PM2 или доставку webhook.
Скрипты переключения и workflow не применены. RC 9e65bb8 не пересобирался.

Публичный запуск остаётся NO-GO: нужны результат третьей регистрации,
read-only SQL preflight из Dashboard и его разбор до отдельно разрешённого rollback-теста,
доверенный CA для PostgreSQL, решение Replicate webhook secret и CloudPayments,
самостоятельные зависимости постоянного релиза и согласование переключения/публичного доступа.

RC 9e65bb8 уже перезапущен сегодня на 120 минут; signup/confirm доступны, третий
согласованный alias свободен. Повторного запуска, сборки и повторения пройденных
live-тестов в этом этапе не было. Владелец применил Confirm signup template;
сквозное подтверждение третьего аккаунта ещё не проверено. Светлая тема login:
низкая контрастность — некритичный UX-дефект, не исправлялся.

### Безопасность и SQL без pooler

Открыть Supabase Dashboard > SQL Editor, роль postgres, вставить ВЕСЬ
foreign-mutations-preflight-editor.sql. Он не содержит psql metacommands,
выполняется в READ ONLY с ROLLBACK, читает только каталоги. Перед запуском не
выделять отдельные строки. Предоставить все result sets: FK-каскады, policies,
триггеры и флаги функций. Это не доказательство отсутствия side effects; dynamic
SQL/внешние вызовы/неполные зависимости требуют точечного разбора. Не запускать
rollback-тест, пока preflight не разобран и нет отдельного разрешения.

foreign-mutations-rollback-editor.sql подготовлен как следующий отдельный этап:
заменить два email placeholders только согласованными существующими тестовыми
адресами. authenticated + реальные claims, assertions включены, контроль own-row,
обе стороны, ROLLBACK. Сейчас НЕ ВЫПОЛНЕН. Сохранить старые и тестовые данные.

TLS PostgreSQL: скачать Root Certificate через Database Settings > SSL Configuration.
Не доверять CA, полученному только из непроверенного серверного handshake.
verify-supabase-tls.sh проверяет цепочку и hostname без пароля; затем psql использовать
sslmode=verify-full sslrootcert=/trusted/path/root.crt с параметрами из Connect.
Непрохождение verify-full — STOP, не возвращаться к отключению проверки. Это не
исправляет автоматически password authentication failed; SQL Editor обходит этот
блокер без сброса пароля. Источник: https://supabase.com/docs/guides/database/psql

### Одна контролируемая генерация — план, НЕ разрешение запуска

NO-GO до сквозной регистрации/согласий, SQL-разбора, нового webhook signing secret
и отдельного согласования бюджета. Использовать только новую тестовую персону с
доступными синтетическими references; старые снимки не использовать. Заранее
зафиксировать один photoshoot, модель, requested_images_count, стоимость и лимит
времени. Одна фотосессия может запускать несколько predictions, это не «один API call».
Отключить cron/автоповторы; разрешить только нужный тестовый маршрут/Server Action
в отдельной закрытой сессии после согласования. Real token не добавлять в текущий
бесплатный стенд. CloudPayments остаётся off, не обходить оплату изменением БД.

Цепочка по коду: ownership/consents/references -> атомарный claim -> dispatch attempt
-> Replicate prediction IDs -> проверенный webhook -> GET результата провайдера
-> private PUT нового S3 -> idempotent record result -> точное число результатов
-> signed GET/UI. Контроль успеха: ожидаемое число внутренних keys, completed,
объекты существуют, signed read доступен только владельцу. При timeout/ambiguous
не запускать второй prediction/повтор оплаты: сверить сохранённые IDs вручную.

Webhook signing secret НЕ ротирован, endpoint не открыт, доставка в закрытый
SSH-only стенд невозможна извне. /api/ai/status в generating в основном читает
сохранённые results и не обеспечивает recovery всех output из Replicate.
GeneratedPhotoshootsPoller только refresh UI. В adapter есть синхронный wait-path,
но готового безопасного operator entrypoint для него нет. Поэтому polling fallback
НЕ считать готовым; без нового webhook/отдельного согласования альтернативы платный
тест не запускать. Никакие provider API в этом этапе не вызывались.

### CloudPayments

30 новых целевых тестов PASS (проверка HMAC Replicate и source-тесты платежей,
worker, RUB recovery/refund). Они не выполняют production SQL и не доказывают
актуальность функций БД или доступность merchant terminal. По коду: HMAC raw body
проверяется до service-role RPC; process notification сверяет invoice/amount/currency,
использует row locks/unique constraints; повтор Pay не должен дублировать обработку,
Fail не отменяет успех. Pay webhook сам генерацию не запускает; отдельный worker
берёт succeeded/queued, проверяет payment linkage, consents, refund gate и claim.
Unknown dispatch не должен повторяться автоматически. Реальная конкурентность
и идемпотентность БД остаются NOT RUN до SQL-теста.

Ротация и merchant status заблокированы учебной платформой (90 дней/10 платежей,
без кабинета). Не использовать прежние потенциально скомпрометированные credentials
для открытия платежей. Нужен владелец/платформа: актуальность terminal, остаток
лимита, доступ/ротация secret, сверка старого pending payment. checkout=off,
payments/webhook/cron запрещены. Новые записи invoices/charges/refunds не создавались.

### Инфраструктура, выпуск и откат

Подготовлены photogen-build и ограниченный sudoers-ПРИМЕР. На VPS они НЕ установлены,
прав пользователя photogen не меняли. Root-owned wrapper запускает npm build как
photogen в systemd cgroup (PrivateNetwork, 1500M/1500M, TasksMax128, 20min,
порог диска2ГиБ), без raw stdout/stderr. Workflow вручную gated, проверяет helper и
самостоятельность зависимостей текущего релиза ДО cleanup. Wrapper требует отдельного
одобрения root-owned установки и узкого разрешения sudo; без него Actions fail closed.
Не выдавать photogen общий sudo и не запускать root-скрипт из app-writable каталога.

Текущий RC использует bind mount node_modules старого c3bafad-релиза. Перед постоянным
переключением нужен самостоятельный node_modules из неизменённого lock-файла в
новом релизе. Пока этого нет — НЕ применять cleanup старых релизов. Достаточность
диска пересчитать перед этим шагом; зависимости не копировались и не устанавливались.

switch-release.sh подготовлен, НЕ запускался: explicit --approved-switch, проверка
BUILD_ID/dependencies/env, atomic current, PM2 loopback, health /login; при ошибке
возвращает предыдущую ссылку/процесс. При первом переключении без current четвёртый
аргумент — явно выбранный старый rollback-релиз. Ни удаления релизов, ни DB rollback,
ни открытия firewall, ни PM2 save этот скрипт не делает. Проверены Bash syntax и
изолированные сценарии с заглушками; реальное переключение НЕ выполнялось.

Последовательность выпуска: готовность gates -> одобрение push/релиза -> собственные
dependencies/ограниченная сборка -> закрытый smoke/сравнение BUILD_ID -> явное
переключение с указанным rollback -> новый browser regression -> только потом отдельное
разрешение public listeners/firewall. Оба релиза сохранить. Отзыв legacy Supabase keys
только после подтверждения всех потребителей (включая browser/Actions) на новых keys.

TLS renewal: предпочтительно после согласованного открытия порт80 обслуживать ТОЛЬКО
ACME webroot через tls-http01.conf.disabled; остальные запросы перенаправлять на
canonical HTTPS. Это не требует хранения DNS credentials. Затем согласованно:
certbot reconfigure --cert-name photogenlab.ru --webroot -w /var/www/letsencrypt
и root-owned deploy hook tls-renewed.sh, проверка renew --dry-run, certbot.timer.
До открытия80 оставляем manual DNS-01; timer сам manual challenge не выполнит.
Не устанавливать DNS plugin с широким API password как молчаливый обход ограничений.
Срок текущего сертификата 25.02.2027; автоматизацию завершить заранее.
Источник: https://eff-certbot.readthedocs.io/en/stable/using.html#renewing-certificates

### Go / No-Go

| Gate | Статус |
|---|---|
| RC build, закрытый HTTPS, профиль/logout первого аккаунта | PASS по выполненным тестам |
| Новый Confirm signup template | Browser E2E + read-only email/3 consents PASS на стенде; production 4b4d523 обязателен |
| SQL Editor preflight и чужие мутации/RPC | Подготовлены, NOT RUN |
| Старые медиа | Записи сохранены, guard/UI подготовлены; новые references проверены ранее |
| Replicate token / S3 / Supabase API keys | Ранее проверены, не перепроверялись |
| Webhook signing secret и внешняя доставка | BLOCKED |
| Платная E2E генерация | NOT AUTHORIZED / NOT RUN |
| CloudPayments / cron | DISABLED; live readiness не подтверждена |
| Actions/helper, постоянный PM2, самостоятельные dependencies | PREPARED, NOT APPLIED |
| TLS renewal | План и конфиг подготовлены, автоматизация NOT APPLIED |
| Публичный запуск | NO-GO |

Пакет владельцу по порядку: (1) одна браузерная регистрация третьего alias, GET landing
без кнопки -> проверка статуса -> кнопка; (2) SQL Editor preflight results, отдельно
одобрить rollback-тест после разбора; скачать официальный CA при возвращении к pooler;
(3) ответы Replicate Support и учебной платформы по credentials/terminal; (4) одобрение
узкой установки build helper/Actions credentials, постоянного релиза и затем отдельного
контролируемого платного теста; (5) только после gates — public cutover и HTTP01 renewal.

## Актуальное состояние автономной подготовки — 28.11.2026

Этот раздел имеет приоритет над историческими контрольными точками ниже.

### Дополнение: закрытая выкладка RC 9e65bb8

Владелец подтвердил браузерный PASS первого тестового аккаунта на RC: вход,
профиль, персона, фото, обновление страницы, logout без Ctrl+F5. Дополнительный
некритичный UX-дефект: низкая контрастность текста карточки авторизации в светлой
теме; отдельная задача после восстановления, стили сейчас не изменять.

После отдельного согласования создан /srv/photogen/releases/rc-9e65bb8 из git archive
точного коммита. Исходный c3bafad-релиз сохранён, current не переключался.
Единственная новая production-сборка успешна (58 с, exit 0) с PrivateNetwork=yes,
MemoryMax/MemorySwapMax 1500M, TasksMax 128, RuntimeMaxSec 1200 и контролем диска.
Зависимости подключены read-only bind mount; копий node_modules и секретов нет.
Пик RAM 1500 МиБ, swap около 294 МиБ; свободно 7,2 ГБ. В 35 клиентских файлах
точных/URL-encoded значений проверенных серверных секретов не найдено. Это не
полный анализ всех возможных преобразований секретов.

Runtime RC запущен временно на 60 минут, с фильтрованным env через bind mount,
без платных credentials после загрузки Next.js env (guard PASS), без PM2 persistence.
Unit names: photogen-rc-9e65bb8-app и photogen-rc-9e65bb8-nginx.
Остановка: sudo systemctl stop photogen-rc-9e65bb8-nginx photogen-rc-9e65bb8-app.
Сокет /home/photogen-admin/photogen-functional.sock сохранён (0600).
Nginx RC конфигурация в /home/photogen/recovery-rc-9e65bb8; не установлена в
системные sites-enabled. Публичные listeners/firewall/DNS не изменены.

На новом RC проверены: profile/personas/photo API и signed GET обоих тестовых
аккаунтов; чужой photo API возвращает 404 в обе стороны; logout возвращает
canonical HTTPS 303; callback при подменённом host возвращает canonical адрес;
confirm GET с синтетическим hash не расходует токен, чужой Origin POST — 403.
Edge-блокировки AI/payment/internal и Server Actions — 403 без upstream.
Сессии, созданные регрессионным тестом, завершены через logout; браузеру может
потребоваться новый вход. Данные тестовых персон/фото не изменялись.

Ручной пакет: прежний SSH Unix-socket tunnel на localhost:443 и Windows hosts;
войти каждым тестовым аккаунтом, проверить профиль/анкеты/фото/refresh и logout
без Ctrl+F5. Email P0 требует отдельного разрешения применения confirm-signup.html
в Supabase и одной новой регистрации на согласованный свободный alias; старые
подтверждённые аккаунты не пересоздавать. После нового письма открыть landing,
проверить, что email ещё не подтверждён до кнопки; нажать один раз, проверить
подтверждение/вход. Без этого email P0 остаётся OPEN. SQL-тест отложен владельцем.

Следующие исторические записи о неуспешной staging-сборке относятся к прежнему
стенду с symlink; они не отменяют успешную RC-сборку с bind mount выше.
Ветка recovery/vps-kit содержит callback 62aaef2 и новые локальные исправления;
production/VPS-релиз не изменён. Push, деплой и открытие сайта не выполнялись.

Подготовлено в коде:
- canonical HTTPS callback и logout 303 на /login, без доверия request host;
- /auth/confirm: GET показывает кнопку и не расходует токен, POST с same-origin
  проверкой выполняет verifyOtp. Шаблон confirm-signup.html — только для отдельного
  ручного применения после выкладки маршрута, не изменяет Supabase сам;
- предварительные ownership-проверки до update/delete/reorder/default API;
- HEAD-проверка приватных медиа: 404 даёт состояние недоступности, ошибки доступа
  и сети не объявляются потерей. Ссылки на недоступные фото не подписываются;
- утраченные фото сохраняются в БД и показываются как недоступные. Для повторной
  загрузки без удаления старых записей использовать новую персону (лимит старой
  персоны остаётся прежним). Создание заказа, RUB checkout, оплата кристаллами и
  запуск генерации/обучения проверяют references до платного/изменяющего действия;
- HEAD не устраняет гонку между проверкой и оплатой. Гарантия атомарности между
  S3/БД/провайдером не заявляется; не включать lifecycle-удаление используемых объектов;
- исторические внешние provider URL не считаются восстановленными результатами.

Подготовлено в инфраструктурных файлах, НЕ применено:
- nginx.conf по умолчанию CLOSED: только 127.0.0.1:8443, все Server Actions,
  платные API, webhook, cron/RSS запрещены. Это промежуточная конфигурация, не
  полноценный публичный production-доступ; расширение маршрутов — отдельное решение;
- адресный multipart limit 16m, безопасный access log без URL/query, буферы 16k
  для cookies. Причина прежнего 502 не доказана; буферы — профилактика, не root cause;
- include photogen-proxy.inc установить отдельно в /etc/nginx/photogen-proxy.inc;
- ecosystem.config.cjs запускает loopback launcher без значений секретов в PM2,
  логи процесса подавлены до отдельного внедрения структурированной диагностики;
- workflow теперь только workflow_dispatch с явным confirm_production_deploy=true
  на main. Автодеплой по push отключён в подготовленном файле, GitHub не изменён.
  Перед реальным запуском нужны отдельные SSH credentials Actions, fingerprint,
  vars, core.sshCommand репозитория на новый read-only deploy key/known_hosts.
  Ограниченная сборка проверена ранее отдельно; ресурсный профиль обновлённого
  workflow и нового релиза ещё НЕ проверен. Не считать workflow готовым к запуску.

Доказательства: 12 целевых unit/mock-тестов PASS; полный tsc --noEmit PASS;
целевой ESLint новых auth/storage модулей PASS; nginx -t staged-конфига PASS;
Bash/JS синтаксис и ручной workflow gate проверены. Одна изолированная validation
сборка нового исходного комплекта с синтетическим env остановилась до компиляции:
Turbopack отвергает node_modules symlink за пределы staging root. Это блокер стенда,
а не доказанная ошибка кода. Автоповтора не было; unit остановлен. Для следующей
согласованной сборки использовать read-only bind mount существующих зависимостей
вместо symlink, без копирования секретов/зависимостей и без изменения production.
Успешная новая сборка и браузерный регрессионный тест пока отсутствуют.
Старые успешные live-тесты не
повторялись; SQL-тест имеет только статические проверки, без PASS на действующей БД.

Единый пакет ручных действий/блокеров публичного запуска:
1. Владелец сверяет Connect Session pooler; при совпадении — Supabase Support по
   password authentication failed. Доверенный CA брать у Supabase, не отключать TLS.
   Затем одна psql-сессия: \i foreign-mutations-preflight.sql, разбор результатов,
   отдельное согласование, \set test1_email / \set test2_email и только потом
   \i foreign-mutations-rollback.sql. Пароль интерактивный, не записывать.
2. P0 email: проверить Confirm signup template и SMTP link tracking. После
   согласованной закрытой выкладки /auth/confirm применить подготовленный шаблон,
   проверить свежую регистрацию/одноразовость/сессию. Причина otp_expired пока
   не доказана, подготовленная защита от prefetch не является закрытием P0.
3. Ответ Replicate Support по ротации default webhook secret. Старое значение
   не использовать. CloudPayments ограничен учебной платформой, ротация отложена;
   checkout=off, оплаты/webhook/cron остаются закрытыми. Проверки токенов уже пройдены,
   повторных платных или API-проверок в автономной подготовке не было.
4. Отдельное согласование единого релиза, новой production-сборки с актуальными
   публичными параметрами, закрытого браузерного регресса и позднее публичного доступа.
   Legacy Supabase keys отзывать только после подтверждённого перехода потребителей.
5. TLS DNS-01 renewal автоматизировать до 25.02.2027. Пока manual renewal:
   certbot timer сам не решает необходимость DNS challenge. Секреты DNS не создавать
   и не копировать без согласования. Тестовые аккаунты/данные не удалять.

Итог: подготовлен release candidate, публичный запуск BLOCKED. Отсутствие live
SQL-тестов, сквозного email-теста, ротации webhook и закрытого регресса нельзя
заменять unit-тестами или административным подтверждением аккаунта.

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

### Контрольная точка функциональных тестов 28.11.2026

SQL preflight/rollback-тест временно BLOCKED: ручной Session pooler возвращает
password authentication failed после двух попыток с подтверждённым владельцем
актуальным паролем. Согласованные параметры совпадают с ранее успешными:
aws-1-eu-west-1.pooler.supabase.com:5432, postgres.mwcrdfohhkfavezdfpcc, postgres.
TCP с VPS доступен. Строгая TLS-проверка отдельно выявила verify code 19;
sslmode=require этого не проверяет, поэтому это не доказанная причина отказа пароля.
Пароль не сбрасывать и не сохранять; попытки не повторять автоматически.
Перед возобновлением владелец сверяет Connect > Session pooler и при необходимости
обращается в Supabase Support. Для verify-full потребуется доверенный официальный CA,
проверку TLS не отключать ради обхода. Все security mutation-тесты остаются NOT RUN.

Независимая подготовка продолжается без публичного запуска: callback 62aaef2 уже
в локальном коммите; logout-redirect/UI требует отдельного согласованного исправления;
production Nginx должен получить адресный лимит фото 16m; TLS renewal автоматизировать
до 25.02.2027. Preflight сужен до целевых RPC, FK-каскадов и связанных функций;
dynamic SQL/неполные зависимости требуют ручного разбора, автоматического PASS нет.
Деплой, повторная сборка, отзыв legacy keys и очистка тестовых данных не разрешены
этой контрольной точкой. Независимые подготовительные изменения не снимают P0 регистрации.

Две согласованные тестовые персоны RECOVERY-TEST-1/2 активны; анкеты сохранены,
по одной записи фото и соответствующему приватному S3-объекту у каждого аккаунта.
Проверено: чужие personas/persona_photos скрыты RLS, API чужой персоны и её фото
отказывает в обе стороны, чужие signed URLs API не выдаёт, анонимный S3 GET — 403.
Проверка запрещённых изменений/удалений пока только статическая: реальные запросы
на чужие объекты не выполнялись, чтобы при дефекте не изменить/удалить данные.
Требуется отдельный безопасный rollback-тест SQL/RPC перед закрытием этого пункта.
Уточнение: изолированные mock-тесты PATCH persona, DELETE persona/photo и PUT
reorder в обе стороны подтверждают отказ после ошибки нижележащего SQL/RPC и
отсутствие S3-вызовов; без сессии отказ происходит до мутаций. Но для чужого
авторизованного пользователя API вызывает update/RPC без отдельного предварительного
ownership SELECT. Требование «ноль вызовов мутаций до проверки владельца в API»
не выполнено; защита зависит от RLS и ownership внутри RPC. В дампе delete/reorder
RPC проверяют auth.uid и владельца до SQL-мутаций. Динамический SQL-тест пока
НЕ ВЫПОЛНЕН: пароль БД не сохранён. Подготовлен приватный
/home/photogen/recovery-functional/foreign-mutations-rollback.sql (0600),
authenticated + реальные claims двух тестовых аккаунтов, обе стороны, ROLLBACK.
Тестовые аккаунты, персоны и объекты сохранять до отдельного согласования очистки.

Открытые задачи: P0 otp_expired; ближайший релиз с callback 62aaef2;
logout завершает сессию, но UI иногда требует обновления (причина не установлена);
перенести ограниченный лимит multipart-загрузки 16m из закрытого Nginx в production
(приложение сохраняет лимит файла 15 МиБ); прежний 502 не воспроизведён, причина
не доказана — сохранять безопасную диагностику. Публичный доступ пока запрещён.

### P0 — подтверждение email перед публичной регистрацией

У второго recovery-тестового аккаунта свежие ссылки подтверждения возвращают
otp_expired / One-time token not found. Публичную регистрацию не открывать до
установления причины и успешной сквозной проверки новой ссылки. Административное
подтверждение только согласованного тестового аккаунта не закрывает этот P0.
В ближайший релиз включить локальный коммит 62aaef2: canonical origin для callback,
включая ошибки, без доверия Host/forwarded headers. Он ещё не развёрнут и сам по
себе не исправляет недействительный email token. Глобальные Auth-настройки не менять.

### P1 — обязательная задача перед публичным запуском после утраты S3

Реализация требует отдельного согласования; пока только план:
- обработать отсутствие старых медиа;
- исключить утраченные reference-изображения из генерации;
- обеспечить повторную загрузку фотографий;
- предотвратить оплату заказов, которые невозможно выполнить;
- информировать затронутых пользователей.

Все существующие записи сохранять. Не считать данные тестовыми без подтверждения.
До решения P1 не открывать публичные заказы и платежи. Создание нового S3
выполняется владельцем вручную; дальнейшие действия — после подтверждения готовности.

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
