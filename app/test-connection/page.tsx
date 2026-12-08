import { supabase } from "@/lib/supabase";
export const instant = false;
export default async function TestConnectionPage() {
  const { data, error } = await supabase
      .from("categories")
          .select("id, name, slug")
              .eq("is_visible", true)
                  .order("sort_order");

                    return (
                        <main style={{ padding: "30px", fontFamily: "Arial" }}>
                              <h1>Health Focus</h1>
                                    <h2>Supabase Connection Test</h2>

                                          {error ? (
                                                  <p>Connection error: {error.message}</p>
                                                        ) : (
                                                                <>
                                                                          <p>Database connection successful!</p>
                                                                                    <p>Categories found: {data.length}</p>

                                                                                              {data.map((category) => (
                                                                                                          <p key={category.id}>{category.name}</p>
                                                                                                                    ))}
                                                                                                                            </>
                                                                                                                                  )}
                                                                                                                                      </main>
                                                                                                                                        );
                                                                                                                                        }