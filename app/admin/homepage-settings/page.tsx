"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Layout = "traditional" | "video_feed" | "custom";

type HomepageSettings = {
  layout: Layout;
  video_feed_enabled: boolean;
  hero_slider_enabled: boolean;
  featured_products_enabled: boolean;
  new_arrivals_enabled: boolean;
};

const defaultSettings: HomepageSettings = {
  layout: "traditional",
  video_feed_enabled: false,
  hero_slider_enabled: true,
  featured_products_enabled: true,
  new_arrivals_enabled: true,
};

const layoutOptions: {
  value: Layout;
  title: string;
  description: string;
}[] = [
  {
    value: "traditional",
    title: "Traditional Homepage",
    description:
      "Show the Hero Slider, Featured Products and New Arrivals.",
  },
  {
    value: "video_feed",
    title: "Video Feed Homepage",
    description:
      "Make the full-screen vertical promotional video feed the main homepage experience.",
  },
  {
    value: "custom",
    title: "Custom Homepage",
    description:
      "Choose exactly which homepage sections your customers can see.",
  },
];

export default function HomepageSettingsPage() {
  const [settings, setSettings] =
    useState<HomepageSettings>(defaultSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/admin/homepage-settings");
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load settings.");
        }

        setSettings({
          ...defaultSettings,
          ...result.settings,
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load homepage settings."
        );
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  function chooseLayout(layout: Layout) {
    if (layout === "traditional") {
      setSettings({
        layout,
        video_feed_enabled: false,
        hero_slider_enabled: true,
        featured_products_enabled: true,
        new_arrivals_enabled: true,
      });
    } else if (layout === "video_feed") {
      setSettings({
        layout,
        video_feed_enabled: true,
        hero_slider_enabled: false,
        featured_products_enabled: false,
        new_arrivals_enabled: false,
      });
    } else {
      setSettings({
        ...settings,
        layout,
      });
    }

    setMessage("");
    setError("");
  }

  function toggleSection(
    field: keyof Omit<HomepageSettings, "layout">
  ) {
    setSettings((current) => ({
      ...current,
      layout: "custom",
      [field]: !current[field],
    }));

    setMessage("");
    setError("");
  }

  async function saveSettings() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/homepage-settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(settings),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save settings.");
      }

      setSettings({
        ...defaultSettings,
        ...result.settings,
      });

      setMessage("Homepage settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save homepage settings."
      );
    } finally {
      setSaving(false);
    }
  }

  const sections = [
    {
      field: "video_feed_enabled" as const,
      title: "Vertical Video Feed",
      description: "Show published 9:16 promotional videos on the homepage.",
    },
    {
      field: "hero_slider_enabled" as const,
      title: "Hero Slider",
      description: "Show your homepage banner and promotional slides.",
    },
    {
      field: "featured_products_enabled" as const,
      title: "Featured Products",
      description: "Display your selected featured products.",
    },
    {
      field: "new_arrivals_enabled" as const,
      title: "New Arrivals",
      description: "Display recently added products.",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <div className="mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/admin"
              className="text-sm font-semibold text-[#25BDB8] transition hover:text-[#111111]"
            >
              ← Back to Dashboard
            </Link>

            <p className="mt-5 text-sm font-medium text-[#25BDB8]">
              Storefront Settings
            </p>

            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Homepage Settings
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-gray-500">
              Choose how customers experience your Health Focus homepage.
            </p>
          </div>
        </header>

        {loading ? (
          <div className="mt-10 rounded-2xl border border-gray-100 bg-white p-8 text-sm text-gray-500">
            Loading homepage settings...
          </div>
        ) : (
          <>
            <section className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              {[
                {
                  label: "Vertical Video Feed",
                  enabled: settings.video_feed_enabled,
                  accent: "border-l-[#25BDB8]",
                },
                {
                  label: "Hero Slider",
                  enabled: settings.hero_slider_enabled,
                  accent: "border-l-[#25F4EE]",
                },
                {
                  label: "Featured Products",
                  enabled: settings.featured_products_enabled,
                  accent: "border-l-[#25BDB8]",
                },
                {
                  label: "New Arrivals",
                  enabled: settings.new_arrivals_enabled,
                  accent: "border-l-[#25F4EE]",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`min-h-[76px] rounded-2xl border border-gray-100 border-l-4 ${item.accent} bg-[#E9FAF8] px-3 py-3 shadow-sm sm:px-4`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-gray-500 sm:text-sm">
                      {item.label}
                    </p>
                    <p
                      className={`text-lg font-extrabold ${
                        item.enabled ? "text-[#25BDB8]" : "text-[#111111]"
                      }`}
                    >
                      {item.enabled ? "ON" : "OFF"}
                    </p>
                  </div>
                </div>
              ))}
            </section>

            <section className="mt-8 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-semibold">
                Choose Homepage Layout
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Select a layout to determine which sections appear by default.
              </p>

              <div className="mt-5 grid gap-4">
                {layoutOptions.map((option) => {
                  const selected = settings.layout === option.value;

                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => chooseLayout(option.value)}
                      className={`rounded-xl border p-4 text-left transition ${
                        selected
                          ? "border-[#25BDB8] bg-[#25BDB8]/5 ring-1 ring-[#25BDB8]"
                          : "border-gray-200 bg-white hover:border-[#25BDB8]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            selected
                              ? "border-[#25BDB8] bg-[#25BDB8]"
                              : "border-gray-300"
                          }`}
                        >
                          {selected && (
                            <span className="h-2 w-2 rounded-full bg-white" />
                          )}
                        </span>

                        <span>
                          <span className="block font-semibold">
                            {option.title}
                          </span>
                          <span className="mt-1 block text-sm leading-6 text-gray-500">
                            {option.description}
                          </span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-7">
              <div>
                <h2 className="text-lg font-semibold">
                  Homepage Sections
                </h2>

                <p className="mt-1 text-sm leading-6 text-gray-500">
                  Turn individual sections on or off. Changing a section
                  automatically selects Custom Homepage.
                </p>
              </div>

              <div className="mt-5 divide-y divide-gray-100">
                {sections.map((section) => (
                  <div
                    key={section.field}
                    className="flex items-center justify-between gap-4 py-5"
                  >
                    <div className="min-w-0">
                      <h3 className="font-medium">
                        {section.title}
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-gray-500">
                        {section.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings[section.field]}
                      aria-label={`Toggle ${section.title}`}
                      onClick={() => toggleSection(section.field)}
                      className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                        settings[section.field]
                          ? "bg-[#25BDB8]"
                          : "bg-gray-300"
                      }`}
                    >
                      <span
                        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition ${
                          settings[section.field]
                            ? "left-6"
                            : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="font-semibold">Current Configuration</h2>

              <p className="mt-2 text-sm text-gray-500">
                Selected layout:{" "}
                <span className="font-semibold text-[#25BDB8]">
                  {layoutOptions.find(
                    (option) => option.value === settings.layout
                  )?.title}
                </span>
              </p>

              <p className="mt-2 text-sm leading-6 text-gray-500">
                {Object.values({
                  video: settings.video_feed_enabled,
                  hero: settings.hero_slider_enabled,
                  featured: settings.featured_products_enabled,
                  arrivals: settings.new_arrivals_enabled,
                }).filter(Boolean).length}{" "}
                of 4 homepage sections enabled.
              </p>
            </section>

            {message && (
              <p className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                {message}
              </p>
            )}

            {error && (
              <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </p>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href="/admin"
                className="rounded-full border border-gray-200 bg-white px-6 py-3 text-center text-sm font-medium transition hover:border-[#25BDB8]"
              >
                Cancel
              </Link>

              <button
                type="button"
                onClick={saveSettings}
                disabled={saving}
                className="rounded-full bg-[#25BDB8] px-7 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Homepage Settings"}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
