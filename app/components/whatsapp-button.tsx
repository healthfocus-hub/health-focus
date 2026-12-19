"use client";

export default function WhatsAppButton({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  const phone = "211924199916";
    const message = encodeURIComponent(
        "Hello Health Focus! I would like to make an inquiry about your products."
          );

            return (
                <a
                      href={`https://wa.me/${phone}?text=${message}`}
                            target="_blank"
                                  rel="noopener noreferrer"
                                        aria-label="Chat with Health Focus on WhatsApp"
                                              className="whatsapp-floating-button fixed bottom-20 right-5 z-40 sm:bottom-6 sm:z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-110"
                                                  >
                                                        <svg
                                                                viewBox="0 0 32 32"
                                                                        className="h-8 w-8 fill-current"
                                                                                aria-hidden="true"
                                                                                      >
                                                                                              <path d="M16 .5A15.3 15.3 0 0 0 2.8 23.6L1 31l7.6-1.8A15.5 15.5 0 1 0 16 .5Zm0 27.9c-2.3 0-4.5-.6-6.4-1.8l-.5-.3-4.5 1.1 1.2-4.4-.3-.5a12.2 12.2 0 1 1 10.5 5.9Zm6.7-9.2c-.4-.2-2.3-1.1-2.7-1.2-.4-.1-.6-.2-.9.2-.3.4-1 1.2-1.2 1.5-.2.3-.4.3-.8.1-.4-.2-1.7-.6-3.2-2-.6-.6-1.1-1.3-1.3-1.7-.2-.4 0-.6.2-.8l.6-.7c.2-.2.2-.4.3-.6.1-.2 0-.5 0-.7-.1-.2-.9-2.1-1.2-2.9-.3-.7-.6-.6-.9-.6h-.7c-.3 0-.7.1-1 .5-.4.4-1.3 1.3-1.3 3.1s1.3 3.6 1.5 3.9c.2.3 2.6 4 6.3 5.6.9.4 1.6.6 2.2.8.9.3 1.7.2 2.3.1.7-.1 2.3-.9 2.7-1.9.3-.9.3-1.7.2-1.9-.1-.2-.4-.3-.8-.5Z" />
                                                                                                    </svg>
                                                                                                        </a>
                                                                                                          );
                                                                                                          }