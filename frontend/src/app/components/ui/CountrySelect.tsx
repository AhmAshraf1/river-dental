import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { Country, State, City } from "country-state-city";

// ── helpers ────────────────────────────────────────────────────────────────
/** Returns "USA" for US, otherwise the full country name */
function displayCountryName(name: string, isoCode: string): string {
  const overrides: Record<string, string> = { US: "USA" };
  return overrides[isoCode] ?? name;
}

const dropdownBase =
  "absolute z-50 mt-1 w-full bg-white rounded-xl border shadow-lg overflow-hidden";

// ── CountryPicker ──────────────────────────────────────────────────────────
interface CountryPickerProps {
  value: string;           // display name stored in form (e.g. "USA", "Egypt")
  onChange: (displayName: string, isoCode: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  hasError?: boolean;
  /** Id applied to the trigger so an external <label htmlFor> can target it. */
  id?: string;
}

export function CountryPicker({
  value, onChange, onBlur,
  placeholder = "Select country…",
  hasError = false,
  id,
}: CountryPickerProps) {
  const [open,  setOpen]  = useState(false);
  const [query, setQuery] = useState("");
  const ref               = useRef<HTMLDivElement>(null);
  const searchRef         = useRef<HTMLInputElement>(null);

  const allCountries = Country.getAllCountries();

  const filtered = query.trim()
    ? allCountries.filter(c =>
        c.name.toLowerCase().includes(query.toLowerCase()) ||
        displayCountryName(c.name, c.isoCode).toLowerCase().includes(query.toLowerCase())
      )
    : allCountries;

  // Find the selected country by display name
  const selectedCountry = allCountries.find(
    c => displayCountryName(c.name, c.isoCode) === value || c.name === value
  );

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false); setQuery(""); onBlur?.();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onBlur]);

  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 50);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        id={id}
        aria-expanded={open}
        aria-invalid={hasError}
        onClick={() => setOpen(o => !o)}
        className="flex items-center justify-between gap-2 text-left w-full"
        style={{
          borderColor: hasError ? "#DC2626" : "#E8EAED",
          background: "white",
          color: value ? "#0C1B33" : "#9CA3AF",
          padding: "10px 12px", borderRadius: 8, border: "1px solid",
          fontSize: 14, cursor: "pointer",
        }}
      >
        <span className="flex items-center gap-2 truncate">
          {selectedCountry ? (
            <>
              <span style={{ fontSize: 18 }}>{selectedCountry.flag}</span>
              <span style={{ color: "#0C1B33" }}>
                {displayCountryName(selectedCountry.name, selectedCountry.isoCode)}
              </span>
            </>
          ) : (
            <span style={{ color: "#9CA3AF" }}>{placeholder}</span>
          )}
        </span>
        <span className="flex items-center gap-1 flex-shrink-0">
          {value && (
            <span role="button" aria-label="Clear selection"
              onClick={e => { e.stopPropagation(); onChange("", ""); onBlur?.(); }}
              style={{ color: "#9CA3AF", lineHeight: 1, padding: "0 2px", cursor: "pointer" }}>
              <X size={13} />
            </span>
          )}
          <ChevronDown size={15} style={{
            color: "#9CA3AF",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.2s",
          }} />
        </span>
      </button>

      {open && (
        <div className={dropdownBase} style={{ borderColor: "#E8EAED", maxHeight: 300 }}>
          <div className="flex items-center gap-2 px-3 py-2 border-b" style={{ borderColor: "#F3F4F6" }}>
            <Search size={13} style={{ color: "#9CA3AF", flexShrink: 0 }} />
            <input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)}
              aria-label="Search countries" placeholder="Search country…"
              className="flex-1 text-sm outline-none"
              style={{ color: "#0C1B33", background: "transparent" }} />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery("")}
                style={{ color: "#9CA3AF", lineHeight: 1, background: "none", border: "none", cursor: "pointer" }}>
                <X size={12} />
              </button>
            )}
          </div>
          <div style={{ overflowY: "auto", maxHeight: 240 }}>
            {filtered.length === 0
              ? <p className="text-xs text-center py-4" style={{ color: "#9CA3AF" }}>No countries found</p>
              : filtered.map(c => {
                  const dName = displayCountryName(c.name, c.isoCode);
                  const isSelected = dName === value || c.name === value;
                  return (
                    <button key={c.isoCode} type="button"
                      onClick={() => { onChange(dName, c.isoCode); setOpen(false); setQuery(""); }}
                      className="flex items-center gap-2.5 w-full text-left px-3 py-2.5 text-sm"
                      style={{
                        background: isSelected ? "#EEF2FF" : "white",
                        color: isSelected ? "#1A3A6B" : "#0C1B33",
                        fontWeight: isSelected ? 600 : 400,
                        border: "none", cursor: "pointer",
                      }}
                      onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "#F8F9FB"; }}
                      onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "white"; }}
                    >
                      <span style={{ fontSize: 18, lineHeight: 1 }}>{c.flag}</span>
                      <span>{dName}</span>
                      {isSelected && <span className="ml-auto" style={{ color: "#1A3A6B" }}>✓</span>}
                    </button>
                  );
                })
            }
          </div>
        </div>
      )}
    </div>
  );
}

// ── StatePicker ────────────────────────────────────────────────────────────
interface StatePickerProps {
  countryCode: string;   // ISO code — e.g. "US"
  value: string;         // state name stored in form
  onChange: (name: string, code: string) => void;
  onBlur?: () => void;
  hasError?: boolean;
  /** Id applied to the trigger so an external <label htmlFor> can target it. */
  id?: string;
}

export function StatePicker({
  countryCode, value, onChange, onBlur,
  hasError = false,
  id,
}: StatePickerProps) {
  const [open,  setOpen]  = useState(false);
  const [query, setQuery] = useState("");
  const ref               = useRef<HTMLDivElement>(null);
  const searchRef         = useRef<HTMLInputElement>(null);

  const states = countryCode ? State.getStatesOfCountry(countryCode) : [];
  const hasList = states.length > 0;

  // Reset when country changes and old state is invalid
  useEffect(() => {
    if (value && hasList && !states.find(s => s.name === value)) {
      onChange("", "");
    }
  }, [countryCode]); // eslint-disable-line

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false); setQuery(""); onBlur?.();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onBlur]);

  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 50);
  }, [open]);

  const filtered = query.trim()
    ? states.filter(s => s.name.toLowerCase().includes(query.toLowerCase()))
    : states;

  // Free-text fallback for countries with no states in the library
  if (!countryCode || !hasList) {
    return (
      <input id={id} value={value} onChange={e => onChange(e.target.value, "")} onBlur={onBlur}
        placeholder={countryCode ? "State / Province (optional)" : "Select country first"}
        disabled={!countryCode}
        style={{
          borderColor: hasError ? "#DC2626" : "#E8EAED",
          background: countryCode ? "white" : "#F8F9FB",
          color: "#0C1B33", padding: "10px 12px",
          borderRadius: 8, border: "1px solid",
          fontSize: 14, width: "100%", outline: "none",
          cursor: countryCode ? "text" : "not-allowed",
          opacity: countryCode ? 1 : 0.6,
        }}
      />
    );
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" id={id} aria-expanded={open} aria-invalid={hasError} onClick={() => setOpen(o => !o)}
        className="flex items-center justify-between gap-2 text-left w-full"
        style={{
          borderColor: hasError ? "#DC2626" : "#E8EAED",
          background: "white", color: value ? "#0C1B33" : "#9CA3AF",
          padding: "10px 12px", borderRadius: 8, border: "1px solid",
          fontSize: 14, cursor: "pointer",
        }}
      >
        <span className="truncate" style={{ color: value ? "#0C1B33" : "#9CA3AF" }}>
          {value || "Select state / province…"}
        </span>
        <span className="flex items-center gap-1 flex-shrink-0">
          {value && (
            <span role="button" aria-label="Clear selection"
              onClick={e => { e.stopPropagation(); onChange("", ""); onBlur?.(); }}
              style={{ color: "#9CA3AF", lineHeight: 1, padding: "0 2px", cursor: "pointer" }}>
              <X size={13} />
            </span>
          )}
          <ChevronDown size={15} style={{
            color: "#9CA3AF",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.2s",
          }} />
        </span>
      </button>

      {open && (
        <div className={dropdownBase} style={{ borderColor: "#E8EAED", maxHeight: 280 }}>
          <div className="flex items-center gap-2 px-3 py-2 border-b" style={{ borderColor: "#F3F4F6" }}>
            <Search size={13} style={{ color: "#9CA3AF", flexShrink: 0 }} />
            <input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)}
              aria-label="Search states" placeholder="Search state…"
              className="flex-1 text-sm outline-none"
              style={{ color: "#0C1B33", background: "transparent" }} />
          </div>
          <div style={{ overflowY: "auto", maxHeight: 220 }}>
            {filtered.length === 0
              ? <p className="text-xs text-center py-4" style={{ color: "#9CA3AF" }}>No results</p>
              : filtered.map(s => (
                  <button key={s.isoCode} type="button"
                    onClick={() => { onChange(s.name, s.isoCode); setOpen(false); setQuery(""); }}
                    className="flex items-center justify-between w-full text-left px-3 py-2.5 text-sm"
                    style={{
                      background: s.name === value ? "#EEF2FF" : "white",
                      color: s.name === value ? "#1A3A6B" : "#0C1B33",
                      fontWeight: s.name === value ? 600 : 400,
                      border: "none", cursor: "pointer",
                    }}
                    onMouseEnter={e => { if (s.name !== value) (e.currentTarget as HTMLElement).style.background = "#F8F9FB"; }}
                    onMouseLeave={e => { if (s.name !== value) (e.currentTarget as HTMLElement).style.background = "white"; }}
                  >
                    {s.name}
                    {s.name === value && <span style={{ color: "#1A3A6B" }}>✓</span>}
                  </button>
                ))
            }
          </div>
        </div>
      )}
    </div>
  );
}

// ── CityPicker ─────────────────────────────────────────────────────────────
interface CityPickerProps {
  countryCode: string;
  stateCode: string;
  value: string;
  onChange: (name: string) => void;
  onBlur?: () => void;
  hasError?: boolean;
  /** Id applied to the trigger so an external <label htmlFor> can target it. */
  id?: string;
}

export function CityPicker({
  countryCode, stateCode, value, onChange, onBlur,
  hasError = false,
  id,
}: CityPickerProps) {
  const [open,  setOpen]  = useState(false);
  const [query, setQuery] = useState("");
  const ref               = useRef<HTMLDivElement>(null);
  const searchRef         = useRef<HTMLInputElement>(null);

  const cities = (countryCode && stateCode)
    ? City.getCitiesOfState(countryCode, stateCode)
    : [];
  const hasList = cities.length > 0;

  useEffect(() => {
    if (value && hasList && !cities.find(c => c.name === value)) onChange("");
  }, [stateCode, countryCode]); // eslint-disable-line

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false); setQuery(""); onBlur?.();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onBlur]);

  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 50);
  }, [open]);

  const filtered = query.trim()
    ? cities.filter(c => c.name.toLowerCase().includes(query.toLowerCase()))
    : cities;

  // Fallback if no cities
  if (!stateCode || !hasList) {
    return (
      <input id={id} value={value} onChange={e => onChange(e.target.value)} onBlur={onBlur}
        placeholder={stateCode ? "City (optional)" : "Select state first"}
        disabled={!stateCode}
        style={{
          borderColor: hasError ? "#DC2626" : "#E8EAED",
          background: stateCode ? "white" : "#F8F9FB",
          color: "#0C1B33", padding: "10px 12px",
          borderRadius: 8, border: "1px solid",
          fontSize: 14, width: "100%", outline: "none",
          cursor: stateCode ? "text" : "not-allowed",
          opacity: stateCode ? 1 : 0.6,
        }}
      />
    );
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" id={id} aria-expanded={open} aria-invalid={hasError} onClick={() => setOpen(o => !o)}
        className="flex items-center justify-between gap-2 text-left w-full"
        style={{
          borderColor: hasError ? "#DC2626" : "#E8EAED",
          background: "white", color: value ? "#0C1B33" : "#9CA3AF",
          padding: "10px 12px", borderRadius: 8, border: "1px solid",
          fontSize: 14, cursor: "pointer",
        }}
      >
        <span className="truncate" style={{ color: value ? "#0C1B33" : "#9CA3AF" }}>
          {value || "Select city…"}
        </span>
        <span className="flex items-center gap-1 flex-shrink-0">
          {value && (
            <span role="button" aria-label="Clear selection"
              onClick={e => { e.stopPropagation(); onChange(""); onBlur?.(); }}
              style={{ color: "#9CA3AF", lineHeight: 1, padding: "0 2px", cursor: "pointer" }}>
              <X size={13} />
            </span>
          )}
          <ChevronDown size={15} style={{
            color: "#9CA3AF",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.2s",
          }} />
        </span>
      </button>

      {open && (
        <div className={dropdownBase} style={{ borderColor: "#E8EAED", maxHeight: 280 }}>
          <div className="flex items-center gap-2 px-3 py-2 border-b" style={{ borderColor: "#F3F4F6" }}>
            <Search size={13} style={{ color: "#9CA3AF", flexShrink: 0 }} />
            <input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)}
              aria-label="Search cities" placeholder="Search city…"
              className="flex-1 text-sm outline-none"
              style={{ color: "#0C1B33", background: "transparent" }} />
          </div>
          <div style={{ overflowY: "auto", maxHeight: 220 }}>
            {filtered.length === 0
              ? <p className="text-xs text-center py-4" style={{ color: "#9CA3AF" }}>No results</p>
              : filtered.map(c => (
                  <button key={c.name} type="button"
                    onClick={() => { onChange(c.name); setOpen(false); setQuery(""); }}
                    className="flex items-center justify-between w-full text-left px-3 py-2.5 text-sm"
                    style={{
                      background: c.name === value ? "#EEF2FF" : "white",
                      color: c.name === value ? "#1A3A6B" : "#0C1B33",
                      fontWeight: c.name === value ? 600 : 400,
                      border: "none", cursor: "pointer",
                    }}
                    onMouseEnter={e => { if (c.name !== value) (e.currentTarget as HTMLElement).style.background = "#F8F9FB"; }}
                    onMouseLeave={e => { if (c.name !== value) (e.currentTarget as HTMLElement).style.background = "white"; }}
                  >
                    {c.name}
                    {c.name === value && <span style={{ color: "#1A3A6B" }}>✓</span>}
                  </button>
                ))
            }
          </div>
        </div>
      )}
    </div>
  );
}