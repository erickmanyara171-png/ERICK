import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import type { Product } from "../types/store";
import { VodgeWordmark } from "./BrandMark";
import { useStore } from "./StoreContext";

interface NavbarProps {
  searchQuery: string;
  searchCategoryScope: string;
  activeCategoryFilter: string;
  onSearchSubmit: (query: string, categoryScope: string) => void;
  onSelectCategory: (category: string) => void;
  onSelectProduct: (product: Product) => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  searchQuery,
  searchCategoryScope,
  activeCategoryFilter,
  onSearchSubmit,
  onSelectCategory,
  onSelectProduct,
  onOpenCart,
  onOpenWishlist,
  onOpenAccount,
  onOpenAdmin,
  onNavigateSection,
}) => {
  const { cart, wishlistIds, siteSettings, isAdmin, user, products, categories } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [draftQuery, setDraftQuery] = useState(searchQuery);
  const [draftScope, setDraftScope] = useState(searchCategoryScope);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const searchWrapperRef = useRef<HTMLDivElement>(null);

  const bagCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  useEffect(() => {
    setDraftQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    setDraftScope(searchCategoryScope);
  }, [searchCategoryScope]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = draftQuery.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return products
      .filter((p) => {
        if (draftScope !== "ALL" && p.category.toLowerCase() !== draftScope.toLowerCase()) {
          return false;
        }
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
        return tokens.every((t) => haystack.includes(t));
      })
      .slice(0, 6);
  }, [draftQuery, draftScope, products]);

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuggestionsOpen(false);
    onSearchSubmit(draftQuery, draftScope);
  };

  const categoryStripItems = [
    "All",
    "New arrivals",
    ...categories.map((c) => c.name),
    "Special Offers",
  ];

  const firstName = user?.displayName ? user.displayName.split(" ")[0] : null;

  return (
    <header className="fixed inset-x-0 top-0 z-40">
      {/* 1. Slim Animated Announcement Bar */}
      <div className="h-8 overflow-hidden border-b border-[#C0C0C8]/15 bg-[#09090D] text-[11px] font-medium tracking-[0.2em] text-[#C0C0C8] flex items-center">
        <div className="animate-ticker">
          {[0, 1, 2, 3].map((idx) => (
            <span key={idx} className="mx-10 flex items-center gap-10 whitespace-nowrap">
              <span>{siteSettings.announcementText}</span>
              <span className="text-[#B9A5E8]" aria-hidden="true">
                ✦
              </span>
              <span>BUILT DIFFERENT. WORN DIFFERENT.</span>
              <span className="text-[#B9A5E8]" aria-hidden="true">
                ✦
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* 2. Prominent E-Commerce Utility Header (Logo + Large Search Bar + Account + Wishlist + Bag) */}
      <div
        className={`border-b border-[#C0C0C8]/15 transition-colors duration-300 ${
          scrolled || mobileOpen
            ? "bg-[#09090D]/98 backdrop-blur-md"
            : "bg-[#09090D]/92 backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-6">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigateSection("hero");
            }}
            className="shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A5E8] cursor-pointer"
          >
            <VodgeWordmark compact />
          </button>

          {/* Large Desktop Search Bar with Category Scope & Live Autocomplete */}
          <div ref={searchWrapperRef} className="relative hidden flex-1 md:block max-w-2xl">
            <form
              onSubmit={handleSearchFormSubmit}
              className="flex h-11 w-full overflow-hidden rounded-lg border border-[#C0C0C8]/25 bg-[#17171E] focus-within:border-[#B9A5E8]"
            >
              <div className="relative flex items-center border-r border-[#C0C0C8]/15 bg-[#09090D]/70">
                <select
                  aria-label="Search category scope"
                  value={draftScope}
                  onChange={(e) => setDraftScope(e.target.value)}
                  className="h-full appearance-none bg-transparent pr-7 pl-3 text-[11px] font-semibold tracking-wider text-[#C0C0C8] focus:outline-none cursor-pointer"
                >
                  <option value="ALL" className="bg-[#09090D]">
                    All Categories
                  </option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name} className="bg-[#09090D]">
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#C0C0C8]/70" />
              </div>

              <input
                type="search"
                value={draftQuery}
                onFocus={() => setSuggestionsOpen(true)}
                onChange={(e) => {
                  setDraftQuery(e.target.value);
                  setSuggestionsOpen(true);
                }}
                placeholder="Search hoodies, oversized tees, jeans, colours, sizes (XL), or KSh price..."
                className="flex-1 bg-transparent px-4 text-sm text-[#F2F1F5] placeholder-[#C0C0C8]/45 focus:outline-none"
              />

              <button
                type="submit"
                aria-label="Search catalog"
                className="inline-flex h-full items-center justify-center gap-1.5 bg-[#B9A5E8] px-5 text-xs font-bold tracking-[0.14em] text-[#09090D] transition-colors hover:bg-[#cab8ef] cursor-pointer"
              >
                <Search className="h-4 w-4" />
                <span className="hidden lg:inline">SEARCH</span>
              </button>
            </form>

            {/* Live Autocomplete Suggestions Dropdown */}
            {suggestionsOpen && draftQuery.trim().length > 0 && (
              <div className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-xl border border-[#C0C0C8]/25 bg-[#09090D] shadow-2xl">
                {suggestions.length === 0 ? (
                  <div className="p-4 text-xs text-[#C0C0C8]/75">
                    No instant matches for "{draftQuery}". Press Enter to browse all filters.
                  </div>
                ) : (
                  <div>
                    <div className="border-b border-[#C0C0C8]/12 px-4 py-2 text-[10px] font-semibold tracking-[0.18em] text-[#B9A5E8]">
                      SUGGESTED PIECES ({suggestions.length})
                    </div>
                    <ul className="divide-y divide-[#C0C0C8]/10">
                      {suggestions.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSuggestionsOpen(false);
                              onSelectProduct(p);
                            }}
                            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#17171E] cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <img
                                src={p.images[0]}
                                alt={p.name}
                                referrerPolicy="no-referrer"
                                className="h-11 w-9 rounded object-cover bg-[#17171E]"
                              />
                              <div>
                                <p className="text-sm font-semibold text-[#F2F1F5]">{p.name}</p>
                                <p className="text-[11px] text-[#C0C0C8]/70">
                                  {p.category} · {p.colors.slice(0, 2).join(", ")}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono-num shrink-0 text-xs font-semibold text-[#B9A5E8]">
                              KSh {p.priceKsh.toLocaleString()}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => {
                        setSuggestionsOpen(false);
                        onSearchSubmit(draftQuery, draftScope);
                      }}
                      className="w-full border-t border-[#C0C0C8]/15 bg-[#17171E]/80 px-4 py-2.5 text-center text-xs font-semibold tracking-wider text-[#B9A5E8] hover:text-[#F2F1F5] cursor-pointer"
                    >
                      View all search results for "{draftQuery}" →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Action Cluster: Admin, Account & Orders, Wishlist, Cart */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label="Admin Dashboard"
                className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#B9A5E8]/45 bg-[#B9A5E8]/12 px-3 text-[11px] font-semibold tracking-wider text-[#B9A5E8] transition-colors hover:bg-[#B9A5E8] hover:text-[#09090D] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>ADMIN</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="Account and Orders"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#C0C0C8]/15 bg-[#17171E]/85 px-2.5 sm:px-3 text-left transition-colors hover:border-[#B9A5E8]/50 cursor-pointer"
            >
              <User className={`h-4 w-4 shrink-0 ${user ? "text-[#B9A5E8]" : "text-[#F2F1F5]"}`} />
              <div className="hidden lg:block leading-tight">
                <p className="text-[10px] text-[#C0C0C8]/75">
                  {user ? `Hi, ${firstName || "Member"}` : "Hello, Sign in"}
                </p>
                <p className="text-[11px] font-semibold text-[#F2F1F5]">Account &amp; Orders</p>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label="Wishlist"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#C0C0C8]/15 bg-[#17171E]/85 text-[#F2F1F5] transition-colors hover:border-[#B9A5E8]/50 hover:text-[#B9A5E8] cursor-pointer"
            >
              <Heart className="h-4 w-4" />
              {wishlistIds.length > 0 && (
                <span className="font-mono-num absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#75629C] px-1 text-[10px] font-semibold text-[#F2F1F5]">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label="Shopping Cart"
              className="relative inline-flex h-10 items-center gap-2 rounded-lg border border-[#B9A5E8]/40 bg-[#17171E] px-3 text-xs font-semibold text-[#F2F1F5] transition-colors hover:border-[#B9A5E8] hover:text-[#B9A5E8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#B9A5E8]" />
              <span className="font-mono-num">{bagCount}</span>
              <span className="hidden sm:inline text-[11px] tracking-wider">BAG</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#F2F1F5] hover:bg-[#17171E] lg:hidden cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar Row */}
        <div className="border-t border-[#C0C0C8]/10 px-4 py-2.5 md:hidden">
          <form
            onSubmit={handleSearchFormSubmit}
            className="flex h-10 w-full overflow-hidden rounded-lg border border-[#C0C0C8]/25 bg-[#17171E]"
          >
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search hoodies, tees, cargo pants, prices..."
              className="flex-1 bg-transparent px-3.5 text-xs text-[#F2F1F5] placeholder-[#C0C0C8]/45 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="inline-flex h-full items-center justify-center bg-[#B9A5E8] px-3.5 text-[#09090D] cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* 3. Secondary Product Category Navigation Bar */}
        <nav
          aria-label="Product Categories"
          className="border-t border-[#C0C0C8]/10 bg-[#17171E]/80"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto px-4 py-2 sm:px-6">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {categoryStripItems.map((cat) => {
                const isActive = activeCategoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onSelectCategory(cat)}
                    className={`rounded-md px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#B9A5E8] text-[#09090D]"
                        : "text-[#C0C0C8] hover:bg-[#09090D]/60 hover:text-[#F2F1F5]"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="hidden xl:flex items-center gap-4 text-[11px] font-semibold tracking-[0.14em] text-[#C0C0C8]/75 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateSection("collections")}
                className="hover:text-[#B9A5E8] cursor-pointer"
              >
                COLLECTIONS
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection("our-story")}
                className="hover:text-[#B9A5E8] cursor-pointer"
              >
                OUR STORY
              </button>
            </div>
          </div>
        </nav>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="border-t border-[#C0C0C8]/15 bg-[#09090D] px-6 py-5 lg:hidden">
            <div className="flex flex-col gap-3">
              {[
                { label: "HOME", target: "hero" },
                { label: "SHOP CATALOG", target: "shop-catalog" },
                { label: "COLLECTIONS", target: "collections" },
                { label: "OUR STORY", target: "our-story" },
                { label: "THE MOVEMENT", target: "campaign" },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigateSection(item.target);
                  }}
                  className="font-display text-left text-base font-bold tracking-[0.14em] text-[#F2F1F5] hover:text-[#B9A5E8] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAdmin();
                  }}
                  className="font-display text-left text-base font-bold tracking-[0.14em] text-[#B9A5E8] cursor-pointer"
                >
                  ADMIN DASHBOARD
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
