interface ErrorLike {
  message?: unknown;
  code?: unknown;
  details?: unknown;
}

/**
 * Turns anything thrown (including Supabase errors, which are plain objects rather than
 * `Error` instances) into a sentence worth showing.
 */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (typeof err === 'string' && err) return err;
  if (!err || typeof err !== 'object') return fallback;

  const { message, code, details } = err as ErrorLike;
  const text = typeof message === 'string' ? message : '';
  const detail = typeof details === 'string' ? details : '';

  if (code === '23503') {
    if (/fitout_transfer_items/.test(`${text} ${detail}`)) {
      return 'This is part of a recorded transfer, so it can’t be deleted. Mark an asset “Retired” or an item “Not required” instead.';
    }
    return 'This is still used by other records, so it can’t be deleted.';
  }
  if (code === '23505') {
    const value = /\)=\((.*)\)/.exec(detail)?.[1];
    return value ? `“${value}” is already in use. Choose a different one.` : 'That name or reference is already in use.';
  }
  if (code === '42501' || code === 'PGRST301') {
    return 'Your sign-in no longer has access. Sign out, then sign in again.';
  }
  if (/failed to fetch|load failed|networkerror/i.test(text)) {
    return 'Couldn’t reach the database. Check your connection and try again.';
  }
  return text || fallback;
}

/** True when Supabase reports that a table does not exist yet. */
export function isMissingTable(err: unknown): boolean {
  const code = (err as ErrorLike | null)?.code;
  return code === '42P01' || code === 'PGRST205';
}
