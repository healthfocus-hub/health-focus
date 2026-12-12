"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Settings = {
  juba_fee_usd: number;
  outside_juba_fee_usd: number;
  free_delivery_threshold_usd: number;
  exchange_rate_usd_to_ssp: number;
};

const initialSettings: Settings = {
  juba_fee_usd: 2,
  outside_juba_fee_usd: 5,
  free_delivery_threshold_usd: 150,
  exchange_rate_usd_to_ssp: 0,
};

export default function DeliverySettingsPage() {
  const [rate, setRate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/admin/delivery-settings", {
          cache: "no-store",
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load delivery settings.");
        }

        const settings: Settings = {
          ...initialSettings,
          ...result.settings,
        };

        setRate(
          settings.exchange_rate_usd_to_ssp > 0
            ? String(settings.exchange_rate_usd_to_ssp)
            : ""
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load settings."
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function save() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/delivery-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exchange_rate_usd_to_ssp: Number(rate),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save settings.");
      }

      setRate(String(result.settings.exchange_rate_usd_to_ssp));
      setMessage(result.message || "Delivery settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-base outline-none focus:border-[#25BDB8]";

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F7F4EC] p-6">
        <p className="mx-auto max-w-3xl text-sm text-gray-500">
          Loading delivery settings...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-8 text-[#111111] sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/admin"
          className="text-sm font-medium text-gray-500 hover:text-black"
        >
          ← Dashboard
        </Link>

        <header className="mt-5">
          <p className="text-sm font-medium text-[#159E9A]">Health Focus</p>
          <h1 className="mt-1 text-3xl font-bold">Delivery Settings</h1>
          <p className="mt-2 text-sm leading-6 text-gray-500">
            Manage the Juba market exchange rate used to calculate SSP delivery
            charges at checkout.
          </p>
        </header>

        {message && (
          <div className="mt-6 rounded-xl bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-lg font-bold">Juba Market Exchange Rate</h2>
          <p className="mt-2 text-sm leading-6 text-gray-500">
            Enter how many South Sudanese Pounds (SSP) equal one US Dollar
            (USD), using the current rate you want Health Focus to apply.
          </p>

          <label className="mt-6 block text-sm font-semibold">
            1 USD equals how many SSP?
            <input
              type="number"
              min="0.0001"
              step="0.0001"
              inputMode="decimal"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              placeholder="Enter current market rate"
              className={inputClass}
            />
          </label>

          <div className="mt-5 rounded-xl border border-[#25BDB8]/30 bg-[#25BDB8]/5 p-4">
            <h3 className="text-sm font-bold">Delivery pricing policy</h3>
            <div className="mt-3 space-y-2 text-sm text-gray-700">
              <p>Within Juba: <strong>USD $2 equivalent</strong></p>
              <p>Outside Juba: <strong>USD $5 equivalent</strong></p>
              <p>Free delivery: <strong>Orders of USD $150 equivalent or more</strong></p>
            </div>
            <p className="mt-3 text-xs leading-5 text-gray-500">
              These USD-based charges and threshold will be converted to SSP
              using the exchange rate saved here. USD orders retain their USD
              amounts.
            </p>
          </div>

          <button
            type="button"
            onClick={save}
            disabled={saving || !rate || !Number.isFinite(Number(rate)) || Number(rate) <= 0}
            className="mt-6 w-full rounded-xl bg-[#25BDB8] px-5 py-3 font-semibold text-[#111111] transition hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {saving ? "Saving..." : "Save Exchange Rate"}
          </button>
        </section>

        <p className="mt-5 text-xs leading-5 text-gray-500">
          Updating this rate affects new checkout calculations. Orders already
          placed will retain the exchange rate recorded when they were created.
        </p>
      </div>
    </main>
  );
}
