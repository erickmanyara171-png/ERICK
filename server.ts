import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { WebSocket, WebSocketServer } from "ws";

const PORT = 3000;
const isProd = process.env.NODE_ENV === "production";
const uploadsDir = path.resolve(process.cwd(), "uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

interface FirebaseAppletConfig {
  apiKey?: string;
}

let firebaseApiKey = "";
try {
  const cfgPath = path.resolve(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as FirebaseAppletConfig;
    firebaseApiKey = parsed.apiKey ?? "";
  }
} catch {
  firebaseApiKey = "";
}

const ADMIN_EMAILS = new Set(["moraadorcas13@gmail.com", "vodgetrinitystore@gmail.com"]);

interface VerifiedUserResult {
  ok: boolean;
  uid?: string;
  email?: string;
  emailVerified?: boolean;
  isAdmin?: boolean;
}

async function verifyBearerToken(authHeader: string | undefined): Promise<VerifiedUserResult> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { ok: false };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || !firebaseApiKey) {
    return { ok: false };
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return { ok: false };
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId) {
      return { ok: false };
    }
    const isAdmin = Boolean(user.emailVerified && user.email && ADMIN_EMAILS.has(user.email));
    return {
      ok: true,
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
      isAdmin,
    };
  } catch {
    return { ok: false };
  }
}

function getMissingMpesaCredentials(): string[] {
  const required = [
    "MPESA_CONSUMER_KEY",
    "MPESA_CONSUMER_SECRET",
    "MPESA_PASSKEY",
    "MPESA_SHORTCODE",
  ];
  return required.filter((k) => !process.env[k] || process.env[k]?.trim() === "");
}

function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("254") && digits.length === 12) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `254${digits.slice(1)}`;
  if ((digits.startsWith("7") || digits.startsWith("1")) && digits.length === 9) {
    return `254${digits}`;
  }
  return null;
}

function getDarajaTimestamp(now = new Date()): string {
  return (
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0") +
    String(now.getHours()).padStart(2, "0") +
    String(now.getMinutes()).padStart(2, "0") +
    String(now.getSeconds()).padStart(2, "0")
  );
}

async function fetchDarajaAccessToken(): Promise<{ ok: true; token: string; baseUrl: string } | { ok: false; error: string }> {
  const env = process.env.MPESA_ENV === "production" ? "api" : "sandbox";
  const baseUrl = `https://${env}.safaricom.co.ke`;
  const consumerKey = process.env.MPESA_CONSUMER_KEY!;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET!;
  const authToken = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");
  const tokenRes = await fetch(
    `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${authToken}` } }
  );
  if (!tokenRes.ok) {
    return { ok: false, error: "Unable to authenticate with Safaricom Daraja API. Verify credentials." };
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    return { ok: false, error: "Daraja OAuth token missing." };
  }
  return { ok: true, token: tokenJson.access_token, baseUrl };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "5mb" }));

  // Serve uploaded product & review photographs safely
  app.use("/uploads", express.static(uploadsDir));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/payments/status", (_req, res) => {
    const missingMpesa = getMissingMpesaCredentials();
    const cardConfigured = Boolean(process.env.CARD_GATEWAY_SECRET_KEY?.trim());
    const emailConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
    const missingCredentials = [
      ...missingMpesa,
      ...(cardConfigured ? [] : ["CARD_GATEWAY_SECRET_KEY"]),
    ];
    res.json({
      mpesaConfigured: missingMpesa.length === 0,
      cardConfigured,
      emailConfigured,
      missingCredentials,
    });
  });

  // Real Safaricom M-Pesa Daraja STK Push endpoint (never simulates payment)
  app.post("/api/payments/mpesa/stkpush", async (req, res) => {
    const { phone, amountKsh, orderNumber } = (req.body || {}) as {
      phone?: string;
      amountKsh?: number;
      orderNumber?: string;
    };

    const normalizedPhone = typeof phone === "string" ? normalizeKenyanPhone(phone) : null;
    if (!normalizedPhone) {
      res.status(400).json({ error: "Provide a valid Kenyan M-Pesa phone number (e.g. 0712345678 or 254712345678)." });
      return;
    }

    const amount = Math.round(Number(amountKsh));
    if (!Number.isFinite(amount) || amount < 1) {
      res.status(400).json({ error: "Invalid order total for M-Pesa STK Push." });
      return;
    }

    const missing = getMissingMpesaCredentials();
    if (missing.length > 0) {
      res.status(503).json({
        error: "Safaricom M-Pesa Daraja API credentials are not configured.",
        missingCredentials: missing,
        paymentState: "awaiting_mpesa",
      });
      return;
    }

    try {
      const darajaAuth = await fetchDarajaAccessToken();
      if (!darajaAuth.ok) {
        res.status(502).json({ error: darajaAuth.error, paymentState: "awaiting_mpesa" });
        return;
      }

      const shortcode = process.env.MPESA_SHORTCODE!;
      const passkey = process.env.MPESA_PASSKEY!;
      const callbackBase = process.env.APP_URL || "https://example.com";
      const timestamp = getDarajaTimestamp();
      const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");

      const stkRes = await fetch(`${darajaAuth.baseUrl}/mpesa/stkpush/v1/processrequest`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${darajaAuth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          BusinessShortCode: shortcode,
          Password: password,
          Timestamp: timestamp,
          TransactionType: "CustomerPayBillOnline",
          Amount: amount,
          PartyA: normalizedPhone,
          PartyB: shortcode,
          PhoneNumber: normalizedPhone,
          CallBackURL: `${callbackBase.replace(/\/$/, "")}/api/payments/mpesa/callback`,
          AccountReference: String(orderNumber || "VODGE-TRINITY").slice(0, 12),
          TransactionDesc: "VODGE TRINITY Order",
        }),
      });

      const stkJson = (await stkRes.json()) as {
        CheckoutRequestID?: string;
        CustomerMessage?: string;
        errorMessage?: string;
      };

      if (!stkRes.ok || !stkJson.CheckoutRequestID) {
        res.status(502).json({
          error: stkJson.errorMessage || "M-Pesa STK Push request rejected by Daraja.",
          paymentState: "awaiting_mpesa",
        });
        return;
      }

      res.json({
        checkoutRequestId: stkJson.CheckoutRequestID,
        customerMessage:
          stkJson.CustomerMessage || "STK Push prompt sent to your phone. Enter your M-Pesa PIN.",
        paymentState: "awaiting_mpesa",
      });
    } catch {
      res.status(502).json({
        error: "Network error reaching Safaricom M-Pesa Daraja gateway.",
        paymentState: "awaiting_mpesa",
      });
    }
  });

  // Real Safaricom Daraja STK Push status query endpoint
  app.post("/api/payments/mpesa/query", async (req, res) => {
    const { checkoutRequestId } = (req.body || {}) as { checkoutRequestId?: string };
    if (!checkoutRequestId || typeof checkoutRequestId !== "string" || checkoutRequestId.length > 100) {
      res.status(400).json({ error: "Valid CheckoutRequestID is required." });
      return;
    }

    const missing = getMissingMpesaCredentials();
    if (missing.length > 0) {
      res.status(503).json({
        error: "Safaricom M-Pesa Daraja API credentials are not configured.",
        missingCredentials: missing,
        paymentState: "awaiting_mpesa",
      });
      return;
    }

    try {
      const darajaAuth = await fetchDarajaAccessToken();
      if (!darajaAuth.ok) {
        res.status(502).json({ error: darajaAuth.error, paymentState: "awaiting_mpesa" });
        return;
      }

      const shortcode = process.env.MPESA_SHORTCODE!;
      const passkey = process.env.MPESA_PASSKEY!;
      const timestamp = getDarajaTimestamp();
      const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");

      const queryRes = await fetch(`${darajaAuth.baseUrl}/mpesa/stkpushquery/v1/query`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${darajaAuth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          BusinessShortCode: shortcode,
          Password: password,
          Timestamp: timestamp,
          CheckoutRequestID: checkoutRequestId,
        }),
      });

      const queryJson = (await queryRes.json()) as {
        ResultCode?: string | number;
        ResultDesc?: string;
        errorMessage?: string;
      };

      if (!queryRes.ok) {
        res.status(502).json({
          error: queryJson.errorMessage || "Unable to query STK Push status from Daraja.",
          paymentState: "awaiting_mpesa",
        });
        return;
      }

      const resultCode = String(queryJson.ResultCode ?? "");
      const paymentState =
        resultCode === "0"
          ? "paid"
          : resultCode === "1032" || resultCode === "1" || resultCode === "2001"
          ? "failed"
          : "awaiting_mpesa";

      res.json({
        resultCode,
        resultDesc: queryJson.ResultDesc || "Pending customer M-Pesa PIN confirmation.",
        paymentState,
      });
    } catch {
      res.status(502).json({
        error: "Network error querying Safaricom Daraja STK status.",
        paymentState: "awaiting_mpesa",
      });
    }
  });

  app.post("/api/payments/mpesa/callback", (req, res) => {
    const callbackData = req.body as Record<string, unknown>;
    if (!callbackData || typeof callbackData !== "object") {
      res.status(400).json({ ResultCode: 1, ResultDesc: "Invalid payload" });
      return;
    }
    res.json({ ResultCode: 0, ResultDesc: "Accepted" });
  });

  // Card gateway preparation endpoint (Visa & Mastercard — never simulates payment)
  app.post("/api/payments/card/initiate", (req, res) => {
    const { orderNumber, amountKsh, brand } = (req.body || {}) as {
      orderNumber?: string;
      amountKsh?: number;
      brand?: string;
    };
    const normalizedBrand = brand === "mastercard" ? "Mastercard" : "Visa";
    if (!orderNumber || !amountKsh || Number(amountKsh) <= 0) {
      res.status(400).json({ error: "Invalid order details for card checkout." });
      return;
    }
    if (!process.env.CARD_GATEWAY_SECRET_KEY?.trim()) {
      res.status(503).json({
        error: `${normalizedBrand} card payment gateway credentials are not configured.`,
        missingCredentials: ["CARD_GATEWAY_SECRET_KEY"],
        paymentState: "awaiting_card_gateway",
      });
      return;
    }
    res.status(501).json({
      error: `${normalizedBrand} card gateway webhook adapter requires merchant callback configuration.`,
      paymentState: "awaiting_card_gateway",
    });
  });

  // Real order confirmation email endpoint via Resend REST API (honest if unconfigured)
  app.post("/api/notifications/order-email", async (req, res) => {
    const { to, fullName, orderNumber, totalKsh, paymentMethod, itemsSummary } = (req.body || {}) as {
      to?: string;
      fullName?: string;
      orderNumber?: string;
      totalKsh?: number;
      paymentMethod?: string;
      itemsSummary?: Array<{ name?: string; size?: string; quantity?: number; priceKsh?: number }>;
    };

    if (!to || typeof to !== "string" || !to.includes("@") || !orderNumber) {
      res.status(400).json({ sent: false, error: "Valid recipient email and order number required." });
      return;
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (!resendKey) {
      res.status(503).json({
        sent: false,
        missingCredentials: ["RESEND_API_KEY"],
        error: "Email delivery provider (RESEND_API_KEY) is not configured.",
      });
      return;
    }

    const from = process.env.ORDER_FROM_EMAIL?.trim() || "VODGE TRINITY <orders@vodgetrinity.co.ke>";
    const itemRows = Array.isArray(itemsSummary)
      ? itemsSummary
          .slice(0, 20)
          .map(
            (item) =>
              `<li>${escapeHtml(String(item.name || "Item"))} (${escapeHtml(
                String(item.size || "-")
              )}) × ${Number(item.quantity || 1)} — KSh ${(
                Number(item.priceKsh || 0) * Number(item.quantity || 1)
              ).toLocaleString()}</li>`
          )
          .join("")
      : "";

    const html = `
      <div style="font-family:Arial,sans-serif;background:#09090D;color:#F2F1F5;padding:32px;max-width:560px;margin:0 auto;border:1px solid #2b2b36;">
        <p style="letter-spacing:0.25em;color:#B9A5E8;font-size:11px;margin:0 0 8px;">VODGE TRINITY® — BUILT DIFFERENT. WORN DIFFERENT.</p>
        <h2 style="margin:0 0 12px;color:#F2F1F5;">Order Received: ${escapeHtml(String(orderNumber))}</h2>
        <p style="color:#C0C0C8;font-size:14px;">Hi ${escapeHtml(String(fullName || "Customer"))}, we have logged your order via <strong>${escapeHtml(
      String(paymentMethod || "M-Pesa").toUpperCase()
    )}</strong>.</p>
        ${itemRows ? `<ul style="color:#C0C0C8;font-size:13px;padding-left:18px;">${itemRows}</ul>` : ""}
        <p style="font-size:15px;color:#F2F1F5;margin-top:16px;"><strong>Total: KSh ${Number(
          totalKsh || 0
        ).toLocaleString()}</strong></p>
        <p style="color:#9A9AA6;font-size:12px;margin-top:24px;">Store M-Pesa No: 0184781577 · Enquiries: vodgetrinitystore@gmail.com</p>
      </div>
    `;

    try {
      const emailResp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: `VODGE TRINITY® Order ${orderNumber}`,
          html,
        }),
      });
      if (!emailResp.ok) {
        const errBody = await emailResp.text();
        res.status(502).json({ sent: false, error: `Email gateway error: ${errBody.slice(0, 180)}` });
        return;
      }
      res.json({ sent: true });
    } catch {
      res.status(502).json({ sent: false, error: "Network error sending confirmation email." });
    }
  });

  // Authenticated photograph upload (Admin for catalog products; signed-in customer for verified review photos)
  app.post("/api/uploads", async (req, res) => {
    const authCheck = await verifyBearerToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(401).json({ error: "Sign in is required to upload photographs." });
      return;
    }

    const { dataUrl, scope } = (req.body || {}) as { dataUrl?: string; scope?: "product" | "review" };
    if (scope !== "review" && !authCheck.isAdmin) {
      res.status(403).json({ error: "Verified administrator sign-in is required to upload catalog photographs." });
      return;
    }

    if (typeof dataUrl !== "string") {
      res.status(400).json({ error: "Missing image payload." });
      return;
    }

    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: "Only PNG, JPEG, or WebP images are supported." });
      return;
    }

    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.byteLength > 3 * 1024 * 1024) {
      res.status(400).json({ error: "Image must be 3MB or smaller." });
      return;
    }

    const prefix = scope === "review" ? "vt-rev" : "vt";
    const filename = `${prefix}-${crypto.randomUUID()}.${ext}`;
    const resolvedPath = path.resolve(uploadsDir, filename);
    if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: "Invalid upload destination." });
      return;
    }

    fs.writeFileSync(resolvedPath, buffer);
    res.json({ url: `/uploads/${filename}` });
  });

  // Admin Automatic Luxury Streetwear Garment Mockup Generator (server-side Gemini API)
  app.post("/api/admin/generate-mockup", async (req, res) => {
    const authCheck = await verifyBearerToken(req.headers.authorization);
    if (!authCheck.ok || !authCheck.isAdmin) {
      res.status(403).json({ error: "Verified administrator sign-in is required to generate product mockups." });
      return;
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey || geminiKey === "MY_GEMINI_API_KEY") {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Add a billing-enabled Gemini API key in Settings > Secrets to generate automatic mockups.",
      });
      return;
    }

    const {
      name,
      category,
      collection,
      colors,
      description,
      stylePreset,
      customNotes,
    } = (req.body || {}) as {
      name?: string;
      category?: string;
      collection?: string;
      colors?: string;
      description?: string;
      stylePreset?: string;
      customNotes?: string;
    };

    const garmentName = String(name || "Heavyweight Luxury Streetwear Piece").trim().slice(0, 140);
    const garmentCategory = String(category || "Streetwear Apparel").trim().slice(0, 80);
    const garmentCollection = String(collection || "CHROME DIVISION").trim().slice(0, 80);
    const garmentColors = String(colors || "Midnight Black, Chrome Silver").trim().slice(0, 140);
    const garmentDesc = String(description || "Architectural heavyweight silhouette with subtle metallic hardware.").trim().slice(0, 320);

    const presetDirections: Record<string, string> = {
      editorial_studio:
        "High-fashion luxury e-commerce studio lookbook photograph on a dark obsidian #09090D backdrop, dramatic rim lighting with cool chrome silver specular highlights and faint lavender ambient edge glow.",
      ghost_mannequin:
        "Crisp invisible ghost-mannequin 3D front-facing luxury garment product mockup centered cleanly against a matte charcoal #17171E background, razor-sharp fabric weave, stitching, and metallic trim detail.",
      flat_lay:
        "Architectural top-down luxury streetwear flat-lay photograph on dark slate stone and brushed dark aluminum surface, sharp studio shadows, no clutter.",
      chrome_detail:
        "Moody editorial luxury fashion shot highlighting metallic hardware, heavyweight brushed fleece texture, structured drape, and futuristic Y2K streetwear tailoring in a dark studio.",
    };

    const visualDirection = presetDirections[stylePreset || "editorial_studio"] || presetDirections.editorial_studio;
    const extraNotes = customNotes ? ` Additional art direction: ${String(customNotes).trim().slice(0, 180)}.` : "";

    const prompt = [
      `Create a photorealistic luxury streetwear garment product mockup for international fashion house VODGE TRINITY.`,
      `Product: "${garmentName}" (${garmentCategory}) from the "${garmentCollection}" capsule.`,
      `Primary colour palette & materials: ${garmentColors}.`,
      `Design notes: ${garmentDesc}.`,
      visualDirection,
      `Composition: clean 3:4 portrait fashion product card framing with generous breathing room around the garment, no watermarks, no cluttered text overlays, authentic luxury textile realism.${extraNotes}`,
    ].join(" ");

    try {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-image",
        contents: { parts: [{ text: prompt }] },
        config: {
          imageConfig: { aspectRatio: "3:4" },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      let imageBase64: string | null = null;
      let mimeType = "image/png";

      for (const part of parts) {
        if (part.inlineData?.data) {
          imageBase64 = part.inlineData.data;
          mimeType = part.inlineData.mimeType || "image/png";
          break;
        }
      }

      if (!imageBase64) {
        res.status(502).json({
          error: "Gemini did not return an image asset for this prompt. Adjust the garment description and try again.",
        });
        return;
      }

      const ext = mimeType.includes("jpeg") || mimeType.includes("jpg") ? "jpg" : mimeType.includes("webp") ? "webp" : "png";
      const buffer = Buffer.from(imageBase64, "base64");
      const filename = `vt-mockup-${crypto.randomUUID()}.${ext}`;
      const resolvedPath = path.resolve(uploadsDir, filename);
      if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
        res.status(500).json({ error: "Invalid mockup save path." });
        return;
      }

      fs.writeFileSync(resolvedPath, buffer);
      res.json({ url: `/uploads/${filename}` });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate garment mockup.";
      const lower = msg.toLowerCase();
      if (lower.includes("403") || lower.includes("402") || lower.includes("billing") || lower.includes("quota")) {
        res.status(402).json({
          error: "Gemini image generation requires a billing-enabled API key or available quota. Update GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      res.status(502).json({ error: msg.slice(0, 220) });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 });

  interface WsClientMeta {
    isAdmin: boolean;
    uid?: string;
    isAlive: boolean;
  }

  const wsClients = new Map<WebSocket, WsClientMeta>();

  const safeSend = (socket: WebSocket, payload: unknown) => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(payload));
    }
  };

  const broadcastPresence = () => {
    let adminCount = 0;
    for (const meta of wsClients.values()) {
      if (meta.isAdmin) adminCount += 1;
    }
    const payload = {
      type: "presence:count",
      count: wsClients.size,
      adminCount,
    };
    for (const [sock, meta] of wsClients.entries()) {
      if (meta.isAdmin) safeSend(sock, payload);
    }
  };

  server.on("upgrade", (req, socket, head) => {
    const pathname = (req.url || "").split("?")[0];
    if (pathname !== "/ws") {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (ws) => {
    wsClients.set(ws, { isAdmin: false, isAlive: true });
    broadcastPresence();

    ws.on("pong", () => {
      const meta = wsClients.get(ws);
      if (meta) meta.isAlive = true;
    });

    ws.on("message", async (raw) => {
      const meta = wsClients.get(ws);
      if (!meta) return;

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = typeof msg.type === "string" ? msg.type : "";

      if (type === "ping") {
        safeSend(ws, { type: "pong", ts: Date.now() });
        return;
      }

      if (type === "auth:identify") {
        const token = typeof msg.token === "string" ? msg.token.trim() : "";
        if (!token) {
          meta.isAdmin = false;
          meta.uid = undefined;
          safeSend(ws, { type: "auth:ack", isAdmin: false });
          broadcastPresence();
          return;
        }
        const verified = await verifyBearerToken(`Bearer ${token}`);
        meta.isAdmin = Boolean(verified.ok && verified.isAdmin);
        meta.uid = verified.ok ? verified.uid : undefined;
        safeSend(ws, {
          type: "auth:ack",
          isAdmin: meta.isAdmin,
          uid: meta.uid,
        });
        broadcastPresence();
        return;
      }

      if (type === "order:created") {
        const order = msg.order as Record<string, unknown> | undefined;
        if (!order || typeof order.id !== "string" || typeof order.orderNumber !== "string") {
          return;
        }
        for (const [sock, clientMeta] of wsClients.entries()) {
          if (sock !== ws && clientMeta.isAdmin) {
            safeSend(sock, { type: "order:created", order });
          }
        }
        return;
      }

      if (type === "order:updated") {
        if (!meta.isAdmin) return;
        const orderId = typeof msg.orderId === "string" ? msg.orderId : "";
        if (!orderId) return;
        const ownerUid = typeof msg.ownerUid === "string" ? msg.ownerUid : undefined;
        const payload = {
          type: "order:updated",
          orderId,
          status: msg.status,
          paymentStatus: msg.paymentStatus,
          trackingRef: msg.trackingRef,
        };
        for (const [sock, clientMeta] of wsClients.entries()) {
          if (sock !== ws && (clientMeta.isAdmin || (ownerUid && clientMeta.uid === ownerUid))) {
            safeSend(sock, payload);
          }
        }
        return;
      }

      if (type === "catalog:sync") {
        if (!meta.isAdmin) return;
        const action = msg.action === "delete" ? "delete" : "upsert";
        const payload = {
          type: "catalog:sync",
          action,
          product: action === "upsert" ? msg.product : undefined,
          productId: typeof msg.productId === "string" ? msg.productId : undefined,
        };
        for (const [sock] of wsClients.entries()) {
          if (sock !== ws) {
            safeSend(sock, payload);
          }
        }
      }
    });

    ws.on("close", () => {
      wsClients.delete(ws);
      broadcastPresence();
    });

    ws.on("error", () => {
      wsClients.delete(ws);
      broadcastPresence();
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const [sock, meta] of wsClients.entries()) {
      if (!meta.isAlive) {
        wsClients.delete(sock);
        sock.terminate();
        continue;
      }
      meta.isAlive = false;
      sock.ping();
    }
  }, 30000);

  wss.on("close", () => {
    clearInterval(heartbeatInterval);
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`VODGE TRINITY storefront HTTP + WebSocket server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
