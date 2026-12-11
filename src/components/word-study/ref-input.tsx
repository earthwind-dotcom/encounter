'use client';

import { useEffect, useRef } from 'react';

/** The passage box. After a bad passage it's marked invalid, tied to the message, and selected for retyping. */
export function RefInput({ defaultValue, invalid, errorId, label, placeholder }: { defaultValue: string; invalid: boolean; errorId: string; label: string; placeholder: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!invalid) return;
    ref.current?.focus();
    ref.current?.select();
  }, [invalid]);
  return (
    <input
      ref={ref}
      name="ref"
      defaultValue={defaultValue}
      placeholder={placeholder}
      className="input"
      autoComplete="off"
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? errorId : undefined}
    />
  );
}
