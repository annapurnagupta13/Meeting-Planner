"use client";
import { phoneDigits } from "@/lib/rules";

/** 10-digit Indian mobile number box with a fixed +91 in front. Digits only, max 10. */
export default function PhoneInput({ value, onChange, required, placeholder = "98765 43210", ariaLabel, name }: {
  value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string; ariaLabel?: string; name?: string;
}) {
  const digits = phoneDigits(value);
  const bad = digits.length > 0 && digits.length < 10;
  return (
    <div style={{ display: "flex", alignItems: "stretch", minWidth: 0 }}>
      <span style={{ display: "flex", alignItems: "center", padding: "0 10px", border: "1px solid var(--line-2)", borderRight: 0, borderRadius: "10px 0 0 10px", background: "var(--bg)", color: "var(--muted)", fontSize: 14 }}>+91</span>
      <input
        className="input"
        style={{ borderRadius: "0 10px 10px 0", minWidth: 0, borderColor: bad ? "var(--warn)" : undefined }}
        type="tel" inputMode="numeric" autoComplete="tel-national"
        name={name} aria-label={ariaLabel} placeholder={placeholder} required={required}
        maxLength={10} pattern="[6-9][0-9]{9}" title="10-digit mobile number"
        value={digits}
        onChange={(e) => onChange(phoneDigits(e.target.value))}
      />
    </div>
  );
}
