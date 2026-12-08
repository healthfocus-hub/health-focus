"use client";

type Props = {
  quantity: number;
    onChange: (quantity: number) => void;
    };

    export default function QuantitySelector({
      quantity,
        onChange,
        }: Props) {
          function decrease() {
              onChange(Math.max(1, quantity - 1));
                }

                  function increase() {
                      onChange(quantity + 1);
                        }

                          return (
                              <div className="inline-flex items-center overflow-hidden rounded-full border border-gray-300 bg-white">
                                    <button
                                            onClick={decrease}
                                                    disabled={quantity <= 1}
                                                            className="flex h-12 w-12 items-center justify-center text-xl font-medium transition hover:bg-gray-100 disabled:opacity-30"
                                                                    aria-label="Decrease quantity"
                                                                          >
                                                                                  −
                                                                                        </button>

                                                                                              <span className="min-w-12 text-center text-sm font-semibold text-black">
                                                                                                      {quantity}
                                                                                                            </span>

                                                                                                                  <button
                                                                                                                          onClick={increase}
                                                                                                                                  className="flex h-12 w-12 items-center justify-center text-xl font-medium transition hover:bg-gray-100"
                                                                                                                                          aria-label="Increase quantity"
                                                                                                                                                >
                                                                                                                                                        +
                                                                                                                                                              </button>
                                                                                                                                                                  </div>
                                                                                                                                                                    );
                                                                                                                                                                    }