# Mattermost Christmas

Плагин добавляет падающий снег и статичную гирлянду в интерфейс каналов Mattermost 11.7.0 и новее.

## Установка

1. Соберите архив командой `make dist`. Используйте версии Go и Node.js из `go.mod` и `.nvmrc`.
2. Для загрузки архива на свой сервер включите `PluginSettings.EnableUploads` в `config.json` или задайте `MM_PLUGINSETTINGS_ENABLEUPLOADS=true`. Перезапустите Mattermost после изменения.
3. Загрузите архив `dist/mattermost-plugin-christmas-<версия>.tar.gz` в **System Console → Plugins → Plugin Management** и включите плагин.
4. Выберите **Snow intensity** в **System Console → Plugins → Mattermost Christmas**. Доступны **Light**, **Medium** и **High**. По умолчанию выбран **Light**. Сохраните изменения, чтобы обновить плотность снега у пользователей.

Для выключения снега и гирлянды отключите плагин в **Plugin Management**.

Гирлянда занимает отдельную полоску вверху, в том числе в узком окне. Снег падает в верхней части окна, а на узком экране отображается половина снежинок. Анимация останавливается в фоновой вкладке и скрывается при включённом системном предпочтении «Уменьшить движение».

## Проверки

```bash
make apply
SKIP_DOCKER_TESTS=1 go test ./server/... ./build/...
cd webapp
npm ci
npm run lint
npm run check-types
npm test -- --runInBand --no-watchman
```

`make test` также запускает интеграционные тесты на Mattermost в Docker.
