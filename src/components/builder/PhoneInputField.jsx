import PhoneInput from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { useState, useEffect } from 'react';
import {
  parsePhoneInput,
  phoneToE164,
  isValidPhoneForCountry,
  DEFAULT_PHONE_COUNTRY,
  normalisePhoneCountry,
} from '../../utils/phone.js';

/**
 * PhoneInputField
 *
 * A country-code-aware phone input built on `react-phone-number-input`, which
 * provides the searchable flag + country-name + dial-code dropdown the spec
 * requires (defaults to +91 / India). The library operates on a single E.164
 * value string; this component splits that into the two fields the resume
 * data model stores — `phoneCountry` (ISO code, e.g. 'IN') and `phone` (the
 * national number) — so they can be rendered together as "+91 98765 43210".
 *
 * Reuses the same label / error-text look as ValidatedInput so the editor's
 * contact grid stays visually consistent. Validation is per-country via
 * libphonenumber-js (isValidPhoneForCountry) and mirrors the export gate in
 * resumeValidation.js.
 */
export const PhoneInputField = ({
  id,
  label,
  country,
  phone,
  onCountryChange,
  onPhoneChange,
  placeholder,
  containerClassName = '',
}) => {
  const normalisedCountry = normalisePhoneCountry(country);
  const e164 = phoneToE164(normalisedCountry, phone);

  // Controlled value for the underlying PhoneInput: undefined when empty so
  // the dropdown shows the default country flag without a dangling '+'.
  const value = e164 || undefined;

  const [touched, setTouched] = useState(false);
  // Re-validate when the value changes externally (undo/redo, autosave
  // restore, chat-builder prefill).
  useEffect(() => {
    if (touched && isValidPhoneForCountry(normalisedCountry, phone)) {
      setTouched(false);
    }
  }, [normalisedCountry, phone, touched]);

  const handleChange = (fullValue) => {
    const parsed = parsePhoneInput(fullValue, normalisedCountry);
    onCountryChange?.(parsed.country);
    onPhoneChange?.(parsed.national);
  };

  const showNumber = String(phone || '').trim();
  const invalid = touched && showNumber && !isValidPhoneForCountry(normalisedCountry, phone);
  const errorId = `${id}-error`;

  return (
    <div className={`space-y-1.5 ${containerClassName}`}>
      {label && (
        <label className="label" htmlFor={id}>
          {label}
        </label>
      )}
      <PhoneInput
        id={id}
        international
        defaultCountry={normalisedCountry || DEFAULT_PHONE_COUNTRY}
        value={value}
        onChange={handleChange}
        onBlur={() => setTouched(true)}
        placeholder={placeholder || '98765 43210'}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
      />
      {invalid && (
        <p id={errorId} className="text-xs text-error-600 mt-1" role="alert">
          Enter a valid phone number for the selected country.
        </p>
      )}
    </div>
  );
};

export default PhoneInputField;
