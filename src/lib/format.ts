const int = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 0 })

/** 1,240 */
export const formatInt = (n: number) => int.format(Math.round(n))

export const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ')
