/**
 * The privacy policy version the user accepted, as last loaded or saved by the settings (0 before they were read). A
 * module of its own, with no imports, for code that has no settings object at hand and must not import the settings:
 * the account session sends it with each renewal of the sign-in (`ACC-57`).
 */
let version = 0;

export function acceptedLegalVersion(): number {
  return version;
}

export function noteAcceptedLegalVersion(accepted: number): void {
  version = accepted;
}
