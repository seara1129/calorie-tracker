const int = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 0 })

/** 1,240 */
export const formatInt = (n: number) => int.format(Math.round(n))

/** Body weight to one decimal: "72.4". */
export const formatKg = (kg: number) => kg.toFixed(1)

export const cx =(...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ')
