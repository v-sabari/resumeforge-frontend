// P1-1: Shared, framework-agnostic resume-field validation.
//
// ValidatedInput.jsx keeps its OWN local error state for inline display on
// blur, but that state is invisible to the editor, the preview, the save
// payload, and the export gate. This module is the single source of truth
// that all of them can call: it takes a resume object and returns a list of
// field-level errors plus a normalized copy of the resume (URLs get
// https:// prepended and trimmed).
//
// Server-side validation lives in the Spring backend (ResumeRequest /
// ResumeService). The client rules here MUST stay in sync with the server's
// @Pattern / @Size constraints — see ResumeRequest.java.

import { isValidPhoneForCountry } from './phone.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_DIGITS_RE = /\d/g;
export const URL_RE = /^https?:\/\/[^\s/]+\.[^\s]+/;

export const isValidEmail = (v) => !v || EMAIL_RE.test(v);

export const isValidPhone = (v) => {
  if (!v) return true;
  const digits = (v.match(PHONE_DIGITS_RE) || []).join('');
  if (digits.length < 7 || digits.length > 15) return false;
  return /^[0-9+\-\s()]+$/.test(v);
};

export const isValidUrl = (v) => !v || URL_RE.test(v);

/* LeetCode: accept either a full URL (https://leetcode.com/u/username) or a
 * bare username. normalizeLeetcode() below converts the username form into the
 * canonical full URL, so validation can rely on a single rule for the URL. */
export const LEETCODE_URL_RE = /^https?:\/\/(www\.)?leetcode\.com\/(u\/)?[a-z0-9_-]+\/?$/i;
export const LEETCODE_USERNAME_RE = /^[a-z0-9_-]{1,20}$/i;

export const isValidLeetcode = (v) => {
  if (!v) return true;
  const s = String(v).trim();
  if (!s) return true;
  // Full URL form.
  if (/^https?:\/\//i.test(s)) return LEETCODE_URL_RE.test(s);
  // Bare username form.
  if (s.includes('/')) return LEETCODE_URL_RE.test(`https://${s}`);
  return LEETCODE_USERNAME_RE.test(s);
};

/* Normalize a LeetCode input into a consistent canonical full URL.
 * Accepts:
 *   • https://leetcode.com/u/username  (kept as-is, trimmed)
 *   • https://leetcode.com/username    (rewritten to the /u/username form
 *     LeetCode now uses for profiles, so the link always lands on the profile)
 *   • leetcode.com/u/username          (https:// prepended)
 *   • username                         (expanded to https://leetcode.com/u/username)
 * Returns '' for empty input. Returns the trimmed input as-is (best-effort)
 * if it doesn't match any known shape — validation will then flag it. */
export const normalizeLeetcode = (v) => {
  if (!v) return '';
  const s = String(v).trim();
  if (!s) return '';
  // Already a full URL — normalise the path to /u/<username>.
  if (/^https?:\/\//i.test(s)) {
    const m = s.match(/^https?:\/\/(www\.)?leetcode\.com\/(?:u\/)?([a-z0-9_-]+)\/?$/i);
    if (m) return `https://leetcode.com/u/${m[2]}`;
    return s;
  }
  // Bare domain form: leetcode.com/u/username  or  leetcode.com/username
  const m = s.match(/^(?:www\.)?leetcode\.com\/(?:u\/)?([a-z0-9_-]+)\/?$/i);
  if (m) return `https://leetcode.com/u/${m[1]}`;
  // Bare username.
  if (LEETCODE_USERNAME_RE.test(s)) return `https://leetcode.com/u/${s}`;
  // Unknown shape — keep trimmed value so validation can report it.
  return s;
};

/** Auto-prepend https:// to a URL string if it looks like a bare domain. */
export const normalizeUrl = (v) => {
  if (!v) return v;
  const trimmed = v.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  // Only prepend if it looks like a domain (at least one dot, no spaces).
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
};

export const validateField = (type, value) => {
  if (type === 'email' && !isValidEmail(value)) return 'Enter a valid email address.';
  if (type === 'tel'  && !isValidPhone(value)) return 'Enter a valid phone (7-15 digits, +/spaces/dashes allowed).';
  if (type === 'url'  && !isValidUrl(value))   return 'Enter a valid URL (e.g. https://example.com).';
  // LeetCode: accept a full URL (https://leetcode.com/u/username) OR a
  // bare username — normalizeLeetcode (called on blur in ValidatedInput)
  // expands the username form to the canonical full URL for storage.
  if (type === 'leetcode' && !isValidLeetcode(value))
    return 'Enter a valid LeetCode URL or username.';
  return '';
};

// ── Date comparison helpers ────────────────────────────────────────────────
// Dates are stored as free-form strings ("Jun 2020", "2020", "2020-06", ...).
// They MUST NOT be compared with < / > : that is an alphabetical comparison,
// so "Jan 2021" < "Jun 2020" is true even though January 2021 is later.
// Instead each date is converted to an absolute month index (year*12+month-1)
// and compared numerically.

const MONTH_LOOKUP = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const PRESENT_RE = /^(present|current|currently|now|ongoing|till date|to date|today)$/i;

/** True when an end-date string means "still ongoing". */
export const isPresentDate = (v) => PRESENT_RE.test(String(v || '').trim());

/**
 * Parse a date string into the earliest and latest absolute month it could
 * refer to: { min, max }. A year with no month spans Jan..Dec of that year.
 * Returns null when the string is empty or in a format we cannot interpret
 * (e.g. "Q1 2024") — callers must then skip the ordering check rather than
 * guess.
 */
export const parseDateRange = (raw) => {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;

  const monthIndex = (year, month) => year * 12 + (month - 1);
  const exact = (year, month) => {
    if (!(month >= 1 && month <= 12)) return null;
    const i = monthIndex(year, month);
    return { min: i, max: i };
  };

  let m;
  // "Jun 2020", "June 2020", "Jun, 2020", "Jun. 2020", "Sept 2020"
  m = s.match(/^([A-Za-z]{3,9})\.?[,\s]+(\d{4})$/);
  if (m) {
    const mon = MONTH_LOOKUP[m[1].toLowerCase()];
    return mon ? exact(parseInt(m[2], 10), mon) : null;
  }
  // "2020-06", "2020-6", "2020/06"
  m = s.match(/^(\d{4})[-/](\d{1,2})$/);
  if (m) return exact(parseInt(m[1], 10), parseInt(m[2], 10));
  // "06/2020", "6-2020"
  m = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (m) return exact(parseInt(m[2], 10), parseInt(m[1], 10));
  // "2020" (year only)
  m = s.match(/^(\d{4})$/);
  if (m) {
    const y = parseInt(m[1], 10);
    return { min: monthIndex(y, 1), max: monthIndex(y, 12) };
  }
  return null;
};

/**
 * True ONLY when the end date is definitely earlier than the start date.
 * - Same month is valid (end == start).
 * - Year-only values are compared leniently (a year-only end counts as the
 *   end of that year, a year-only start as the start of that year), so a
 *   valid range is never flagged.
 * - 'Present' / empty / unparseable values never produce an error.
 */
export const isEndBeforeStart = (startRaw, endRaw) => {
  if (isPresentDate(endRaw)) return false;
  const start = parseDateRange(startRaw);
  const end = parseDateRange(endRaw);
  if (!start || !end) return false;
  return end.max < start.min;
};

/**
 * Validate every relevant field on a resume object. Returns:
 *   { errors: { path: message }, hasErrors: boolean }
 *
 * `path` is a dotted key matching the resume shape, e.g.:
 *   'email', 'phone', 'linkedin', 'github', 'portfolio'
 *   'experience.0.startDate', 'experience.3.endDate'  (date ordering)
 *   'projects.0.link', 'projects.0.github'
 *   'certifications.0.credentialUrl'
 *
 * This is the gate the export panel calls before generating a file, and the
 * gate the editor can read to mark fields invalid in real time.
 */
export const validateResume = (resume) => {
  const errors = {};
  if (!resume) return { errors, hasErrors: false };

  // ── Contact fields ──
  if (!isValidEmail(resume.email))     errors.email = 'Enter a valid email address.';
  // Phone: country-aware when phoneCountry is set (the new model), else the
  // legacy 7–15 digit rule for old resumes that have no country stored.
  if (resume.phoneCountry) {
    if (!isValidPhoneForCountry(resume.phoneCountry, resume.phone))
      errors.phone = 'Enter a valid phone number for the selected country.';
  } else if (!isValidPhone(resume.phone)) {
    errors.phone = 'Enter a valid phone (7-15 digits, +/spaces/dashes allowed).';
  }
  if (!isValidUrl(resume.linkedin))    errors.linkedin = 'Enter a valid LinkedIn URL.';
  if (!isValidUrl(resume.github))      errors.github = 'Enter a valid GitHub URL.';
  if (!isValidUrl(resume.portfolio))   errors.portfolio = 'Enter a valid portfolio URL.';
  if (!isValidLeetcode(resume.leetcode)) errors.leetcode = 'Enter a valid LeetCode profile URL or username.';

  // ── Experience: dates ──
  // end >= start when both are present and not 'Present'. Start is required
  // for each role once an end date or 'Present' is set (prevents the
  // '– Present' with no start date the user saw in the preview).
  (resume.experience || []).forEach((exp, i) => {
    const start = (exp.startDate || '').trim();
    const end = (exp.endDate || '').trim();
    const isPresent = isPresentDate(end);
    if (!start && (end || isPresent)) {
      errors[`experience.${i}.startDate`] = 'Start date is required.';
    }
    if (start && end && !isPresent && isEndBeforeStart(start, end)) {
      errors[`experience.${i}.endDate`] = 'End date cannot be before the start date.';
    }
  });

  // ── Education: same date rules ──
  (resume.education || []).forEach((edu, i) => {
    const start = (edu.startDate || '').trim();
    const end = (edu.endDate || '').trim();
    const isPresent = isPresentDate(end);
    if (!start && (end || isPresent)) {
      errors[`education.${i}.startDate`] = 'Start date is required.';
    }
    if (start && end && !isPresent && isEndBeforeStart(start, end)) {
      errors[`education.${i}.endDate`] = 'End date cannot be before the start date.';
    }
  });

  // ── Project URLs ──
  (resume.projects || []).forEach((proj, i) => {
    if (!isValidUrl(proj.link))   errors[`projects.${i}.link`] = 'Enter a valid live URL.';
    if (!isValidUrl(proj.github)) errors[`projects.${i}.github`] = 'Enter a valid GitHub URL.';
  });

  // ── Certification credential URLs ──
  (resume.certifications || []).forEach((cert, i) => {
    const url = typeof cert === 'string' ? '' : (cert.credentialUrl || '');
    if (!isValidUrl(url)) errors[`certifications.${i}.credentialUrl`] = 'Enter a valid credential URL.';
  });

  const hasErrors = Object.keys(errors).length > 0;
  return { errors, hasErrors };
};

/**
 * Return a copy of `resume` with URL fields normalized (trimmed + https://
 * prepended where missing). Used at the save boundary so the server always
 * receives canonical URLs, and at the preview boundary so a user typing
 * 'linkedin.com/in/me' sees the normalized value render correctly.
 */
export const normalizeResumeUrls = (resume) => {
  if (!resume) return resume;
  const next = { ...resume };
  next.linkedin  = resume.linkedin  ? normalizeUrl(resume.linkedin)  : resume.linkedin;
  next.github    = resume.github    ? normalizeUrl(resume.github)    : resume.github;
  next.portfolio = resume.portfolio ? normalizeUrl(resume.portfolio) : resume.portfolio;
  // LeetCode: accept a full URL or a bare username; store a canonical
  // https://leetcode.com/u/<username> URL so the preview, PDF, and save
  // payload all agree (see normalizeLeetcode above).
  next.leetcode  = resume.leetcode  ? normalizeLeetcode(resume.leetcode) : resume.leetcode;
  if (Array.isArray(resume.projects)) {
    next.projects = resume.projects.map((p) => ({
      ...p,
      link:   p.link   ? normalizeUrl(p.link)   : p.link,
      github: p.github ? normalizeUrl(p.github) : p.github,
    }));
  }
  if (Array.isArray(resume.certifications)) {
    next.certifications = resume.certifications.map((c) =>
      typeof c === 'string' ? c : { ...c, credentialUrl: c.credentialUrl ? normalizeUrl(c.credentialUrl) : c.credentialUrl }
    );
  }
  return next;
};