import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Loader2, Mail, Send, X } from 'lucide-react';
import {
  connectGmailForSending,
  getGmailAccessToken,
  getGmailSenderEmail,
} from '../firebase';
import { buildMailtoFallbackHref, sendGmailMessage } from '../utils/gmailClient';

export interface GmailTemplate {
  id: string;
  label: string;
  subject: string;
  body: string;
}

export interface GmailComposeRequest {
  to: string;
  subject: string;
  body: string;
  replyTo?: string;
  title?: string;
  subtitle?: string;
  templates?: GmailTemplate[];
}

interface GmailSendConfirmModalProps {
  request: GmailComposeRequest | null;
  onClose: () => void;
  onSent?: (info: { to: string; subject: string; messageId?: string }) => void;
  showToast?: (message: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const GmailSendConfirmModal: React.FC<GmailSendConfirmModalProps> = ({
  request,
  onClose,
  onSent,
  showToast,
}) => {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [senderEmail, setSenderEmail] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!request) return;
    setTo(request.to);
    setSubject(request.subject);
    setBody(request.body);
    setErrorMsg(null);
    setCopied(false);
    setHasToken(Boolean(getGmailAccessToken()));
    setSenderEmail(getGmailSenderEmail());

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [request, sending, onClose]);

  if (!request) return null;

  const handleConnectGmail = async () => {
    setConnecting(true);
    setErrorMsg(null);
    const res = await connectGmailForSending();
    setConnecting(false);
    if (res.ok && res.accessToken) {
      setHasToken(true);
      setSenderEmail(res.senderEmail || getGmailSenderEmail());
      showToast?.('Gmail connected and ready to send!', 'success');
    } else {
      setHasToken(Boolean(getGmailAccessToken()));
      setErrorMsg(res.error || 'Could not connect Gmail right now.');
    }
  };

  const handleConfirmSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTo = to.trim();
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();
    if (!cleanTo || !cleanBody) {
      setErrorMsg('Please enter both a recipient email and a message.');
      return;
    }

    let token = getGmailAccessToken();
    if (!token) {
      setConnecting(true);
      setErrorMsg(null);
      const conn = await connectGmailForSending();
      setConnecting(false);
      if (!conn.ok || !conn.accessToken) {
        setErrorMsg(conn.error || 'Please connect Gmail before sending.');
        return;
      }
      token = conn.accessToken;
      setHasToken(true);
      setSenderEmail(conn.senderEmail || getGmailSenderEmail());
    }

    setSending(true);
    setErrorMsg(null);
    const result = await sendGmailMessage(token, {
      to: cleanTo,
      subject: cleanSubject || 'BloomCampus Message',
      body: cleanBody,
      replyTo: request.replyTo,
    });
    setSending(false);

    if (result.ok) {
      showToast?.(`Email sent via Gmail to ${cleanTo}!`, 'success');
      onSent?.({ to: cleanTo, subject: cleanSubject, messageId: result.messageId });
      onClose();
      return;
    }

    if (result.needsReconnect) {
      setHasToken(false);
      setSenderEmail(null);
    }
    setErrorMsg(result.error || 'Could not send email via Gmail.');
  };

  const handleCopyBody = async () => {
    try {
      await navigator.clipboard.writeText(`To: ${to}\nSubject: ${subject}\n\n${body}`);
      setCopied(true);
      showToast?.('Email text copied to clipboard.', 'success');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setErrorMsg('Could not copy automatically. Select the message text to copy.');
    }
  };

  const mailtoHref = buildMailtoFallbackHref({ to, subject, body });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm p-4 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white border border-lavender-200 p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-lavender-100 text-lavender-700 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="gmail-confirm-title"
                className="font-display font-extrabold text-base sm:text-lg text-slate-900"
              >
                {request.title || 'Confirm Gmail Send'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {request.subtitle || 'Review your email before sending it through your Gmail account.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email preview"
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sender Status */}
        <div className="rounded-2xl border border-lavender-200 bg-lavender-50/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-slate-700 font-semibold">
            {hasToken ? (
              <span>
                Sending from: <strong className="text-lavender-900">{senderEmail || 'Connected Gmail'}</strong>
              </span>
            ) : (
              <span>Gmail not connected for this session yet.</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleConnectGmail}
            disabled={connecting || sending}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-lavender-100 text-lavender-900 border border-lavender-300 font-bold text-[11px] flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
          >
            {connecting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Connecting...</span>
              </>
            ) : (
              <span>{hasToken ? 'Switch / Refresh' : 'Connect Gmail'}</span>
            )}
          </button>
        </div>

        {isOffline && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
            You appear to be offline. You can copy this message or open your email app now, or send via Gmail once you&apos;re back online.
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900"
          >
            {errorMsg}
          </div>
        )}

        {request.templates && request.templates.length > 0 && (
          <div className="space-y-1.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Quick Templates
            </span>
            <div className="flex flex-wrap gap-1.5">
              {request.templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSubject(tpl.subject);
                    setBody(tpl.body);
                    setErrorMsg(null);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-lavender-200 bg-lavender-50/70 hover:bg-lavender-100 text-lavender-900 font-bold text-[11px] transition-colors cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleConfirmSend} className="space-y-3">
          <div>
            <label htmlFor="gmail-to-input" className="block text-xs font-bold text-slate-700 mb-1">
              To
            </label>
            <input
              id="gmail-to-input"
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-lavender-500"
              required
            />
          </div>

          <div>
            <label
              htmlFor="gmail-subject-input"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Subject
            </label>
            <input
              id="gmail-subject-input"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-lavender-500"
              required
            />
          </div>

          <div>
            <label htmlFor="gmail-body-input" className="block text-xs font-bold text-slate-700 mb-1">
              Message Preview
            </label>
            <textarea
              id="gmail-body-input"
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-lavender-500"
              required
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyBody}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <a
                href={mailtoHref}
                className="px-3 py-2 rounded-xl bg-cream hover:bg-lavender-50 border border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Email App</span>
              </a>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending || connecting}
                className="px-4 py-2 rounded-xl bg-lavender-700 hover:bg-lavender-800 disabled:opacity-60 text-white font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Gmail</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
