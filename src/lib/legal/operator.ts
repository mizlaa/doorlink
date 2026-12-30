/**
 * Who runs Doorlink. The one place these details live.
 *
 * They are not known yet, so each is null and prints as "to be supplied",
 * never as a guess. Fill them in from the ASIC and ABN registers before
 * launch: a legal name and an ABN are checkable facts, and a wrong one on
 * terms people have agreed to is worse than a visible gap.
 */
export interface OperatorDetails {
  legalName: string | null
  abn: string | null
  /** A street address, not a post box: warranty and spam rules need one. */
  address: string | null
  email: string | null
  phone: string | null
  /** Who answers privacy requests. */
  privacyContact: string | null
}

export const OPERATOR: OperatorDetails = {
  legalName: null,
  abn: null,
  address: null,
  email: null,
  phone: null,
  privacyContact: null,
}

export const OPERATOR_LABELS: Record<keyof OperatorDetails, string> = {
  legalName: 'Legal name',
  abn: 'ABN',
  address: 'Business address',
  email: 'Email',
  phone: 'Phone',
  privacyContact: 'Privacy contact',
}

/** The details still missing, by label. Empty means ready for launch. */
export function missingOperatorDetails(operator: OperatorDetails = OPERATOR): string[] {
  return (Object.keys(OPERATOR_LABELS) as Array<keyof OperatorDetails>)
    .filter((key) => !operator[key]?.trim())
    .map((key) => OPERATOR_LABELS[key])
}
