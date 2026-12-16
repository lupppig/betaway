export default function AccountLoading() {
  return (
    <div role="status" className="mx-auto max-w-3xl px-6 py-32 sm:px-12">
      <span className="sr-only">Loading your account</span>
      <div className="h-10 w-56 rounded bg-surface-raised" />
      <div className="mt-8 h-40 rounded bg-surface" />
    </div>
  );
}
