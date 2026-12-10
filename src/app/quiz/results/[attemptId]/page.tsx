// Placeholder — results view is built in phase 3.
export default async function ResultsPage({ params }: { params: Promise<{ attemptId: string }> }) {
  await params;
  return <main />;
}
