export function formatVND(value: string | number | undefined | null): string {
  const num = Number(value ?? 0);
  if (!isFinite(num)) return "0 đ";
  return num.toLocaleString("vi-VN") + " đ";
}

export function formatVNDAbbrev(value: string | number | undefined | null): string {
  const num = Number(value ?? 0);
  if (!isFinite(num)) return "0";
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + " tỷ";
  if (abs >= 1_000_000) return (num / 1_000_000).toFixed(1) + " tr";
  if (abs >= 1_000) return (num / 1_000).toFixed(0) + " k";
  return String(num);
}

export function formatSign(value: string | number | undefined | null): string {
  const num = Number(value ?? 0);
  const prefix = num > 0 ? "+" : "";
  return prefix + formatVND(value);
}
