"use client";

import { useState } from "react";
import QuantitySelector from "@/app/components/quantity-selector";
import AddToCartButton from "@/app/components/add-to-cart-button";

type Product = {
  id: string;
    name: string;
      price: number;
        currency: string;
          image_path: string | null;
          };

          export default function ProductActions({
            product,
            }: {
              product: Product;
              }) {
                const [quantity, setQuantity] = useState(1);

                  return (
                      <div className="mt-8 space-y-5">
                            <QuantitySelector
                                    quantity={quantity}
                                            onChange={setQuantity}
                                                  />

                                                        <AddToCartButton
                                                                product={product}
                                                                        quantity={quantity}
                                                                              />
                                                                                  </div>
                                                                                    );
                                                                                    }