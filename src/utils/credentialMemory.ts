export interface RememberedAccountProfile {
  email: string;
  displayName?: string;
  lastUsedAt: number;
}

const STORAGE_REMEMBERED_ACCOUNTS_KEY = 'bloomcampus_remembered_accounts_v1';
const MAX_REMEMBERED_ACCOUNTS = 8;

interface PasswordCredentialConstructor {
  new (data: { id: string; password: string; name?: string }): Credential;
}

function getPasswordCredentialCtor(): PasswordCredentialConstructor | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { PasswordCredential?: PasswordCredentialConstructor })
    .PasswordCredential;
  return typeof ctor === 'function' ? ctor : null;
}

/**
 * Stores ONLY non-sensitive account metadata (email & display name) so users
 * switching between multiple accounts on the same device can tap their email chip
 * and let the browser password manager autofill the saved password.
 * NEVER stores raw passwords.
 */
export function getRememberedAccounts(): RememberedAccountProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_REMEMBERED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RememberedAccountProfile =>
          Boolean(item && typeof item.email === 'string' && item.email.includes('@'))
      )
      .sort((a, b) => Number(b.lastUsedAt || 0) - Number(a.lastUsedAt || 0))
      .slice(0, MAX_REMEMBERED_ACCOUNTS);
  } catch {
    return [];
  }
}

export function rememberAccountProfile(email: string, displayName?: string): RememberedAccountProfile[] {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) return getRememberedAccounts();

  const existing = getRememberedAccounts();
  const previous = existing.find((item) => item.email === cleanEmail);
  const nextEntry: RememberedAccountProfile = {
    email: cleanEmail,
    displayName: displayName?.trim() || previous?.displayName || undefined,
    lastUsedAt: Date.now(),
  };
  const updated = [nextEntry, ...existing.filter((item) => item.email !== cleanEmail)].slice(
    0,
    MAX_REMEMBERED_ACCOUNTS
  );
  try {
    localStorage.setItem(STORAGE_REMEMBERED_ACCOUNTS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
  return updated;
}

export function forgetRememberedAccount(email: string): RememberedAccountProfile[] {
  const cleanEmail = email.trim().toLowerCase();
  const updated = getRememberedAccounts().filter((item) => item.email !== cleanEmail);
  try {
    localStorage.setItem(STORAGE_REMEMBERED_ACCOUNTS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
  return updated;
}

/**
 * Hands each user's credential to the browser's encrypted native password manager
 * via the Credential Management API when supported.
 * Never persists raw passwords in localStorage, sessionStorage, or Firestore.
 */
export async function saveBrowserPasswordCredential(params: {
  email: string;
  password: string;
  name?: string;
}): Promise<boolean> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanPassword = params.password;
  if (!cleanEmail || !cleanPassword) return false;

  try {
    const Ctor = getPasswordCredentialCtor();
    if (!Ctor || typeof navigator === 'undefined' || !navigator.credentials?.store) {
      return false;
    }
    const credential = new Ctor({
      id: cleanEmail,
      password: cleanPassword,
      name: params.name?.trim() || cleanEmail.split('@')[0],
    });
    await navigator.credentials.store(credential);
    return true;
  } catch {
    // Gracefully ignore in unsupported browsers or restricted iframe contexts
    return false;
  }
}
