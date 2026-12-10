/* utils/phone.js
 *
 * Country-code-aware phone helpers built on libphonenumber-js. The editor's
 * searchable flag + dial-code dropdown comes from react-phone-number-input
 * (which depends on libphonenumber-js); everything here is the framework-
 * agnostic parse / format / validate layer shared by:
 *   • the editor (PhoneInputField — wraps react-phone-number-input)
 *   • the live preview + PDF export (utils/transformResume.js — formats the
 *     stored { phoneCountry, phone } into "+91 98765 43210")
 *   • the export gate (utils/resumeValidation.js — per-country validity)
 *
 * STORAGE MODEL (see utils/constants.js → defaultResume):
 *   phoneCountry : ISO-3166 alpha-2 country code, e.g. 'IN'. Default 'IN'.
 *                  This is what react-phone-number-input's defaultCountry
 *                  expects, and what libphonenumber-js validate/format take.
 *   phone        : the NATIONAL number as typed, e.g. '98765 43210'
 *                  (digits + the spacing the user entered). No country code
 *                  prefix is stored here — it is derived from phoneCountry.
 *
 * The two are rendered together as "+91 98765 43210" (INTERNATIONAL format).
 *
 * BACKWARD COMPATIBILITY: resumes saved before this change have only a free-
 * form `phone` string (e.g. '+91 98765 43210' or '9876543210') and NO
 * `phoneCountry`. Every function below accepts that old shape: when
 * phoneCountry is absent it falls back to parsing the raw string, so existing
 * resumes keep rendering exactly as before until the user re-enters a number.
 */
import {
  parsePhoneNumber,
  isValidPhoneNumber,
  getCountryCallingCode,
} from 'libphonenumber-js';

export const DEFAULT_PHONE_COUNTRY = 'IN';

/* Safe country-calling-code lookup. libphonenumber-js throws for unknown
 * country strings, so never call getCountryCallingCode directly on user data. */
export const getDialCode = (country) => {
  try {
    return `+${getCountryCallingCode(country || DEFAULT_PHONE_COUNTRY)}`;
  } catch {
    return '+91';
  };
};

/* Normalise a stored country value to a valid ISO code, defaulting to IN. */
export const normalisePhoneCountry = (country) => {
  const c = String(country || '').trim().toUpperCase();
  if (!c) return DEFAULT_PHONE_COUNTRY;
  // libphonenumber-js exposes the supported country list indirectly via
  // getCountryCallingCode — if it throws, the code is unsupported.
  try {
    getCountryCallingCode(c);
    return c;
  } catch {
    return DEFAULT_PHONE_COUNTRY;
  };
};

/* Build the full E.164 string from stored { country, national }.
 *   phoneToE164('IN', '98765 43210') → '+919876543210'
 * Returns '' when there are no national digits (so empty → empty). */
export const phoneToE164 = (country, national) => {
  const digits = String(national || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  return `${getDialCode(country)}${digits}`;
};

/* Parse a full E.164 / partial string (as emitted by react-phone-number-input's
 * onChange) back into the stored { country, national } shape.
 *   parsePhoneInput('+919876543210') → { country: 'IN', national: '9876543210' }
 *   parsePhoneInput('')              → { country: DEFAULT_PHONE_COUNTRY, national: '' }
 * Falls back gracefully when the number can't be parsed (keeps default country,
 * stores the digit run as the national number) so typing is never blocked. */
export const parsePhoneInput = (fullValue, fallbackCountry = DEFAULT_PHONE_COUNTRY) => {
  if (!fullValue) return { country: fallbackCountry, national: '' };
  try {
    const p = parsePhoneNumber(String(fullValue));
    if (p && p.country) return { country: p.country, national: p.nationalNumber };
    if (p) {
      // Parsed but country unknown (e.g. an incomplete number). Keep the
      // detected calling code's likely country if the fallback matches it,
      // otherwise store the national number under the fallback country.
      return { country: fallbackCountry, national: p.nationalNumber || '' };
    }
  } catch {
    /* fall through to digit-run fallback */
  }
  const digits = String(fullValue).replace(/[^\d]/g, '');
  return { country: fallbackCountry, national: digits };
};

/* Per-country validity check used by the export gate and the inline editor
 * error. Empty is valid (phone is optional). Returns true for old-shape data
 * that has no country (delegates to the legacy 7–15 digit rule). */
export const isValidPhoneForCountry = (country, national) => {
  const raw = String(national || '');
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return true; // optional
  if (!country) {
    // Legacy data: no country. Use the historical lenient rule.
    return digits.length >= 7 && digits.length <= 15;
  }
  const e164 = phoneToE164(country, national);
  try {
    return isValidPhoneNumber(e164, country);
  } catch {
    return false;
  }
};

/* Render the stored phone as an internationally-formatted string:
 *   formatPhoneDisplay('IN', '98765 43210') → '+91 98765 43210'
 *
 * Falls back to "<dial> <national>" when libphonenumber can't format (e.g.
 * the number is too short to parse), and to the raw string for old-shape data
 * with no country — so pre-existing resumes render unchanged. */
export const formatPhoneDisplay = (country, national) => {
  const raw = String(national || '').trim();
  if (!raw) return '';
  if (!country) {
    // Legacy: no country code stored. Render the stored string as-is.
    return raw;
  }
  const e164 = phoneToE164(country, national);
  if (!e164) return '';
  try {
    const p = parsePhoneNumber(e164);
    if (p) return p.formatInternational();
  } catch {
    /* fall through */
  }
  return `${getDialCode(country)} ${raw}`.trim();
};
