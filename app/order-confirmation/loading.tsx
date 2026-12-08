export default function OrderConfirmationLoading() {
  return (
    <main className="min-h-screen bg-[#F7F4EC] flex items-center justify-center px-4">
      <section className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#25F4EE]/20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#25BDB8]/20 border-t-[#25BDB8]" />
        </div>

        <h1 className="text-2xl font-bold text-[#111111]">
          Processing Your Order
        </h1>

        <p className="mt-3 text-gray-600">
          Your order has been submitted. Please wait while we prepare your confirmation.
        </p>

        <div className="mx-auto mt-7 h-2 w-40 overflow-hidden rounded-full bg-[#25F4EE]/30">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-[#25BDB8]" />
        </div>
      </section>
    </main>
  );
}
