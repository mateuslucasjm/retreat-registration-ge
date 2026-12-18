export function formatCPF(value: string): string {
  if (!value) return "";

  // remove tudo que não for número
  value = value.replace(/\D/g, "");

  // limita a 11 dígitos
  value = value.slice(0, 11);

  // aplica a máscara
  if (value.length > 9) {
    value = value.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, "$1.$2.$3-$4");
  } else if (value.length > 6) {
    value = value.replace(/(\d{3})(\d{3})(\d{1,3})/, "$1.$2.$3");
  } else if (value.length > 3) {
    value = value.replace(/(\d{3})(\d{1,3})/, "$1.$2");
  }

  return value;
}

export function formatPhone(value: string): string {
  if (!value) return ""; // se não houver nada, retorna vazio

  // remove tudo que não for número
  let digits = value.replace(/\D/g, "");

  // limita a 11 dígitos
  digits = digits.slice(0, 11);

  if (digits.length === 0) return ""; // se apagou tudo, fica vazio
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Parses a numeric age string into a non-negative integer, or null if empty/invalid.
 */
export function parseAge(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0) return null;

  return parsed;
}

/**
 * Returns the retreat fee based on participant age and billing type:
 * - 0-5: 0 (free)
 * - 6-12: 95 on CREDIT_CARD, 90 otherwise
 * - 13+: 190 on CREDIT_CARD, 180 otherwise
 */
export function getValorPorIdade(
  ageValue: string,
  billingType?: string,
): number | null {
  const age = parseAge(ageValue);
  if (age === null) return null;
  if (age <= 5) return 0;

  const isCreditCard = billingType === "CREDIT_CARD";
  if (age <= 12) return isCreditCard ? 95 : 90;
  return isCreditCard ? 190 : 180;
}

/**
 * Returns true when the participant is 0 to 5 years old (exempt from payment).
 */
export function isIsentoPorIdade(ageValue: string): boolean {
  const age = parseAge(ageValue);
  return age !== null && age <= 5;
}
