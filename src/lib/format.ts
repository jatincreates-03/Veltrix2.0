const formatterCache = new Map<string, Intl.NumberFormat>();

function formatter(
  key: string,
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const cacheKey = `${key}:${locale}`;
  let existing = formatterCache.get(cacheKey);
  if (!existing) {
    existing = new Intl.NumberFormat(locale, options);
    formatterCache.set(cacheKey, existing);
  }
  return existing;
}

export function formatCurrency(
  value: number,
  currency = 'USD',
  locale = 'en-US',
  maximumFractionDigits = 0,
): string {
  try {
    return formatter(
      `currency:${currency}:${maximumFractionDigits}`,
      locale,
      {
        style: 'currency',
        currency,
        maximumFractionDigits,
        minimumFractionDigits: maximumFractionDigits,
      },
    ).format(value);
  } catch {
    return `${currency} ${Math.round(value).toLocaleString(locale)}`;
  }
}

export function formatCompactCurrency(
  value: number,
  currency = 'USD',
  locale = 'en-US',
): string {
  try {
    return formatter(`compactCurrency:${currency}`, locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return `${currency} ${formatCompactNumber(value, locale)}`;
  }
}

export function formatCompactNumber(value: number, locale = 'en-US'): string {
  return formatter('compactNumber', locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0, locale = 'en-US'): string {
  return formatter(`number:${decimals}`, locale, {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(value);
}

/** Expects a fraction (0.42 renders as "42%"). */
export function formatPercent(fraction: number, decimals = 0): string {
  const safe = Number.isFinite(fraction) ? fraction : 0;
  return `${formatNumber(safe * 100, decimals)}%`;
}

export function formatSignedCurrency(
  value: number,
  currency = 'USD',
  locale = 'en-US',
): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatCurrency(value, currency, locale)}`;
}

export function formatSignedPercent(fraction: number, decimals = 0): string {
  const prefix = fraction > 0 ? '+' : '';
  return `${prefix}${formatPercent(fraction, decimals)}`;
}

export function formatHours(hours: number): string {
  if (!Number.isFinite(hours)) return '—';
  return `${formatNumber(hours, hours % 1 === 0 ? 0 : 1)}h`;
}
