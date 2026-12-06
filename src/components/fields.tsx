import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { CircleAlert, Search } from 'lucide-react'
import { cx } from '../lib/format'

/** Parse a typed number ("1,5" works too). Blank → null. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}

/** Show a stored number in an input without float noise. */
export const numberText = (n: number | undefined | null, digits = 2) =>
  n === undefined || n === null ? '' : String(Math.round(n * 10 ** digits) / 10 ** digits)

interface FieldProps {
  label: string
  hint?: string
  error?: string
  children: (ids: { inputId: string; describedBy?: string; invalid: boolean }) => ReactNode
  className?: string
}

/** Visible label, input, then the error (or hint) right under it. */
export function Field({ label, hint, error, children, className }: FieldProps) {
  const inputId = useId()
  const noteId = useId()
  const note = error ?? hint
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={inputId} className="px-1 text-[14px] font-medium">
        {label}
      </label>
      {children({ inputId, describedBy: note ? noteId : undefined, invalid: !!error })}
      {note && (
        <p id={noteId} className={cx('flex items-start gap-1.5 px-1 text-[13px]', error ? 'font-medium text-warn' : 'text-muted')}>
          {error && <CircleAlert size={15} strokeWidth={2} className="mt-px shrink-0" aria-hidden />}
          {note}
        </p>
      )}
    </div>
  )
}

interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  invalid?: boolean
  suffix?: string
  onChange: (value: string) => void
}

/** Rounded input. Numeric inputs use type=text + inputMode=decimal so iOS shows the right keypad. */
export function TextInput({ invalid, suffix, onChange, className, ...rest }: TextInputProps) {
  return (
    <div className="relative">
      <input
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          'h-14 w-full rounded-2xl border bg-card px-4 text-[17px] placeholder:text-muted/80 focus:outline-2 focus:outline-offset-2 focus:outline-ink',
          invalid ? 'border-warn' : 'border-line',
          suffix && 'pr-12',
          className,
        )}
        {...rest}
      />
      {suffix && (
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-[15px] text-muted">
          {suffix}
        </span>
      )}
    </div>
  )
}

export function NumberInput(props: Omit<TextInputProps, 'type' | 'inputMode'>) {
  return <TextInput type="text" inputMode="decimal" autoComplete="off" enterKeyHint="done" {...props} />
}

/** On/off switch (44px hit area). On = black track with a lime knob. */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="grid h-11 w-14 shrink-0 place-items-center"
    >
      <span
        aria-hidden
        className={cx('relative h-7 w-12 rounded-full transition-colors duration-200', checked ? 'bg-ink' : 'bg-line')}
      >
        <span
          className={cx(
            'absolute top-1 left-1 size-5 rounded-full shadow-soft transition-transform duration-200',
            checked ? 'translate-x-5 bg-lime' : 'bg-card',
          )}
        />
      </span>
    </button>
  )
}

/** Rounded search bar with a magnifier (the reference's search field). */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex h-14 items-center gap-3 rounded-full border border-line bg-card px-5 shadow-soft focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
      <Search size={20} strokeWidth={1.8} className="shrink-0 text-muted" aria-hidden />
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted"
      />
    </label>
  )
}

interface SegmentedProps<T extends string> {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  className?: string
}

/** Pill segmented control (radio group). Active option is black with white text. */
export function Segmented<T extends string>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('inline-flex h-12 shrink-0 rounded-full border border-line bg-card p-1', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'min-w-11 flex-auto rounded-full px-3.5 text-[15px] font-medium whitespace-nowrap transition-colors duration-150',
              active ? 'on-dark bg-ink text-cream' : 'text-muted',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
