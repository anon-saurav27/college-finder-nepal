// Catalog IDs are stable even if a university changes its displayed name.
const publisherIds = new Set([
  '10000000-0000-4000-8000-000000000001', // Tribhuvan University
  '10000000-0000-4000-8000-000000000002', // Kathmandu University
  '10000000-0000-4000-8000-000000000003', // Pokhara University
  '10000000-0000-4000-8000-000000000004', // Purbanchal University
]);

export function isExamPublisher(universityId: string): boolean {
  return publisherIds.has(universityId);
}
