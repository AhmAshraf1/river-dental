import { useId } from "react";
import { CountryPicker, StatePicker } from "./CountrySelect";
import { swapDialCode } from "../../../lib/phone";

export interface CountryPhoneValue {
  country: string;
  countryCode: string;
  state?: string;
  stateCode?: string;
  phone: string;
}

interface Props {
  value: CountryPhoneValue;
  /** One update for country + dial code (+ state reset) so parents set state once. */
  onChange: (patch: Partial<CountryPhoneValue>) => void;
  onCountryBlur?: () => void;
  onPhoneBlur?: () => void;
  countryError?: string;
  phoneError?: string;
  withState?: boolean;
  phoneLabel?: string;
  countryRequired?: boolean;
  /** Visual layout: both fields on one row (default) or stacked. */
  stacked?: boolean;
}

const labelCls = "block text-sm font-semibold mb-1.5";
const labelClr = { color: "#374151" };
const inputCls = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#C9A84C]";

const Err = ({ msg, id }: { msg?: string; id?: string }) =>
  msg ? <p id={id} role="alert" className="text-xs mt-1" style={{ color: "#DC2626" }}>{msg}</p> : null;

/**
 * Country picker (flag, search) + phone input with automatic dial code.
 * Shared by sign-up and every application form so they look and behave the same.
 */
export default function CountryPhoneFields({
  value, onChange, onCountryBlur, onPhoneBlur,
  countryError, phoneError, withState = false,
  phoneLabel = "Phone Number", countryRequired = true, stacked = false,
}: Props) {
  const uid = useId();
  const countryId = `${uid}-country`;
  const phoneId = `${uid}-phone`;
  const stateId = `${uid}-state`;

  const pickCountry = (name: string, iso: string) => {
    onChange({
      country: name,
      countryCode: iso,
      phone: swapDialCode(value.phone, value.countryCode, iso),
      ...(withState ? { state: "", stateCode: "" } : {}),
    });
  };

  return (
    <div className="space-y-4">
      <div className={stacked ? "space-y-4" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
        <div>
          <label htmlFor={countryId} className={labelCls} style={labelClr}>Country{countryRequired ? " *" : ""}</label>
          <CountryPicker
            id={countryId}
            value={value.country}
            onChange={pickCountry}
            onBlur={onCountryBlur}
            hasError={!!countryError}
          />
          <Err msg={countryError} id={`${countryId}-err`} />
        </div>
        <div>
          <label htmlFor={phoneId} className={labelCls} style={labelClr}>{phoneLabel} *</label>
          <input
            id={phoneId}
            type="tel" inputMode="tel" autoComplete="tel" maxLength={25}
            className={inputCls}
            style={{ borderColor: phoneError ? "#DC2626" : "#E8EAED", background: "white", color: "#0C1B33" }}
            value={value.phone}
            onChange={e => onChange({ phone: e.target.value })}
            onBlur={onPhoneBlur}
            placeholder="+20 100 000 0000"
            aria-invalid={!!phoneError}
            aria-describedby={phoneError ? `${phoneId}-err` : undefined}
          />
          <Err msg={phoneError} id={`${phoneId}-err`} />
        </div>
      </div>

      {withState && (
        <div>
          <label htmlFor={stateId} className={labelCls} style={labelClr}>State / Province</label>
          <StatePicker
            id={stateId}
            countryCode={value.countryCode}
            value={value.state ?? ""}
            onChange={(name, code) => onChange({ state: name, stateCode: code })}
          />
        </div>
      )}
    </div>
  );
}
