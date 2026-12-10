export default function ShopLoading() {
  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="storefront-skeleton h-9 w-48" />
        <div className="storefront-skeleton mt-3 h-4 w-72 max-w-full" />

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="rounded-2xl bg-white p-3 shadow-sm">
              <div className="storefront-skeleton aspect-square w-full" />
              <div className="storefront-skeleton mt-4 h-4 w-4/5" />
              <div className="storefront-skeleton mt-2 h-4 w-2/5" />
              <div className="storefront-skeleton mt-4 h-10 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
