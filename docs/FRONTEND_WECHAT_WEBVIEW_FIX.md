# Frontend WeChat WebView Fix

Date: 2026-07-19

## Scope

- Added `src/utils/client-id.ts` with a browser-compatible client ID generator.
- Replaced direct `crypto.randomUUID()` calls in the HTTP client, API modules, and agent views.
- Updated the WeChat test-account login page to use the current backend flow:
  scan the fixed QR code, send `验证码` to the test account, then enter the returned six-digit code.
- Removed the prefilled test verification code.

## Reason

Some WeChat WebView versions expose `crypto` but do not implement
`crypto.randomUUID()`. The old request interceptor threw before sending the
WeChat challenge request. `createClientId()` uses `randomUUID` when available,
then `getRandomValues`, and finally a non-cryptographic unique fallback for
request and idempotency identifiers.

## Verification

- Local Vite server: `http://127.0.0.1:5173`.
- `POST /api/v1/auth/wechat/challenges` through the local proxy returned `201`.
- The WeChat login tab initialized without the `crypto.randomUUID` error.
- Vite production build completed successfully.

## Remaining Checks

`npm run typecheck` still reports existing issues outside this change:

- Missing `dhtmlx-gantt` module/type declarations in `GanttBoard.vue`.
- Two `ReminderChannel` indexing errors in `NotificationsView.vue`.
