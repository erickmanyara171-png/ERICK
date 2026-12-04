import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  Smartphone,
  Truck,
  X,
} from "lucide-react";
import { KENYAN_COUNTIES, resolveDeliveryForCounty } from "../data/catalogSeed";
import type { OrderRecord, PaymentMethod } from "../types/store";
import { useStore } from "./StoreContext";

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
}

interface PaymentCapabilityStatus {
  mpesaConfigured: boolean;
  cardConfigured: boolean;
  emailConfigured?: boolean;
  missingCredentials: string[];
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ open, onClose }) => {
  const {
    cart,
    appliedPromo,
    siteSettings,
    deliveryRegions,
    user,
    userProfile,
    placeOrder,
    clearCart,
  } = useStore();

  const [fullName, setFullName] = useState(user?.displayName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(userProfile?.phone || "");
  const [county, setCounty] = useState("Nairobi");
  const [town, setTown] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mpesa");

  const [paymentStatusInfo, setPaymentStatusInfo] = useState<PaymentCapabilityStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);

  const [mpesaCheckoutRequestId, setMpesaCheckoutRequestId] = useState<string | null>(null);
  const [checkingMpesaStatus, setCheckingMpesaStatus] = useState(false);
  const [mpesaQueryMessage, setMpesaQueryMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setGatewayNotice(null);
    setEmailNotice(null);
    setCompletedOrder(null);
    setMpesaCheckoutRequestId(null);
    setMpesaQueryMessage(null);

    if (user?.displayName && !fullName) setFullName(user.displayName);
    if (user?.email && !email) setEmail(user.email);
    if (userProfile?.phone && !phone) setPhone(userProfile.phone);

    const defAddr = userProfile?.addresses?.find((a) => a.isDefault) || userProfile?.addresses?.[0];
    if (defAddr && !deliveryAddress) {
      setFullName(defAddr.fullName);
      setPhone(defAddr.phone);
      setCounty(defAddr.county);
      setTown(defAddr.town);
      setDeliveryAddress(defAddr.deliveryAddress);
    }

    fetch("/api/payments/status")
      .then((r) => r.json())
      .then((data: PaymentCapabilityStatus) => setPaymentStatusInfo(data))
      .catch(() => setPaymentStatusInfo(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const subtotalKsh = cart.reduce((acc, item) => acc + item.priceKsh * item.quantity, 0);
  const discountKsh = appliedPromo
    ? Math.round((subtotalKsh * appliedPromo.percentOff) / 100)
    : 0;
  const afterDiscount = Math.max(0, subtotalKsh - discountKsh);
  const shippingDetails =
    cart.length === 0
      ? { regionName: "", feeKsh: 0, estimateText: "", freeThresholdKsh: 10000 }
      : resolveDeliveryForCounty(county, afterDiscount, deliveryRegions);
  const shippingKsh = shippingDetails.feeKsh;
  const totalKsh = afterDiscount + shippingKsh;

  const applySavedAddress = (addrId: string) => {
    const found = userProfile?.addresses?.find((a) => a.id === addrId);
    if (!found) return;
    setFullName(found.fullName);
    setPhone(found.phone);
    setCounty(found.county);
    setTown(found.town);
    setDeliveryAddress(found.deliveryAddress);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setGatewayNotice(null);
    setEmailNotice(null);

    if (cart.length === 0) {
      setErrorMsg("Your shopping bag is empty.");
      return;
    }
    if (fullName.trim().length < 2 || !email.includes("@") || phone.trim().length < 9) {
      setErrorMsg("Please fill in your full name, valid email address, and Kenyan phone number.");
      return;
    }
    if (town.trim().length < 2 || deliveryAddress.trim().length < 4) {
      setErrorMsg("Please provide your town and complete delivery address.");
      return;
    }

    setSubmitting(true);
    try {
      const snapshotItems = cart.map((c) => ({
        name: c.name,
        size: c.size,
        quantity: c.quantity,
        priceKsh: c.priceKsh,
      }));

      const order = await placeOrder({
        fullName,
        email,
        phone,
        county,
        town,
        deliveryAddress,
        deliveryRegion: shippingDetails.regionName,
        deliveryEstimate: shippingDetails.estimateText,
        paymentMethod,
        subtotalKsh,
        discountKsh,
        shippingKsh,
        totalKsh,
      });

      if (paymentMethod === "mpesa") {
        const res = await fetch("/api/payments/mpesa/stkpush", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone,
            amountKsh: totalKsh,
            orderNumber: order.orderNumber,
          }),
        });
        const data = (await res.json()) as {
          checkoutRequestId?: string;
          customerMessage?: string;
          error?: string;
          missingCredentials?: string[];
        };
        if (!res.ok) {
          setGatewayNotice(
            `${data.error || "M-Pesa STK Push requires Daraja configuration."} Order ${order.orderNumber} has been saved as "Awaiting M-Pesa Payment" — no payment was charged or simulated.${
              data.missingCredentials?.length
                ? ` Missing server variables: ${data.missingCredentials.join(", ")}.`
                : ""
            }`
          );
        } else {
          if (data.checkoutRequestId) {
            setMpesaCheckoutRequestId(data.checkoutRequestId);
          }
          setGatewayNotice(
            data.customerMessage ||
              `STK Push sent to ${phone}. Complete PIN entry on your handset to confirm Order ${order.orderNumber}.`
          );
        }
      } else if (paymentMethod === "visa" || paymentMethod === "mastercard") {
        const res = await fetch("/api/payments/card/initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderNumber: order.orderNumber,
            amountKsh: totalKsh,
            brand: paymentMethod,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          missingCredentials?: string[];
        };
        if (!res.ok) {
          setGatewayNotice(
            `${data.error || "Card gateway requires merchant configuration."} Order ${order.orderNumber} is recorded as "Awaiting Card Gateway" — no charge was processed.`
          );
        }
      }

      // Attempt real confirmation email (honest feedback if RESEND_API_KEY not configured)
      try {
        const emailRes = await fetch("/api/notifications/order-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: email.trim(),
            fullName: fullName.trim(),
            orderNumber: order.orderNumber,
            totalKsh,
            paymentMethod,
            itemsSummary: snapshotItems,
          }),
        });
        const emailData = (await emailRes.json()) as { sent?: boolean; error?: string };
        if (emailRes.ok && emailData.sent) {
          setEmailNotice(`Order confirmation email dispatched to ${email.trim()}.`);
        } else {
          setEmailNotice(
            `Email confirmation skipped: ${emailData.error || "RESEND_API_KEY not set on server."}`
          );
        }
      } catch {
        setEmailNotice("Order saved; confirmation email service unavailable.");
      }

      setCompletedOrder(order);
      clearCart();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to submit order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckMpesaStatus = async () => {
    if (!mpesaCheckoutRequestId) return;
    setCheckingMpesaStatus(true);
    try {
      const res = await fetch("/api/payments/mpesa/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkoutRequestId: mpesaCheckoutRequestId }),
      });
      const data = (await res.json()) as {
        resultDesc?: string;
        paymentState?: string;
        error?: string;
      };
      if (!res.ok) {
        setMpesaQueryMessage(data.error || "Unable to verify STK status right now.");
      } else {
        setMpesaQueryMessage(
          `Daraja Status (${data.paymentState?.toUpperCase()}): ${data.resultDesc}`
        );
      }
    } catch {
      setMpesaQueryMessage("Network error checking M-Pesa confirmation status.");
    } finally {
      setCheckingMpesaStatus(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md"
    >
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[#C0C0C8]/15 bg-[#09090D] p-6 sm:p-8">
          <div className="mb-6 flex items-center justify-between border-b border-[#C0C0C8]/12 pb-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.2em] text-[#B9A5E8]">
                VODGE TRINITY® CHECKOUT
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F2F1F5]">
                {completedOrder ? "Order Recorded" : "Shipping & Payment"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#C0C0C8]/20 text-[#F2F1F5] hover:border-[#B9A5E8] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {completedOrder ? (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#B9A5E8]" />
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#F2F1F5]">
                      Order {completedOrder.orderNumber}
                    </h3>
                    <p className="mt-1 text-xs text-[#C0C0C8]">
                      Order Status:{" "}
                      <span className="font-semibold text-[#F2F1F5]">
                        {completedOrder.status}
                      </span>{" "}
                      <span aria-hidden="true">·</span> Payment State:{" "}
                      <span className="font-semibold text-[#B9A5E8] uppercase">
                        {completedOrder.paymentStatus.replace(/_/g, " ")}
                      </span>
                    </p>
                  </div>
                </div>

                {gatewayNotice && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#B9A5E8]/30 bg-[#09090D] p-4 text-xs leading-relaxed text-[#F2F1F5]/90">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B9A5E8]" />
                    <div className="space-y-2">
                      <p>{gatewayNotice}</p>
                      {mpesaCheckoutRequestId && (
                        <div className="pt-1">
                          <button
                            type="button"
                            disabled={checkingMpesaStatus}
                            onClick={() => void handleCheckMpesaStatus()}
                            className="inline-flex items-center gap-1.5 rounded bg-[#B9A5E8] px-3 py-1.5 text-[11px] font-bold text-[#09090D] cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>
                              {checkingMpesaStatus
                                ? "CHECKING DARAJA..."
                                : "CHECK M-PESA PAYMENT STATUS"}
                            </span>
                          </button>
                          {mpesaQueryMessage && (
                            <p className="mt-2 text-[11px] text-[#B9A5E8]">{mpesaQueryMessage}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {emailNotice && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#C0C0C8]/75">
                    <Mail className="h-3.5 w-3.5 text-[#B9A5E8]" />
                    <span>{emailNotice}</span>
                  </div>
                )}

                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#C0C0C8]/10 pt-4 text-xs text-[#C0C0C8] sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-[#F2F1F5]">Delivery Destination</p>
                    <p className="mt-1">{completedOrder.fullName}</p>
                    <p>{completedOrder.phone}</p>
                    <p>
                      {completedOrder.deliveryAddress}, {completedOrder.town},{" "}
                      {completedOrder.county}
                    </p>
                    {completedOrder.deliveryEstimate && (
                      <p className="mt-1 text-[#B9A5E8]">{completedOrder.deliveryEstimate}</p>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-[#F2F1F5]">Order Summary</p>
                    <p className="mt-1">
                      Items:{" "}
                      <span className="font-mono-num text-[#F2F1F5]">
                        {completedOrder.items.reduce((a, b) => a + b.quantity, 0)}
                      </span>
                    </p>
                    <p>
                      Total:{" "}
                      <span className="font-mono-num font-semibold text-[#F2F1F5]">
                        KSh {completedOrder.totalKsh.toLocaleString()}
                      </span>
                    </p>
                    <p>Method: {completedOrder.paymentMethod.toUpperCase()}</p>
                    {completedOrder.paymentMethod === "mpesa" && (
                      <p className="font-mono-num mt-1 text-[#B9A5E8]">
                        Store M-Pesa No: 0184781577
                      </p>
                    )}
                    <p className="mt-1 text-[#C0C0C8]/80">
                      Support: vodgetrinitystore@gmail.com
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="h-12 w-full rounded-lg bg-[#B9A5E8] text-xs font-bold tracking-[0.18em] text-[#09090D] hover:bg-[#c8b8ee] cursor-pointer"
              >
                RETURN TO STOREFRONT
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                {/* Saved Addresses Quick Selector */}
                {userProfile?.addresses && userProfile.addresses.length > 0 && (
                  <div className="rounded-xl border border-[#B9A5E8]/30 bg-[#17171E] p-3.5">
                    <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#B9A5E8]">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>SAVED DELIVERY ADDRESSES</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {userProfile.addresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => applySavedAddress(addr.id)}
                          className="rounded-lg border border-[#C0C0C8]/25 bg-[#09090D] px-3 py-1.5 text-xs text-[#F2F1F5] hover:border-[#B9A5E8] cursor-pointer"
                        >
                          {addr.label} · {addr.town}, {addr.county}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1.5 block font-semibold tracking-wider text-[#C0C0C8]">
                      FULL NAME
                    </span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Amani Kiptoo"
                      className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5] focus:border-[#B9A5E8] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1.5 block font-semibold tracking-wider text-[#C0C0C8]">
                      EMAIL ADDRESS
                    </span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="amani@example.com"
                      className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5] focus:border-[#B9A5E8] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1.5 block font-semibold tracking-wider text-[#C0C0C8]">
                      PHONE NUMBER (KENYA / M-PESA)
                    </span>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0712 345 678"
                      className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5] focus:border-[#B9A5E8] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1.5 block font-semibold tracking-wider text-[#C0C0C8]">
                      COUNTY
                    </span>
                    <select
                      value={county}
                      onChange={(e) => setCounty(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5] focus:border-[#B9A5E8] focus:outline-none"
                    >
                      {KENYAN_COUNTIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1.5 block font-semibold tracking-wider text-[#C0C0C8]">
                      TOWN / ESTATE
                    </span>
                    <input
                      type="text"
                      required
                      value={town}
                      onChange={(e) => setTown(e.target.value)}
                      placeholder="Kilimani"
                      className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5] focus:border-[#B9A5E8] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1.5 block font-semibold tracking-wider text-[#C0C0C8]">
                      DELIVERY ADDRESS / APARTMENT
                    </span>
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Argwings Kodhek Rd, Suite 4B"
                      className="h-11 w-full rounded-lg border border-[#C0C0C8]/20 bg-[#17171E] px-3.5 text-sm text-[#F2F1F5] focus:border-[#B9A5E8] focus:outline-none"
                    />
                  </label>
                </div>

                {/* Payment Method Options */}
                <div className="pt-3">
                  <p className="mb-2.5 text-xs font-semibold tracking-wider text-[#F2F1F5]">
                    PAYMENT METHOD
                  </p>
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("mpesa")}
                      className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                        paymentMethod === "mpesa"
                          ? "border-[#B9A5E8] bg-[#B9A5E8]/10"
                          : "border-[#C0C0C8]/15 bg-[#17171E] hover:border-[#C0C0C8]/35"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Smartphone className="h-5 w-5 text-[#B9A5E8]" />
                        <div>
                          <p className="text-sm font-semibold text-[#F2F1F5]">
                            M-Pesa (0184781577 · Safaricom Daraja)
                          </p>
                          <p className="text-xs text-[#C0C0C8]/75">
                            {paymentStatusInfo?.mpesaConfigured
                              ? "Live Daraja STK Push prompt will be sent to your phone."
                              : "Store M-Pesa No: 0184781577 (automated STK Push activates once Daraja keys are configured)."}
                          </p>
                        </div>
                      </div>
                    </button>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {(["visa", "mastercard"] as const).map((brand) => (
                        <button
                          key={brand}
                          type="button"
                          onClick={() => setPaymentMethod(brand)}
                          className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                            paymentMethod === brand
                              ? "border-[#B9A5E8] bg-[#B9A5E8]/10"
                              : "border-[#C0C0C8]/15 bg-[#17171E] hover:border-[#C0C0C8]/35"
                          }`}
                        >
                          <CreditCard className="h-5 w-5 text-[#B9A5E8]" />
                          <div>
                            <p className="text-sm font-semibold text-[#F2F1F5] uppercase">
                              {brand}
                            </p>
                            <p className="text-[11px] text-[#C0C0C8]/70">
                              {paymentStatusInfo?.cardConfigured
                                ? "Card gateway ready"
                                : "Requires CARD_GATEWAY_SECRET_KEY"}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>

                    {siteSettings.codEnabled && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("cod")}
                        className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                          paymentMethod === "cod"
                            ? "border-[#B9A5E8] bg-[#B9A5E8]/10"
                            : "border-[#C0C0C8]/15 bg-[#17171E] hover:border-[#C0C0C8]/35"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Truck className="h-5 w-5 text-[#B9A5E8]" />
                          <div>
                            <p className="text-sm font-semibold text-[#F2F1F5]">
                              Cash on Delivery (Verified Dispatch)
                            </p>
                            <p className="text-xs text-[#C0C0C8]/75">
                              Pay exact KSh total upon courier handoff.
                            </p>
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Order Summary Sidebar */}
              <div className="lg:col-span-5">
                <div className="rounded-xl border border-[#C0C0C8]/15 bg-[#17171E] p-6">
                  <h3 className="font-display text-lg font-bold text-[#F2F1F5]">
                    Order Summary
                  </h3>
                  <ul className="mt-4 max-h-56 divide-y divide-[#C0C0C8]/10 overflow-y-auto">
                    {cart.map((item) => (
                      <li
                        key={`${item.productId}-${item.size}-${item.color}`}
                        className="flex items-center justify-between py-2.5 text-xs"
                      >
                        <div className="pr-3">
                          <p className="font-medium text-[#F2F1F5]">
                            {item.name} × {item.quantity}
                          </p>
                          <p className="text-[#C0C0C8]/65">
                            {item.size} · {item.color}
                          </p>
                        </div>
                        <span className="font-mono-num shrink-0 text-[#F2F1F5]">
                          KSh {(item.priceKsh * item.quantity).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 space-y-2 border-t border-[#C0C0C8]/15 pt-4 text-xs text-[#C0C0C8]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-mono-num text-[#F2F1F5]">
                        KSh {subtotalKsh.toLocaleString()}
                      </span>
                    </div>
                    {discountKsh > 0 && (
                      <div className="flex justify-between text-[#B9A5E8]">
                        <span>Discount ({appliedPromo?.code})</span>
                        <span className="font-mono-num">
                          -KSh {discountKsh.toLocaleString()}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Delivery ({shippingDetails.regionName || county})</span>
                      <span className="font-mono-num text-[#F2F1F5]">
                        {shippingKsh === 0 ? "FREE" : `KSh ${shippingKsh}`}
                      </span>
                    </div>
                    {shippingDetails.estimateText && (
                      <p className="text-[11px] text-[#B9A5E8]">{shippingDetails.estimateText}</p>
                    )}
                    <div className="flex justify-between border-t border-[#C0C0C8]/15 pt-2.5 text-base font-bold text-[#F2F1F5]">
                      <span>Total</span>
                      <span className="font-mono-num">KSh {totalKsh.toLocaleString()}</span>
                    </div>
                  </div>

                  {errorMsg && (
                    <p role="alert" className="mt-4 text-xs font-medium text-[#B9A5E8]">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B9A5E8] text-xs font-bold tracking-[0.18em] text-[#09090D] transition-colors hover:bg-[#c8b8ee] disabled:opacity-50 cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>
                      {submitting
                        ? "PROCESSING ORDER..."
                        : paymentMethod === "mpesa"
                        ? "SUBMIT & REQUEST M-PESA PIN"
                        : paymentMethod === "visa" || paymentMethod === "mastercard"
                        ? `SUBMIT & PROCEED TO ${paymentMethod.toUpperCase()}`
                        : "CONFIRM COD ORDER"}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
