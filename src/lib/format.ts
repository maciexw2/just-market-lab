export const money = (value: number, currency: string) => {
  if (/[a-z]/.test(currency)) return `${value.toFixed(2)} ${currency}`;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
};

export const percent = (value: number, signed = false, digits = 2) =>
  new Intl.NumberFormat("en-US", { style: "percent", signDisplay: signed ? "exceptZero" : "auto", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
