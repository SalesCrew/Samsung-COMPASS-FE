import { createClient } from '@supabase/supabase-js';

/** Where the e-mailed "Passwort vergessen" link lands. */
export const RECOVERY_PATH = '/passwort-neu';

export type RecoveryLink =
  | { kind: 'token'; tokenHash: string }
  | { kind: 'session'; accessToken: string; refreshToken: string }
  | { kind: 'expired' }
  | { kind: 'missing' };

/**
 * Our e-mail template sends `?token_hash=…&type=recovery`; the token is verified only when the new password is
 * submitted, so link scanners cannot use it up. Supabase's default template instead verifies first and returns
 * the session (or an error) in the URL fragment; both are understood so the page also works with that template.
 */
export function readRecoveryLink(search: string, hash: string): RecoveryLink {
  const query = new URLSearchParams(search), fragment = new URLSearchParams(hash.replace(/^#/, ''));
  const tokenHash = query.get('token_hash');
  if (tokenHash && (query.get('type') ?? 'recovery') === 'recovery') return { kind: 'token', tokenHash };
  const accessToken = fragment.get('access_token'), refreshToken = fragment.get('refresh_token');
  if (accessToken && refreshToken && fragment.get('type') === 'recovery') return { kind: 'session', accessToken, refreshToken };
  if (query.get('error') || fragment.get('error') || query.get('error_code') || fragment.get('error_code')) return { kind: 'expired' };
  return { kind: 'missing' };
}

/** The recovery session lives only in memory and never becomes the app's stored login. */
export function recoveryClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'sec-password-recovery' },
  });
}

type AuthError = { status?: number; code?: string; message?: string };

export function recoveryRequestError(error: AuthError) {
  if (/after \d+ seconds?/i.test(error.message ?? '')) return 'Du hast gerade einen Link angefordert. Schau in dein Postfach oder versuche es in einer Minute erneut.';
  if (error.status === 429 || error.code?.startsWith('over_')) return 'Gerade wurden zu viele Links angefordert. Bitte versuche es in ein paar Minuten erneut.';
  if (error.code === 'email_address_invalid' || error.code === 'validation_failed') return 'Bitte gib eine gültige E-Mail-Adresse ein.';
  return 'Der Link konnte gerade nicht verschickt werden. Bitte versuche es später erneut oder wende dich an deine Administration.';
}

export const RECOVERY_LINK_INVALID = 'Dieser Link ist abgelaufen oder wurde schon verwendet. Fordere auf der Anmeldeseite einen neuen an.';
export const RECOVERY_LINK_MISSING = 'Öffne den Link aus deiner E-Mail, um ein neues Passwort festzulegen.';

export function newPasswordProblem(next: string, confirm: string) {
  if (next.length < 12 || next.length > 128) return 'Das neue Passwort muss 12–128 Zeichen haben.';
  if (next !== confirm) return 'Die neuen Passwörter stimmen nicht überein.';
  return '';
}
