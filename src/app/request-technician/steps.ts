export const JOB_STEPS = ['The job', 'Where and when', 'Your details'] as const

const FIELDS: string[][] = [
  ['title', 'message', 'serviceCategoryId', 'modelId'],
  ['suburb', 'state', 'postcode', 'urgency', 'preferredTiming', 'budgetMin', 'budgetMax'],
  ['name', 'email', 'phone'],
]

/** The step holding a field the server turned down; the last one if it isn't on the form. */
export function stepOfField(field: string): number {
  const index = FIELDS.findIndex((names) => names.includes(field))
  return index === -1 ? FIELDS.length - 1 : index
}
