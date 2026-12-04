export class ApiError extends Error {
  constructor(message, { status = 0, code = 'request_failed', requestId = null, fields = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.fields = fields;
  }
}

function normalizeValidationDetails(details) {
  const fields = new Map();
  let formMessage;

  for (const entry of details) {
    if (typeof entry?.msg !== 'string' || !entry.msg.trim()) continue;

    const path = Array.isArray(entry.loc) ? entry.loc.slice(1) : [];
    if (!path.length || entry.type === 'json_invalid') {
      formMessage ??= entry.msg;
      continue;
    }

    const field = path.join('.');
    const previousMessage = fields.get(field);
    fields.set(field, previousMessage ? `${previousMessage} ${entry.msg}` : entry.msg);
  }

  return {
    message: formMessage ?? 'Check the submitted values and try again.',
    fields: fields.size ? Object.fromEntries(fields) : null,
  };
}

export default async function requestJson(path, { method = 'GET', body, headers, signal } = {}) {
  const { origin } = window.location;
  let url;
  try {
    url = new URL(path, origin);
  } catch {
    throw new ApiError('The API path is invalid.', { code: 'invalid_path' });
  }
  if (url.origin !== origin || !/^\/(api|auth)(\/|$)/.test(url.pathname)) {
    throw new ApiError('Use a same-origin API or authentication path.', { code: 'invalid_path' });
  }

  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept', 'application/json');
  if (body !== undefined) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  let response;
  try {
    response = await fetch(`${url.pathname}${url.search}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      mode: 'same-origin',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Unable to reach the service. Please try again.', { code: 'network_error' });
  }

  const { status } = response;
  const headerId = response.headers.get('X-Request-ID');
  if (response.ok && (status === 204 || status === 205 || method.toUpperCase() === 'HEAD')) {
    return { data: null, requestId: headerId };
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    const message = response.ok ? 'The service returned an invalid response.' : 'The request failed.';
    throw new ApiError(message, {
      status, requestId: headerId, code: response.ok ? 'invalid_response' : 'request_failed',
    });
  }

  const details = data?.error ?? data?.detail ?? data;
  const requestId = headerId ?? data?.request_id ?? details?.request_id ?? null;
  if (!response.ok) {
    if (Array.isArray(details)) {
      const { message, fields } = normalizeValidationDetails(details);
      throw new ApiError(message, { status, requestId, code: 'validation_error', fields });
    }
    const message = typeof details === 'string' ? details : details?.message;
    throw new ApiError(message || 'The request failed.', {
      status, requestId, code: details?.code, fields: details?.field_errors ?? details?.fields,
    });
  }
  return { data, requestId };
}
