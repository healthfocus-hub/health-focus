"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Platform = {
  key: string;
  name: string;
  placeholder: string;
  description: string;
};

const PLATFORMS: Platform[] = [
  {
    key: "facebook",
    name: "Facebook",
    placeholder: "https://facebook.com/your-page",
    description: "Your official Facebook page.",
  },
  {
    key: "instagram",
    name: "Instagram",
    placeholder: "https://instagram.com/your-profile",
    description: "Your official Instagram profile.",
  },
  {
    key: "tiktok",
    name: "TikTok",
    placeholder: "https://www.tiktok.com/@your-profile",
    description: "Your official TikTok profile.",
  },
  {
    key: "youtube",
    name: "YouTube",
    placeholder: "https://www.youtube.com/@your-channel",
    description: "Your official YouTube channel.",
  },
  {
    key: "x",
    name: "X",
    placeholder: "https://x.com/your-profile",
    description: "Your official X profile.",
  },
  {
    key: "whatsapp",
    name: "WhatsApp",
    placeholder: "https://wa.me/211XXXXXXXXX",
    description: "Your WhatsApp Business contact link.",
  },
];

type Settings = Record<string, string | boolean>;

function createEmptySettings(): Settings {
  const settings: Settings = {};

  for (const platform of PLATFORMS) {
    settings[`${platform.key}_url`] = "";
    settings[`${platform.key}_enabled`] =
      platform.key === "whatsapp";
  }

  settings.support_chat_enabled = true;

  return settings;
}

export default function SocialMediaSettingsPage() {
  const [settings, setSettings] = useState<Settings>(createEmptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/admin/social-media");
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load settings.");
        }

        const next = createEmptySettings();

        for (const platform of PLATFORMS) {
          const urlKey = `${platform.key}_url`;
          const enabledKey = `${platform.key}_enabled`;

          next[urlKey] = result.settings[urlKey] ?? "";
          next[enabledKey] =
            result.settings[enabledKey] ?? false;
        }

        next.support_chat_enabled =
          result.settings.support_chat_enabled ?? true;

        setSettings(next);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load settings."
        );
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  function updateSetting(key: string, value: string | boolean) {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));

    setMessage("");
    setError("");
  }

  async function saveSettings() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/social-media", {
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

      setMessage("Social media settings saved successfully.");
      setSettings((current) => ({
        ...current,
        ...result.settings,
      }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F7F4EC] p-6">
        <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 text-sm text-gray-500">
          Loading social media settings...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-7 text-[#111111] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/admin"
          className="text-sm font-semibold text-[#25BDB8] transition hover:text-[#111111]"
        >
          ← Back to Admin Dashboard
        </Link>

        <header className="mt-6">
          <p className="text-sm font-medium text-[#25BDB8]">
            Storefront Settings
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Social Media Settings
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-500">
            Manage the social media links displayed in your Health Focus
            website footer. Add your profile links and choose which icons
            visitors can see.
          </p>
        </header>

        <section className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {[
            {
              label: "Total Platforms",
              value: PLATFORMS.length + 1,
              accent: "border-l-[#25BDB8]",
            },
            {
              label: "Enabled",
              value:
                PLATFORMS.filter(
                  (platform) => settings[`${platform.key}_enabled`] === true
                ).length + (settings.support_chat_enabled === true ? 1 : 0),
              accent: "border-l-[#25F4EE]",
            },
            {
              label: "Disabled",
              value:
                PLATFORMS.filter(
                  (platform) => settings[`${platform.key}_enabled`] !== true
                ).length + (settings.support_chat_enabled === true ? 0 : 1),
              accent: "border-l-[#25BDB8]",
            },
            {
              label: "Links Added",
              value: PLATFORMS.filter(
                (platform) =>
                  String(settings[`${platform.key}_url`] ?? "").trim().length > 0
              ).length,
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
                <p className="text-2xl font-extrabold tabular-nums text-[#111111]">
                  {item.value.toLocaleString()}
                </p>
              </div>
            </div>
          ))}
        </section>

        <section className="mt-6 space-y-4">
          {PLATFORMS.map((platform) => {
            const urlKey = `${platform.key}_url`;
            const enabledKey = `${platform.key}_enabled`;
            const enabled = settings[enabledKey] === true;

            return (
              <article
                key={platform.key}
                className="rounded-2xl border border-[#BFEDEA] bg-white p-5 shadow-sm transition sm:p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">
                      {platform.name}
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      {platform.description}
                    </p>
                  </div>

                  <label className="flex cursor-pointer items-center gap-3">
                    <span className="text-sm font-medium text-gray-600">
                      {enabled ? "Enabled" : "Disabled"}
                    </span>

                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(event) =>
                        updateSetting(enabledKey, event.target.checked)
                      }
                      className="h-5 w-5 accent-[#25BDB8]"
                    />
                  </label>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor={urlKey}
                    className="mb-2 block text-sm font-medium"
                  >
                    Profile URL
                  </label>

                  <input
                    id={urlKey}
                    type="url"
                    value={String(settings[urlKey] ?? "")}
                    onChange={(event) =>
                      updateSetting(urlKey, event.target.value)
                    }
                    placeholder={platform.placeholder}
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFAF8] px-4 py-3 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25BDB8]/10"
                  />
                </div>
              </article>
            );
          })}

          <article className="rounded-2xl border border-[#BFEDEA] bg-white p-5 shadow-sm transition sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Support Chat</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Show or hide the floating Support Chat launcher and mobile Support button.
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-3">
                <span className="text-sm font-medium text-gray-600">
                  {settings.support_chat_enabled === true ? "Enabled" : "Disabled"}
                </span>
                <input
                  type="checkbox"
                  checked={settings.support_chat_enabled === true}
                  onChange={(event) =>
                    updateSetting("support_chat_enabled", event.target.checked)
                  }
                  className="h-5 w-5 accent-[#25BDB8]"
                />
              </label>
            </div>
          </article>
        </section>

        {message && (
          <p className="mt-5 rounded-xl border border-[#25BDB8]/30 bg-[#E9FAF8] p-4 text-sm font-medium text-[#117F7B]">
            {message}
          </p>
        )}

        {error && (
          <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-gray-400">
            Enabled social platforms with valid links appear in your footer. Support Chat is controlled separately.
          </p>

          <button
            type="button"
            onClick={saveSettings}
            disabled={saving}
            className="rounded-full bg-[#25BDB8] px-8 py-3.5 text-sm font-semibold text-white transition hover:bg-[#25BDB8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </main>
  );
}
