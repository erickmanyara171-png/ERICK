import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  User,
  X,
} from "lucide-react";
import { KENYAN_COUNTIES, ORDER_STATUS_FLOW } from "../data/catalogSeed";
import type { OrderStatus, Product, SavedAddress } from "../types/store";
import { ProductCard } from "./ProductCard";
import { useStore } from "./StoreContext";

interface WishlistModalProps {
  open: boolean;
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
}

export const WishlistModal: React.FC<WishlistModalProps> = ({
  open,
  onClose,
  onSelectProduct,
}) => {
  const { products, wishlistIds } = useStore();
  if (!open) return null;

  const saved = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Wishlist"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md"
    >
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#C0C0C8]/15 bg-[#09090D] p-6 sm:p-8">
          <div className="mb-6 flex items-center justify-between border-b border-[#C0C0C8]/12 pb-4">
            <div className="flex items-center gap-2.5">
              <Heart className="h-4 w-4 text-[#B9A5E8]" />
              <h2 className="font-display text-xl font-bold text-[#F2F1F5]">
                Saved Wishlist ({saved.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close wishlist"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#C0C0C8]/20 text-[#F2F1F5] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {saved.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#C0C0C8]/75">
              You have not saved any pieces yet. Tap the heart icon on any garment to curate your
              wishlist.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {saved.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onSelect={(prod) => {
                    onClose();
                    onSelectProduct(prod);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAdmin: () => void;
}

type AuthViewMode = "login" | "register" | "reset";
type AccountTab = "orders" | "profile" | "wishlist";

function getStatusStepIndex(status: OrderStatus | string): number {
  const idx = ORDER_STATUS_FLOW.indexOf(status as OrderStatus);
  if (idx > -1) return idx;
  const legacy: Record<string, number> = {
    pending: 0,
    confirmed: 1,
    packed: 2,
    dispatched: 3,
    delivered: 5,
  };
  return legacy[status.toLowerCase()] ?? 0;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  onClose,
  onOpenAdmin,
}) => {
  const {
    user,
    authBusy,
    isAdmin,
    userProfile,
    orders,
    products,
    wishlistIds,
    signInWithGoogle,
    registerWithEmail,
    loginWithEmail,
    resetPassword,
    logout,
    updateCustomerProfile,
    saveCustomerAddresses,
    toggleWishlist,
    showToast,
  } = useStore();

  const [authMode, setAuthMode] = useState<AuthViewMode>("login");
  const [accountTab, setAccountTab] = useState<AccountTab>("orders");

  // Auth form fields
  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Profile fields
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");

  // New Address Form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrName, setAddrName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrCounty, setAddrCounty] = useState("Nairobi");
  const [addrTown, setAddrTown] = useState("");
  const [addrStreet, setAddrStreet] = useState("");

  useEffect(() => {
    if (!open) return;
    setAuthError(null);
    setAuthFeedback(null);
    setProfileName(userProfile?.displayName || user?.displayName || "");
    setProfilePhone(userProfile?.phone || "");
    setAddrName(userProfile?.displayName || user?.displayName || "");
    setAddrPhone(userProfile?.phone || "");
  }, [open, user, userProfile]);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthFeedback(null);

    if (authMode === "register") {
      if (nameInput.trim().length < 2) {
        setAuthError("Enter your full name.");
        return;
      }
      const res = await registerWithEmail(nameInput, emailInput, passwordInput);
      if (!res.ok) setAuthError(res.error || "Unable to register.");
    } else if (authMode === "login") {
      const res = await loginWithEmail(emailInput, passwordInput);
      if (!res.ok) setAuthError(res.error || "Unable to sign in.");
    } else {
      const res = await resetPassword(emailInput);
      if (!res.ok) {
        setAuthError(res.error || "Unable to send reset link.");
      } else {
        setAuthFeedback("Password reset link sent to your email address.");
      }
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCustomerProfile({
      displayName: profileName,
      phone: profilePhone,
    });
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const existing = userProfile?.addresses || [];
    const nextAddr: SavedAddress = {
      id: `addr-${Date.now()}`,
      label: addrLabel.trim() || "Home",
      fullName: addrName.trim(),
      phone: addrPhone.trim(),
      county: addrCounty,
      town: addrTown.trim(),
      deliveryAddress: addrStreet.trim(),
      isDefault: existing.length === 0,
    };
    await saveCustomerAddresses([...existing, nextAddr]);
    setShowAddrForm(false);
    setAddrTown("");
    setAddrStreet("");
  };

  const handleSetDefaultAddress = async (addrId: string) => {
    const updated = (userProfile?.addresses || []).map((a) => ({
      ...a,
      isDefault: a.id === addrId,
    }));
    await saveCustomerAddresses(updated);
  };

  const handleDeleteAddress = async (addrId: string) => {
    const updated = (userProfile?.addresses || []).filter((a) => a.id !== addrId);
    await saveCustomerAddresses(updated);
  };

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customer Account"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md"
    >
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[#C0C0C8]/15 bg-[#09090D] p-6 sm:p-8">
          <div className="mb-6 flex items-center justify-between border-b border-[#C0C0C8]/12 pb-4">
            <div className="flex items-center gap-2.5">
              <User className="h-4 w-4 text-[#B9A5E8]" />
              <h2 className="font-display text-xl font-bold text-[#F2F1F5]">
                VODGE TRINITY® Account
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#C0C0C8]/20 text-[#F2F1F5] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!user ? (
            <div className="mx-auto max-w-md space-y-5">
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#17171E] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError(null);
                  }}
                  className={`rounded-md py-2 cursor-pointer ${
                    authMode === "login"
                      ? "bg-[#B9A5E8] text-[#09090D]"
                      : "text-[#C0C0C8] hover:text-[#F2F1F5]"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    setAuthError(null);
                  }}
                  className={`rounded-md py-2 cursor-pointer ${
                    authMode === "register"
                      ? "bg-[#B9A5E8] text-[#09090D]"
                      : "text-[#C0C0C8] hover:text-[#F2F1F5]"
                  }`}
                >
                  Register
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("reset");
                    setAuthError(null);
                  }}
                  className={`rounded-md py-2 cursor-pointer ${
                    authMode === "reset"
                      ? "bg-[#B9A5E8] text-[#09090D]"
                      : "text-[#C0C0C8] hover:text-[#F2F1F5]"
                  }`}
                >
                  Reset
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authMode === "register" && (
                  <input
                    type="text"
                    required
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Full Name"
                    className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5]"
                  />
                )}
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Email Address"
                  className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5]"
                />
                {authMode !== "reset" && (
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Password (min. 6 characters)"
                    className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5]"
                  />
                )}

                {authError && (
                  <p className="rounded-lg border border-[#B9A5E8]/35 bg-[#17171E] p-3 text-xs text-[#B9A5E8]">
                    {authError}
                  </p>
                )}
                {authFeedback && (
                  <p className="rounded-lg border border-[#B9A5E8]/40 bg-[#17171E] p-3 text-xs text-[#F2F1F5]">
                    {authFeedback}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="h-11 w-full rounded-lg bg-[#B9A5E8] text-xs font-bold tracking-[0.16em] text-[#09090D] hover:bg-[#cab8ef] disabled:opacity-50 cursor-pointer"
                >
                  {authMode === "login"
                    ? "SIGN IN WITH EMAIL"
                    : authMode === "register"
                    ? "CREATE ACCOUNT"
                    : "SEND PASSWORD RESET EMAIL"}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-[#C0C0C8]/15" />
                <span className="px-3 text-[10px] tracking-widest text-[#C0C0C8]/60">OR</span>
                <div className="flex-1 border-t border-[#C0C0C8]/15" />
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signInWithGoogle()}
                className="h-11 w-full rounded-lg border border-[#C0C0C8]/30 bg-[#17171E] text-xs font-bold tracking-[0.16em] text-[#F2F1F5] hover:border-[#B9A5E8] disabled:opacity-50 cursor-pointer"
              >
                {authBusy ? "WAITING FOR GOOGLE..." : "CONTINUE WITH GOOGLE"}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Top Member Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-4">
                <div>
                  <p className="text-sm font-semibold text-[#F2F1F5]">
                    {userProfile?.displayName || user.displayName || "VODGE TRINITY Member"}
                  </p>
                  <p className="text-xs text-[#C0C0C8]/75">
                    {user.email}
                    {user.emailVerified ? " · Verified" : " · Unverified email"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdmin();
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#B9A5E8] px-3.5 text-xs font-bold text-[#09090D] cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Open Admin</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C0C0C8]/25 px-3 text-xs text-[#C0C0C8] hover:text-[#F2F1F5] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>

              {/* Customer Account Sub-Tabs */}
              <div className="flex flex-wrap gap-1.5 rounded-lg bg-[#17171E] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAccountTab("orders")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 cursor-pointer ${
                    accountTab === "orders"
                      ? "bg-[#B9A5E8] text-[#09090D]"
                      : "text-[#C0C0C8] hover:text-[#F2F1F5]"
                  }`}
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Orders &amp; Tracking ({orders.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab("profile")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 cursor-pointer ${
                    accountTab === "profile"
                      ? "bg-[#B9A5E8] text-[#09090D]"
                      : "text-[#C0C0C8] hover:text-[#F2F1F5]"
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Profile &amp; Addresses</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab("wishlist")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 cursor-pointer ${
                    accountTab === "wishlist"
                      ? "bg-[#B9A5E8] text-[#09090D]"
                      : "text-[#C0C0C8] hover:text-[#F2F1F5]"
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" />
                  <span>Wishlist ({wishlistProducts.length})</span>
                </button>
              </div>

              {/* TAB 1: ORDERS & 6-STEP LIVE PROGRESS TRACKER */}
              {accountTab === "orders" && (
                <div className="space-y-4">
                  {orders.length === 0 ? (
                    <div className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-8 text-center text-xs text-[#C0C0C8]/75">
                      No orders placed under this account yet.
                    </div>
                  ) : (
                    orders.map((o) => {
                      const isCancelled = o.status.toLowerCase() === "cancelled";
                      const stepIdx = getStatusStepIndex(o.status);

                      return (
                        <div
                          key={o.id}
                          className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#C0C0C8]/10 pb-3">
                            <div>
                              <p className="font-mono-num text-sm font-bold text-[#B9A5E8]">
                                {o.orderNumber}
                              </p>
                              <p className="mt-0.5 text-xs text-[#C0C0C8]">
                                {o.deliveryAddress}, {o.town}, {o.county}
                              </p>
                              {o.trackingRef && (
                                <p className="font-mono-num mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#F2F1F5]">
                                  <Truck className="h-3.5 w-3.5 text-[#B9A5E8]" />
                                  <span>Tracking Ref: {o.trackingRef}</span>
                                </p>
                              )}
                            </div>
                            <div className="text-right">
                              <span className="font-mono-num text-sm font-bold text-[#F2F1F5]">
                                KSh {o.totalKsh.toLocaleString()}
                              </span>
                              <p className="mt-0.5 text-[11px] uppercase text-[#B9A5E8]">
                                {o.paymentMethod} · {o.paymentStatus.replace(/_/g, " ")}
                              </p>
                            </div>
                          </div>

                          {/* Order Status Tracker */}
                          {isCancelled ? (
                            <div className="rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 py-2 text-xs text-[#C0C0C8]">
                              Order Status: <strong className="text-[#F2F1F5]">Cancelled</strong>
                            </div>
                          ) : (
                            <div>
                              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                                {ORDER_STATUS_FLOW.map((stage, idx) => {
                                  const reached = idx <= stepIdx;
                                  return (
                                    <div key={stage} className="space-y-1">
                                      <div
                                        className={`h-1.5 rounded-full ${
                                          reached ? "bg-[#B9A5E8]" : "bg-[#09090D]"
                                        }`}
                                      />
                                      <p
                                        className={`text-[10px] leading-tight ${
                                          reached
                                            ? "font-semibold text-[#F2F1F5]"
                                            : "text-[#C0C0C8]/45"
                                        }`}
                                      >
                                        {stage}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="space-y-1 text-xs text-[#C0C0C8]/80">
                            {o.items.map((item, i) => (
                              <div
                                key={`${o.id}-${item.productId}-${i}`}
                                className="flex justify-between"
                              >
                                <span>
                                  {item.name} ({item.size} · {item.color}) × {item.quantity}
                                </span>
                                <span className="font-mono-num text-[#F2F1F5]">
                                  KSh {(item.priceKsh * item.quantity).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 2: PROFILE & SAVED DELIVERY ADDRESSES */}
              {accountTab === "profile" && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveProfile}
                    className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5 space-y-4"
                  >
                    <h3 className="font-display text-base font-bold text-[#F2F1F5]">
                      Personal Details
                    </h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="text-xs">
                        <span className="mb-1 block text-[#C0C0C8]">Full Name</span>
                        <input
                          type="text"
                          required
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                        />
                      </label>
                      <label className="text-xs">
                        <span className="mb-1 block text-[#C0C0C8]">Kenyan Phone / M-Pesa</span>
                        <input
                          type="tel"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          placeholder="0712 345 678"
                          className="h-10 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#09090D] px-3 text-sm text-[#F2F1F5]"
                        />
                      </label>
                    </div>
                    <button
                      type="submit"
                      className="h-10 rounded-lg bg-[#B9A5E8] px-5 text-xs font-bold tracking-wider text-[#09090D] cursor-pointer"
                    >
                      SAVE PROFILE
                    </button>
                  </form>

                  <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-bold text-[#F2F1F5]">
                        Saved Delivery Addresses
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowAddrForm((v) => !v)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#B9A5E8]/45 px-3 text-xs font-semibold text-[#B9A5E8] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Address</span>
                      </button>
                    </div>

                    {showAddrForm && (
                      <form
                        onSubmit={handleAddAddress}
                        className="rounded-lg border border-[#C0C0C8]/15 bg-[#09090D] p-4 space-y-3"
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <input
                            type="text"
                            required
                            value={addrLabel}
                            onChange={(e) => setAddrLabel(e.target.value)}
                            placeholder="Label (Home / Office)"
                            className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3 text-xs text-[#F2F1F5]"
                          />
                          <input
                            type="text"
                            required
                            value={addrName}
                            onChange={(e) => setAddrName(e.target.value)}
                            placeholder="Recipient Name"
                            className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3 text-xs text-[#F2F1F5]"
                          />
                          <input
                            type="tel"
                            required
                            value={addrPhone}
                            onChange={(e) => setAddrPhone(e.target.value)}
                            placeholder="Phone Number"
                            className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3 text-xs text-[#F2F1F5]"
                          />
                          <select
                            value={addrCounty}
                            onChange={(e) => setAddrCounty(e.target.value)}
                            className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3 text-xs text-[#F2F1F5]"
                          >
                            {KENYAN_COUNTIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            required
                            value={addrTown}
                            onChange={(e) => setAddrTown(e.target.value)}
                            placeholder="Town / Estate"
                            className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3 text-xs text-[#F2F1F5]"
                          />
                          <input
                            type="text"
                            required
                            value={addrStreet}
                            onChange={(e) => setAddrStreet(e.target.value)}
                            placeholder="Street / Building / Apartment"
                            className="h-10 rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3 text-xs text-[#F2F1F5]"
                          />
                        </div>
                        <button
                          type="submit"
                          className="h-9 rounded-lg bg-[#B9A5E8] px-4 text-xs font-bold text-[#09090D] cursor-pointer"
                        >
                          SAVE ADDRESS
                        </button>
                      </form>
                    )}

                    {(!userProfile?.addresses || userProfile.addresses.length === 0) ? (
                      <p className="text-xs text-[#C0C0C8]/70">
                        No saved addresses yet. Add one for faster checkout.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {userProfile.addresses.map((addr) => (
                          <div
                            key={addr.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#C0C0C8]/12 bg-[#09090D] p-3.5 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#F2F1F5]">
                                {addr.label}{" "}
                                {addr.isDefault && (
                                  <span className="ml-1.5 inline-flex items-center gap-1 text-[10px] text-[#B9A5E8]">
                                    <CheckCircle2 className="h-3 w-3" /> Default
                                  </span>
                                )}
                              </p>
                              <p className="mt-0.5 text-[#C0C0C8]/80">
                                {addr.fullName} · {addr.phone}
                              </p>
                              <p className="text-[#C0C0C8]/70">
                                {addr.deliveryAddress}, {addr.town}, {addr.county}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {!addr.isDefault && (
                                <button
                                  type="button"
                                  onClick={() => void handleSetDefaultAddress(addr.id)}
                                  className="rounded border border-[#C0C0C8]/25 px-2.5 py-1 text-[11px] text-[#C0C0C8] hover:text-[#F2F1F5] cursor-pointer"
                                >
                                  Set Default
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteAddress(addr.id)}
                                aria-label={`Delete address ${addr.label}`}
                                className="rounded border border-[#C0C0C8]/20 p-1.5 text-[#C0C0C8] hover:text-[#B9A5E8] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: WISHLIST */}
              {accountTab === "wishlist" && (
                <div>
                  {wishlistProducts.length === 0 ? (
                    <p className="rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-8 text-center text-xs text-[#C0C0C8]/75">
                      Your wishlist is empty.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {wishlistProducts.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#C0C0C8]/12 bg-[#17171E] p-3"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="h-14 w-12 rounded object-cover bg-[#09090D]"
                            />
                            <div>
                              <p className="text-xs font-semibold text-[#F2F1F5]">{p.name}</p>
                              <p className="font-mono-num text-xs text-[#B9A5E8]">
                                KSh {p.priceKsh.toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              toggleWishlist(p.id);
                              showToast(`Removed ${p.name} from wishlist`);
                            }}
                            className="rounded border border-[#C0C0C8]/20 px-2.5 py-1 text-[11px] text-[#C0C0C8] hover:text-[#F2F1F5] cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
