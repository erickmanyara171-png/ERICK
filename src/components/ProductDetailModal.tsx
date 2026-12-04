import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Heart,
  MapPin,
  Minus,
  Plus,
  Ruler,
  Shield,
  Star,
  Truck,
  Upload,
  X,
  Zap,
  ZoomIn,
} from "lucide-react";
import { KENYAN_COUNTIES, resolveDeliveryForCounty } from "../data/catalogSeed";
import type { Product } from "../types/store";
import { ProductCard } from "./ProductCard";
import { useStore } from "./StoreContext";

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onOpenCart: () => void;
  onBuyNow: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onSelectProduct,
  onOpenCart,
  onBuyNow,
}) => {
  const {
    products,
    reviews,
    orders,
    deliveryRegions,
    user,
    wishlistIds,
    toggleWishlist,
    addToCart,
    submitReview,
    showToast,
  } = useStore();

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomLocked, setZoomLocked] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [activeInfoTab, setActiveInfoTab] = useState<"shipping" | "returns">("shipping");
  const [estimateCounty, setEstimateCounty] = useState("Nairobi");

  // Reviews filter + submission state
  const [reviewFilter, setReviewFilter] = useState<"ALL" | "PHOTOS" | number>("ALL");
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [revPhotoUrl, setRevPhotoUrl] = useState("");
  const [uploadingRevPhoto, setUploadingRevPhoto] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    setActiveImageIdx(0);
    setZoomLocked(false);
    setSelectedSize(product.sizes.length === 1 ? product.sizes[0] : "");
    setSelectedColor(product.colors.length === 1 ? product.colors[0] : "");
    setQuantity(1);
    setValidationError(null);
    setShowSizeGuide(false);
    setReviewFilter("ALL");
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [product, onClose]);

  const productReviews = useMemo(() => {
    if (!product) return [];
    return reviews.filter((r) => r.productId === product.id);
  }, [product, reviews]);

  const filteredReviews = useMemo(() => {
    if (reviewFilter === "ALL") return productReviews;
    if (reviewFilter === "PHOTOS") return productReviews.filter((r) => Boolean(r.photoUrl));
    return productReviews.filter((r) => r.rating === reviewFilter);
  }, [productReviews, reviewFilter]);

  // Verified purchaser check: customer must have an active/completed order containing this product
  const qualifyingOrder = useMemo(() => {
    if (!user || !product) return null;
    return (
      orders.find(
        (o) =>
          o.userId === user.uid &&
          o.status !== "Cancelled" &&
          o.items.some((item) => item.productId === product.id)
      ) || null
    );
  }, [orders, product, user]);

  const similarProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id && p.category === product.category)
      .slice(0, 3);
  }, [product, products]);

  const completeOutfitProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id && p.category !== product.category)
      .sort((a, b) =>
        a.collection === product.collection ? -1 : b.collection === product.collection ? 1 : 0
      )
      .slice(0, 3);
  }, [product, products]);

  const alsoViewedProducts = useMemo(() => {
    if (!product) return [];
    const used = new Set([
      product.id,
      ...similarProducts.map((p) => p.id),
      ...completeOutfitProducts.map((p) => p.id),
    ]);
    return products.filter((p) => !used.has(p.id)).slice(0, 3);
  }, [completeOutfitProducts, product, products, similarProducts]);

  if (!product) return null;

  const isWishlisted = wishlistIds.includes(product.id);
  const outOfStock = product.stock <= 0;
  const hasDiscount =
    typeof product.compareAtKsh === "number" && product.compareAtKsh > product.priceKsh;
  const deliveryEstimate = resolveDeliveryForCounty(
    estimateCounty,
    product.priceKsh * quantity,
    deliveryRegions
  );

  const validateSelection = () => {
    if (!selectedSize) {
      setValidationError("Please select a size before continuing.");
      return false;
    }
    if (!selectedColor) {
      setValidationError("Please select a colourway before continuing.");
      return false;
    }
    setValidationError(null);
    return true;
  };

  const handleAddToBag = () => {
    if (!validateSelection()) return;
    addToCart(product, selectedSize, selectedColor, quantity);
    onClose();
    onOpenCart();
  };

  const handleBuyNowClick = () => {
    if (!validateSelection()) return;
    addToCart(product, selectedSize, selectedColor, quantity);
    onBuyNow();
  };

  const handleImageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const handleReviewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingRevPhoto(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });
      const token = await user.getIdToken();
      const res = await fetch("/api/uploads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl, scope: "review" }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      setRevPhotoUrl(data.url);
      showToast("Review photo attached");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not upload review photo");
    } finally {
      setUploadingRevPhoto(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qualifyingOrder || !user) return;
    if (revTitle.trim().length < 2 || revComment.trim().length < 5) {
      showToast("Please add a review title and comment.");
      return;
    }
    setSubmittingReview(true);
    try {
      await submitReview({
        productId: product.id,
        orderId: qualifyingOrder.id,
        authorName: user.displayName || qualifyingOrder.fullName || "Verified Buyer",
        rating: revRating,
        title: revTitle,
        comment: revComment,
        photoUrl: revPhotoUrl || undefined,
      });
      setRevTitle("");
      setRevComment("");
      setRevPhotoUrl("");
      setRevRating(5);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not publish review");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/88 backdrop-blur-md"
    >
      <div className="mx-auto min-h-screen max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
        <div className="rounded-2xl border border-[#C0C0C8]/15 bg-[#09090D] p-5 sm:p-8 lg:p-10">
          {/* Header Breadcrumb & Close */}
          <div className="mb-6 flex items-center justify-between border-b border-[#C0C0C8]/12 pb-4">
            <p className="text-xs font-medium tracking-[0.18em] text-[#C0C0C8]/75">
              {product.collection} <span aria-hidden="true">·</span> {product.category}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#C0C0C8]/20 text-[#F2F1F5] transition-colors hover:border-[#B9A5E8] hover:text-[#B9A5E8] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Gallery + Contiguous Purchase Module */}
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Interactive Zoom Gallery Left */}
            <div className="lg:col-span-7">
              <div
                onMouseMove={handleImageMouseMove}
                onClick={() => setZoomLocked((v) => !v)}
                title={zoomLocked ? "Click to reset zoom" : "Click to zoom in"}
                className="group relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] cursor-zoom-in"
              >
                <img
                  src={product.images[activeImageIdx] || product.images[0]}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  style={{
                    transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                    transform: zoomLocked ? "scale(2)" : undefined,
                  }}
                  className={`h-full w-full object-cover transition-transform duration-200 ${
                    zoomLocked ? "cursor-zoom-out" : "group-hover:scale-125"
                  }`}
                />
                <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg bg-[#09090D]/80 px-3 py-1.5 text-[11px] font-medium text-[#C0C0C8] backdrop-blur-sm">
                  <ZoomIn className="h-3.5 w-3.5 text-[#B9A5E8]" />
                  <span>{zoomLocked ? "2× Zoom Active (Click to Reset)" : "Hover or Click to Zoom"}</span>
                </span>
              </div>

              {product.images.length > 1 && (
                <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                  {product.images.map((img, idx) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`h-24 w-20 shrink-0 overflow-hidden rounded-lg border transition-colors cursor-pointer ${
                        activeImageIdx === idx
                          ? "border-[#B9A5E8]"
                          : "border-[#C0C0C8]/20 opacity-65 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={img}
                        alt={`${product.name} angle ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Purchase Controls Right */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-8">
                {product.label && (
                  <p className="text-xs font-semibold tracking-[0.2em] text-[#B9A5E8]">
                    {product.label}
                  </p>
                )}
                <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F2F1F5] sm:text-4xl">
                  {product.name}
                </h2>

                {/* Rating Summary Bar */}
                <div className="mt-2.5 flex items-center gap-2 text-xs">
                  {productReviews.length > 0 ? (
                    <>
                      <div className="flex items-center gap-0.5 text-[#B9A5E8]">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= Math.round(product.ratingAvg || 0)
                                ? "fill-[#B9A5E8]"
                                : "text-[#C0C0C8]/30"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono-num font-semibold text-[#F2F1F5]">
                        {(product.ratingAvg || 0).toFixed(1)}
                      </span>
                      <a href="#pdp-reviews" className="text-[#B9A5E8] hover:underline">
                        ({productReviews.length} verified{" "}
                        {productReviews.length === 1 ? "review" : "reviews"})
                      </a>
                    </>
                  ) : (
                    <span className="text-[#C0C0C8]/60">No verified customer reviews yet</span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline justify-between border-b border-[#C0C0C8]/12 pb-5">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono-num text-2xl font-semibold text-[#F2F1F5]">
                      KSh {product.priceKsh.toLocaleString()}
                    </span>
                    {hasDiscount && (
                      <span className="font-mono-num text-sm text-[#C0C0C8]/50 line-through">
                        KSh {product.compareAtKsh!.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-medium text-[#C0C0C8]/80">
                    {outOfStock
                      ? "Out of Stock"
                      : product.stock <= 10
                      ? `Low Stock · ${product.stock} left`
                      : `In Stock · ${product.stock} available`}
                  </span>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-[#C0C0C8]/90">
                  {product.description}
                </p>

                {/* Colour Selector */}
                <div className="mt-6">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold tracking-[0.14em] text-[#F2F1F5]">COLOUR</span>
                    <span className="text-[#B9A5E8]">
                      {selectedColor || "Select a colourway"}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {product.colors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => {
                          setSelectedColor(color);
                          setValidationError(null);
                        }}
                        className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          selectedColor === color
                            ? "border-[#B9A5E8] bg-[#B9A5E8]/15 text-[#F2F1F5]"
                            : "border-[#C0C0C8]/20 bg-[#17171E] text-[#C0C0C8] hover:border-[#C0C0C8]/50"
                        }`}
                      >
                        {color}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Size Selector + Guide */}
                <div className="mt-6">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold tracking-[0.14em] text-[#F2F1F5]">SIZE</span>
                    <button
                      type="button"
                      onClick={() => setShowSizeGuide((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-[#B9A5E8] hover:underline cursor-pointer"
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      <span>{showSizeGuide ? "Hide Size Guide" : "Size Guide"}</span>
                    </button>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {product.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          setSelectedSize(size);
                          setValidationError(null);
                        }}
                        className={`h-11 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          selectedSize === size
                            ? "border-[#B9A5E8] bg-[#B9A5E8] text-[#09090D]"
                            : "border-[#C0C0C8]/20 bg-[#17171E] text-[#F2F1F5] hover:border-[#C0C0C8]/50"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>

                  {showSizeGuide && (
                    <div className="mt-3 rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-4 text-xs">
                      <p className="font-semibold text-[#F2F1F5]">
                        Oversized Architectural Fit (Measurements in cm)
                      </p>
                      <div className="font-mono-num mt-2 grid grid-cols-4 gap-2 border-b border-[#C0C0C8]/15 pb-1.5 text-[#C0C0C8]/70">
                        <span>SIZE</span>
                        <span>CHEST</span>
                        <span>LENGTH</span>
                        <span>SHOULDER</span>
                      </div>
                      {[
                        ["XS", "112", "68", "54"],
                        ["S", "118", "71", "56"],
                        ["M", "124", "74", "58"],
                        ["L", "130", "77", "60"],
                        ["XL", "136", "80", "62"],
                        ["XXL", "142", "82", "64"],
                      ].map((row) => (
                        <div
                          key={row[0]}
                          className="font-mono-num grid grid-cols-4 gap-2 py-1 text-[#F2F1F5]/85"
                        >
                          <span>{row[0]}</span>
                          <span>{row[1]}</span>
                          <span>{row[2]}</span>
                          <span>{row[3]}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quantity */}
                <div className="mt-6 flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-[0.14em] text-[#F2F1F5]">
                    QUANTITY
                  </span>
                  <div className="inline-flex items-center rounded-lg border border-[#C0C0C8]/20 bg-[#17171E]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-10 w-10 items-center justify-center text-[#F2F1F5] hover:text-[#B9A5E8] cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-num w-10 text-center text-sm font-semibold">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))
                      }
                      aria-label="Increase quantity"
                      className="flex h-10 w-10 items-center justify-center text-[#F2F1F5] hover:text-[#B9A5E8] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {validationError && (
                  <p role="alert" className="mt-4 text-xs font-medium text-[#B9A5E8]">
                    {validationError}
                  </p>
                )}

                {/* Primary Actions: Add to Cart + Buy Now + Wishlist */}
                <div className="mt-6 space-y-2.5">
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={handleAddToBag}
                      className="h-12 flex-1 rounded-lg bg-[#B9A5E8] px-5 text-xs font-bold tracking-[0.16em] text-[#09090D] transition-colors hover:bg-[#cbbaf0] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      {outOfStock ? "OUT OF STOCK" : "ADD TO BAG"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label="Save to wishlist"
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                        isWishlisted
                          ? "border-[#B9A5E8] bg-[#B9A5E8]/15 text-[#B9A5E8]"
                          : "border-[#C0C0C8]/25 bg-[#17171E] text-[#F2F1F5] hover:border-[#B9A5E8]"
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isWishlisted ? "fill-current" : ""}`} />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={handleBuyNowClick}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#B9A5E8]/55 bg-[#17171E] text-xs font-bold tracking-[0.16em] text-[#F2F1F5] transition-colors hover:bg-[#B9A5E8]/15 hover:text-[#B9A5E8] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5 text-[#B9A5E8]" />
                    <span>BUY NOW · EXPRESS CHECKOUT</span>
                  </button>
                </div>

                {/* Live Kenyan Delivery Estimate Calculator */}
                <div className="mt-6 rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F2F1F5]">
                      <MapPin className="h-3.5 w-3.5 text-[#B9A5E8]" />
                      <span>Delivery Estimate to</span>
                    </div>
                    <select
                      aria-label="Select Kenyan county for delivery estimate"
                      value={estimateCounty}
                      onChange={(e) => setEstimateCounty(e.target.value)}
                      className="h-8 rounded border border-[#C0C0C8]/25 bg-[#09090D] px-2.5 text-xs text-[#F2F1F5]"
                    >
                      {KENYAN_COUNTIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="mt-2 text-xs text-[#C0C0C8]/85">
                    <span className="font-semibold text-[#B9A5E8]">
                      {deliveryEstimate.feeKsh === 0
                        ? "FREE DELIVERY"
                        : `KSh ${deliveryEstimate.feeKsh}`}
                    </span>{" "}
                    · {deliveryEstimate.estimateText} ({deliveryEstimate.regionName})
                  </p>
                </div>

                {/* Shipping & Returns Tabs */}
                <div className="mt-6 border-t border-[#C0C0C8]/12 pt-5">
                  <div className="flex gap-6 border-b border-[#C0C0C8]/10 pb-3 text-xs font-semibold tracking-[0.14em]">
                    <button
                      type="button"
                      onClick={() => setActiveInfoTab("shipping")}
                      className={`cursor-pointer ${
                        activeInfoTab === "shipping"
                          ? "text-[#B9A5E8]"
                          : "text-[#C0C0C8]/60 hover:text-[#F2F1F5]"
                      }`}
                    >
                      SHIPPING
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveInfoTab("returns")}
                      className={`cursor-pointer ${
                        activeInfoTab === "returns"
                          ? "text-[#B9A5E8]"
                          : "text-[#C0C0C8]/60 hover:text-[#F2F1F5]"
                      }`}
                    >
                      RETURNS
                    </button>
                  </div>
                  {activeInfoTab === "shipping" ? (
                    <div className="mt-3 space-y-2 text-xs leading-relaxed text-[#C0C0C8]/85">
                      <p className="flex items-center gap-2">
                        <Truck className="h-4 w-4 shrink-0 text-[#B9A5E8]" />
                        <span>
                          Same-day courier dispatch in Nairobi, 24–48h nationwide tracked delivery.
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Check className="h-4 w-4 shrink-0 text-[#B9A5E8]" />
                        <span>Packaged in signature VT matte black dust-sealed garment bags.</span>
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2 text-xs leading-relaxed text-[#C0C0C8]/85">
                      <p className="flex items-center gap-2">
                        <Shield className="h-4 w-4 shrink-0 text-[#B9A5E8]" />
                        <span>
                          7-day size exchange or return on unworn pieces with original chrome VT
                          woven tags intact.
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* VERIFIED CUSTOMER REVIEWS SECTION */}
          <div id="pdp-reviews" className="mt-14 border-t border-[#C0C0C8]/12 pt-10">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-[#B9A5E8]">
                  VERIFIED PURCHASERS ONLY
                </p>
                <h3 className="font-display mt-1 text-2xl font-bold text-[#F2F1F5]">
                  Customer Reviews ({productReviews.length})
                </h3>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["ALL", 5, 4, 3, "PHOTOS"] as const).map((f) => (
                  <button
                    key={String(f)}
                    type="button"
                    onClick={() => setReviewFilter(f)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      reviewFilter === f
                        ? "bg-[#B9A5E8] text-[#09090D]"
                        : "border border-[#C0C0C8]/20 bg-[#17171E] text-[#C0C0C8]"
                    }`}
                  >
                    {f === "ALL" ? "All" : f === "PHOTOS" ? "With Photos" : `${f}★`}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Review Submission Panel */}
              <div className="lg:col-span-5">
                <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5">
                  <h4 className="font-display text-base font-bold text-[#F2F1F5]">
                    Write a Verified Review
                  </h4>
                  {!user ? (
                    <p className="mt-2 text-xs leading-relaxed text-[#C0C0C8]/75">
                      Sign in with the account you used to purchase this garment to post a verified
                      customer review.
                    </p>
                  ) : !qualifyingOrder ? (
                    <p className="mt-2 text-xs leading-relaxed text-[#C0C0C8]/75">
                      Reviews on VODGE TRINITY® are restricted strictly to verified purchasers of{" "}
                      <span className="text-[#F2F1F5]">{product.name}</span>. Complete an order for
                      this piece to unlock review submission.
                    </p>
                  ) : (
                    <form onSubmit={handleSubmitReview} className="mt-4 space-y-3">
                      <p className="text-[11px] text-[#B9A5E8]">
                        Verified Order: {qualifyingOrder.orderNumber}
                      </p>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRevRating(star)}
                            aria-label={`Rate ${star} stars`}
                            className="p-1 cursor-pointer"
                          >
                            <Star
                              className={`h-5 w-5 ${
                                star <= revRating
                                  ? "fill-[#B9A5E8] text-[#B9A5E8]"
                                  : "text-[#C0C0C8]/30"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        required
                        value={revTitle}
                        onChange={(e) => setRevTitle(e.target.value)}
                        placeholder="Headline (e.g. Heavyweight fit feels insane)"
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                      />
                      <textarea
                        rows={3}
                        required
                        value={revComment}
                        onChange={(e) => setRevComment(e.target.value)}
                        placeholder="Share sizing, fabric weight, and finish details..."
                        className="w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] p-3 text-xs text-[#F2F1F5]"
                      />
                      <div className="flex items-center gap-3">
                        <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C0C0C8]/25 bg-[#09090D] px-3 text-xs text-[#F2F1F5] hover:border-[#B9A5E8] cursor-pointer">
                          <Upload className="h-3.5 w-3.5 text-[#B9A5E8]" />
                          <span>{uploadingRevPhoto ? "Uploading..." : "Add Photo (Optional)"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => void handleReviewPhotoUpload(e)}
                            className="sr-only"
                          />
                        </label>
                        {revPhotoUrl && (
                          <img
                            src={revPhotoUrl}
                            alt="Review upload"
                            className="h-9 w-9 rounded object-cover border border-[#B9A5E8]"
                          />
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="h-10 w-full rounded-lg bg-[#B9A5E8] text-xs font-bold tracking-wider text-[#09090D] cursor-pointer disabled:opacity-50"
                      >
                        {submittingReview ? "PUBLISHING..." : "SUBMIT VERIFIED REVIEW"}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Reviews Feed */}
              <div className="lg:col-span-7 space-y-3">
                {filteredReviews.length === 0 ? (
                  <div className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-8 text-center text-xs text-[#C0C0C8]/70">
                    No customer reviews match this filter yet.
                  </div>
                ) : (
                  filteredReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#F2F1F5]">
                            {rev.authorName}
                          </span>
                          <span className="rounded border border-[#B9A5E8]/40 bg-[#B9A5E8]/10 px-2 py-0.5 text-[10px] font-semibold text-[#B9A5E8]">
                            Verified Purchase
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 text-[#B9A5E8]">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`h-3.5 w-3.5 ${
                                s <= rev.rating ? "fill-[#B9A5E8]" : "text-[#C0C0C8]/25"
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-[#F2F1F5]">{rev.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#C0C0C8]/85">
                        {rev.comment}
                      </p>
                      {rev.photoUrl && (
                        <img
                          src={rev.photoUrl}
                          alt="Customer review garment"
                          referrerPolicy="no-referrer"
                          className="mt-3 h-24 w-24 rounded-lg object-cover border border-[#C0C0C8]/20"
                        />
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* RECOMMENDATION RAILS: Similar Products & Complete Your Outfit & Customers Also Viewed */}
          {completeOutfitProducts.length > 0 && (
            <div className="mt-14 border-t border-[#C0C0C8]/12 pt-10">
              <h3 className="font-display text-2xl font-bold tracking-tight text-[#F2F1F5]">
                Complete Your Outfit
              </h3>
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {completeOutfitProducts.map((rel) => (
                  <ProductCard key={rel.id} product={rel} onSelect={onSelectProduct} />
                ))}
              </div>
            </div>
          )}

          {similarProducts.length > 0 && (
            <div className="mt-12 border-t border-[#C0C0C8]/12 pt-10">
              <h3 className="font-display text-2xl font-bold tracking-tight text-[#F2F1F5]">
                Similar Pieces in {product.category}
              </h3>
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {similarProducts.map((rel) => (
                  <ProductCard key={rel.id} product={rel} onSelect={onSelectProduct} />
                ))}
              </div>
            </div>
          )}

          {alsoViewedProducts.length > 0 && (
            <div className="mt-12 border-t border-[#C0C0C8]/12 pt-10">
              <h3 className="font-display text-2xl font-bold tracking-tight text-[#F2F1F5]">
                Customers Also Viewed
              </h3>
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {alsoViewedProducts.map((rel) => (
                  <ProductCard key={rel.id} product={rel} onSelect={onSelectProduct} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
