
import { createSupabaseServerClient } from "@/lib/supabase-server";


export async function GET(
  _request: Request,
    { params }: { params: Promise<{ id: string }> }
    ) {
      try {
          const { id } = await params;
              const supabase = await createSupabaseServerClient();

                  // Only find videos that are published.
                      const { data: video, error } = await supabase
                            .from("videos")
                                  .select("video_path")
                                        .eq("id", id)
                                              .eq("status", "published")
                                                    .maybeSingle();

                                                        if (error || !video?.video_path) {
                                                              return Response.json(
                                                                      { error: "Video not found" },
                                                                              { status: 404 }
                                                                                    );
                                                                                        }

                                                                                            // Generate a temporary playback URL.
                                                                                                const { data, error: storageError } = await supabase
                                                                                                      .storage
                                                                                                            .from("health-videos")
                                                                                                                  .createSignedUrl(video.video_path, 3600);

                                                                                                                      if (storageError || !data?.signedUrl) {
                                                                                                                            return Response.json(
                                                                                                                                    { error: "Unable to generate playback URL" },
                                                                                                                                            { status: 500 }
                                                                                                                                                  );
                                                                                                                                                      }

                                                                                                                                                          return Response.json(
                                                                                                                                                                {
                                                                                                                                                                        url: data.signedUrl,
                                                                                                                                                                                expiresIn: 3600,
                                                                                                                                                                                      },
                                                                                                                                                                                            {
                                                                                                                                                                                                    headers: {
                                                                                                                                                                                                              "Cache-Control": "no-store",
                                                                                                                                                                                                                      },
                                                                                                                                                                                                                            }
                                                                                                                                                                                                                                );
                                                                                                                                                                                                                                  } catch {
                                                                                                                                                                                                                                      return Response.json(
                                                                                                                                                                                                                                            { error: "Playback request failed" },
                                                                                                                                                                                                                                                  { status: 500 }
                                                                                                                                                                                                                                                      );
                                                                                                                                                                                                                                                        }
                                                                                                                                                                                                                                                        }
                                                                                                                                                                                                                                                        