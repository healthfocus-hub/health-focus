
"use client";

type Product = {
  id: string;
    name: string;
      price: number;
        currency: string;
          image_path: string | null;
          };

          type Props = {
            product: Product;
              quantity: number;
              };

              export default function AddToCartButton({
                product,
                  quantity,
                  }: Props) {
                    function addToCart() {
                        const savedCart = localStorage.getItem("health-focus-cart");
                            const cart = savedCart ? JSON.parse(savedCart) : [];

                                const existingItem = cart.find(
                                      (item: { id: string }) => item.id === product.id
                                          );

                                              if (existingItem) {
                                                    existingItem.quantity += quantity;
                                                        } else {
                                                              cart.push({
                                                                      ...product,
                                                                              quantity,
                                                                                    });
                                                                                        }

                                                                                            localStorage.setItem("health-focus-cart", JSON.stringify(cart));

                                                                                                window.dispatchEvent(new Event("cart-updated"));

                                                                                                    alert(`${product.name} added to cart!`);
                                                                                                      }

                                                                                                        return (
                                                                                                            <button
                                                                                                                  onClick={addToCart}
                                                                                                                        className="mt-2 w-full rounded-full bg-[#111111] px-2 py-2.5 text-[11px] font-semibold text-white transition hover:bg-[#25F4EE] hover:text-black sm:mt-6 sm:px-6 sm:py-4 sm:text-sm"
                                                                                                                            >
                                                                                                                                  Add to Cart
                                                                                                                                      </button>
                                                                                                                                        );
                                                                                                                                        }
                                                                                                                                        