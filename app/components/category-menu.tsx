"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Category = {
  id: string;
  name: string;
  slug: string;
};

function CategoryPanel({
  categories,
  onNavigate,
  transparent = false,
}: {
  categories: Category[];
  onNavigate?: () => void;
  transparent?: boolean;
}) {
  const pathname = usePathname();

  return (
    <div
      className={`w-full text-[#111111] ${
        transparent ? "bg-white/75 backdrop-blur-sm" : "bg-white"
      }`}
    >
      <div className="border-b border-gray-200 px-3 py-3 sm:px-5 sm:py-4">
        <h2 className="text-sm font-black leading-tight sm:text-lg">
          Health Focus
          <span className="text-[#25BDB8]"> Collections</span>
        </h2>
        <div className="mt-3 h-1 w-10 rounded-full bg-[#25BDB8]" />
      </div>

      <nav aria-label="Product collections" className="w-full">
        {categories.map((category, index) => {
          const active = pathname === `/shop/${category.slug}`;

          return (
            <Link
              key={category.id}
              href={`/shop/${category.slug}`}
              onClick={onNavigate}
              style={{
                animation: "categoryItemIn 380ms ease both",
                animationDelay: `${index * 55}ms`,
              }}
              aria-current={active ? "page" : undefined}
              className={`storefront-interactive flex min-h-0 items-center border-b border-gray-200 px-3 py-2 text-[11px] font-bold leading-tight transition sm:min-h-[48px] sm:px-5 sm:py-3 sm:text-sm ${
                active
                  ? "border-l-4 border-l-[#25BDB8] bg-[#E9FAF8] text-[#168F8B]"
                  : "text-[#222222] hover:bg-[#E9FAF8]"
              }`}
            >
              <span className="min-w-0 break-words">
                {category.name}
              </span>
            </Link>
          );
        })}

        {categories.length === 0 && (
          <p className="px-3 py-5 text-xs text-gray-500 sm:px-5">
            No collections available.
          </p>
        )}
      </nav>
    </div>
  );
}

export function CategorySidebar({
  categories,
}: {
  categories: Category[];
}) {
  return (
    <aside className="hidden w-[250px] min-w-[250px] max-w-[250px] shrink-0 self-start border-r border-gray-200 bg-white md:block">
      <CategoryPanel categories={categories} />
    </aside>
  );
}

export default function CategoryMenu({
  categories,
  variant = "default",
}: {
  categories: Category[];
  variant?: "default" | "video";
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      );

      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === last
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    drawerRef.current
      ?.querySelector<HTMLElement>("button, a[href]")
      ?.focus();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [open]);

  return (
    <>
      <style jsx global>{`
        @keyframes categoryDrawerIn {
          from {
            transform: translateX(-100%);
          }
          to {
            transform: translateX(0);
          }
        }

        @keyframes categoryBackdropIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes categoryItemIn {
          from {
            opacity: 0;
            transform: translateX(-12px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
      `}</style>

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open collections"
        aria-expanded={open}
        aria-controls="health-focus-category-drawer"
        className={`storefront-interactive flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-2xl transition md:hidden ${
          variant === "video"
            ? "text-white hover:bg-white/10"
            : "text-[#111111] hover:bg-[#E9FAF8]"
        }`}
      >
        ☰
      </button>

      {mounted &&
        createPortal(
          <>
            {open && (
              <div className="fixed inset-0 z-[99999] md:hidden">
                <button
                  type="button"
                  aria-label="Close collections"
                  onClick={() => setOpen(false)}
                  className="storefront-interactive absolute inset-0 bg-black/55"
                  style={{
                    animation: "categoryBackdropIn 280ms ease both",
                  }}
                />

                <aside
                  ref={drawerRef}
                  id="health-focus-category-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Health Focus collections"
                  className="absolute left-0 top-0 flex h-dvh max-h-dvh w-[48vw] flex-col overflow-y-auto overscroll-contain shadow-2xl"
                  style={{
                    animation:
                      "categoryDrawerIn 320ms cubic-bezier(0.22, 1, 0.36, 1) both",
                  }}
                >
                  <div className="flex h-10 shrink-0 items-center justify-end border-b border-gray-200 bg-white/75 px-1 backdrop-blur-sm">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close menu"
                      className="storefront-interactive flex h-10 w-10 items-center justify-center text-2xl text-[#25BDB8]"
                    >
                      ×
                    </button>
                  </div>

                  <CategoryPanel
                    categories={categories}
                    onNavigate={() => setOpen(false)}
                    transparent
                  />
                </aside>
              </div>
            )}
          </>,
          document.body
        )}
    </>
  );
}
