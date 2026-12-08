"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Settings = {
  bank_transfer_enabled: boolean;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_currency: string;
  mtn_enabled: boolean;
  mtn_number: string;
  mtn_account_name: string;
  cash_on_delivery_enabled: boolean;
};

const initialSettings: Settings = {
  bank_transfer_enabled: false,
  bank_name: "",
  bank_account_name: "",
  bank_account_number: "",
  bank_currency: "USD",
  mtn_enabled: false,
  mtn_number: "",
  mtn_account_name: "",
  cash_on_delivery_enabled: true,
};

export default function PaymentSettingsPage() {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/admin/payment-settings");
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load settings.");
        }

        if (result.settings) {
          setSettings({
            ...initialSettings,
            ...result.settings,
          });
        }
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

  function update<K extends keyof Settings>(
    field: K,
    value: Settings[K]
  ) {
    setSettings((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function saveSettings() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/payment-settings", {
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
        ...initialSettings,
        ...result.settings,
      });

      setMessage("Payment settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]";

  const cardClass = "rounded-2xl bg-white p-5 shadow-sm sm:p-7";

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F7F4EC] p-6">
        <p className="mx-auto max-w-4xl text-sm text-gray-500">
          Loading payment settings...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-8 text-[#111111] sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/admin"
          className="text-sm font-medium text-gray-500 hover:text-black"
        >
          ← Dashboard
        </Link>

        <header className="mt-5">
          <p className="text-sm font-medium text-[#159E9A]">Health Focus</p>
          <h1 className="mt-1 text-3xl font-bold">Payment Settings</h1>
          <p className="mt-2 text-sm text-gray-500">
            Manage the payment methods customers can use at checkout.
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

        <div className="mt-8 space-y-6">
          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Ecobank Bank Transfer</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Receive customer payments directly into your Ecobank account.
                </p>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={settings.bank_transfer_enabled}
                  onChange={(e) =>
                    update("bank_transfer_enabled", e.target.checked)
                  }
                  className="h-5 w-5 accent-[#25BDB8]"
                />
                Enabled
              </label>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Bank Name
                <input
                  className={inputClass}
                  value={settings.bank_name}
                  onChange={(e) => update("bank_name", e.target.value)}
                  placeholder="Ecobank South Sudan"
                />
              </label>

              <label className="text-sm font-medium">
                Account Name
                <input
                  className={inputClass}
                  value={settings.bank_account_name}
                  onChange={(e) =>
                    update("bank_account_name", e.target.value)
                  }
                  placeholder="Account holder's name"
                />
              </label>

              <label className="text-sm font-medium">
                Account Number
                <input
                  className={inputClass}
                  value={settings.bank_account_number}
                  onChange={(e) =>
                    update("bank_account_number", e.target.value)
                  }
                  placeholder="Enter account number"
                />
              </label>

              <label className="text-sm font-medium">
                Account Currency
                <select
                  className={inputClass}
                  value={settings.bank_currency}
                  onChange={(e) => update("bank_currency", e.target.value)}
                >
                  <option value="USD">US Dollar (USD)</option>
                  <option value="SSP">South Sudanese Pound (SSP)</option>
                </select>
              </label>
            </div>
          </section>

          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">MTN Mobile Money</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Customers send payment to your MTN receiving number.
                </p>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={settings.mtn_enabled}
                  onChange={(e) => update("mtn_enabled", e.target.checked)}
                  className="h-5 w-5 accent-[#25BDB8]"
                />
                Enabled
              </label>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-medium">
                MTN Receiving Number
                <input
                  className={inputClass}
                  value={settings.mtn_number}
                  onChange={(e) => update("mtn_number", e.target.value)}
                  placeholder="Enter authorized MTN number"
                />
              </label>

              <label className="text-sm font-medium">
                Account Name
                <input
                  className={inputClass}
                  value={settings.mtn_account_name}
                  onChange={(e) =>
                    update("mtn_account_name", e.target.value)
                  }
                  placeholder="MTN account holder's name"
                />
              </label>
            </div>

            <p className="mt-4 text-xs text-gray-400">
              Customers will need to provide their transaction reference.
              Payments must be verified manually.
            </p>
          </section>

          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Cash on Delivery</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Customers pay when their order is delivered or collected.
                </p>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={settings.cash_on_delivery_enabled}
                  onChange={(e) =>
                    update("cash_on_delivery_enabled", e.target.checked)
                  }
                  className="h-5 w-5 accent-[#25BDB8]"
                />
                Enabled
              </label>
            </div>
          </section>

          <button
            type="button"
            onClick={saveSettings}
            disabled={saving}
            className="w-full rounded-full bg-[#111111] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#25BDB8] hover:text-black disabled:opacity-50"
          >
            {saving ? "Saving Settings..." : "Save Payment Settings"}
          </button>
        </div>
      </div>
    </main>
  );
}
