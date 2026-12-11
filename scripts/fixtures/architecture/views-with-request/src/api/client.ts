export type Row = { id: number }

export function listVacancies(): Promise<Row[]> {
  return Promise.resolve([])
}
