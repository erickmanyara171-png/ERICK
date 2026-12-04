import React, { useState } from "react";
import { ArrowRight, MapPin, Minus, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { KENYAN_COUNTIES, resolveDeliveryForCounty } from "../data/catalogSeed";
import { useStore } from "./StoreContext";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  onProceedToCheckout,
}) => {
  const {
    cart,
    products,
    deliveryRegions,
    updateCartQty,
    updateCartItemSize,
    removeFromCart,
    appliedPromo,
    promoError,
    applyPromoCode,
    clearPromoCode,
  } = useStore();
  const [promoInput, setPromoInput] = useState("");
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [estimateCounty, setEstimateCounty] = useState("Nairobi");

  if (!open) return null;

  const subtotalKsh = cart.reduce((acc, item) => acc + item.priceKsh * item.quantity, 0);
  const discountKsh = appliedPromo
    ? Math.round((subtotalKsh * appliedPromo.percentOff) / 100)
    : 0;
  const afterDiscount = Math.max(0, subtotalKsh - discountKsh);
  const deliveryEstimate =
    cart.length === 0
      ? { feeKsh: 0, regionName: "", estimateText: "", freeThresholdKsh: 10000 }
      : resolveDeliveryForCounty(estimateCounty, afterDiscount, deliveryRegions);
  const totalKsh = afterDiscount + deliveryEstimate.feeKsh;

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingPromo(true);
    await applyPromoCode(promoInput, subtotalKsh);
    setCheckingPromo(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#C0C0C8]/15 bg-[#09090D]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C0C0C8]/12 px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#B9A5E8]" />
            <h2 className="font-display text-lg font-bold tracking-[0.14em] text-[#F2F1F5]">
              YOUR BAG ({cart.reduce((a, b) => a + b.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#C0C0C8] hover:bg-[#17171E] hover:text-[#F2F1F5] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-[#C0C0C8]/30" />
              <p className="font-display mt-4 text-xl font-bold text-[#F2F1F5]">
                Your bag is empty
              </p>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#C0C0C8]/70">
                Explore Chrome Division, Lavender Theory, and Trinity Essentials to build your fit.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 rounded-lg border border-[#C0C0C8]/30 px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#F2F1F5] hover:border-[#B9A5E8] hover:text-[#B9A5E8] cursor-pointer"
              >
                CONTINUE SHOPPING
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#C0C0C8]/10">
              {cart.map((item) => {
                const catalogMatch = products.find((p) => p.id === item.productId);
                const sizeOptions = catalogMatch?.sizes || [item.size];

                return (
                  <li
                    key={`${item.productId}-${item.size}-${item.color}`}
                    className="flex gap-4 py-4"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-24 w-20 shrink-0 rounded-lg object-cover bg-[#17171E]"
                    />
                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#F2F1F5]">{item.name}</p>
                          <p className="mt-0.5 text-[11px] text-[#C0C0C8]/70">{item.color}</p>
                          <p className="font-mono-num mt-0.5 text-[11px] text-[#C0C0C8]/65">
                            KSh {item.priceKsh.toLocaleString()} each
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            removeFromCart(item.productId, item.size, item.color)
                          }
                          aria-label={`Remove ${item.name}`}
                          className="text-[#C0C0C8]/50 hover:text-[#B9A5E8] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {/* Inline Size Switcher */}
                          <select
                            aria-label={`Change size for ${item.name}`}
                            value={item.size}
                            onChange={(e) =>
                              updateCartItemSize(
                                item.productId,
                                item.size,
                                item.color,
                                e.target.value
                              )
                            }
                            className="h-8 rounded-md border border-[#C0C0C8]/20 bg-[#17171E] px-2 text-xs font-semibold text-[#F2F1F5] focus:border-[#B9A5E8] focus:outline-none"
                          >
                            {sizeOptions.map((s) => (
                              <option key={s} value={s}>
                                Size: {s}
                              </option>
                            ))}
                          </select>

                          <div className="inline-flex items-center rounded-md border border-[#C0C0C8]/20 bg-[#17171E]">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.productId, item.size, item.color, -1)
                              }
                              aria-label="Decrease quantity"
                              className="flex h-8 w-7 items-center justify-center text-[#F2F1F5] hover:text-[#B9A5E8] cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="font-mono-num w-6 text-center text-xs">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.productId, item.size, item.color, 1)
                              }
                              aria-label="Increase quantity"
                              className="flex h-8 w-7 items-center justify-center text-[#F2F1F5] hover:text-[#B9A5E8] cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        <span className="font-mono-num text-sm font-semibold text-[#F2F1F5]">
                          KSh {(item.priceKsh * item.quantity).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Totals & Checkout Footer */}
        {cart.length > 0 && (
          <div className="border-t border-[#C0C0C8]/15 bg-[#17171E]/85 px-6 py-5">
            {/* Discount Code */}
            <form onSubmit={handleApplyPromo} className="mb-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#C0C0C8]/50" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code (e.g. TRINITY10)"
                    className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] pr-3 pl-9 text-xs text-[#F2F1F5] placeholder-[#C0C0C8]/45 focus:border-[#B9A5E8] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={checkingPromo}
                  className="h-10 rounded-lg border border-[#C0C0C8]/30 px-4 text-xs font-semibold tracking-wider text-[#F2F1F5] hover:border-[#B9A5E8] hover:text-[#B9A5E8] cursor-pointer"
                >
                  APPLY
                </button>
              </div>
              {promoError && <p className="mt-1.5 text-xs text-[#B9A5E8]">{promoError}</p>}
              {appliedPromo && (
                <div className="mt-2 flex items-center justify-between text-xs text-[#B9A5E8]">
                  <span>
                    Code {appliedPromo.code} applied ({appliedPromo.percentOff}% off)
                  </span>
                  <button
                    type="button"
                    onClick={clearPromoCode}
                    className="underline hover:text-[#F2F1F5] cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </form>

            {/* County Shipping Selector */}
            <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-[#C0C0C8]/12 bg-[#09090D] px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#C0C0C8]">
                <MapPin className="h-3.5 w-3.5 text-[#B9A5E8]" />
                <span>Ship to</span>
              </span>
              <select
                aria-label="Shipping county estimate"
                value={estimateCounty}
                onChange={(e) => setEstimateCounty(e.target.value)}
                className="bg-transparent font-semibold text-[#F2F1F5] focus:outline-none"
              >
                {KENYAN_COUNTIES.map((c) => (
                  <option key={c} value={c} className="bg-[#09090D]">
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 text-xs text-[#C0C0C8]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono-num text-[#F2F1F5]">
                  KSh {subtotalKsh.toLocaleString()}
                </span>
              </div>
              {discountKsh > 0 && (
                <div className="flex justify-between text-[#B9A5E8]">
                  <span>Promo Discount</span>
                  <span className="font-mono-num">-KSh {discountKsh.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>
                  Delivery ({estimateCounty}) · Free ≥ KSh{" "}
                  {deliveryEstimate.freeThresholdKsh.toLocaleString()}
                </span>
                <span className="font-mono-num text-[#F2F1F5]">
                  {deliveryEstimate.feeKsh === 0 ? "FREE" : `KSh ${deliveryEstimate.feeKsh}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#C0C0C8]/15 pt-2.5 text-sm font-semibold text-[#F2F1F5]">
                <span>Total</span>
                <span className="font-mono-num">KSh {totalKsh.toLocaleString()}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onProceedToCheckout}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B9A5E8] text-xs font-bold tracking-[0.18em] text-[#09090D] transition-colors hover:bg-[#cab8ef] cursor-pointer"
              >
                <span>PROCEED TO CHECKOUT</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-10 w-full text-xs font-medium tracking-[0.14em] text-[#C0C0C8] hover:text-[#F2F1F5] cursor-pointer"
              >
                CONTINUE SHOPPING
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
