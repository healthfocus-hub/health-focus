
"use client";

import { useState } from "react";

const statuses = [
  { value: "pending_confirmation", label: "Pending confirmation" },
    { value: "confirmed", label: "Confirmed" },
      { value: "preparing", label: "Preparing" },
        { value: "out_for_delivery", label: "Out for delivery" },
          { value: "ready_for_pickup", label: "Ready for pickup" },
            { value: "completed", label: "Completed" },
              { value: "cancelled", label: "Cancelled" },
              ];

              export default function StatusUpdater({
                orderId,
                  currentStatus,
                  }: {
                    orderId: string;
                      currentStatus: string;
                      }) {
                        const [status, setStatus] = useState(currentStatus);
                          const [saving, setSaving] = useState(false);
                            const [message, setMessage] = useState("");

                              async function updateStatus() {
                                  setSaving(true);
                                      setMessage("");

                                          try {
                                                const response = await fetch("/api/admin/orders/status", {
                                                        method: "POST",
                                                                headers: {
                                                                          "Content-Type": "application/json",
                                                                                  },
                                                                                          body: JSON.stringify({
                                                                                                    orderId,
                                                                                                              newStatus: status,
                                                                                                                      }),
                                                                                                                            });

                                                                                                                                  const result = await response.json();

                                                                                                                                        if (!response.ok) {
                                                                                                                                                throw new Error(result.error || "Unable to update status.");
                                                                                                                                                      }

                                                                                                                                                            setMessage("Order status updated successfully.");
                                                                                                                                                                  window.location.reload();
                                                                                                                                                                      } catch (error) {
                                                                                                                                                                            setMessage(
                                                                                                                                                                                    error instanceof Error
                                                                                                                                                                                              ? error.message
                                                                                                                                                                                                        : "Something went wrong."
                                                                                                                                                                                                              );
                                                                                                                                                                                                                  } finally {
                                                                                                                                                                                                                        setSaving(false);
                                                                                                                                                                                                                            }
                                                                                                                                                                                                                              }

                                                                                                                                                                                                                                return (
                                                                                                                                                                                                                                    <div className="mt-6 border-t border-gray-100 pt-5">
                                                                                                                                                                                                                                          <h3 className="font-semibold">Update Order Status</h3>

                                                                                                                                                                                                                                                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                                                                                                                                                                                                                                                        <select
                                                                                                                                                                                                                                                                  value={status}
                                                                                                                                                                                                                                                                            onChange={(event) => setStatus(event.target.value)}
                                                                                                                                                                                                                                                                                      className="min-h-12 flex-1 rounded-xl border border-gray-200 bg-white px-4 text-sm outline-none focus:border-[#25F4EE]"
                                                                                                                                                                                                                                                                                              >
                                                                                                                                                                                                                                                                                                        {statuses.map((item) => (
                                                                                                                                                                                                                                                                                                                    <option key={item.value} value={item.value}>
                                                                                                                                                                                                                                                                                                                                  {item.label}
                                                                                                                                                                                                                                                                                                                                              </option>
                                                                                                                                                                                                                                                                                                                                                        ))}
                                                                                                                                                                                                                                                                                                                                                                </select>

                                                                                                                                                                                                                                                                                                                                                                        <button
                                                                                                                                                                                                                                                                                                                                                                                  type="button"
                                                                                                                                                                                                                                                                                                                                                                                            onClick={updateStatus}
                                                                                                                                                                                                                                                                                                                                                                                                      disabled={saving || status === currentStatus}
                                                                                                                                                                                                                                                                                                                                                                                                                className="min-h-12 rounded-xl bg-[#111111] px-6 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
                                                                                                                                                                                                                                                                                                                                                                                                                        >
                                                                                                                                                                                                                                                                                                                                                                                                                                  {saving ? "Saving..." : "Update Status"}
                                                                                                                                                                                                                                                                                                                                                                                                                                          </button>
                                                                                                                                                                                                                                                                                                                                                                                                                                                </div>

                                                                                                                                                                                                                                                                                                                                                                                                                                                      {message && (
                                                                                                                                                                                                                                                                                                                                                                                                                                                              <p className="mt-3 text-sm text-gray-500" role="status">
                                                                                                                                                                                                                                                                                                                                                                                                                                                                        {message}
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                </p>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      )}
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          </div>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            );
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            }
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            