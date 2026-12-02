// ----- Web app API (POST, protected by the webhook's Header Auth). Body: { action, ...params } -----
const body = $input.first().json.body || {};
try {
  const result = applyAction(body, 'web');
  return [{ json: { ok: true, result: result ?? null, ...stateView() } }];
} catch (e) {
  return [{ json: { ok: false, error: e.message, ...stateView() } }];
}
