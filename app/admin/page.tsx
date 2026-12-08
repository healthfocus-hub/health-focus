import Link from "next/link";
import LogoutButton from "@/app/admin/logout-button";
import AdminNotificationCenter from "@/app/admin/admin-notification-center";

export default function AdminDashboard() {
  const sections = [
    {
      href: "/admin/orders",
      label: "Orders",
      title: "Manage Orders",
      description: "View and process customer orders.",
      icon: "01",
    },
    {
      href: "/admin/products",
      label: "Products",
      title: "Manage Products",
      description: "Update products and inventory.",
      icon: "02",
    },
    {
      href: "/admin/customers",
      label: "Customers",
      title: "Customers",
      description: "View your customer information.",
      icon: "03",
    },
    {
      href: "/admin/inventory",
      label: "Inventory",
      title: "Inventory Reports",
      description: "Monitor stock levels and review inventory activity.",
      icon: "04",
    },
    {
      href: "/admin/hero-media",
      label: "Storefront Media",
      title: "Hero Media Manager",
      description: "Upload and manage homepage slider photos and videos.",
      icon: "05",
    },
    {
      href: "/admin/vertical-videos",
      label: "Promotional Content",
      title: "Vertical Video Manager",
      description: "Upload, organize and publish vertical promotional videos.",
      icon: "06",
    },
    {
      href: "/admin/homepage-settings",
      label: "Storefront",
      title: "Homepage Settings",
      description: "Choose which sections and content appear on your homepage.",
      icon: "07",
    },
    {
      href: "/admin/social-media",
      label: "Storefront",
      title: "Social Media Settings",
      description: "Manage Facebook, Instagram, TikTok, YouTube, X and WhatsApp links.",
      icon: "08",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <div className="mx-auto max-w-7xl px-4 pb-7 pt-4 sm:px-6 sm:py-10">
        <header className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
          <div>
            <p className="pt-1 text-sm font-medium text-gray-500">
              Health Focus
            </p>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:mt-1 sm:text-4xl">
              Admin Dashboard
            </h1>
          </div>

          <div className="absolute right-0 top-0 flex shrink-0 items-center gap-2 sm:static sm:gap-3">
            <Link
              href="/"
              className="flex shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-2 text-[11px] font-medium transition hover:border-[#25BDB8] hover:text-[#159F9A] sm:px-5 sm:py-3 sm:text-sm"
            >
              View Store
            </Link>

            <AdminNotificationCenter />

            <div className="shrink-0 [&_button]:!h-9 [&_button]:!whitespace-nowrap [&_button]:!px-2.5 [&_button]:!py-2 [&_button]:!text-[11px] sm:[&_button]:!h-auto sm:[&_button]:!px-5 sm:[&_button]:!py-3 sm:[&_button]:!text-sm">
              <LogoutButton />
            </div>
          </div>
        </header>

        <section className="relative mt-5 overflow-hidden rounded-3xl border-l-4 border-[#25BDB8] bg-[#111111] p-5 text-white sm:mt-10 sm:p-10">
          <div className="relative z-10 max-w-2xl">
            <p className="text-sm font-medium text-[#25BDB8]">
              Administration
            </p>

            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              Welcome to Health Focus
            </h2>

            <p className="mt-3 max-w-lg text-sm leading-6 text-gray-400 sm:text-base">
              Manage your store, orders, products and promotional content in one place.
            </p>
          </div>

          <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full border-[24px] border-[#25BDB8]/10" />
        </section>

        <section className="mt-5 grid grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {sections.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="group rounded-2xl border border-gray-100 border-t-2 border-t-[#25BDB8] bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md sm:p-7"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  {section.label}
                </p>

                <span className="text-xs font-semibold tracking-wider text-[#159F9A]/60">
                  {section.icon}
                </span>
              </div>

              <h3 className="mt-4 text-xl font-semibold tracking-tight">
                {section.title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-gray-400">
                {section.description}
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">
                <span className="text-sm font-medium text-[#159F9A]">
                  Open section
                </span>

                <span className="text-[#159F9A] transition-transform group-hover:translate-x-1">
                  →
                </span>
              </div>
            </Link>
          ))}
        </section>

        <footer className="mt-8 border-t border-gray-200 pt-6 sm:mt-12">
          <p className="text-xs text-gray-400">
            Health Focus · Your health. Our focus.
          </p>
        </footer>
      </div>
    </main>
  );
}
