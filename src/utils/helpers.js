import { normaliseFontFamily, normaliseFontSize } from './resumeTypography.js';
import { parsePhoneNumber } from 'libphonenumber-js';

export const cn = (...classes) => classes.filter(Boolean).join(' ');

// BUG-002 FIX: For validation failures, GlobalExceptionHandler.handleValidationErrors
// (backend) returns { success:false, message:"Validation failed", errors:{field:msg} }.
// This function previously returned only the generic top-level `message`
// ("Validation failed") and silently dropped the specific per-field messages
// in `errors`, so users never learned which field was wrong or why. Now, when
// a field-level `errors` object is present, its messages are surfaced instead
// of the generic banner text.
export const formatApiError = (error, fallback = 'Something went wrong. Please try again.') => {
  const data = error?.response?.data;

  if (data?.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) {
    const messages = Object.values(data.errors).filter(Boolean);
    if (messages.length) return messages.join(' ');
  }

  if (data?.message) return data.message;
  if (data?.error)   return data.error;
  if (typeof error?.message === 'string') return error.message;
  return fallback;
};

export const toArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return [];
};

export const uid = (prefix = 'item') => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

export const prettyDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric', month: 'short', year: 'numeric',
  }).format(date);
};

export const truncate = (str, len = 60) =>
  str && str.length > len ? str.slice(0, len) + '…' : str || '';

/**
 * Human relative time ("just now", "5 minutes ago", "2 days ago") used by the
 * public feedback section. Accepts an ISO string (UTC) or Date.
 */
export const relativeTime = (value) => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return 'just now';

  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];

  for (const [unit, secondsInUnit] of units) {
    const amount = Math.floor(seconds / secondsInUnit);
    if (amount >= 1) {
      return `${amount} ${unit}${amount === 1 ? '' : 's'} ago`;
    }
  }
  return 'just now';
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Safely normalise resume payload from API → internal shape.
 *
 * Handles two input shapes:
 *   A) Raw API response where JSON fields are still strings (direct Spring response)
 *   B) Already-processed fromApiResponse output where JSON fields are already arrays/objects
 *
 * FIX (re-audit): normaliseResume previously did NOT preserve `sectionsConfig`,
 * `languages`, or `customSections`. After every save the API response was passed
 * through normaliseResume, which only returned a fixed set of fields — so all three
 * were silently dropped from React state. The next render showed no custom sections,
 * no languages, and the section order reverted to the default. Now all three are
 * forwarded via `...payload` plus explicit safe-parses so they always survive the
 * save/load cycle.
 */
export const normaliseResume = (payload) => {
  if (!payload) return null;

  const safeParse = (value, fallback) => {
    if (Array.isArray(value)) return value;
    if (value !== null && typeof value === 'object') return value;
    try {
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  };

  const personalRaw = payload.personalInfo;
  const personal = (personalRaw && typeof personalRaw === 'string')
    ? safeParse(personalRaw, {})
    : (personalRaw && typeof personalRaw === 'object' ? personalRaw : {});

  // ── One-time phone migration for old data ────────────────────────────
  // Pre-country-selector resumes stored `phone` as a full string such as
  // '+91 98765 43210' with NO phoneCountry. The new editor/transform expect
  // `phone` to be the national number and `phoneCountry` the ISO code, so
  // an un-migrated '+91 ...' would render as '+9191...' (doubled code) in
  // the PhoneInputField. When phoneCountry is missing and the stored phone
  // starts with '+', split it into country + national once, here on load.
  // Phones without a leading '+' are ambiguous about country, so they are
  // left untouched and take the legacy render-as-is path in transformResume.
  let migratedPhoneCountry = personal.phoneCountry || payload.phoneCountry || undefined;
  let migratedPhone = personal.phone || payload.phone || '';
  if (!migratedPhoneCountry && migratedPhone && String(migratedPhone).trim().startsWith('+')) {
    try {
      const parsed = parsePhoneNumber(String(migratedPhone));
      if (parsed && parsed.country && parsed.nationalNumber) {
        migratedPhoneCountry = parsed.country;
        migratedPhone = parsed.nationalNumber;
      }
    } catch {
      // Not a parseable E.164 string — leave both as-is (legacy path).
    }
  }

  return {
    // Spread everything first so no field from the API is silently dropped.
    // Individual overrides below correct specific fields that need normalisation.
    ...payload,

    // Contact fields — prefer parsed personalInfo, then top-level (from fromApiResponse)
    fullName:          personal.fullName          || payload.fullName          || '',
    professionalTitle: personal.professionalTitle || personal.title || personal.role
                       || payload.professionalTitle || '',
    email:     personal.email     || payload.email     || '',
    // Migrated phone (national number) + phoneCountry when an old '+...'
    // phone was split on load; otherwise the stored values as-is.
    phone:        migratedPhone,
    phoneCountry: migratedPhoneCountry,
    location:  personal.location  || payload.location  || '',
    linkedin:  personal.linkedin  || payload.linkedin  || '',
    github:    personal.github    || payload.github    || '',
    portfolio: personal.portfolio || payload.portfolio || '',
    leetcode:  personal.leetcode  || payload.leetcode  || '',

    // Array fields — safe-parse handles both string (raw API) and array (already parsed)
    skills:         safeParse(payload.skills,         []),
    experience:     safeParse(payload.experience,     []),
    education:      safeParse(payload.education,      []),
    projects:       safeParse(payload.projects,       []),
    certifications: safeParse(payload.certifications, []),
    achievements:   safeParse(payload.achievements,   []),

    // FIX: languages was not preserved — now explicitly normalised
    languages:      safeParse(payload.languages,      []),

    // FIX: customSections was not preserved — now explicitly normalised
    // customSections is a keyed object {sectionId: {mode,text,items}}
    customSections: safeParse(payload.customSections, {}),

    // FIX: sectionsConfig was not preserved — now explicitly normalised
    // null is a valid value (means "use DEFAULT_SECTIONS_CONFIG")
    sectionsConfig: safeParse(payload.sectionsConfig, null),

    // Resume-only typography — normalised so an invalid/absent value from an
    // older resume still renders with the template's own font at native size.
    fontFamily: normaliseFontFamily(payload.fontFamily),
    fontSize:   normaliseFontSize(payload.fontSize),
  };
};

// Individual normalisation helpers
export const normExp = (e) => ({
  id:             e.id             || uid('exp'),
  company:        e.company        || '',
  role:           e.role           || '',
  location:       e.location       || '',
  employmentType: e.employmentType || '',
  startDate:      e.startDate      || '',
  endDate:        e.endDate        || '',
  summary:        e.summary        || '',
  bullets:        Array.isArray(e.bullets) ? e.bullets : [],
});

export const normEdu = (e) => ({
  id:          e.id          || uid('edu'),
  institution: e.institution || '',
  degree:      e.degree      || '',
  field:       e.field       || '',
  grade:       e.grade       || '',
  startDate:   e.startDate   || '',
  endDate:     e.endDate     || '',
  details:     e.details     || '',
});

export const normProj = (p) => ({
  id:          p.id          || uid('proj'),
  name:        p.name        || '',
  role:        p.role        || '',
  link:        p.link        || '',
  github:      p.github      || '',
  techStack:   p.techStack   || '',
  description: p.description || '',
  highlights:  Array.isArray(p.highlights) ? p.highlights : [],
});

export const normCert = (c) => {
  if (typeof c === 'string') {
    return { id: uid('cert'), name: c, issuer: '', year: '', credentialUrl: '' };
  }
  return {
    id:            c.id            || uid('cert'),
    name:          c.name          || '',
    issuer:        c.issuer        || '',
    year:          c.year          || '',
    credentialUrl: c.credentialUrl || '',
  };
};
