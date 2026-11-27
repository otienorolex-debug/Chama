export function normalizeKenyanPhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  const nationalNumber = digits.startsWith("254")
    ? digits.slice(3)
    : digits.startsWith("0")
      ? digits.slice(1)
      : digits;

  if (!/^[17]\d{8}$/.test(nationalNumber)) return null;
  return `254${nationalNumber}`;
}
