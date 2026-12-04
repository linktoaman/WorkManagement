/** @jest-environment node */

import requestJson from './client.js';

let fetchMock;
let originalFetch;

beforeEach(() => {
  globalThis.window = { location: new URL('http://localhost:5173/') };
  originalFetch = globalThis.fetch;
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  delete globalThis.window;
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-003: Verifies same-origin JSON and request IDs. */
test('requests API JSON with same-origin cookies and disables caching', async () => {
  const payload = { status: 'ok' };
  fetchMock.mockResolvedValue(Response.json(payload, { headers: { 'X-Request-ID': 'request-1' } }));

  await expect(requestJson('/api/health')).resolves.toEqual({ data: payload, requestId: 'request-1' });
  expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.objectContaining({
    method: 'GET', credentials: 'same-origin', mode: 'same-origin', cache: 'no-store',
  }));
  expect(fetchMock.mock.calls[0][1].headers.get('Accept')).toBe('application/json');
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-003: Verifies structured error normalization. */
test('normalizes API errors with their request ID and field messages', async () => {
  const fields = { title: 'Enter a title.' };
  fetchMock.mockResolvedValue(Response.json({
    error: { code: 'invalid_input', message: 'Check the form.', fields }, request_id: 'request-2',
  }, { status: 422 }));

  await expect(requestJson('/api/items', { method: 'POST', body: { title: '' } })).rejects.toMatchObject({
    name: 'ApiError', status: 422, code: 'invalid_input', message: 'Check the form.', fields,
    requestId: 'request-2',
  });
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-004: Maps validation messages to form fields. */
test('normalizes FastAPI field validation errors and preserves the request ID', async () => {
  fetchMock.mockResolvedValue(Response.json({
    detail: [
      { loc: ['body', 'title'], msg: 'Enter a title.' },
      { loc: ['body', 'items', 0, 'name'], msg: 'Enter a name.' },
      { loc: ['query', 'limit'], msg: 'Use a positive limit.' },
    ],
  }, { status: 422, headers: { 'X-Request-ID': 'request-3' } }));

  await expect(requestJson('/api/items')).rejects.toMatchObject({
    status: 422,
    code: 'validation_error',
    requestId: 'request-3',
    message: 'Check the submitted values and try again.',
    fields: {
      title: 'Enter a title.',
      'items.0.name': 'Enter a name.',
      limit: 'Use a positive limit.',
    },
  });
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-004: Keeps body-wide errors at form level. */
test('preserves a form-level validation error with no corresponding field', async () => {
  fetchMock.mockResolvedValue(Response.json({
    detail: [{ loc: ['body', 3], type: 'json_invalid', msg: 'JSON decode error.' }],
    request_id: 'request-4',
  }, { status: 422 }));

  await expect(requestJson('/api/items')).rejects.toMatchObject({
    requestId: 'request-4', message: 'JSON decode error.', fields: null,
  });
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-003: Verifies cross-origin calls stay blocked. */
test('rejects a cross-origin URL before fetching', async () => {
  await expect(requestJson('https://example.invalid/api/health')).rejects.toMatchObject({
    code: 'invalid_path',
  });
  expect(fetchMock).not.toHaveBeenCalled();
});
