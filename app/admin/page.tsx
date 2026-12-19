import Link from "next/link";
import LogoutButton from "@/app/admin/logout-button";
import AdminNotificationCenter from "@/app/admin/admin-notification-center";

export default function AdminDashboard() {
  const groups = [
    {
      number: "01",
      title: "SALES & CUSTOMERS",
      description: "Manage your customers and incoming sales.",
      sections: [
        {
          href: "/admin/orders",
          title: "Orders",
          description: "View and process customer orders.",
          number: "01",
        },
        {
          href: "/admin/analytics",
          title: "Analytics",
          description: "Explore sales, visitors, product performance and customer insights.",
          number: "02",
        },
        {
          href: "/admin/customers",
          title: "Customers",
          description: "View your customer information.",
          number: "03",
        },
        {
          href: "/admin/reviews",
          title: "Product Reviews",
          description: "Moderate customer ratings and feedback.",
          number: "04",
        },
        {
          href: "/admin/support-chat",
          title: "Support Chat",
          description: "Read and reply to anonymous customer messages.",
          number: "12",
        },
      ],
    },
    {
      number: "03",
      title: "PRODUCTS & INVENTORY",
      description: "Keep your product catalogue and stock organized.",
      sections: [
        {
          href: "/admin/products",
          title: "Products",
          description: "Update products and inventory.",
          number: "05",
        },
        {
          href: "/admin/inventory",
          title: "Inventory",
          description: "Monitor stock levels and review inventory activity.",
          number: "06",
        },
      ],
    },
    {
      number: "04",
      title: "STOREFRONT & CONTENT",
      description: "Control what customers see on your store.",
      sections: [
        {
          href: "/admin/hero-media",
          title: "Hero Media Manager",
          description: "Upload and manage homepage slider photos and videos.",
          number: "07",
        },
        {
          href: "/admin/vertical-videos",
          title: "Vertical Video Manager",
          description: "Upload, organize and publish vertical promotional videos.",
          number: "08",
        },
        {
          href: "/admin/homepage-settings",
          title: "Homepage Settings",
          description: "Choose which sections and content appear on your homepage.",
          number: "09",
        },
        {
          href: "/admin/delivery-settings",
          title: "Delivery Settings",
          description: "Manage delivery pricing and the Juba market exchange rate.",
          number: "10",
        },
      ],
    },
    {
      number: "05",
      title: "MARKETING",
      description: "Manage your social presence and customer connections.",
      sections: [
        {
          href: "/admin/social-media",
          title: "Social Media Settings",
          description: "Manage Facebook, Instagram, TikTok, YouTube, X and WhatsApp links.",
          number: "11",
        },
      ],
    },
  ];

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-4 sm:px-6 sm:pb-12 sm:pt-8 lg:px-8">

        {/* Dashboard Header */}
        <header className="relative min-h-[104px] sm:min-h-0 sm:flex sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#25BDB8]" />
              <p className="text-sm font-semibold tracking-wide text-[#159F9A]">
                HEALTH FOCUS
              </p>
            </div>

            <h1 className="mt-5 text-3xl font-bold tracking-tight sm:mt-3 sm:text-4xl">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Your store, managed in one place.
            </p>
          </div>

          {/* Top-right actions */}
          <div className="absolute right-0 top-0 flex items-center gap-1.5 sm:static sm:gap-3">
            <Link
              href="/"
              className="flex items-center justify-center whitespace-nowrap rounded-full border border-[#25BDB8] bg-white px-2 py-2 text-[9px] font-semibold text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:shadow-md active:scale-95 sm:px-5 sm:py-3 sm:text-sm"
            >
              View Store
            </Link>

            <div className="[&_button]:!h-8 [&_button]:!w-8 [&_button]:!min-h-8 [&_button]:!min-w-8">
              <AdminNotificationCenter />
            </div>

            <div className="shrink-0 [&_button]:!h-8 [&_button]:!rounded-full [&_button]:!border [&_button]:!border-[#25BDB8] [&_button]:!bg-[#25BDB8] [&_button]:!px-2.5 [&_button]:!py-1.5 [&_button]:!text-[9px] [&_button]:!font-semibold [&_button]:!text-[#111111] [&_button]:!shadow-sm [&_button]:!transition-all [&_button]:hover:!border-[#25F4EE] [&_button]:hover:!bg-[#25F4EE] [&_button]:active:!scale-95 sm:[&_button]:!h-auto sm:[&_button]:!px-5 sm:[&_button]:!py-3 sm:[&_button]:!text-sm">
              <LogoutButton />
            </div>
          </div>
        </header>

        {/* Welcome Banner */}
        <section className="relative mt-5 overflow-hidden rounded-3xl border border-[#25BDB8]/30 bg-[#111111] p-6 text-white shadow-lg shadow-[#25BDB8]/10 sm:mt-9 sm:p-10 lg:p-12">
          <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#25F4EE] to-[#25BDB8]" />

          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#25BDB8]/40 bg-[#25BDB8]/10 px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-[#25F4EE]" />
              <p className="text-xs font-semibold tracking-wider text-[#25F4EE]">
                ADMINISTRATION
              </p>
            </div>

            <h2 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
              Welcome to Health Focus
            </h2>

            <p className="mt-3 max-w-lg text-sm leading-6 text-gray-300 sm:text-base sm:leading-7">
              Manage your store, orders, products and promotional content in one place.
            </p>

            <div className="mt-6 h-1 w-16 rounded-full bg-gradient-to-r from-[#25BDB8] to-[#25F4EE]" />
          </div>

          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[30px] border-[#25BDB8]/10 sm:-right-10 sm:h-80 sm:w-80" />
          <div className="pointer-events-none absolute -bottom-28 right-24 h-56 w-56 rounded-full border-[24px] border-[#25F4EE]/10" />
          <div className="pointer-events-none absolute right-10 top-10 h-3 w-3 rounded-full bg-[#25F4EE]/70" />
        </section>

        {/* Grouped Management Sections */}
        <section className="mt-8 sm:mt-10">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight sm:text-xl">
                Management Centre
              </h2>
              <p className="mt-1 text-xs text-gray-500 sm:text-sm">
                Everything you need to run your store.
              </p>
            </div>

            <span className="rounded-full border border-[#25BDB8]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#159F9A]">
              12 Sections
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
            {groups.map((group) => (
              <section
                key={group.number}
                className="overflow-hidden rounded-2xl border border-[#25BDB8]/30 bg-[#111111] shadow-md shadow-[#25BDB8]/5 transition-all duration-200 hover:border-[#25BDB8]/60"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#25F4EE]" />
                      <h3 className="text-xs font-bold tracking-[0.12em] text-[#25F4EE]">
                        {group.title}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-gray-400">
                      {group.description}
                    </p>
                  </div>

                  <span className="shrink-0 text-2xl font-bold tracking-tight text-white/15">
                    {group.number}
                  </span>
                </div>

                <div className="px-3 py-1 sm:px-4">
                  {group.sections.map((section, index) => (
                    <Link
                      key={section.href}
                      href={section.href}
                      className={`group flex items-center gap-3 rounded-xl px-2 py-3 transition-all duration-200 hover:bg-white/[0.07] active:scale-[0.99] sm:px-3 ${
                        index !== group.sections.length - 1
                          ? "border-b border-white/[0.08]"
                          : ""
                      }`}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#25BDB8]/30 bg-[#25BDB8]/15 text-xs font-bold tracking-wider text-[#25F4EE] transition-all duration-200 group-hover:border-[#25F4EE] group-hover:bg-[#25F4EE] group-hover:text-[#111111]">
                        {section.number}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-white transition-colors group-hover:text-[#25F4EE]">
                          {section.title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-gray-400">
                          {section.description}
                        </span>
                      </span>

                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xl text-[#25BDB8] transition-all duration-200 group-hover:translate-x-1 group-hover:bg-[#25F4EE] group-hover:text-[#111111]">
                        →
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-9 border-t border-[#25BDB8]/20 pt-5 sm:mt-12 sm:pt-6">
          <p className="text-center text-xs font-medium text-gray-500 sm:text-left">
            Health Focus <span className="text-[#25BDB8]">·</span> Your health. Our focus.
          </p>
        </footer>
      </div>
    </main>
  );
}
