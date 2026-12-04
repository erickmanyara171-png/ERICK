import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Clock,
  Database,
  LogOut,
  MapPin,
  Package,
  Percent,
  Plus,
  Radio,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { ALL_ORDER_STATUSES, VT_IMAGES } from "../data/catalogSeed";
import type {
  CollectionMeta,
  DeliveryRegion,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductCategory,
  ProductCollection,
  SiteSettings,
} from "../types/store";
import { useStore } from "./StoreContext";

interface AdminDashboardModalProps {
  open: boolean;
  onClose: () => void;
}

type AdminTab =
  | "analytics"
  | "products"
  | "orders"
  | "customers"
  | "delivery"
  | "collections"
  | "discounts"
  | "campaign";

const COLLECTIONS: ProductCollection[] = [
  "TRINITY ESSENTIALS",
  "CHROME DIVISION",
  "LAVENDER THEORY",
  "AFTER HOURS",
  "TRINITY ARCHIVE",
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  "awaiting_mpesa",
  "awaiting_card_gateway",
  "cod_pending",
  "paid",
  "failed",
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toJsDate(ts: unknown): Date | null {
  if (!ts) return null;
  if (typeof ts === "object" && ts !== null && "toDate" in ts) {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (typeof ts === "string" || typeof ts === "number") {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({ open, onClose }) => {
  const {
    user,
    authBusy,
    isAdmin,
    products,
    categories,
    collections,
    deliveryRegions,
    orders,
    allUsers,
    discountCodes,
    siteSettings,
    wsConnected,
    liveClientCount,
    signInWithGoogle,
    logout,
    saveProduct,
    quickUpdateProductPrice,
    generateProductMockup,
    deleteProduct,
    saveCategory,
    deleteCategory,
    saveCollection,
    saveDeliveryRegion,
    deleteDeliveryRegion,
    saveSiteSettings,
    saveDiscountCode,
    deleteDiscountCode,
    updateOrderStatus,
    seedInitialStoreData,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>("analytics");
  const [orderFilter, setOrderFilter] = useState<"pending" | "unpaid" | "all" | "delivered" | "cancelled">("pending");
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // Product Form State
  const [pName, setPName] = useState("");
  const [pCategory, setPCategory] = useState<ProductCategory>("Hoodies");
  const [pCollection, setPCollection] = useState<ProductCollection>("TRINITY ESSENTIALS");
  const [pPrice, setPPrice] = useState("2800");
  const [pCompareAt, setPCompareAt] = useState("");
  const [pStock, setPStock] = useState("20");
  const [pLabel, setPLabel] = useState("NEW DROP");
  const [pDescription, setPDescription] = useState("");
  const [pSizes, setPSizes] = useState("XS, S, M, L, XL, XXL");
  const [pColors, setPColors] = useState("Midnight Black, Chrome Charcoal");
  const [pImages, setPImages] = useState<string[]>([VT_IMAGES.hoodieChrome]);
  const [pFeatured, setPFeatured] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [mockupPreset, setMockupPreset] = useState("editorial_studio");
  const [mockupNotes, setMockupNotes] = useState("");
  const [generatingMockup, setGeneratingMockup] = useState(false);
  const [mockupError, setMockupError] = useState<string | null>(null);
  const [rowMockupBusyId, setRowMockupBusyId] = useState<string | null>(null);

  // Inline quick price drafts per product ID
  const [priceDrafts, setPriceDrafts] = useState<Record<string, { price: string; compareAt: string }>>({});
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);

  // New Category Form
  const [catName, setCatName] = useState("");
  const [catSubtitle, setCatSubtitle] = useState("");

  // Tracking ref drafts per order
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  // Delivery Region Form
  const [regName, setRegName] = useState("");
  const [regCounties, setRegCounties] = useState("");
  const [regFee, setRegFee] = useState("450");
  const [regThreshold, setRegThreshold] = useState("10000");
  const [regEstimate, setRegEstimate] = useState("24–48 hrs Tracked Courier");

  // Discount Form State
  const [dCode, setDCode] = useState("");
  const [dPercent, setDPercent] = useState("10");
  const [dMinOrder, setDMinOrder] = useState("2500");

  // Campaign Settings State
  const [settingsForm, setSettingsForm] = useState<SiteSettings>(siteSettings);
  const [colDrafts, setColDrafts] = useState<Record<string, CollectionMeta>>({});

  useEffect(() => {
    setSettingsForm(siteSettings);
  }, [siteSettings]);

  useEffect(() => {
    const map: Record<string, CollectionMeta> = {};
    for (const c of collections) map[c.id] = c;
    setColDrafts(map);
  }, [collections]);

  useEffect(() => {
    const tMap: Record<string, string> = {};
    for (const o of orders) tMap[o.id] = o.trackingRef || "";
    setTrackingDrafts(tMap);
  }, [orders]);

  useEffect(() => {
    const pMap: Record<string, { price: string; compareAt: string }> = {};
    for (const p of products) {
      pMap[p.id] = {
        price: String(p.priceKsh),
        compareAt: p.compareAtKsh ? String(p.compareAtKsh) : "",
      };
    }
    setPriceDrafts(pMap);
  }, [products]);

  // Real Analytics & Financial Ledger Computed Strictly From Live Firestore Data
  const analytics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== "Cancelled");
    const paidOrders = validOrders.filter((o) => o.paymentStatus === "paid");
    const totalGainedKsh = paidOrders.reduce((acc, o) => acc + (o.totalKsh || 0), 0);
    const grossActiveKsh = validOrders.reduce((acc, o) => acc + (o.totalKsh || 0), 0);

    const pendingOrdersList = orders.filter(
      (o) =>
        o.status !== "Delivered" &&
        o.status !== "Cancelled"
    );
    const unpaidActiveList = validOrders.filter((o) => o.paymentStatus !== "paid");
    const pendingRevenueKsh = unpaidActiveList.reduce((acc, o) => acc + (o.totalKsh || 0), 0);

    const deliveredCount = orders.filter((o) => o.status === "Delivered").length;
    const cancelledCount = orders.filter((o) => o.status === "Cancelled").length;

    const avgPaidOrderKsh =
      paidOrders.length > 0 ? Math.round(totalGainedKsh / paidOrders.length) : 0;

    const byMethod: Record<string, { gained: number; pending: number; count: number }> = {
      mpesa: { gained: 0, pending: 0, count: 0 },
      visa: { gained: 0, pending: 0, count: 0 },
      mastercard: { gained: 0, pending: 0, count: 0 },
      cod: { gained: 0, pending: 0, count: 0 },
    };
    for (const o of validOrders) {
      const key = byMethod[o.paymentMethod] ? o.paymentMethod : "mpesa";
      byMethod[key].count += 1;
      if (o.paymentStatus === "paid") {
        byMethod[key].gained += o.totalKsh || 0;
      } else {
        byMethod[key].pending += o.totalKsh || 0;
      }
    }

    const lowStockProducts = products.filter((p) => p.stock <= 10);
    const topSellingProducts = [...products]
      .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
      .slice(0, 5);

    const monthlyMap = new Map<string, { gained: number; revenue: number; count: number }>();
    for (const o of validOrders) {
      const d = toJsDate(o.createdAt) || new Date();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const curr = monthlyMap.get(key) || { gained: 0, revenue: 0, count: 0 };
      curr.revenue += o.totalKsh || 0;
      if (o.paymentStatus === "paid") curr.gained += o.totalKsh || 0;
      curr.count += 1;
      monthlyMap.set(key, curr);
    }
    const monthlySeries = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6);

    return {
      totalGainedKsh,
      grossActiveKsh,
      pendingRevenueKsh,
      pendingOrdersList,
      unpaidActiveList,
      deliveredCount,
      cancelledCount,
      totalOrdersCount: orders.length,
      paidOrdersCount: paidOrders.length,
      avgPaidOrderKsh,
      byMethod,
      totalCustomers: allUsers.length,
      lowStockProducts,
      topSellingProducts,
      monthlySeries,
    };
  }, [allUsers.length, orders, products]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === "pending") {
      return orders.filter((o) => o.status !== "Delivered" && o.status !== "Cancelled");
    }
    if (orderFilter === "unpaid") {
      return orders.filter((o) => o.status !== "Cancelled" && o.paymentStatus !== "paid");
    }
    if (orderFilter === "delivered") {
      return orders.filter((o) => o.status === "Delivered");
    }
    if (orderFilter === "cancelled") {
      return orders.filter((o) => o.status === "Cancelled");
    }
    return orders;
  }, [orderFilter, orders]);

  if (!open) return null;

  const openProductEditor = (prod: Product | null) => {
    setMockupError(null);
    setMockupNotes("");
    if (prod) {
      setEditingProduct(prod);
      setIsCreatingProduct(false);
      setPName(prod.name);
      setPCategory(prod.category);
      setPCollection(prod.collection);
      setPPrice(String(prod.priceKsh));
      setPCompareAt(prod.compareAtKsh ? String(prod.compareAtKsh) : "");
      setPStock(String(prod.stock));
      setPLabel(prod.label || "");
      setPDescription(prod.description);
      setPSizes(prod.sizes.join(", "));
      setPColors(prod.colors.join(", "));
      setPImages(prod.images);
      setPFeatured(prod.featured);
    } else {
      setEditingProduct(null);
      setIsCreatingProduct(true);
      setPName("");
      setPCategory(categories[0]?.name || "Hoodies");
      setPCollection("CHROME DIVISION");
      setPPrice("5500");
      setPCompareAt("");
      setPStock("15");
      setPLabel("NEW DROP");
      setPDescription("Heavyweight luxury streetwear silhouette crafted for everyday rotation.");
      setPSizes("XS, S, M, L, XL, XXL");
      setPColors("Midnight Black, Chrome Silver");
      setPImages([VT_IMAGES.hoodieChrome]);
      setPFeatured(true);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingPhoto(true);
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
        body: JSON.stringify({ dataUrl, scope: "product" }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Upload failed");
      }
      setPImages((prev) => [data.url!, ...prev.slice(0, 4)]);
      showToast("Product photograph uploaded");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleGenerateFormMockup = async () => {
    setMockupError(null);
    setGeneratingMockup(true);
    try {
      const url = await generateProductMockup({
        name: pName.trim() || "Heavyweight Luxury Streetwear Garment",
        category: pCategory,
        collection: pCollection,
        colors: pColors,
        description: pDescription,
        stylePreset: mockupPreset,
        customNotes: mockupNotes,
      });
      setPImages((prev) => [url, ...prev.filter((u) => u !== url)].slice(0, 5));
      showToast("Automatic garment mockup generated and attached");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to generate mockup.";
      setMockupError(msg);
      showToast(msg);
    } finally {
      setGeneratingMockup(false);
    }
  };

  const handleRowQuickMockup = async (prod: Product) => {
    setRowMockupBusyId(prod.id);
    try {
      const url = await generateProductMockup({
        name: prod.name,
        category: prod.category,
        collection: prod.collection,
        colors: prod.colors.join(", "),
        description: prod.description,
        stylePreset: "editorial_studio",
      });
      await saveProduct({
        ...prod,
        images: [url, ...prod.images.filter((u) => u !== url)].slice(0, 5),
      });
      showToast(`New studio mockup applied to ${prod.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Mockup generation failed");
    } finally {
      setRowMockupBusyId(null);
    }
  };

  const handleInlinePriceSave = async (prodId: string) => {
    const draft = priceDrafts[prodId];
    if (!draft) return;
    const priceNum = Number(draft.price);
    const compareNum = draft.compareAt.trim() ? Number(draft.compareAt) : undefined;
    if (!Number.isFinite(priceNum) || priceNum < 100) {
      showToast("Enter a valid price (minimum KSh 100)");
      return;
    }
    setSavingPriceId(prodId);
    try {
      await quickUpdateProductPrice(prodId, priceNum, compareNum);
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleSaveProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = editingProduct?.slug || slugify(pName) || `item-${Date.now()}`;
    const parsedCompareAt = pCompareAt.trim() ? Math.max(0, Number(pCompareAt)) : undefined;
    const productPayload: Product = {
      id: editingProduct?.id || cleanSlug,
      name: pName.trim(),
      slug: cleanSlug,
      category: pCategory,
      collection: pCollection,
      priceKsh: Math.max(100, Number(pPrice) || 1000),
      compareAtKsh: parsedCompareAt && parsedCompareAt > 0 ? parsedCompareAt : undefined,
      stock: Math.max(0, Number(pStock) || 0),
      label: pLabel.trim(),
      description: pDescription.trim(),
      sizes: pSizes
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8),
      colors: pColors
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 8),
      images: pImages.length > 0 ? pImages.slice(0, 5) : [VT_IMAGES.hoodieChrome],
      featured: pFeatured,
    };
    await saveProduct(productPayload);
    setEditingProduct(null);
    setIsCreatingProduct(false);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await saveCategory({
      id: slugify(catName) || `cat-${Date.now()}`,
      name: catName.trim(),
      subtitle: catSubtitle.trim() || "Signature luxury streetwear category.",
      imageUrl: VT_IMAGES.hoodieChrome,
      orderIndex: categories.length + 1,
    });
    setCatName("");
    setCatSubtitle("");
  };

  const handleCreateRegion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regCounties.trim()) return;
    await saveDeliveryRegion({
      id: slugify(regName) || `reg-${Date.now()}`,
      name: regName.trim(),
      counties: regCounties
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      feeKsh: Math.max(0, Number(regFee) || 0),
      freeThresholdKsh: Math.max(0, Number(regThreshold) || 0),
      estimateText: regEstimate.trim() || "24–48 hrs",
      active: true,
    });
    setRegName("");
    setRegCounties("");
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dCode.trim()) return;
    await saveDiscountCode({
      code: dCode.trim().toUpperCase(),
      percentOff: Math.min(90, Math.max(1, Number(dPercent) || 10)),
      active: true,
      minOrderKsh: Math.max(0, Number(dMinOrder) || 0),
    });
    setDCode("");
  };

  const maxMonthlyRev = Math.max(
    1,
    ...analytics.monthlySeries.map(([, v]) => v.revenue)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Store Admin Dashboard"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/90 backdrop-blur-md"
    >
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#C0C0C8]/15 bg-[#09090D] p-6 sm:p-8">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C0C0C8]/12 pb-5">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.2em] text-[#B9A5E8]">
                VODGE TRINITY® STUDIO CONSOLE
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F2F1F5]">
                Store Administration &amp; Analytics
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isAdmin && (
                <div className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#C0C0C8]/15 bg-[#17171E] px-3 text-[11px] font-semibold">
                  <Radio
                    className={`h-3.5 w-3.5 ${
                      wsConnected ? "text-emerald-400" : "text-[#B9A5E8] animate-pulse"
                    }`}
                  />
                  <span className={wsConnected ? "text-[#F2F1F5]" : "text-[#C0C0C8]/70"}>
                    {wsConnected ? "LIVE WS SYNC" : "RECONNECTING"}
                  </span>
                  <span className="text-[#C0C0C8]/60">·</span>
                  <span className="font-mono-num text-[#B9A5E8]">{liveClientCount} online</span>
                </div>
              )}
              {user && (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#C0C0C8]/20 px-3.5 text-xs font-medium text-[#C0C0C8] hover:text-[#F2F1F5] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close admin dashboard"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#C0C0C8]/20 text-[#F2F1F5] hover:border-[#B9A5E8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isAdmin ? (
            <div className="mx-auto max-w-md py-16 text-center">
              <ShieldAlert className="mx-auto h-10 w-10 text-[#B9A5E8]" />
              <h3 className="font-display mt-4 text-2xl font-bold text-[#F2F1F5]">
                Authorized Admin Access Only
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#C0C0C8]/80">
                Sign in with the verified store administrator Google account to manage inventory,
                orders, customers, delivery regions, discount codes, and campaign content.
              </p>
              {user ? (
                <p className="mt-4 text-xs text-[#B9A5E8]">
                  Signed in as {user.email} (not registered as store administrator).
                </p>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInWithGoogle()}
                  className="mt-6 h-11 rounded-lg bg-[#B9A5E8] px-6 text-xs font-bold tracking-[0.16em] text-[#09090D] hover:bg-[#cab8ef] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {authBusy ? "WAITING FOR GOOGLE..." : "SIGN IN WITH GOOGLE"}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6">
              {/* Top Utility Bar + Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C0C0C8]/12 pb-4">
                <div className="flex flex-wrap gap-1.5 rounded-lg bg-[#17171E] p-1">
                  {(
                    [
                      { id: "analytics", label: "Revenue & Analytics", icon: BarChart3 },
                      { id: "products", label: `Products (${products.length})`, icon: Package },
                      {
                        id: "orders",
                        label: `Orders (${analytics.pendingOrdersList.length} Pending)`,
                        icon: ShoppingCart,
                      },
                      { id: "customers", label: `Customers (${allUsers.length})`, icon: Users },
                      { id: "delivery", label: "Delivery", icon: MapPin },
                      { id: "collections", label: "Collections", icon: Database },
                      { id: "discounts", label: "Discounts", icon: Percent },
                      { id: "campaign", label: "Banners & Socials", icon: Settings },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          tab === item.id
                            ? "bg-[#B9A5E8] text-[#09090D]"
                            : "text-[#C0C0C8] hover:text-[#F2F1F5]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => void seedInitialStoreData()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#B9A5E8]/45 bg-[#B9A5E8]/10 px-4 text-xs font-semibold text-[#B9A5E8] hover:bg-[#B9A5E8] hover:text-[#09090D] cursor-pointer"
                >
                  <Database className="h-3.5 w-3.5" />
                  <span>Sync Starter Catalog to Firestore</span>
                </button>
              </div>

              {/* 1. REVENUE GAINED, HISTORY & ANALYTICS TAB */}
              {tab === "analytics" && (
                <div className="mt-6 space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-[#B9A5E8]/35 bg-[#17171E] p-5">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold tracking-wider text-[#B9A5E8]">
                          TOTAL AMOUNT GAINED (PAID)
                        </p>
                        <Wallet className="h-4 w-4 text-[#B9A5E8]" />
                      </div>
                      <p className="font-mono-num mt-2 text-2xl font-bold text-[#F2F1F5]">
                        KSh {analytics.totalGainedKsh.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs text-[#C0C0C8]/75">
                        {analytics.paidOrdersCount} paid · Avg KSh{" "}
                        {analytics.avgPaidOrderKsh.toLocaleString()}
                      </p>
                      <p className="mt-1 text-[11px] text-[#C0C0C8]/60">
                        Gross Active Book: KSh {analytics.grossActiveKsh.toLocaleString()}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setOrderFilter("pending");
                        setTab("orders");
                      }}
                      className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5 text-left transition-colors hover:border-[#B9A5E8] cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold tracking-wider text-[#C0C0C8]/75">
                          PENDING ORDERS
                        </p>
                        <Clock className="h-4 w-4 text-[#B9A5E8]" />
                      </div>
                      <p className="font-mono-num mt-2 text-2xl font-bold text-[#B9A5E8]">
                        {analytics.pendingOrdersList.length}
                      </p>
                      <p className="mt-1 text-xs text-[#C0C0C8]/75">
                        Unpaid Pending: KSh {analytics.pendingRevenueKsh.toLocaleString()}
                      </p>
                      <p className="mt-1 text-[11px] text-[#B9A5E8]">
                        Click to review &amp; fulfill →
                      </p>
                    </button>

                    <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5">
                      <p className="text-[11px] font-semibold tracking-wider text-[#C0C0C8]/75">
                        REGISTERED CUSTOMERS
                      </p>
                      <p className="font-mono-num mt-2 text-2xl font-bold text-[#F2F1F5]">
                        {analytics.totalCustomers}
                      </p>
                      <p className="mt-1 text-xs text-[#C0C0C8]/75">
                        {analytics.totalOrdersCount} total lifetime orders
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5">
                      <p className="text-[11px] font-semibold tracking-wider text-[#C0C0C8]/75">
                        LOW STOCK ALERTS (≤ 10)
                      </p>
                      <p className="font-mono-num mt-2 text-2xl font-bold text-[#B9A5E8]">
                        {analytics.lowStockProducts.length}
                      </p>
                      <p className="mt-1 text-xs text-[#C0C0C8]/75">Pieces needing restock</p>
                    </div>
                  </div>

                  {/* Payment Method Revenue Split */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(
                      [
                        { key: "mpesa", label: "M-PESA (0184781577)" },
                        { key: "visa", label: "VISA CARD" },
                        { key: "mastercard", label: "MASTERCARD" },
                        { key: "cod", label: "CASH ON DELIVERY" },
                      ] as const
                    ).map((m) => {
                      const stats = analytics.byMethod[m.key];
                      return (
                        <div
                          key={m.key}
                          className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-4"
                        >
                          <p className="text-[10px] font-semibold tracking-wider text-[#C0C0C8]/70">
                            {m.label}
                          </p>
                          <p className="font-mono-num mt-1 text-base font-bold text-[#F2F1F5]">
                            KSh {stats.gained.toLocaleString()}
                          </p>
                          <p className="text-[11px] text-[#C0C0C8]/65">
                            {stats.count} orders · KSh {stats.pending.toLocaleString()} pending
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    {/* Monthly Revenue Breakdown */}
                    <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5">
                      <h3 className="font-display text-base font-bold text-[#F2F1F5]">
                        Monthly Revenue Report
                      </h3>
                      {analytics.monthlySeries.length === 0 ? (
                        <p className="mt-4 text-xs text-[#C0C0C8]/70">
                          No recorded sales revenue yet.
                        </p>
                      ) : (
                        <div className="mt-4 space-y-3">
                          {analytics.monthlySeries.map(([month, data]) => (
                            <div key={month} className="space-y-1 text-xs">
                              <div className="flex justify-between">
                                <span className="font-mono-num text-[#C0C0C8]">{month}</span>
                                <span className="font-mono-num font-semibold text-[#F2F1F5]">
                                  Paid KSh {data.gained.toLocaleString()} / Book KSh{" "}
                                  {data.revenue.toLocaleString()} ({data.count} orders)
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-[#09090D]">
                                <div
                                  style={{
                                    width: `${Math.max(8, (data.revenue / maxMonthlyRev) * 100)}%`,
                                  }}
                                  className="h-full rounded-full bg-[#B9A5E8]"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Low Stock & Bestsellers */}
                    <div className="space-y-4">
                      <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5">
                        <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#F2F1F5]">
                          <AlertTriangle className="h-4 w-4 text-[#B9A5E8]" />
                          <span>Low-Stock Products</span>
                        </h3>
                        {analytics.lowStockProducts.length === 0 ? (
                          <p className="mt-3 text-xs text-[#C0C0C8]/70">
                            All catalog pieces have more than 10 units in stock.
                          </p>
                        ) : (
                          <ul className="mt-3 space-y-2 text-xs">
                            {analytics.lowStockProducts.map((p) => (
                              <li key={p.id} className="flex justify-between">
                                <span className="text-[#F2F1F5]">{p.name}</span>
                                <span className="font-mono-num font-bold text-[#B9A5E8]">
                                  {p.stock} units left
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5">
                        <h3 className="font-display text-base font-bold text-[#F2F1F5]">
                          Top Selling Pieces (By Real Orders)
                        </h3>
                        <ul className="mt-3 space-y-2 text-xs">
                          {analytics.topSellingProducts.map((p) => (
                            <li key={p.id} className="flex justify-between">
                              <span className="text-[#F2F1F5]">{p.name}</span>
                              <span className="font-mono-num text-[#C0C0C8]">
                                {p.salesCount || 0} sold
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Full Revenue & Transaction History Ledger */}
                  <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#F2F1F5]">
                          Revenue &amp; Transaction History Ledger
                        </h3>
                        <p className="text-xs text-[#C0C0C8]/70">
                          Chronological record of confirmed payments, pending settlements, and order totals.
                        </p>
                      </div>
                      <span className="font-mono-num text-xs font-semibold text-[#B9A5E8]">
                        {orders.length} logged transactions
                      </span>
                    </div>

                    {orders.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#C0C0C8]/70">
                        No transactions recorded yet. Incoming customer checkouts appear here automatically in real time.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#C0C0C8]/12 text-[10px] tracking-wider text-[#C0C0C8]/65 uppercase">
                              <th className="py-2.5 pr-3">Date</th>
                              <th className="py-2.5 pr-3">Order #</th>
                              <th className="py-2.5 pr-3">Customer</th>
                              <th className="py-2.5 pr-3">Method</th>
                              <th className="py-2.5 pr-3">Payment</th>
                              <th className="py-2.5 pr-3">Order Status</th>
                              <th className="py-2.5 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#C0C0C8]/10">
                            {orders.map((ord) => {
                              const dt = toJsDate(ord.createdAt);
                              const dateLabel = dt
                                ? dt.toLocaleString("en-KE", {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "Just now";
                              const isPaid = ord.paymentStatus === "paid" && ord.status !== "Cancelled";
                              return (
                                <tr key={ord.id} className="hover:bg-[#09090D]/50">
                                  <td className="py-2.5 pr-3 text-[#C0C0C8]/75 whitespace-nowrap">
                                    {dateLabel}
                                  </td>
                                  <td className="font-mono-num py-2.5 pr-3 font-semibold text-[#B9A5E8] whitespace-nowrap">
                                    {ord.orderNumber}
                                  </td>
                                  <td className="py-2.5 pr-3 text-[#F2F1F5]">
                                    {ord.fullName}{" "}
                                    <span className="text-[#C0C0C8]/60">({ord.items.length} items)</span>
                                  </td>
                                  <td className="py-2.5 pr-3 uppercase text-[#C0C0C8]">
                                    {ord.paymentMethod}
                                  </td>
                                  <td className="py-2.5 pr-3">
                                    <span
                                      className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                        isPaid
                                          ? "bg-emerald-500/15 text-emerald-300"
                                          : ord.status === "Cancelled"
                                          ? "bg-red-500/15 text-red-300"
                                          : "bg-[#B9A5E8]/15 text-[#B9A5E8]"
                                      }`}
                                    >
                                      {ord.paymentStatus}
                                    </span>
                                  </td>
                                  <td className="py-2.5 pr-3 text-[#C0C0C8]">{ord.status}</td>
                                  <td
                                    className={`font-mono-num py-2.5 text-right font-bold whitespace-nowrap ${
                                      isPaid
                                        ? "text-emerald-300"
                                        : ord.status === "Cancelled"
                                        ? "text-[#C0C0C8]/50 line-through"
                                        : "text-[#F2F1F5]"
                                    }`}
                                  >
                                    KSh {ord.totalKsh.toLocaleString()}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 2. PRODUCTS & CATEGORIES TAB */}
              {tab === "products" && (
                <div className="mt-6 space-y-8">
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="font-display text-xl font-bold text-[#F2F1F5]">
                        Catalog Inventory ({products.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => openProductEditor(null)}
                        className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#B9A5E8] px-4 text-xs font-bold tracking-wider text-[#09090D] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>ADD PRODUCT</span>
                      </button>
                    </div>

                    {(isCreatingProduct || editingProduct) && (
                      <form
                        onSubmit={handleSaveProductSubmit}
                        className="mb-8 rounded-xl border border-[#B9A5E8]/35 bg-[#17171E] p-6"
                      >
                        <div className="mb-4 flex items-center justify-between">
                          <h4 className="font-display text-lg font-bold text-[#F2F1F5]">
                            {editingProduct ? `Edit ${editingProduct.name}` : "New Product"}
                          </h4>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(null);
                              setIsCreatingProduct(false);
                            }}
                            className="text-xs text-[#C0C0C8] hover:text-[#F2F1F5] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">Product Name</span>
                            <input
                              type="text"
                              required
                              value={pName}
                              onChange={(e) => setPName(e.target.value)}
                              className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            />
                          </label>
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">Category</span>
                            <select
                              value={pCategory}
                              onChange={(e) => setPCategory(e.target.value)}
                              className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            >
                              {categories.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">Collection</span>
                            <select
                              value={pCollection}
                              onChange={(e) => setPCollection(e.target.value as ProductCollection)}
                              className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            >
                              {COLLECTIONS.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">Price (KSh)</span>
                            <input
                              type="number"
                              min={100}
                              required
                              value={pPrice}
                              onChange={(e) => setPPrice(e.target.value)}
                              className="font-mono-num h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            />
                          </label>
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">
                              Compare-At Offer Price (Optional)
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={pCompareAt}
                              onChange={(e) => setPCompareAt(e.target.value)}
                              placeholder="e.g. 6500"
                              className="font-mono-num h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            />
                          </label>
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">Stock Units</span>
                            <input
                              type="number"
                              min={0}
                              required
                              value={pStock}
                              onChange={(e) => setPStock(e.target.value)}
                              className="font-mono-num h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            />
                          </label>
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">Drop Label</span>
                            <input
                              type="text"
                              value={pLabel}
                              onChange={(e) => setPLabel(e.target.value)}
                              placeholder="NEW DROP / LIMITED EDITION"
                              className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            />
                          </label>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">
                              Sizes (comma-separated)
                            </span>
                            <input
                              type="text"
                              required
                              value={pSizes}
                              onChange={(e) => setPSizes(e.target.value)}
                              className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            />
                          </label>
                          <label className="text-xs">
                            <span className="mb-1 block text-[#C0C0C8]">
                              Colours (comma-separated)
                            </span>
                            <input
                              type="text"
                              required
                              value={pColors}
                              onChange={(e) => setPColors(e.target.value)}
                              className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                            />
                          </label>
                        </div>

                        <label className="mt-4 block text-xs">
                          <span className="mb-1 block text-[#C0C0C8]">Product Description</span>
                          <textarea
                            rows={3}
                            required
                            value={pDescription}
                            onChange={(e) => setPDescription(e.target.value)}
                            className="w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] p-3 text-sm text-[#F2F1F5]"
                          />
                        </label>

                        {/* Automatic Studio Garment Mockup Generator */}
                        <div className="mt-4 rounded-xl border border-[#B9A5E8]/30 bg-[#09090D] p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="flex items-center gap-1.5 text-xs font-bold text-[#B9A5E8]">
                                <Sparkles className="h-3.5 w-3.5" />
                                <span>AUTOMATIC GARMENT MOCKUP STUDIO</span>
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#C0C0C8]/75">
                                Generate a high-fashion 3:4 studio product mockup directly from the name, collection, colours &amp; description above.
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <select
                              value={mockupPreset}
                              onChange={(e) => setMockupPreset(e.target.value)}
                              className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3 text-xs text-[#F2F1F5]"
                            >
                              <option value="editorial_studio">Dark Editorial Studio</option>
                              <option value="ghost_mannequin">3D Ghost Mannequin</option>
                              <option value="flat_lay">Architectural Flat-Lay</option>
                              <option value="chrome_detail">Chrome &amp; Fleece Close-Up</option>
                            </select>
                            <input
                              type="text"
                              value={mockupNotes}
                              onChange={(e) => setMockupNotes(e.target.value)}
                              placeholder="Optional styling note (e.g. reflective zipper, boxy fit)"
                              className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3 text-xs text-[#F2F1F5]"
                            />
                            <button
                              type="button"
                              disabled={generatingMockup}
                              onClick={() => void handleGenerateFormMockup()}
                              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#B9A5E8] bg-[#B9A5E8]/15 px-4 text-xs font-bold text-[#B9A5E8] hover:bg-[#B9A5E8] hover:text-[#09090D] disabled:opacity-50 cursor-pointer"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>
                                {generatingMockup ? "Generating Mockup..." : "Generate Automatic Mockup"}
                              </span>
                            </button>
                          </div>

                          {mockupError && (
                            <p className="mt-2 text-xs text-red-300">{mockupError}</p>
                          )}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-4">
                          <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#C0C0C8]/30 bg-[#09090D] px-4 text-xs font-semibold text-[#F2F1F5] hover:border-[#B9A5E8] cursor-pointer">
                            <Upload className="h-3.5 w-3.5 text-[#B9A5E8]" />
                            <span>
                              {uploadingPhoto ? "Uploading..." : "Upload Product Photo"}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => void handlePhotoUpload(e)}
                              className="sr-only"
                            />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {pImages.map((img, i) => (
                              <div key={`${img}-${i}`} className="relative group">
                                <img
                                  src={img}
                                  alt="Preview"
                                  referrerPolicy="no-referrer"
                                  className="h-12 w-10 rounded object-cover border border-[#C0C0C8]/25"
                                />
                                {pImages.length > 1 && (
                                  <button
                                    type="button"
                                    aria-label="Remove image"
                                    onClick={() =>
                                      setPImages((prev) => prev.filter((_, idx) => idx !== i))
                                    }
                                    className="absolute -right-1.5 -top-1.5 hidden h-4 w-4 items-center justify-center rounded-full bg-[#09090D] text-[10px] text-[#F2F1F5] border border-[#C0C0C8]/40 group-hover:flex cursor-pointer"
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                          <label className="ml-auto inline-flex items-center gap-2 text-xs text-[#C0C0C8]">
                            <input
                              type="checkbox"
                              checked={pFeatured}
                              onChange={(e) => setPFeatured(e.target.checked)}
                              className="accent-[#B9A5E8]"
                            />
                            <span>Featured on Storefront</span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          className="mt-5 h-11 rounded-lg bg-[#B9A5E8] px-6 text-xs font-bold tracking-wider text-[#09090D] cursor-pointer"
                        >
                          SAVE TO FIRESTORE
                        </button>
                      </form>
                    )}

                    <div className="divide-y divide-[#C0C0C8]/10 rounded-xl border border-[#C0C0C8]/12 bg-[#17171E]">
                      {products.map((prod) => {
                        const draft = priceDrafts[prod.id] || {
                          price: String(prod.priceKsh),
                          compareAt: prod.compareAtKsh ? String(prod.compareAtKsh) : "",
                        };
                        const priceChanged =
                          draft.price !== String(prod.priceKsh) ||
                          draft.compareAt !== (prod.compareAtKsh ? String(prod.compareAtKsh) : "");
                        return (
                          <div
                            key={prod.id}
                            className="flex flex-wrap items-center justify-between gap-4 p-4"
                          >
                            <div className="flex items-center gap-4">
                              <img
                                src={prod.images[0]}
                                alt={prod.name}
                                referrerPolicy="no-referrer"
                                className="h-14 w-12 rounded-md object-cover bg-[#09090D]"
                              />
                              <div>
                                <p className="text-sm font-semibold text-[#F2F1F5]">{prod.name}</p>
                                <p className="text-xs text-[#C0C0C8]/70">
                                  {prod.collection} · {prod.category} · Stock:{" "}
                                  <span className="font-mono-num">{prod.stock}</span>
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <div className="flex items-center gap-1.5 rounded-lg border border-[#C0C0C8]/15 bg-[#09090D] px-2.5 py-1">
                                <span className="text-[10px] text-[#C0C0C8]/70">KSh</span>
                                <input
                                  type="number"
                                  min={100}
                                  aria-label={`Price for ${prod.name}`}
                                  value={draft.price}
                                  onChange={(e) =>
                                    setPriceDrafts((prev) => ({
                                      ...prev,
                                      [prod.id]: { ...draft, price: e.target.value },
                                    }))
                                  }
                                  className="font-mono-num h-7 w-20 bg-transparent text-xs font-bold text-[#F2F1F5] focus:outline-none"
                                />
                                <span className="text-[10px] text-[#C0C0C8]/50">Was</span>
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="-"
                                  aria-label={`Compare-at price for ${prod.name}`}
                                  value={draft.compareAt}
                                  onChange={(e) =>
                                    setPriceDrafts((prev) => ({
                                      ...prev,
                                      [prod.id]: { ...draft, compareAt: e.target.value },
                                    }))
                                  }
                                  className="font-mono-num h-7 w-16 bg-transparent text-xs text-[#C0C0C8] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={savingPriceId === prod.id}
                                  onClick={() => void handleInlinePriceSave(prod.id)}
                                  className={`inline-flex h-7 items-center gap-1 rounded px-2 text-[10px] font-bold transition-colors cursor-pointer ${
                                    priceChanged
                                      ? "bg-[#B9A5E8] text-[#09090D]"
                                      : "bg-[#17171E] text-[#C0C0C8] hover:text-[#F2F1F5]"
                                  }`}
                                >
                                  <Check className="h-3 w-3" />
                                  <span>{savingPriceId === prod.id ? "..." : "Set Price"}</span>
                                </button>
                              </div>

                              <button
                                type="button"
                                disabled={rowMockupBusyId === prod.id}
                                onClick={() => void handleRowQuickMockup(prod)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#B9A5E8]/40 bg-[#B9A5E8]/10 px-2.5 text-xs font-medium text-[#B9A5E8] hover:bg-[#B9A5E8] hover:text-[#09090D] disabled:opacity-50 cursor-pointer"
                              >
                                <Sparkles className="h-3 w-3" />
                                <span>
                                  {rowMockupBusyId === prod.id ? "Generating..." : "Quick Mockup"}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => openProductEditor(prod)}
                                className="h-8 rounded-lg border border-[#C0C0C8]/25 px-3 text-xs font-medium text-[#F2F1F5] hover:border-[#B9A5E8] cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteProduct(prod.id)}
                                aria-label={`Delete ${prod.name}`}
                                className="rounded-lg border border-[#C0C0C8]/20 p-2 text-[#C0C0C8] hover:text-[#B9A5E8] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Category Management */}
                  <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5 space-y-4">
                    <h3 className="font-display text-lg font-bold text-[#F2F1F5]">
                      Categories ({categories.length})
                    </h3>
                    <form onSubmit={handleCreateCategory} className="flex flex-wrap gap-3">
                      <input
                        type="text"
                        required
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        placeholder="New category name (e.g. Footwear)"
                        className="h-10 flex-1 min-w-[200px] rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                      />
                      <input
                        type="text"
                        value={catSubtitle}
                        onChange={(e) => setCatSubtitle(e.target.value)}
                        placeholder="Short subtitle"
                        className="h-10 flex-1 min-w-[240px] rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                      />
                      <button
                        type="submit"
                        className="h-10 rounded-lg bg-[#B9A5E8] px-4 text-xs font-bold text-[#09090D] cursor-pointer"
                      >
                        ADD CATEGORY
                      </button>
                    </form>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => (
                        <div
                          key={cat.id}
                          className="inline-flex items-center gap-2 rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 py-1.5 text-xs text-[#F2F1F5]"
                        >
                          <span>{cat.name}</span>
                          <button
                            type="button"
                            onClick={() => void deleteCategory(cat.id)}
                            aria-label={`Remove ${cat.name}`}
                            className="text-[#C0C0C8]/60 hover:text-[#B9A5E8] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. ORDERS & PENDING DISPATCH QUEUE TAB */}
              {tab === "orders" && (
                <div className="mt-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#F2F1F5]">
                        Customer Orders &amp; Dispatch Queue
                      </h3>
                      <p className="text-xs text-[#C0C0C8]/70">
                        Pending Orders awaiting fulfillment: {analytics.pendingOrdersList.length} · Unpaid volume: KSh{" "}
                        {analytics.pendingRevenueKsh.toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 rounded-lg bg-[#17171E] p-1">
                      {(
                        [
                          { id: "pending", label: `Pending (${analytics.pendingOrdersList.length})` },
                          { id: "unpaid", label: `Awaiting Payment (${analytics.unpaidActiveList.length})` },
                          { id: "all", label: `All Orders (${orders.length})` },
                          { id: "delivered", label: `Delivered (${analytics.deliveredCount})` },
                          { id: "cancelled", label: `Cancelled (${analytics.cancelledCount})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setOrderFilter(f.id)}
                          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            orderFilter === f.id
                              ? "bg-[#B9A5E8] text-[#09090D]"
                              : "text-[#C0C0C8] hover:text-[#F2F1F5]"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredOrders.length === 0 ? (
                    <p className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-8 text-center text-xs text-[#C0C0C8]/75">
                      No orders in this filter view.
                    </p>
                  ) : (
                    filteredOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-mono-num text-sm font-bold text-[#B9A5E8]">
                                {ord.orderNumber}
                              </p>
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  ord.paymentStatus === "paid"
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : "bg-[#B9A5E8]/15 text-[#B9A5E8]"
                                }`}
                              >
                                {ord.paymentStatus}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-[#F2F1F5]">
                              {ord.fullName} · {ord.phone} · {ord.email}
                            </p>
                            <p className="text-xs text-[#C0C0C8]/75">
                              {ord.deliveryAddress}, {ord.town}, {ord.county} (
                              {ord.paymentMethod.toUpperCase()})
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-num mr-2 text-sm font-bold text-[#F2F1F5]">
                              KSh {ord.totalKsh.toLocaleString()}
                            </span>
                            {ord.paymentStatus !== "paid" && ord.status !== "Cancelled" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updateOrderStatus(
                                    ord.id,
                                    ord.status === "Order placed" ? "Payment confirmed" : ord.status,
                                    "paid",
                                    trackingDrafts[ord.id]
                                  )
                                }
                                className="h-9 rounded-lg bg-emerald-400/90 px-3 text-xs font-bold text-[#09090D] hover:bg-emerald-300 cursor-pointer"
                              >
                                Confirm Paid
                              </button>
                            )}
                            {ord.status !== "Dispatched" &&
                              ord.status !== "Delivered" &&
                              ord.status !== "Cancelled" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateOrderStatus(
                                      ord.id,
                                      "Dispatched",
                                      ord.paymentStatus,
                                      trackingDrafts[ord.id]
                                    )
                                  }
                                  className="h-9 rounded-lg border border-[#B9A5E8]/50 bg-[#B9A5E8]/15 px-3 text-xs font-bold text-[#B9A5E8] hover:bg-[#B9A5E8] hover:text-[#09090D] cursor-pointer"
                                >
                                  Dispatch
                                </button>
                              )}
                            <select
                              value={ord.status}
                              onChange={(e) =>
                                void updateOrderStatus(
                                  ord.id,
                                  e.target.value as OrderStatus,
                                  ord.paymentStatus,
                                  trackingDrafts[ord.id]
                                )
                              }
                              className="h-9 rounded-lg border border-[#C0C0C8]/25 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                            >
                              {ALL_ORDER_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  Status: {s}
                                </option>
                              ))}
                            </select>
                            <select
                              value={ord.paymentStatus}
                              onChange={(e) =>
                                void updateOrderStatus(
                                  ord.id,
                                  ord.status,
                                  e.target.value as PaymentStatus,
                                  trackingDrafts[ord.id]
                                )
                              }
                              className="h-9 rounded-lg border border-[#C0C0C8]/25 bg-[#09090D] px-3 text-xs text-[#B9A5E8]"
                            >
                              {PAYMENT_STATUSES.map((ps) => (
                                <option key={ps} value={ps}>
                                  Payment: {ps}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C0C0C8]/10 pt-3 text-xs">
                          <div className="text-[#C0C0C8]/80">
                            {ord.items.map((i) => `${i.name} (${i.size}×${i.quantity})`).join(", ")}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={trackingDrafts[ord.id] ?? ""}
                              onChange={(e) =>
                                setTrackingDrafts((prev) => ({
                                  ...prev,
                                  [ord.id]: e.target.value,
                                }))
                              }
                              placeholder="Courier Tracking Ref (e.g. G4S-9921)"
                              className="h-8 w-56 rounded border border-[#C0C0C8]/20 bg-[#09090D] px-2.5 text-xs text-[#F2F1F5]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void updateOrderStatus(
                                  ord.id,
                                  ord.status,
                                  ord.paymentStatus,
                                  trackingDrafts[ord.id] || ""
                                )
                              }
                              className="h-8 rounded bg-[#B9A5E8] px-3 text-[11px] font-bold text-[#09090D] cursor-pointer"
                            >
                              Save Ref
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 4. CUSTOMERS TAB */}
              {tab === "customers" && (
                <div className="mt-6 space-y-4">
                  <h3 className="font-display text-xl font-bold text-[#F2F1F5]">
                    Registered Customers ({allUsers.length})
                  </h3>
                  {allUsers.length === 0 ? (
                    <p className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-8 text-center text-xs text-[#C0C0C8]/75">
                      No registered customer profiles recorded yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#C0C0C8]/10 rounded-xl border border-[#C0C0C8]/12 bg-[#17171E]">
                      {allUsers.map((cust) => {
                        const custOrders = orders.filter((o) => o.userId === cust.uid);
                        const spend = custOrders
                          .filter((o) => o.status !== "Cancelled")
                          .reduce((a, b) => a + b.totalKsh, 0);
                        return (
                          <div
                            key={cust.uid}
                            className="flex flex-wrap items-center justify-between gap-4 p-4 text-xs"
                          >
                            <div>
                              <p className="text-sm font-semibold text-[#F2F1F5]">
                                {cust.displayName || "Customer"}
                              </p>
                              <p className="text-[#C0C0C8]/75">
                                {cust.email || "Email hidden"} · {cust.phone || "No phone"} ·{" "}
                                {cust.addresses?.length || 0} saved addresses
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono-num font-bold text-[#B9A5E8]">
                                {custOrders.length}{" "}
                                {custOrders.length === 1 ? "order" : "orders"}
                              </p>
                              <p className="font-mono-num text-[#C0C0C8]">
                                Lifetime: KSh {spend.toLocaleString()}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 5. DELIVERY REGIONS TAB */}
              {tab === "delivery" && (
                <div className="mt-6 space-y-6">
                  <form
                    onSubmit={handleCreateRegion}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-5 sm:grid-cols-5"
                  >
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Region Name"
                      className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                    />
                    <input
                      type="text"
                      required
                      value={regCounties}
                      onChange={(e) => setRegCounties(e.target.value)}
                      placeholder="Counties (comma-separated)"
                      className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                    />
                    <input
                      type="number"
                      required
                      value={regFee}
                      onChange={(e) => setRegFee(e.target.value)}
                      placeholder="Fee KSh"
                      className="font-mono-num h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                    />
                    <input
                      type="text"
                      required
                      value={regEstimate}
                      onChange={(e) => setRegEstimate(e.target.value)}
                      placeholder="Speed Estimate"
                      className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-lg bg-[#B9A5E8] text-xs font-bold text-[#09090D] cursor-pointer"
                    >
                      ADD REGION
                    </button>
                  </form>

                  <div className="divide-y divide-[#C0C0C8]/10 rounded-xl border border-[#C0C0C8]/12 bg-[#17171E]">
                    {deliveryRegions.map((reg: DeliveryRegion) => (
                      <div
                        key={reg.id}
                        className="flex flex-wrap items-center justify-between gap-4 p-4 text-xs"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#F2F1F5]">{reg.name}</p>
                          <p className="text-[#C0C0C8]/75">
                            Counties: {reg.counties.join(", ")}
                          </p>
                          <p className="text-[#B9A5E8]">{reg.estimateText}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-num text-[#F2F1F5]">
                            Fee: KSh {reg.feeKsh} (Free ≥ {reg.freeThresholdKsh.toLocaleString()})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void saveDeliveryRegion({ ...reg, active: !reg.active })
                            }
                            className="rounded border border-[#C0C0C8]/25 px-3 py-1 text-[#F2F1F5] cursor-pointer"
                          >
                            {reg.active ? "Active" : "Paused"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteDeliveryRegion(reg.id)}
                            className="rounded border border-[#C0C0C8]/20 p-2 text-[#C0C0C8] hover:text-[#B9A5E8] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 6. COLLECTIONS TAB */}
              {tab === "collections" && (
                <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {collections.map((col) => {
                    const draft = colDrafts[col.id] || col;
                    return (
                      <div
                        key={col.id}
                        className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-5 space-y-3"
                      >
                        <p className="font-display text-lg font-bold text-[#F2F1F5]">
                          {col.name}
                        </p>
                        <input
                          type="text"
                          value={draft.tagline}
                          onChange={(e) =>
                            setColDrafts((prev) => ({
                              ...prev,
                              [col.id]: { ...draft, tagline: e.target.value },
                            }))
                          }
                          className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-xs text-[#F2F1F5]"
                        />
                        <textarea
                          rows={2}
                          value={draft.description}
                          onChange={(e) =>
                            setColDrafts((prev) => ({
                              ...prev,
                              [col.id]: { ...draft, description: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] p-3 text-xs text-[#F2F1F5]"
                        />
                        <button
                          type="button"
                          onClick={() => void saveCollection(draft)}
                          className="h-9 rounded-lg bg-[#B9A5E8] px-4 text-xs font-bold text-[#09090D] cursor-pointer"
                        >
                          Save Collection
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 7. DISCOUNTS TAB */}
              {tab === "discounts" && (
                <div className="mt-6 space-y-6">
                  <form
                    onSubmit={handleCreateDiscount}
                    className="flex flex-wrap items-end gap-3 rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-5"
                  >
                    <label className="text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Promo Code</span>
                      <input
                        type="text"
                        required
                        value={dCode}
                        onChange={(e) => setDCode(e.target.value.toUpperCase())}
                        placeholder="ARCHIVE20"
                        className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Discount %</span>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        required
                        value={dPercent}
                        onChange={(e) => setDPercent(e.target.value)}
                        className="font-mono-num h-10 w-24 rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Min Order (KSh)</span>
                      <input
                        type="number"
                        min={0}
                        required
                        value={dMinOrder}
                        onChange={(e) => setDMinOrder(e.target.value)}
                        className="font-mono-num h-10 w-32 rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                    <button
                      type="submit"
                      className="h-10 rounded-lg bg-[#B9A5E8] px-5 text-xs font-bold text-[#09090D] cursor-pointer"
                    >
                      CREATE CODE
                    </button>
                  </form>

                  <div className="divide-y divide-[#C0C0C8]/10 rounded-xl border border-[#C0C0C8]/12 bg-[#17171E]">
                    {discountCodes.map((dc) => (
                      <div key={dc.code} className="flex items-center justify-between p-4">
                        <div>
                          <p className="font-mono-num text-sm font-bold text-[#F2F1F5]">
                            {dc.code} · {dc.percentOff}% OFF
                          </p>
                          <p className="text-xs text-[#C0C0C8]/70">
                            Min Order: KSh {dc.minOrderKsh.toLocaleString()} ·{" "}
                            {dc.active ? "Active" : "Paused"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void saveDiscountCode({ ...dc, active: !dc.active })
                            }
                            className="rounded-lg border border-[#C0C0C8]/25 px-3 py-1.5 text-xs text-[#F2F1F5] cursor-pointer"
                          >
                            {dc.active ? "Pause" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteDiscountCode(dc.code)}
                            className="rounded-lg border border-[#C0C0C8]/20 p-2 text-[#C0C0C8] hover:text-[#B9A5E8] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 8. BANNERS, CAMPAIGN & SOCIALS TAB */}
              {tab === "campaign" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveSiteSettings(settingsForm);
                  }}
                  className="mt-6 space-y-4 rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-6"
                >
                  <label className="block text-xs">
                    <span className="mb-1 block text-[#C0C0C8]">Announcement Bar Copy</span>
                    <input
                      type="text"
                      value={settingsForm.announcementText}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, announcementText: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Promotional Banner Headline</span>
                      <input
                        type="text"
                        value={settingsForm.promoBannerTitle || ""}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, promoBannerTitle: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Promotional Banner Subtext</span>
                      <input
                        type="text"
                        value={settingsForm.promoBannerSubtitle || ""}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            promoBannerSubtitle: e.target.value,
                          })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Hero Headline</span>
                      <input
                        type="text"
                        value={settingsForm.heroHeadline}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, heroHeadline: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Hero Supporting Line</span>
                      <input
                        type="text"
                        value={settingsForm.heroSubheadline}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, heroSubheadline: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Campaign Headline</span>
                      <input
                        type="text"
                        value={settingsForm.campaignHeadline}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, campaignHeadline: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Campaign Subtext</span>
                      <input
                        type="text"
                        value={settingsForm.campaignSubtext}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, campaignSubtext: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Instagram URL</span>
                      <input
                        type="url"
                        value={settingsForm.instagramUrl}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, instagramUrl: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">TikTok URL</span>
                      <input
                        type="url"
                        value={settingsForm.tiktokUrl}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, tiktokUrl: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block text-[#C0C0C8]">Pinterest URL</span>
                      <input
                        type="url"
                        value={settingsForm.pinterestUrl}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, pinterestUrl: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                      />
                    </label>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-[#F2F1F5]">
                    <input
                      type="checkbox"
                      checked={settingsForm.codEnabled}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, codEnabled: e.target.checked })
                      }
                      className="accent-[#B9A5E8]"
                    />
                    <span>Enable Cash on Delivery (COD) at Checkout</span>
                  </label>

                  <div>
                    <button
                      type="submit"
                      className="h-11 rounded-lg bg-[#B9A5E8] px-6 text-xs font-bold tracking-wider text-[#09090D] cursor-pointer"
                    >
                      PUBLISH HOMEPAGE SETTINGS
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
