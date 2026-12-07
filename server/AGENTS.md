# AGENTS.md (server)

`server/plugin.go` serves the snow density for authenticated users and broadcasts an invalidation event after the setting changes.

## Security

On `/plugins/{id}/...` requests the server strips spoofed `Mattermost-User-ID` and `Mattermost-Plugin-ID` headers, sets `Mattermost-User-ID` only for a valid session, and checks CSRF tokens on cookie-authenticated non-GET requests. The plugin verifies the caller on each route.

- Take the acting user only from the `Mattermost-User-ID` header, never from the body, query or path.
- Check the permission for the resource being read or changed. Channel actions use channel permissions, team actions use team permissions, and system-wide actions use `model.PermissionManageSystem`. For a post, file or thread, check its channel.
- When a feature has several entry points, share its permission checks across them.
- KV records are shared by all users of the plugin: key per-user data by user ID and check ownership on every access.
- Slash commands: the server only checks that the user can post in the channel. Admin subcommands check permissions themselves; replies stay ephemeral unless the channel should see them.
- For an external webhook, verify callers with a generated secret compared via `crypto/subtle.ConstantTimeCompare`, or the provider's HMAC over the raw body. Reject calls while the secret is unset and read it from a header.
- Requests from other plugins have an empty `Mattermost-User-ID` and the caller in `Mattermost-Plugin-ID`; routes for them check an allowlist.
- `public/` is served to anyone. Never put secrets or private data there.
- Interactive actions, dialog submissions and `post.Props` in hooks are user-controlled. Re-check permissions, and identify the plugin's own posts by `post.UserId`, not by a prop.
- Validate IDs with `model.IsValidId`, check enums and lengths, cap request bodies, and cap page sizes.
- `PublishWebSocketEvent` payloads are readable by every recipient: broadcast to a `ChannelId` or `UserId`, never to all users unless the data is public.
- Log error causes on the server and return generic client messages.
- SQL uses placeholders; no user input in `os/exec`; check user-supplied path parts with `filepath.IsLocal`.
- Outbound HTTP uses a client with a timeout. User-supplied URLs must be `https` and on an allowlist, so the plugin can't reach internal services. Never forward Mattermost tokens.
- Settings holding credentials get `"secret": true`. Encrypt per-user OAuth tokens before storing them (AES-GCM, key from a generated setting). Never return plugin config to non-admins.
- Audit state changes and denied attempts with `plugin.MakeAuditRecordWithContext` and `p.API.LogAuditRec`. Record validated IDs and omit content, credentials and config.
- KV read-modify-write uses `SetAtomicWithRetries`; background jobs use `cluster.Schedule`. The plugin runs on every cluster node.
- Inline hooks (`MessageWillBePosted`, `MessageWillBeUpdated`, `FileWillBeUploaded`) block the user's request: keep them fast. Goroutines you start need their own `recover`.
- Before releasing: `go run golang.org/x/vuln/cmd/govulncheck@latest ./...`.

## Tests

- **Integration tests** cover Mattermost authentication, configuration and activation. See `TestSnowEndpoint` in `server/plugin_test.go`. `testhelper.Setup(t)` starts Postgres and Mattermost via testcontainers and deploys the bundle from `dist/`. Group related assertions in one test because `Setup` resets the server.
- **Unit tests** exercise local behavior through `httptest` or a plugin API mock for cases that are difficult to reproduce through a real server.
- Every new route gets a test for the denied case (401/403), not just the happy path.
- testify `require`/`assert`, table-driven when there's more than one case of the same shape, no new test or mocking libraries. Don't assert implementation details like validation order.

Integration test caveats:
- There's no build tag, so `go test ./...` includes them and fails without Docker. `SKIP_DOCKER_TESTS=1` skips them. `MM_TEST_IMAGE` overrides the default `mattermost-enterprise-edition:latest` image; CI also runs them against the `min_server_version` image.
- They test whatever bundle is in `dist/`, which must be linux/amd64. After a server change, rebuild before running one by hand:
  ```bash
  make apply server bundle MM_SERVICESETTINGS_ENABLEDEVELOPER=true DEFAULT_GOOS=linux DEFAULT_GOARCH=amd64
  go test ./server -run '^TestSnowEndpoint$'
  ```
  This needs an existing `webapp/dist`; use `make dist` with the same variables the first time.
