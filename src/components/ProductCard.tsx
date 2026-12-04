import React, { useState } from "react";
import { Heart, Plus, Star } from "lucide-react";
import type { Product } from "../types/store";
import { useStore } from "./StoreContext";

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

const COLOR_HEX_MAP: Record<string, string> = {
  "Midnight Black": "#09090D",
  "Charcoal Slate": "#2A2A35",
  "Deep Charcoal": "#17171E",
  "Chrome Charcoal": "#4E4E5A",
  "Soft White": "#F2F1F5",
  "Washed Black / Lavender": "#B9A5E8",
  "Dark Lavender": "#75629C",
  Obsidian: "#111118",
  "Black / Chrome": "#C0C0C8",
  "Liquid Silver": "#D6D6DF",
  "Deep Charcoal / Lavender": "#8F7AC4",
  "Midnight Black / Chrome": "#A6A6B2",
  "Charcoal / Lavender": "#9D88D1",
  "Chrome Silver": "#C0C0C8",
};

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const { wishlistIds, toggleWishlist, addToCart } = useStore();
  const [hovered, setHovered] = useState(false);

  const isWishlisted = wishlistIds.includes(product.id);
  const primaryImg = product.images[0];
  const secondaryImg = product.images[1] || product.images[0];
  const outOfStock = product.stock <= 0;
  const hasDiscount =
    typeof product.compareAtKsh === "number" && product.compareAtKsh > product.priceKsh;
  const reviewCount = product.reviewCount || 0;
  const ratingAvg = product.ratingAvg || 0;

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#B9A5E8]/40"
    >
      {/* Product Photography */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#09090D]">
        <button
          type="button"
          onClick={() => onSelect(product)}
          aria-label={`View ${product.name}`}
          className="block h-full w-full cursor-pointer focus:outline-none"
        >
          <img
            src={primaryImg}
            alt={product.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
              hovered && secondaryImg !== primaryImg ? "opacity-0" : "opacity-100"
            }`}
          />
          {secondaryImg !== primaryImg && (
            <img
              src={secondaryImg}
              alt={`${product.name} alternate view`}
              referrerPolicy="no-referrer"
              loading="lazy"
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                hovered ? "opacity-100 scale-[1.03]" : "opacity-0"
              }`}
            />
          )}
        </button>

        {/* Top-left editorial label */}
        {product.label && (
          <span className="pointer-events-none absolute top-3 left-3 bg-[#09090D]/85 px-2.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-[#B9A5E8] backdrop-blur-sm">
            {product.label}
          </span>
        )}

        {/* Top-right Wishlist Button */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-3 right-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#09090D]/75 text-[#F2F1F5] backdrop-blur-sm transition-colors hover:text-[#B9A5E8] focus-visible:ring-2 focus-visible:ring-[#B9A5E8] focus-visible:outline-none cursor-pointer"
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? "fill-[#B9A5E8] text-[#B9A5E8]" : ""}`} />
        </button>

        {/* Quick Add-to-Bag Bar */}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 opacity-100 transition-opacity duration-200 lg:opacity-0 lg:group-hover:opacity-100">
          <button
            type="button"
            disabled={outOfStock}
            onClick={() =>
              addToCart(
                product,
                product.sizes[0] || "M",
                product.colors[0] || "Midnight Black",
                1
              )
            }
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#09090D]/92 px-3 text-xs font-semibold tracking-[0.12em] text-[#F2F1F5] backdrop-blur-md transition-colors hover:bg-[#B9A5E8] hover:text-[#09090D] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{outOfStock ? "SOLD OUT" : `QUICK ADD · ${product.sizes[0] || "M"}`}</span>
          </button>
        </div>
      </div>

      {/* Product Metadata */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-medium tracking-[0.14em] text-[#C0C0C8]/70 uppercase">
              {product.category}
            </p>
            <span
              className={`text-[10px] font-semibold ${
                outOfStock
                  ? "text-[#C0C0C8]/50"
                  : product.stock <= 10
                  ? "text-[#B9A5E8]"
                  : "text-[#C0C0C8]/75"
              }`}
            >
              {outOfStock ? "Out of stock" : product.stock <= 10 ? `${product.stock} left` : "In stock"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="mt-1 block text-left text-base font-semibold text-[#F2F1F5] transition-colors hover:text-[#B9A5E8] cursor-pointer"
          >
            {product.name}
          </button>

          {/* Honest Customer Rating Summary */}
          <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
            {reviewCount > 0 ? (
              <>
                <div className="flex items-center gap-0.5 text-[#B9A5E8]">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-3 w-3 ${
                        star <= Math.round(ratingAvg) ? "fill-[#B9A5E8]" : "text-[#C0C0C8]/30"
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono-num text-[#F2F1F5]/90">{ratingAvg.toFixed(1)}</span>
                <span className="text-[#C0C0C8]/65">({reviewCount})</span>
              </>
            ) : (
              <span className="text-[#C0C0C8]/50">No verified reviews yet</span>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#C0C0C8]/10 pt-3">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-num text-sm font-semibold text-[#F2F1F5]">
              KSh {product.priceKsh.toLocaleString()}
            </span>
            {hasDiscount && (
              <span className="font-mono-num text-xs text-[#C0C0C8]/50 line-through">
                KSh {product.compareAtKsh!.toLocaleString()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5" aria-label="Available colours">
            {product.colors.slice(0, 3).map((col) => (
              <span
                key={col}
                title={col}
                style={{ backgroundColor: COLOR_HEX_MAP[col] ?? "#C0C0C8" }}
                className="h-3 w-3 rounded-full border border-[#C0C0C8]/45"
              />
            ))}
            <span className="ml-1 text-[11px] text-[#C0C0C8]/65">
              {product.sizes[0]}–{product.sizes[product.sizes.length - 1]}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};
