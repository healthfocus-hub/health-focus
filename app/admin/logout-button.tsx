"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    export default function LogoutButton() {
      const router = useRouter();
        const [loading, setLoading] = useState(false);

          async function handleLogout() {
              setLoading(true);

                  const { error } = await supabase.auth.signOut();

                      if (error) {
                            alert("Logout failed. Please try again.");
                                  setLoading(false);
                                        return;
                                            }

                                                router.replace("/admin/login");
                                                    router.refresh();
                                                      }

                                                        return (
                                                            <button
                                                                  onClick={handleLogout}
                                                                        disabled={loading}
                                                                              className="rounded-full bg-[#111111] px-5 py-2 text-sm text-white transition hover:bg-gray-800 disabled:opacity-50"
                                                                                  >
                                                                                        {loading ? "Signing out..." : "Logout"}
                                                                                            </button>
                                                                                              );
                                                                                              }