/**
 * The user's own User-Agent for browser tabs (Settings › Privacy and security › User agent; DATA-35 in
 * docs/design/03-data-on-the-phone.md). Pure: tested with node:test (scripts/useragent-tests/customUserAgent.test.ts).
 *
 * It replaces the identity ordinary tabs send (DATA-33 on iOS, DATA-34 on Android) and nothing else: a tab in
 * desktop-site mode keeps the desktop identity, and requests to Qutai's server keep the app's own (DATA-23), which is
 * set in src/net and never reads this setting.
 */

/** Longest user agent kept; real ones are 100 to 200 characters. */
export const MAX_USER_AGENT_CHARS = 400;

/** What was typed as one line: line breaks and tabs become spaces, runs of spaces one, none at the ends. */
export function cleanUserAgent(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Why a typed user agent can't be used, or null. It travels as an HTTP header, so only printable ASCII is allowed
 * ('chars': an emoji, an accented letter or a control character would be sent garbled or not at all). Empty is not a
 * problem: it means the default.
 */
export function userAgentProblem(text: string | null | undefined): 'chars' | 'long' | null {
  const clean = cleanUserAgent(text);
  if (!/^[\x20-\x7e]*$/.test(clean)) return 'chars';
  if (clean.length > MAX_USER_AGENT_CHARS) return 'long';
  return null;
}

/**
 * The value to keep for what was typed: '' (the default) when it is empty, unusable, or the same as the default, so
 * the default keeps following the system's updates instead of freezing at today's version.
 */
export function customUserAgentToSave(text: string | null | undefined, defaultUserAgent?: string | null): string {
  const clean = cleanUserAgent(text);
  if (!clean || userAgentProblem(clean)) return '';
  return clean === cleanUserAgent(defaultUserAgent) ? '' : clean;
}

/**
 * The user agent a tab's web view is given (undefined: the web view's own). Desktop-site mode wins on its tab, so
 * "Desktop site" keeps working whatever was typed; otherwise the user's own, else the platform's default.
 */
export function tabUserAgent(tab: {
  desktop: boolean;
  desktopUserAgent: string;
  custom: string | null | undefined;
  platformDefault: string | undefined;
}): string | undefined {
  if (tab.desktop) return tab.desktopUserAgent;
  return customUserAgentToSave(tab.custom) || tab.platformDefault;
}
