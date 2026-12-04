import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Filter,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { AdminDashboardModal } from "./components/AdminDashboardModal";
import { VodgeWordmark, VtMonogram } from "./components/BrandMark";
import { CartDrawer } from "./components/CartDrawer";
import { CheckoutModal } from "./components/CheckoutModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Navbar } from "./components/Navbar";
import { ProductCard } from "./components/ProductCard";
import { ProductDetailModal } from "./components/ProductDetailModal";
import { AccountModal, WishlistModal } from "./components/StoreOverlays";
import { StoreProvider, useStore } from "./components/StoreContext";
import { VT_IMAGES } from "./data/catalogSeed";
import type { Product, ProductCollection } from "./types/store";

type SortMode = "recommended" | "newest" | "price-asc" | "price-desc" | "bestselling";

type InfoModalTopic =
  | "Contact"
  | "Shipping"
  | "Returns"
  | "Size Guide"
  | "FAQs"
  | "Privacy Policy"
  | "Terms & Conditions"
  | null;

const INFO_MODAL_COPY: Record<Exclude<InfoModalTopic, null>, { title: string; body: string[] }> = {
  Contact: {
    title: "Client Concierge & Studio Inquiries",
    body: [
      "Flagship Showroom: Westlands Commercial Centre, Nairobi, Kenya.",
      "Client Care Hours: Monday – Saturday, 9:00 AM – 7:00 PM EAT.",
      "Official Email: vodgetrinitystore@gmail.com · M-Pesa No: 0184781577 · Instagram: @vodgetrinity.",
    ],
  },
  Shipping: {
    title: "Kenyan & Regional Dispatch",
    body: [
      "Nairobi Metro Rider Dispatch: KSh 350 (free on orders over KSh 10,000).",
      "Coast & Rift Valley Priority Courier: KSh 550 within 24–48 hours.",
      "Western, Central & Nationwide Tracked Courier: KSh 650 within 48–72 hours.",
    ],
  },
  Returns: {
    title: "7-Day Exchange & Returns",
    body: [
      "Unworn garments with original brushed-chrome VT woven tags intact may be exchanged for another size within 7 days of delivery.",
      "Archive and numbered limited-edition pieces are eligible for size exchange subject to stock availability.",
    ],
  },
  "Size Guide": {
    title: "Oversized Architectural Fit Guide",
    body: [
      "VODGE TRINITY® silhouettes are intentionally cut boxy with dropped shoulders and extended sleeves.",
      "Take your true size for the intended oversized drape, or size down one step for a closer regular fit.",
      "XS (Chest 112cm) · S (118cm) · M (124cm) · L (130cm) · XL (136cm) · XXL (142cm).",
    ],
  },
  FAQs: {
    title: "Frequently Asked Questions",
    body: [
      "Do you accept M-Pesa? Yes — pay via M-Pesa (M-Pesa No: 0184781577 / Safaricom Daraja STK Push once configured), Visa / Mastercard, or verified Cash on Delivery.",
      "Need help with an order? Reach us at vodgetrinitystore@gmail.com with your order number.",
      "Are limited capsules restocked? Chrome Division and Trinity Archive drops are strictly finite runs and do not restock once sold out.",
    ],
  },
  "Privacy Policy": {
    title: "Privacy & Data Protection",
    body: [
      "Customer contact details, Kenyan county delivery addresses, and order records are isolated strictly to your authenticated session and verified store administrators.",
      "We never sell or expose customer emails, phone numbers, or order histories to third parties.",
    ],
  },
  "Terms & Conditions": {
    title: "Terms of Sale",
    body: [
      "All prices are listed in Kenyan Shillings (KSh). Orders placed via M-Pesa or Card require verified gateway confirmation prior to courier dispatch.",
    ],
  },
};

function StorefrontContent() {
  const {
    products,
    categories,
    collections,
    siteSettings,
    wishlistIds,
    recentlyViewedIds,
    cart,
    toastMessage,
    subscribeNewsletter,
    trackRecentlyViewed,
    showToast,
  } = useStore();

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalTopic>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Full Amazon-style Search & Facet Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [collectionFilter, setCollectionFilter] = useState<string>("ALL");
  const [sizeFilter, setSizeFilter] = useState<string>("ALL");
  const [colorFilter, setColorFilter] = useState<string>("ALL");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [minRating, setMinRating] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortMode>("recommended");

  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterErr, setNewsletterErr] = useState<string | null>(null);

  const navigateToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleOpenProduct = (product: Product) => {
    trackRecentlyViewed(product.id);
    setSelectedProduct(product);
  };

  const handleSearchSubmit = (queryText: string, categoryScope: string) => {
    setSearchQuery(queryText);
    setCategoryFilter(categoryScope === "ALL" ? "All" : categoryScope);
    setCollectionFilter("ALL");
    navigateToSection("shop-catalog");
  };

  const handleCategoryPick = (cat: string) => {
    setCategoryFilter(cat);
    setCollectionFilter("ALL");
    if (cat === "New arrivals") {
      setSortBy("newest");
    }
    navigateToSection("shop-catalog");
  };

  const resetAllFilters = () => {
    setSearchQuery("");
    setCategoryFilter("All");
    setCollectionFilter("ALL");
    setSizeFilter("ALL");
    setColorFilter("ALL");
    setMinPrice("");
    setMaxPrice("");
    setMinRating(0);
    setInStockOnly(false);
    setSortBy("recommended");
  };

  // Distinct available colours and sizes from real catalog
  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) for (const s of p.sizes) set.add(s);
    return Array.from(set);
  }, [products]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) for (const c of p.colors) set.add(c);
    return Array.from(set);
  }, [products]);

  // Curated Merchandising Sections
  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured).slice(0, 4),
    [products]
  );

  const newArrivalsProducts = useMemo(() => {
    const drops = products.filter((p) => p.label?.toUpperCase().includes("NEW"));
    return (drops.length > 0 ? drops : products).slice(0, 4);
  }, [products]);

  const bestsellingProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => {
        const diff = (b.salesCount || 0) - (a.salesCount || 0);
        if (diff !== 0) return diff;
        const aBest = a.label?.toUpperCase().includes("BEST") ? 1 : 0;
        const bBest = b.label?.toUpperCase().includes("BEST") ? 1 : 0;
        return bBest - aBest;
      })
      .slice(0, 4);
  }, [products]);

  const specialOfferProducts = useMemo(() => {
    return products.filter(
      (p) => typeof p.compareAtKsh === "number" && p.compareAtKsh > p.priceKsh
    );
  }, [products]);

  const recommendedProducts = useMemo(() => {
    const affinityCategories = new Set<string>();
    const affinityCollections = new Set<string>();
    const interactedIds = new Set<string>([
      ...wishlistIds,
      ...recentlyViewedIds,
      ...cart.map((c) => c.productId),
    ]);

    for (const id of interactedIds) {
      const prod = products.find((p) => p.id === id);
      if (prod) {
        affinityCategories.add(prod.category);
        affinityCollections.add(prod.collection);
      }
    }

    if (affinityCategories.size === 0) {
      return products.slice(0, 4);
    }

    return [...products]
      .sort((a, b) => {
        const scoreA =
          (affinityCategories.has(a.category) ? 2 : 0) +
          (affinityCollections.has(a.collection) ? 1 : 0) +
          (interactedIds.has(a.id) ? -0.5 : 0);
        const scoreB =
          (affinityCategories.has(b.category) ? 2 : 0) +
          (affinityCollections.has(b.collection) ? 1 : 0) +
          (interactedIds.has(b.id) ? -0.5 : 0);
        return scoreB - scoreA;
      })
      .slice(0, 4);
  }, [cart, products, recentlyViewedIds, wishlistIds]);

  const recentlyViewedProducts = useMemo(() => {
    return recentlyViewedIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p))
      .slice(0, 4);
  }, [products, recentlyViewedIds]);

  // Main Filtered & Sorted Search Catalog
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    const minP = minPrice.trim() ? Number(minPrice) : null;
    const maxP = maxPrice.trim() ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      if (tokens.length > 0) {
        const haystack = [
          p.name,
          p.category,
          p.collection,
          p.description,
          p.label || "",
          String(p.priceKsh),
          ...p.colors,
          ...p.sizes,
        ]
          .join(" ")
          .toLowerCase();
        if (!tokens.every((t) => haystack.includes(t))) return false;
      }

      if (categoryFilter === "New arrivals") {
        if (!p.label?.toUpperCase().includes("NEW")) return false;
      } else if (categoryFilter === "Special Offers") {
        if (!(typeof p.compareAtKsh === "number" && p.compareAtKsh > p.priceKsh)) return false;
      } else if (categoryFilter !== "All") {
        if (p.category.toLowerCase() !== categoryFilter.toLowerCase()) return false;
      }

      if (collectionFilter !== "ALL" && p.collection !== collectionFilter) return false;
      if (sizeFilter !== "ALL" && !p.sizes.includes(sizeFilter)) return false;
      if (colorFilter !== "ALL" && !p.colors.includes(colorFilter)) return false;
      if (minP !== null && Number.isFinite(minP) && p.priceKsh < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && p.priceKsh > maxP) return false;
      if (minRating > 0 && (p.ratingAvg || 0) < minRating) return false;
      if (inStockOnly && p.stock <= 0) return false;

      return true;
    });

    if (sortBy === "price-asc") {
      list.sort((a, b) => a.priceKsh - b.priceKsh);
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => b.priceKsh - a.priceKsh);
    } else if (sortBy === "newest") {
      list.sort((a, b) => {
        const aNew = a.label?.toUpperCase().includes("NEW") ? 1 : 0;
        const bNew = b.label?.toUpperCase().includes("NEW") ? 1 : 0;
        return bNew - aNew;
      });
    } else if (sortBy === "bestselling") {
      list.sort((a, b) => {
        const diff = (b.salesCount || 0) - (a.salesCount || 0);
        if (diff !== 0) return diff;
        const aBest = a.label?.toUpperCase().includes("BEST") ? 1 : 0;
        const bBest = b.label?.toUpperCase().includes("BEST") ? 1 : 0;
        return bBest - aBest;
      });
    } else {
      // recommended
      list.sort((a, b) => Number(b.featured) - Number(a.featured));
    }

    return list;
  }, [
    products,
    searchQuery,
    categoryFilter,
    collectionFilter,
    sizeFilter,
    colorFilter,
    minPrice,
    maxPrice,
    minRating,
    inStockOnly,
    sortBy,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    categoryFilter !== "All" ||
    collectionFilter !== "ALL" ||
    sizeFilter !== "ALL" ||
    colorFilter !== "ALL" ||
    Boolean(minPrice.trim()) ||
    Boolean(maxPrice.trim()) ||
    minRating > 0 ||
    inStockOnly;

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterErr(null);
    if (!newsletterEmail.includes("@") || newsletterEmail.trim().length < 5) {
      setNewsletterErr("Enter a valid email address.");
      return;
    }
    try {
      await subscribeNewsletter(newsletterEmail);
      setNewsletterDone(true);
      setNewsletterEmail("");
    } catch {
      setNewsletterErr("Unable to register email right now. Try again shortly.");
    }
  };

  const socialGrid = [
    { src: VT_IMAGES.heroCampaign, caption: "Studio Campaign 01 · Chrome Architecture" },
    { src: VT_IMAGES.hoodieChrome, caption: "Chrome Division 520gsm Fleece" },
    { src: VT_IMAGES.teeLavender, caption: "Lavender Theory Schematic Drop" },
    { src: VT_IMAGES.cargoJacket, caption: "Technical Cargo + Flight Shell" },
    { src: VT_IMAGES.tracksuitAfterHours, caption: "After Hours Midnight Silhouette" },
    { src: VT_IMAGES.capAccessories, caption: "VT Brushed Steel Hardware" },
  ];

  const FilterPanel = (
    <div className="space-y-6 rounded-xl border border-[#C0C0C8]/15 bg-[#17171E]/85 p-5">
      <div className="flex items-center justify-between border-b border-[#C0C0C8]/12 pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#B9A5E8]" />
          <span className="text-xs font-bold tracking-[0.16em] text-[#F2F1F5]">FILTERS</span>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B9A5E8] hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.16em] text-[#C0C0C8]/80">CATEGORY</p>
        <div className="mt-2.5 space-y-1">
          {["All", "New arrivals", ...categories.map((c) => c.name), "Special Offers"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`block w-full rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? "bg-[#B9A5E8] font-bold text-[#09090D]"
                  : "text-[#C0C0C8] hover:bg-[#09090D]/60 hover:text-[#F2F1F5]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Collection Filter */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.16em] text-[#C0C0C8]/80">COLLECTION</p>
        <select
          aria-label="Filter by collection"
          value={collectionFilter}
          onChange={(e) => setCollectionFilter(e.target.value)}
          className="mt-2 h-9 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-2.5 text-xs text-[#F2F1F5]"
        >
          <option value="ALL">All Collections</option>
          {collections.map((col) => (
            <option key={col.id} value={col.name}>
              {col.name}
            </option>
          ))}
        </select>
      </div>

      {/* Price Range Filter */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.16em] text-[#C0C0C8]/80">PRICE (KSH)</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: "Under 3,500", min: "", max: "3500" },
            { label: "3,500–6,000", min: "3500", max: "6000" },
            { label: "6,000+", min: "6000", max: "" },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setMinPrice(preset.min);
                setMaxPrice(preset.max);
              }}
              className={`rounded border px-2 py-1 text-[11px] cursor-pointer ${
                minPrice === preset.min && maxPrice === preset.max
                  ? "border-[#B9A5E8] bg-[#B9A5E8]/15 text-[#B9A5E8]"
                  : "border-[#C0C0C8]/20 text-[#C0C0C8] hover:border-[#C0C0C8]/45"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min KSh"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="font-mono-num h-9 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-2.5 text-xs text-[#F2F1F5]"
          />
          <input
            type="number"
            min={0}
            placeholder="Max KSh"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="font-mono-num h-9 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-2.5 text-xs text-[#F2F1F5]"
          />
        </div>
      </div>

      {/* Size Filter */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.16em] text-[#C0C0C8]/80">SIZE</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSizeFilter("ALL")}
            className={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              sizeFilter === "ALL"
                ? "bg-[#B9A5E8] text-[#09090D]"
                : "border border-[#C0C0C8]/20 bg-[#09090D] text-[#C0C0C8]"
            }`}
          >
            All
          </button>
          {availableSizes.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSizeFilter(s)}
              className={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                sizeFilter === s
                  ? "bg-[#B9A5E8] text-[#09090D]"
                  : "border border-[#C0C0C8]/20 bg-[#09090D] text-[#C0C0C8] hover:border-[#C0C0C8]/50"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Colour Filter */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.16em] text-[#C0C0C8]/80">COLOUR</p>
        <select
          aria-label="Filter by colour"
          value={colorFilter}
          onChange={(e) => setColorFilter(e.target.value)}
          className="mt-2 h-9 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-2.5 text-xs text-[#F2F1F5]"
        >
          <option value="ALL">All Colours</option>
          {availableColors.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>
      </div>

      {/* Minimum Rating & Stock */}
      <div className="space-y-2 border-t border-[#C0C0C8]/12 pt-4">
        <p className="text-[11px] font-bold tracking-[0.16em] text-[#C0C0C8]/80">
          CUSTOMER RATING &amp; STOCK
        </p>
        <select
          aria-label="Minimum customer rating"
          value={minRating}
          onChange={(e) => setMinRating(Number(e.target.value))}
          className="h-9 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-2.5 text-xs text-[#F2F1F5]"
        >
          <option value={0}>Any rating</option>
          <option value={4}>4★ &amp; above</option>
          <option value={3}>3★ &amp; above</option>
        </select>

        <label className="flex items-center gap-2 pt-1 text-xs text-[#C0C0C8]">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="accent-[#B9A5E8]"
          />
          <span>In Stock Only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#09090D] text-[#F2F1F5]">
      <Navbar
        searchQuery={searchQuery}
        searchCategoryScope={categoryFilter === "All" ? "ALL" : categoryFilter}
        activeCategoryFilter={categoryFilter}
        onSearchSubmit={handleSearchSubmit}
        onSelectCategory={handleCategoryPick}
        onSelectProduct={handleOpenProduct}
        onOpenCart={() => setCartOpen(true)}
        onOpenWishlist={() => setWishlistOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
        onNavigateSection={navigateToSection}
      />

      <main className="pt-28 md:pt-28">
        {/* 1. PROMOTIONAL BANNER STRIP */}
        <section className="border-b border-[#C0C0C8]/12 bg-gradient-to-r from-[#17171E] via-[#75629C]/25 to-[#17171E]">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6">
            <div className="flex items-center gap-3">
              <Tag className="h-4 w-4 shrink-0 text-[#B9A5E8]" />
              <div>
                <p className="text-xs font-bold tracking-[0.14em] text-[#F2F1F5]">
                  {siteSettings.promoBannerTitle ||
                    "SEASON 03 ARCHIVE ACCESS — UP TO 15% OFF WITH LAVENDER15"}
                </p>
                <p className="text-[11px] text-[#C0C0C8]/80">
                  {siteSettings.promoBannerSubtitle ||
                    "Same-day Nairobi dispatch & tracked nationwide courier · M-Pesa No: 0184781577"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText("LAVENDER15").catch(() => {});
                  showToast("Copied code LAVENDER15 (15% off orders >= KSh 5,000)");
                }}
                className="rounded border border-[#B9A5E8]/50 bg-[#09090D]/80 px-3 py-1.5 font-mono-num text-[11px] font-bold text-[#B9A5E8] hover:bg-[#B9A5E8] hover:text-[#09090D] cursor-pointer"
              >
                COPY: LAVENDER15
              </button>
              <button
                type="button"
                onClick={() => handleCategoryPick("Special Offers")}
                className="rounded bg-[#B9A5E8] px-3 py-1.5 text-[11px] font-bold tracking-wider text-[#09090D] hover:bg-[#cab8ef] cursor-pointer"
              >
                SHOP OFFERS
              </button>
            </div>
          </div>
        </section>

        {/* 2. HOMEPAGE HERO */}
        <section
          id="hero"
          className="relative flex min-h-[78vh] items-end overflow-hidden py-16 sm:items-center"
        >
          <img
            src={VT_IMAGES.heroCampaign}
            alt="VODGE TRINITY models in oversized midnight black hoodies, cargo trousers, chrome jackets, and futuristic sunglasses"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/55 to-[#09090D]/40" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09090D]/90 via-[#09090D]/45 to-transparent" />

          <div className="relative z-10 mx-auto w-full max-w-7xl px-6 py-10">
            <div className="max-w-3xl">
              <div className="mb-5 flex items-center gap-3">
                <VtMonogram size={32} />
                <span className="text-xs font-semibold tracking-[0.26em] text-[#B9A5E8]">
                  BEYOND THE ORDINARY.
                </span>
              </div>

              <h1 className="font-display text-4xl font-extrabold tracking-tight uppercase sm:text-6xl lg:text-7xl text-balance">
                <span className="chrome-text block">VODGE TRINITY®</span>
                <span className="mt-2 block text-[#F2F1F5]">{siteSettings.heroHeadline}</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#C0C0C8] sm:text-lg">
                {siteSettings.heroSubheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigateToSection("shop-catalog")}
                  className="chrome-shimmer inline-flex h-12 items-center gap-2.5 rounded-lg bg-[#B9A5E8] px-7 text-xs font-bold tracking-[0.18em] text-[#09090D] transition-colors hover:bg-[#cbbbf0] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>SHOP FULL CATALOG</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleCategoryPick("New arrivals")}
                  className="inline-flex h-12 items-center gap-2.5 rounded-lg border border-[#C0C0C8]/40 bg-[#09090D]/65 px-7 text-xs font-bold tracking-[0.18em] text-[#F2F1F5] backdrop-blur-sm transition-colors hover:border-[#B9A5E8] hover:text-[#B9A5E8] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>NEW ARRIVALS</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3. CURATED MERCHANDISING RAILS (Featured, New Arrivals, Bestsellers, Special Offers, Recommended, Recently Viewed) */}
        <section className="border-t border-[#C0C0C8]/12 py-14">
          <div className="mx-auto max-w-7xl space-y-14 px-6">
            {/* Featured Products */}
            <div>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.22em] text-[#B9A5E8]">
                    CURATED BY DESIGN
                  </p>
                  <h2 className="font-display mt-1 text-2xl font-bold text-[#F2F1F5] sm:text-3xl">
                    Featured Pieces
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetAllFilters();
                    navigateToSection("shop-catalog");
                  }}
                  className="text-xs font-semibold tracking-wider text-[#C0C0C8] hover:text-[#B9A5E8] cursor-pointer"
                >
                  Shop all →
                </button>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {featuredProducts.map((p) => (
                  <ProductCard key={p.id} product={p} onSelect={handleOpenProduct} />
                ))}
              </div>
            </div>

            {/* New Arrivals & Bestselling Split Highlights */}
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#C0C0C8]/12 bg-[#17171E]/55 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.2em] text-[#B9A5E8]">
                      FRESH DROPS
                    </p>
                    <h3 className="font-display mt-1 text-xl font-bold text-[#F2F1F5]">
                      New Arrivals
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCategoryPick("New arrivals")}
                    className="text-xs font-semibold text-[#B9A5E8] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {newArrivalsProducts.slice(0, 2).map((p) => (
                    <ProductCard key={p.id} product={p} onSelect={handleOpenProduct} />
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#C0C0C8]/12 bg-[#17171E]/55 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.2em] text-[#B9A5E8]">
                      TOP DEMAND
                    </p>
                    <h3 className="font-display mt-1 text-xl font-bold text-[#F2F1F5]">
                      Bestselling Silhouettes
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetAllFilters();
                      setSortBy("bestselling");
                      navigateToSection("shop-catalog");
                    }}
                    className="text-xs font-semibold text-[#B9A5E8] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {bestsellingProducts.slice(0, 2).map((p) => (
                    <ProductCard key={p.id} product={p} onSelect={handleOpenProduct} />
                  ))}
                </div>
              </div>
            </div>

            {/* Special Offers Rail (Real discounted products) */}
            {specialOfferProducts.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.22em] text-[#B9A5E8]">
                      LIMITED PRICING
                    </p>
                    <h2 className="font-display mt-1 text-2xl font-bold text-[#F2F1F5] sm:text-3xl">
                      Special Offers
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCategoryPick("Special Offers")}
                    className="text-xs font-semibold tracking-wider text-[#C0C0C8] hover:text-[#B9A5E8] cursor-pointer"
                  >
                    See all offers →
                  </button>
                </div>
                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {specialOfferProducts.slice(0, 4).map((p) => (
                    <ProductCard key={p.id} product={p} onSelect={handleOpenProduct} />
                  ))}
                </div>
              </div>
            )}

            {/* Recommended for You */}
            <div>
              <div className="flex items-end justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#B9A5E8]" />
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.22em] text-[#B9A5E8]">
                      TAILORED TO YOUR ROTATION
                    </p>
                    <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F2F1F5]">
                      Recommended for You
                    </h2>
                  </div>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {recommendedProducts.map((p) => (
                  <ProductCard key={p.id} product={p} onSelect={handleOpenProduct} />
                ))}
              </div>
            </div>

            {/* Recently Viewed (only rendered when customer has viewed pieces) */}
            {recentlyViewedProducts.length > 0 && (
              <div className="border-t border-[#C0C0C8]/12 pt-10">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.22em] text-[#C0C0C8]/70">
                      PICK UP WHERE YOU LEFT OFF
                    </p>
                    <h2 className="font-display mt-1 text-2xl font-bold text-[#F2F1F5]">
                      Recently Viewed
                    </h2>
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {recentlyViewedProducts.map((p) => (
                    <ProductCard key={p.id} product={p} onSelect={handleOpenProduct} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 4. SHOP BY CATEGORY GRID */}
        <section id="categories" className="border-t border-[#C0C0C8]/12 bg-[#17171E]/25 py-16">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold tracking-[0.22em] text-[#B9A5E8]">
                  ARCHITECTURAL SILHOUETTES
                </p>
                <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F2F1F5] sm:text-4xl">
                  Shop by Category
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleCategoryPick("All")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] text-[#C0C0C8] hover:text-[#B9A5E8] cursor-pointer"
              >
                <span>BROWSE FULL CATALOG</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryPick(cat.name)}
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] text-left cursor-pointer"
                >
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090D]/92 via-[#09090D]/35 to-transparent" />
                  <div className="absolute inset-x-4 bottom-4">
                    <p className="font-mono-num text-[11px] font-semibold text-[#B9A5E8]">
                      0{idx + 1} —
                    </p>
                    <h3 className="font-display mt-0.5 text-lg font-bold text-[#F2F1F5] group-hover:text-[#B9A5E8] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[#C0C0C8]/80">
                      {cat.subtitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 5. FULL CATALOGUE WITH SIDEBAR FILTERS & SEARCH ENGINE */}
        <section id="shop-catalog" className="border-t border-[#C0C0C8]/12 py-16">
          <div className="mx-auto max-w-7xl px-6">
            {/* Header + Sort Controls */}
            <div className="flex flex-col justify-between gap-4 border-b border-[#C0C0C8]/12 pb-5 lg:flex-row lg:items-end">
              <div>
                <p className="text-xs font-semibold tracking-[0.22em] text-[#B9A5E8]">
                  VODGE TRINITY® STOREFRONT CATALOG · KSH
                </p>
                <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-[#F2F1F5]">
                  {searchQuery.trim()
                    ? `Search results for "${searchQuery}"`
                    : categoryFilter === "All"
                    ? "All Luxury Streetwear"
                    : categoryFilter}
                </h2>
                <p className="mt-1 text-xs text-[#C0C0C8]/70">
                  Showing <span className="font-mono-num text-[#F2F1F5]">{filteredProducts.length}</span>{" "}
                  {filteredProducts.length === 1 ? "piece" : "pieces"}
                  {collectionFilter !== "ALL" ? ` in ${collectionFilter}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#C0C0C8]/25 bg-[#17171E] px-3.5 text-xs font-semibold text-[#F2F1F5] lg:hidden cursor-pointer"
                >
                  <Filter className="h-3.5 w-3.5 text-[#B9A5E8]" />
                  <span>Filters</span>
                </button>

                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortMode)}
                  className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-xs font-medium text-[#F2F1F5] focus:border-[#B9A5E8] focus:outline-none"
                >
                  <option value="recommended">Sort: Recommended</option>
                  <option value="newest">Sort: Newest arrivals</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="bestselling">Sort: Bestselling</option>
                </select>
              </div>
            </div>

            {/* Active Filter Chips */}
            {hasActiveFilters && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                {searchQuery.trim() && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#B9A5E8]/40 bg-[#B9A5E8]/10 px-2.5 py-1 text-[#B9A5E8]">
                    Query: "{searchQuery}"
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search query"
                      className="cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {categoryFilter !== "All" && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#C0C0C8]/25 bg-[#17171E] px-2.5 py-1 text-[#F2F1F5]">
                    {categoryFilter}
                    <button
                      type="button"
                      onClick={() => setCategoryFilter("All")}
                      aria-label="Clear category filter"
                      className="cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {sizeFilter !== "ALL" && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#C0C0C8]/25 bg-[#17171E] px-2.5 py-1 text-[#F2F1F5]">
                    Size: {sizeFilter}
                    <button
                      type="button"
                      onClick={() => setSizeFilter("ALL")}
                      aria-label="Clear size filter"
                      className="cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {colorFilter !== "ALL" && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#C0C0C8]/25 bg-[#17171E] px-2.5 py-1 text-[#F2F1F5]">
                    Colour: {colorFilter}
                    <button
                      type="button"
                      onClick={() => setColorFilter("ALL")}
                      aria-label="Clear colour filter"
                      className="cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
            )}

            {/* Mobile Filter Drawer */}
            {mobileFiltersOpen && <div className="mt-5 lg:hidden">{FilterPanel}</div>}

            {/* Amazon-Style Left Sidebar + Product Grid */}
            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
              <aside className="hidden lg:col-span-3 lg:block">
                <div className="sticky top-40">{FilterPanel}</div>
              </aside>

              <div className="lg:col-span-9">
                {filteredProducts.length === 0 ? (
                  <div className="rounded-2xl border border-[#C0C0C8]/15 bg-[#17171E] p-12 text-center">
                    <SearchX className="mx-auto h-10 w-10 text-[#B9A5E8]" />
                    <h3 className="font-display mt-4 text-xl font-bold text-[#F2F1F5]">
                      No matching pieces found
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#C0C0C8]/75">
                      We couldn't find any garments matching your active search or filter
                      combination. Try removing a size, colour, or price limit—or jump directly
                      into one of our signature categories below.
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="rounded-lg bg-[#B9A5E8] px-5 py-2.5 text-xs font-bold tracking-wider text-[#09090D] cursor-pointer"
                      >
                        CLEAR ALL FILTERS
                      </button>
                      {["Hoodies", "Oversized T-shirts", "Cargo pants"].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            resetAllFilters();
                            setCategoryFilter(cat);
                          }}
                          className="rounded-lg border border-[#C0C0C8]/25 px-4 py-2.5 text-xs text-[#F2F1F5] hover:border-[#B9A5E8] cursor-pointer"
                        >
                          Browse {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onSelect={handleOpenProduct}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 6. FIVE SIGNATURE COLLECTIONS */}
        <section id="collections" className="border-t border-[#C0C0C8]/12 bg-[#17171E]/35 py-16">
          <div className="mx-auto max-w-7xl px-6">
            <p className="text-xs font-semibold tracking-[0.22em] text-[#B9A5E8]">
              FIVE SIGNATURE CAPSULES
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F2F1F5] sm:text-4xl">
              The Collections
            </h2>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {collections.map((col, idx) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    resetAllFilters();
                    setCollectionFilter(col.name);
                    navigateToSection("shop-catalog");
                  }}
                  className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[#C0C0C8]/15 bg-[#09090D] p-5 text-left transition-colors hover:border-[#B9A5E8]/60 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#C0C0C8]/60">
                      <span className="font-mono-num">0{idx + 1}</span>
                      <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#B9A5E8]" />
                    </div>
                    <div className="mt-4 aspect-[4/3] overflow-hidden rounded-lg bg-[#17171E]">
                      <img
                        src={col.imageUrl}
                        alt={col.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-4 text-[11px] font-medium tracking-[0.14em] text-[#B9A5E8]">
                      {col.tagline}
                    </p>
                    <h3 className="font-display mt-1 text-lg font-bold text-[#F2F1F5]">
                      {col.name}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#C0C0C8]/75">
                      {col.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 7. EDITORIAL BRAND STORY */}
        <section id="our-story" className="border-t border-[#C0C0C8]/12 py-20">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold tracking-[0.24em] text-[#B9A5E8]">
                MORE THAN A LABEL.
              </p>
              <h2 className="font-display mt-3 text-4xl font-extrabold tracking-tight uppercase text-[#F2F1F5] sm:text-5xl text-balance">
                WE WERE NEVER MADE TO FIT IN.
              </h2>
              <p className="mt-6 text-sm leading-relaxed text-[#C0C0C8] sm:text-base">
                VODGE TRINITY® began as a quiet refusal—a rejection of disposable fast trends and
                copy-paste silhouettes. Born at the intersection of East African street creativity,
                early-2000s chrome futurism, and architectural tailoring, every piece is engineered
                to hold presence before a single word is spoken.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#C0C0C8] sm:text-base">
                From 520gsm French terry hoodies to brushed steel hardware and muted lavender
                editions, we craft uniforms for creators, night-owls, and misfits rewriting what
                luxury streetwear looks like from Nairobi to the world.
              </p>
              <div className="mt-8 flex items-center gap-4 border-t border-[#C0C0C8]/15 pt-6">
                <VtMonogram size={42} />
                <div>
                  <p className="font-display text-sm font-bold tracking-[0.16em] text-[#F2F1F5]">
                    BUILT DIFFERENT. WORN DIFFERENT.
                  </p>
                  <p className="text-xs text-[#C0C0C8]/70">
                    Independent Contemporary Streetwear House
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="aspect-[4/5] overflow-hidden rounded-2xl border border-[#C0C0C8]/15 bg-[#09090D]">
                <img
                  src={VT_IMAGES.cargoJacket}
                  alt="VODGE TRINITY editorial model in chrome statement jacket and technical cargos"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 8. FASHION CAMPAIGN SECTION */}
        <section id="campaign" className="relative overflow-hidden border-t border-[#C0C0C8]/12 py-28">
          <img
            src={VT_IMAGES.tracksuitAfterHours}
            alt="THE TRINITY MOVEMENT campaign"
            referrerPolicy="no-referrer"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/65 to-[#09090D]" />

          <div className="relative z-10 mx-auto max-w-5xl px-6 text-center">
            <p className="text-xs font-semibold tracking-[0.28em] text-[#B9A5E8]">
              SEASON 03 EDITORIAL CAMPAIGN
            </p>
            <h2 className="font-display chrome-text mt-4 text-4xl font-extrabold tracking-tight uppercase sm:text-6xl">
              {siteSettings.campaignHeadline}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-[#F2F1F5]/85 sm:text-lg">
              {siteSettings.campaignSubtext}
            </p>
            <button
              type="button"
              onClick={() => {
                resetAllFilters();
                setCollectionFilter("AFTER HOURS" satisfies ProductCollection);
                navigateToSection("shop-catalog");
              }}
              className="mt-8 inline-flex h-12 items-center gap-2 rounded-lg border border-[#B9A5E8]/60 bg-[#09090D]/80 px-7 text-xs font-bold tracking-[0.18em] text-[#F2F1F5] backdrop-blur-sm transition-colors hover:bg-[#B9A5E8] hover:text-[#09090D] cursor-pointer"
            >
              <span>SHOP AFTER HOURS</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* 9. SOCIAL MEDIA SECTION */}
        <section id="world-of-vodge" className="border-t border-[#C0C0C8]/12 py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold tracking-[0.22em] text-[#B9A5E8]">
                  COMMUNITY &amp; LOOKBOOK
                </p>
                <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F2F1F5] sm:text-4xl">
                  THE WORLD OF VODGE.
                </h2>
              </div>

              <div className="flex items-center gap-6 text-xs font-semibold tracking-[0.16em] text-[#C0C0C8]">
                <a
                  href={siteSettings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#B9A5E8] hover:underline underline-offset-4"
                >
                  INSTAGRAM
                </a>
                <a
                  href={siteSettings.tiktokUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#B9A5E8] hover:underline underline-offset-4"
                >
                  TIKTOK
                </a>
                <a
                  href={siteSettings.pinterestUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#B9A5E8] hover:underline underline-offset-4"
                >
                  PINTEREST
                </a>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
              {socialGrid.map((post) => (
                <a
                  key={post.caption}
                  href={siteSettings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-[#C0C0C8]/12 bg-[#17171E]"
                >
                  <img
                    src={post.src}
                    alt={post.caption}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090D]/85 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <p className="pointer-events-none absolute inset-x-3 bottom-3 text-[11px] font-medium text-[#F2F1F5] opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    {post.caption}
                  </p>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* 10. NEWSLETTER */}
        <section id="newsletter" className="border-t border-[#C0C0C8]/12 bg-[#17171E]/45 py-20">
          <div className="mx-auto max-w-3xl px-6 text-center">
            <p className="text-xs font-semibold tracking-[0.24em] text-[#B9A5E8]">
              PRIVATE ACCESS LIST
            </p>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#F2F1F5] sm:text-4xl">
              STAY AHEAD OF THE DROP.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#C0C0C8]/85">
              Be the first to know about new collections, exclusive releases and everything VODGE
              TRINITY.
            </p>

            {newsletterDone ? (
              <div className="mt-7 inline-flex items-center gap-2.5 rounded-xl border border-[#B9A5E8]/40 bg-[#09090D] px-6 py-4 text-sm text-[#F2F1F5]">
                <CheckCircle2 className="h-4 w-4 text-[#B9A5E8]" />
                <span>You are on the VODGE TRINITY® drop list. Watch your inbox.</span>
              </div>
            ) : (
              <form
                onSubmit={handleNewsletterSubmit}
                className="mx-auto mt-7 flex max-w-md flex-col gap-3 sm:flex-row"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="h-12 flex-1 rounded-lg border border-[#C0C0C8]/25 bg-[#09090D] px-4 text-sm text-[#F2F1F5] placeholder-[#C0C0C8]/45 focus:border-[#B9A5E8] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-12 rounded-lg bg-[#B9A5E8] px-6 text-xs font-bold tracking-[0.18em] text-[#09090D] transition-colors hover:bg-[#cbbbf0] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  JOIN LIST
                </button>
              </form>
            )}
            {newsletterErr && <p className="mt-2 text-xs text-[#B9A5E8]">{newsletterErr}</p>}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#C0C0C8]/15 bg-[#09090D] pt-16 pb-10">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
            <div className="col-span-2 md:col-span-1">
              <VodgeWordmark />
              <p className="mt-4 text-xs leading-relaxed text-[#C0C0C8]/70">
                BUILT DIFFERENT. WORN DIFFERENT.
                <br />
                BEYOND THE ORDINARY.
              </p>
              <div className="mt-4 space-y-1 text-xs text-[#C0C0C8]/85">
                <p>
                  <a
                    href="mailto:vodgetrinitystore@gmail.com"
                    className="hover:text-[#B9A5E8] transition-colors"
                  >
                    vodgetrinitystore@gmail.com
                  </a>
                </p>
                <p className="font-mono-num text-[#B9A5E8]">M-Pesa: 0184781577</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-[#F2F1F5]">SHOP</p>
              <ul className="mt-4 space-y-2.5 text-xs text-[#C0C0C8]/75">
                <li>
                  <button
                    type="button"
                    onClick={() => handleCategoryPick("All")}
                    className="hover:text-[#B9A5E8] cursor-pointer"
                  >
                    Shop All
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleCategoryPick("New arrivals")}
                    className="hover:text-[#B9A5E8] cursor-pointer"
                  >
                    New Arrivals
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      resetAllFilters();
                      setSortBy("bestselling");
                      navigateToSection("shop-catalog");
                    }}
                    className="hover:text-[#B9A5E8] cursor-pointer"
                  >
                    Bestsellers
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToSection("collections")}
                    className="hover:text-[#B9A5E8] cursor-pointer"
                  >
                    Collections
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-[#F2F1F5]">
                CUSTOMER CARE
              </p>
              <ul className="mt-4 space-y-2.5 text-xs text-[#C0C0C8]/75">
                {(["Contact", "Shipping", "Returns", "Size Guide", "FAQs"] as const).map((topic) => (
                  <li key={topic}>
                    <button
                      type="button"
                      onClick={() => setInfoModal(topic)}
                      className="hover:text-[#B9A5E8] cursor-pointer"
                    >
                      {topic}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-[#F2F1F5]">BRAND</p>
              <ul className="mt-4 space-y-2.5 text-xs text-[#C0C0C8]/75">
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToSection("our-story")}
                    className="hover:text-[#B9A5E8] cursor-pointer"
                  >
                    About Us
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToSection("our-story")}
                    className="hover:text-[#B9A5E8] cursor-pointer"
                  >
                    Our Story
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToSection("campaign")}
                    className="hover:text-[#B9A5E8] cursor-pointer"
                  >
                    Campaigns
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setAdminOpen(true)}
                    className="hover:text-[#B9A5E8] cursor-pointer"
                  >
                    Admin Studio
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-[#F2F1F5]">FOLLOW</p>
              <ul className="mt-4 space-y-2.5 text-xs text-[#C0C0C8]/75">
                <li>
                  <a
                    href={siteSettings.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#B9A5E8]"
                  >
                    Instagram
                  </a>
                </li>
                <li>
                  <a
                    href={siteSettings.tiktokUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#B9A5E8]"
                  >
                    TikTok
                  </a>
                </li>
                <li>
                  <a
                    href={siteSettings.pinterestUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#B9A5E8]"
                  >
                    Pinterest
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#C0C0C8]/12 pt-8 text-[11px] text-[#C0C0C8]/65 sm:flex-row">
            <div className="flex flex-wrap items-center gap-4">
              <span>© {new Date().getFullYear()} VODGE TRINITY®. All rights reserved.</span>
              <button
                type="button"
                onClick={() => setInfoModal("Privacy Policy")}
                className="hover:text-[#F2F1F5] cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setInfoModal("Terms & Conditions")}
                className="hover:text-[#F2F1F5] cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
            </div>

            <div className="font-mono-num flex items-center gap-3 text-[11px] tracking-wider text-[#C0C0C8]">
              <span className="rounded border border-[#C0C0C8]/25 px-2 py-0.5">M-PESA</span>
              <span className="rounded border border-[#C0C0C8]/25 px-2 py-0.5">VISA</span>
              <span className="rounded border border-[#C0C0C8]/25 px-2 py-0.5">MASTERCARD</span>
              <span className="rounded border border-[#C0C0C8]/25 px-2 py-0.5">COD</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Interactive Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onSelectProduct={handleOpenProduct}
        onOpenCart={() => setCartOpen(true)}
        onBuyNow={() => {
          setSelectedProduct(null);
          setCheckoutOpen(true);
        }}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />

      <WishlistModal
        open={wishlistOpen}
        onClose={() => setWishlistOpen(false)}
        onSelectProduct={handleOpenProduct}
      />

      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      <AdminDashboardModal open={adminOpen} onClose={() => setAdminOpen(false)} />

      {/* Customer Care / Legal Modal */}
      {infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={INFO_MODAL_COPY[infoModal].title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#C0C0C8]/20 bg-[#09090D] p-6 sm:p-8">
            <div className="flex items-center justify-between border-b border-[#C0C0C8]/15 pb-4">
              <h3 className="font-display text-xl font-bold text-[#F2F1F5]">
                {INFO_MODAL_COPY[infoModal].title}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#C0C0C8] hover:text-[#F2F1F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#C0C0C8]">
              {INFO_MODAL_COPY[infoModal].body.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed right-5 bottom-5 z-50 rounded-lg border border-[#B9A5E8]/50 bg-[#17171E] px-4 py-3 text-xs font-medium text-[#F2F1F5] shadow-2xl">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StorefrontContent />
      </StoreProvider>
    </ErrorBoundary>
  );
}
