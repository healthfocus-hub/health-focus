export default function ProductLoading() {
  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-8 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-2">
        <div className="storefront-skeleton aspect-square w-full rounded-3xl" />

        <section className="space-y-4 py-2">
          <div className="storefront-skeleton h-4 w-28" />
          <div className="storefront-skeleton h-9 w-4/5" />
          <div className="storefront-skeleton h-6 w-2/5" />
          <div className="storefront-skeleton mt-8 h-4 w-full" />
          <div className="storefront-skeleton h-4 w-full" />
          <div className="storefront-skeleton h-4 w-3/4" />
          <div className="storefront-skeleton mt-8 h-12 w-full rounded-full" />
        </section>
      </div>
    </main>
  );
}
