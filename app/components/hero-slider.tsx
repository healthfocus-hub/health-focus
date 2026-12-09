
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type Banner = {
  id: string;
  title: string;
  subtitle: string | null;
  image_path: string | null;
  media_type: "image" | "video";
  button_label: string | null;
  destination_type: string | null;
  destination_value: string | null;
  sort_order: number;
};

const fallbackSlides = [
  {
    id: "fallback-1",
    label: "HEALTH & WELLNESS",
    title: "Your wellness journey starts here.",
    description:
      "Explore health and wellness solutions designed for you and your family.",
    button: "Explore wellness",
  },
  {
    id: "fallback-2",
    label: "CARE FOR YOURSELF",
    title: "Make your health a priority.",
    description:
      "Discover wellness essentials for everyday life and better living.",
    button: "Discover more",
  },
  {
    id: "fallback-3",
    label: "FAMILY WELLNESS",
    title: "Wellness for every stage of life.",
    description:
      "Find solutions for you, your loved ones, and your family.",
    button: "Shop wellness",
  },
];

export default function HeroSlider() {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const trackRef = useRef<HTMLDivElement>(null);

  const [banners, setBanners] = useState<Banner[]>([]);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    async function loadBanners() {
      const { data, error } = await supabase
        .from("banners")
        .select(
          "id, title, subtitle, image_path, media_type, button_label, destination_type, destination_value, sort_order"
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (!error && data && data.length > 0) {
        setBanners(data as Banner[]);
        setActive(0);
      }
    }

    loadBanners();
  }, [supabase]);

  const hasBanners = banners.length > 0;
  const totalSlides = hasBanners
    ? banners.length
    : fallbackSlides.length;

  function goToSlide(index: number) {
    const track = trackRef.current;
    if (!track) return;

    const card = track.children[index] as HTMLElement | undefined;

    if (card) {
      track.scrollTo({
        left: card.offsetLeft,
        behavior: "smooth",
      });
    }
  }

  function next() {
    goToSlide((active + 1) % totalSlides);
  }

  function previous() {
    goToSlide((active - 1 + totalSlides) % totalSlides);
  }

  function handleScroll() {
    const track = trackRef.current;
    if (!track) return;

    const trackLeft = track.getBoundingClientRect().left;
    let closestIndex = 0;
    let closestDistance = Infinity;

    Array.from(track.children).forEach((child, index) => {
      const distance = Math.abs(
        (child as HTMLElement).getBoundingClientRect().left -
          trackLeft
      );

      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });

    setActive(closestIndex);
  }

  function openDestination(banner: Banner) {
    const type = banner.destination_type;
    const value = banner.destination_value?.trim() || "";

    if (type === "none") return;

    if (type === "whatsapp") {
      window.location.assign(
        value || "https://wa.me/211924199916"
      );
      return;
    }

    if (type === "product") {
      window.location.assign(
        value.startsWith("/") ? value : `/product/${value}`
      );
      return;
    }

    if (type === "category") {
      window.location.assign(
        value.startsWith("/")
          ? value
          : `/shop?category=${encodeURIComponent(value)}`
      );
      return;
    }

    if (type === "shop" || type === "promotion") {
      window.location.assign("/shop");
      return;
    }

    if (type === "page") {
      window.location.assign(value || "/");
      return;
    }

    if (type === "url" || type === "external") {
      if (value) window.location.assign(value);
      return;
    }

    window.location.assign("/shop");
  }

  useEffect(() => {
    if (paused || totalSlides <= 1) return;

    const interval = setInterval(() => {
      const nextIndex = (active + 1) % totalSlides;
      goToSlide(nextIndex);
    }, 5000);

    return () => clearInterval(interval);
  }, [active, paused, totalSlides]);

  return (
    <section
      className="relative w-full text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex w-full snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {hasBanners
          ? banners.map((banner, index) => (
              <article
                key={banner.id}
                className="relative aspect-video min-w-full max-w-full shrink-0 snap-start md:min-w-[70%] md:max-w-[70%] [container-type:inline-size] overflow-hidden rounded-2xl bg-[#111111] sm:rounded-3xl"
              >
                {banner.image_path &&
                  (banner.media_type === "video" ? (
                    <video
                      src={banner.image_path}
                      autoPlay
                      muted
                      loop
                      playsInline
                      aria-hidden="true"
                      preload={index === active ? "auto" : "metadata"}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src={banner.image_path}
                      alt={
                        [banner.title, banner.subtitle]
                          .filter(Boolean)
                          .join(". ")
                      }
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ))}

                <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/20" />

                <div className="absolute inset-0 flex flex-col justify-between p-[clamp(12px,4cqi,36px)]">
                  <div className="relative z-10 max-w-[98%] my-auto">
                    <p className="mb-2 mb-[clamp(6px,1.5cqi,12px)] text-[clamp(9px,1.8cqi,13px)] font-extrabold tracking-[0.12em] text-[#25F4EE]">
                      HEALTH & WELLNESS
                    </p>

                    <h2 className="text-[clamp(16px,4.5cqi,42px)] font-extrabold leading-[1.08]">
                      {banner.title}
                    </h2>

                    {banner.subtitle && (
                      <p className="mt-[clamp(7px,2cqi,16px)] max-w-md text-[clamp(11px,1.9cqi,18px)] font-medium leading-[1.5] text-white">
                        {banner.subtitle}
                      </p>
                    )}

                    {banner.button_label &&
                      banner.destination_type !== "none" && (
                        <button
                          type="button"
                          onClick={() => openDestination(banner)}
                          className="mt-[clamp(10px,2.5cqi,22px)] inline-flex items-center rounded-full bg-white px-[clamp(12px,2.5cqi,24px)] py-[clamp(7px,1.3cqi,14px)] text-[clamp(11px,1.8cqi,16px)] font-extrabold text-[#111111] shadow-md transition hover:bg-[#25F4EE]"
                        >
                          {banner.button_label}
                          <span className="ml-[clamp(8px,1.5cqi,16px)] text-[clamp(14px,2.5cqi,22px)]">→</span>
                        </button>
                      )}
                  </div>

                  <div className="relative z-10 text-xs font-semibold text-white/80 sm:text-sm">
                    {String(index + 1).padStart(2, "0")} /{" "}
                    {String(totalSlides).padStart(2, "0")}
                  </div>
                </div>
              </article>
            ))
          : fallbackSlides.map((slide, index) => (
              <article
                key={slide.id}
                className="relative aspect-video min-w-full max-w-full shrink-0 snap-start md:min-w-[70%] md:max-w-[70%] [container-type:inline-size] overflow-hidden rounded-2xl bg-[#111111] sm:rounded-3xl"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-[#111111] via-[#183333] to-[#168F8B]" />

                <div className="absolute inset-0 flex flex-col justify-between p-[clamp(12px,4cqi,36px)]">
                  <div className="relative z-10 max-w-[98%] my-auto">
                    <p className="mb-2 mb-[clamp(6px,1.5cqi,12px)] text-[clamp(9px,1.8cqi,13px)] font-extrabold tracking-[0.12em] text-[#25F4EE]">
                      {slide.label}
                    </p>

                    <h2 className="text-[clamp(16px,4.5cqi,42px)] font-extrabold leading-[1.08]">
                      {slide.title}
                    </h2>

                    <p className="mt-[clamp(7px,2cqi,16px)] max-w-md text-[clamp(11px,1.9cqi,18px)] font-medium leading-[1.5] text-white">
                      {slide.description}
                    </p>

                    <button
                      type="button"
                      onClick={() => window.location.assign("/shop")}
                      className="mt-[clamp(10px,2.5cqi,22px)] inline-flex items-center rounded-full bg-white px-[clamp(12px,2.5cqi,24px)] py-[clamp(7px,1.3cqi,14px)] text-[clamp(11px,1.8cqi,16px)] font-extrabold text-[#111111] shadow-md transition hover:bg-[#25F4EE]"
                    >
                      {slide.button}
                      <span className="ml-[clamp(8px,1.5cqi,16px)] text-[clamp(14px,2.5cqi,22px)]">→</span>
                    </button>
                  </div>

                  <div className="relative z-10 text-xs font-semibold text-white/80 sm:text-sm">
                    {String(index + 1).padStart(2, "0")} /{" "}
                    {String(totalSlides).padStart(2, "0")}
                  </div>
                </div>
              </article>
            ))}
        <div aria-hidden="true" className="hidden shrink-0 md:block md:w-[30%]" />
      </div>

      {totalSlides > 1 && (
        <div className="mt-2 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalSlides }).map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => goToSlide(index)}
                aria-label={`Go to banner ${index + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  active === index
                    ? "w-6 bg-[#25BDB8]"
                    : "w-2 bg-gray-300"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={previous}
              aria-label="Previous banner"
              className="group flex h-8 w-8 items-center justify-center rounded-full border border-[#25BDB8] bg-white text-base sm:h-10 sm:w-10 sm:text-lg font-bold text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:shadow-md active:scale-95"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5"><path d="M15 18 9 12l6-6" /></svg>
            </button>

            <button
              type="button"
              onClick={next}
              aria-label="Next banner"
              className="group flex h-8 w-8 items-center justify-center rounded-full border border-[#25BDB8] bg-white text-base sm:h-10 sm:w-10 sm:text-lg font-bold text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:shadow-md active:scale-95"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
