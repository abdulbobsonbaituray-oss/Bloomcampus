import { clearGmailAccessToken } from '../firebase';

export interface GmailSendPayload {
  to: string;
  subject: string;
  body: string;
  replyTo?: string;
}

export interface GmailSendResult {
  ok: boolean;
  messageId?: string;
  needsReconnect?: boolean;
  error?: string;
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function stripHeaderCRLF(value: string): string {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeRfc2047Subject(subject: string): string {
  const clean = stripHeaderCRLF(subject);
  // Use plain ASCII when safe; RFC 2047 UTF-8 base64 when non-ASCII (e.g., emojis or accents)
  if (/^[\x20-\x7E]*$/.test(clean)) {
    return clean;
  }
  const bytes = new TextEncoder().encode(clean);
  return `=?UTF-8?B?${bytesToBase64(bytes)}?=`;
}

export function buildGmailMimeMessage(payload: GmailSendPayload): string {
  const safeTo = stripHeaderCRLF(payload.to);
  const safeSubject = encodeRfc2047Subject(payload.subject || 'BloomCampus Message');
  const safeBody = String(payload.body || '').replace(/\r?\n/g, '\r\n');
  const bodyBase64 = bytesToBase64(new TextEncoder().encode(safeBody));
  const wrappedBody = bodyBase64.match(/.{1,76}/g)?.join('\r\n') || bodyBase64;

  const headers = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
  ];

  const safeReplyTo = payload.replyTo ? stripHeaderCRLF(payload.replyTo) : '';
  if (safeReplyTo && BASIC_EMAIL_REGEX.test(safeReplyTo)) {
    headers.push(`Reply-To: ${safeReplyTo}`);
  }

  return `${headers.join('\r\n')}\r\n\r\n${wrappedBody}`;
}

export function buildMailtoFallbackHref(payload: GmailSendPayload): string {
  const safeTo = stripHeaderCRLF(payload.to);
  const safeSubject = stripHeaderCRLF(payload.subject || 'BloomCampus Message');
  return `mailto:${encodeURIComponent(safeTo)}?subject=${encodeURIComponent(
    safeSubject
  )}&body=${encodeURIComponent(payload.body || '')}`;
}

export async function sendGmailMessage(
  accessToken: string,
  payload: GmailSendPayload
): Promise<GmailSendResult> {
  const safeTo = stripHeaderCRLF(payload.to);
  if (!BASIC_EMAIL_REGEX.test(safeTo)) {
    return { ok: false, error: 'Please enter a valid recipient email address.' };
  }
  if (!accessToken) {
    return {
      ok: false,
      needsReconnect: true,
      error: 'Connect your Gmail account first to send this message.',
    };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      error: 'You appear to be offline. Connect to the internet to send via Gmail.',
    };
  }

  const raw = encodeBase64Url(buildGmailMimeMessage({ ...payload, to: safeTo }));

  try {
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    if (res.status === 401 || res.status === 403) {
      clearGmailAccessToken();
      return {
        ok: false,
        needsReconnect: true,
        error: 'Gmail permission expired or was not granted. Please reconnect Gmail to send.',
      };
    }

    if (!res.ok) {
      let detail = '';
      try {
        const errJson = (await res.json()) as { error?: { message?: string } };
        detail = errJson?.error?.message || '';
      } catch {
        // ignore JSON parse failure
      }
      return {
        ok: false,
        error: detail || `Gmail could not send this email (status ${res.status}).`,
      };
    }

    const data = (await res.json()) as { id?: string };
    return { ok: true, messageId: data.id };
  } catch {
    return {
      ok: false,
      error: 'Network error while reaching Gmail. Please check your connection and try again.',
    };
  }
}
