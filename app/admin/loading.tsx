export default function AdminLoading() {
  return (
    <main
      data-admin-area
      className="flex min-h-[60vh] items-center justify-center bg-[#F7F4EC] px-5"
      role="status"
      aria-live="polite"
      aria-label="Loading admin page"
    >
      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[#25F4EE]/20">
          <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#25BDB8]/20 border-t-[#25BDB8]" />
        </div>
        <p className="mt-5 text-sm font-semibold text-[#111111]">
          Loading Admin
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Preparing your dashboard...
        </p>
      </div>
    </main>
  );
}
