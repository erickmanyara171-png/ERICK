import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  ADMIN_EMAILS,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  testFirestoreConnection,
} from "../firebase";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_COLLECTIONS,
  DEFAULT_DELIVERY_REGIONS,
  DEFAULT_DISCOUNT_CODES,
  DEFAULT_PRODUCTS,
  DEFAULT_SITE_SETTINGS,
} from "../data/catalogSeed";
import type {
  CartItem,
  CategoryMeta,
  CollectionMeta,
  DeliveryRegion,
  DiscountCode,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductReview,
  SavedAddress,
  SiteSettings,
  UserProfileRecord,
} from "../types/store";

const CART_STORAGE_KEY = "vt_shopping_bag_v1";
const WISHLIST_STORAGE_KEY = "vt_wishlist_v1";
const RECENTLY_VIEWED_STORAGE_KEY = "vt_recently_viewed_v1";

interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  isAdmin: boolean;
  userProfile: UserProfileRecord | null;
  allUsers: UserProfileRecord[];
  products: Product[];
  categories: CategoryMeta[];
  collections: CollectionMeta[];
  deliveryRegions: DeliveryRegion[];
  siteSettings: SiteSettings;
  orders: OrderRecord[];
  reviews: ProductReview[];
  discountCodes: DiscountCode[];
  cart: CartItem[];
  wishlistIds: string[];
  recentlyViewedIds: string[];
  appliedPromo: DiscountCode | null;
  promoError: string | null;
  toastMessage: string | null;
  catalogSynced: boolean;
  wsConnected: boolean;
  liveClientCount: number;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateCustomerProfile: (payload: { displayName: string; phone: string }) => Promise<void>;
  saveCustomerAddresses: (addresses: SavedAddress[]) => Promise<void>;
  trackRecentlyViewed: (productId: string) => void;
  addToCart: (product: Product, size: string, color: string, quantity?: number) => void;
  updateCartQty: (productId: string, size: string, color: string, delta: number) => void;
  updateCartItemSize: (
    productId: string,
    oldSize: string,
    color: string,
    newSize: string
  ) => void;
  removeFromCart: (productId: string, size: string, color: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  applyPromoCode: (rawCode: string, subtotalKsh: number) => Promise<boolean>;
  clearPromoCode: () => void;
  placeOrder: (payload: {
    fullName: string;
    email: string;
    phone: string;
    county: string;
    town: string;
    deliveryAddress: string;
    deliveryRegion?: string;
    deliveryEstimate?: string;
    paymentMethod: PaymentMethod;
    subtotalKsh: number;
    discountKsh: number;
    shippingKsh: number;
    totalKsh: number;
  }) => Promise<OrderRecord>;
  submitReview: (payload: {
    productId: string;
    orderId: string;
    authorName: string;
    rating: number;
    title: string;
    comment: string;
    photoUrl?: string;
  }) => Promise<void>;
  subscribeNewsletter: (email: string) => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  quickUpdateProductPrice: (
    productId: string,
    priceKsh: number,
    compareAtKsh?: number
  ) => Promise<void>;
  generateProductMockup: (payload: {
    name: string;
    category: string;
    collection: string;
    colors: string;
    description: string;
    stylePreset: string;
    customNotes?: string;
  }) => Promise<string>;
  deleteProduct: (productId: string) => Promise<void>;
  saveCategory: (cat: CategoryMeta) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  saveCollection: (col: CollectionMeta) => Promise<void>;
  saveDeliveryRegion: (region: DeliveryRegion) => Promise<void>;
  deleteDeliveryRegion: (regionId: string) => Promise<void>;
  saveSiteSettings: (settings: SiteSettings) => Promise<void>;
  saveDiscountCode: (code: DiscountCode) => Promise<void>;
  deleteDiscountCode: (codeStr: string) => Promise<void>;
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    paymentStatus?: PaymentStatus,
    trackingRef?: string
  ) => Promise<void>;
  seedInitialStoreData: () => Promise<void>;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  if (code === "auth/operation-not-allowed") {
    return "Email/Password sign-in is not yet enabled in Firebase Console. Enable it under Authentication > Sign-in method, or use Continue with Google.";
  }
  if (code === "auth/email-already-in-use") {
    return "An account with this email already exists. Try signing in or resetting your password.";
  }
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Incorrect email or password.";
  }
  if (code === "auth/weak-password") {
    return "Password must be at least 6 characters long.";
  }
  if (code === "auth/invalid-email") {
    return "Enter a valid email address.";
  }
  return err instanceof Error ? err.message : "Authentication failed.";
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [allUsers, setAllUsers] = useState<UserProfileRecord[]>([]);
  const authInFlightRef = useRef(false);

  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [categories, setCategories] = useState<CategoryMeta[]>(DEFAULT_CATEGORIES);
  const [collections, setCollections] = useState<CollectionMeta[]>(DEFAULT_COLLECTIONS);
  const [deliveryRegions, setDeliveryRegions] = useState<DeliveryRegion[]>(
    DEFAULT_DELIVERY_REGIONS
  );
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [discountCodes, setDiscountCodes] = useState<DiscountCode[]>(DEFAULT_DISCOUNT_CODES);
  const [catalogSynced, setCatalogSynced] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => loadStorage<CartItem[]>(CART_STORAGE_KEY, []));
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    loadStorage<string[]>(WISHLIST_STORAGE_KEY, [])
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    loadStorage<string[]>(RECENTLY_VIEWED_STORAGE_KEY, [])
  );
  const [appliedPromo, setAppliedPromo] = useState<DiscountCode | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [liveClientCount, setLiveClientCount] = useState(1);

  const wsRef = useRef<WebSocket | null>(null);
  const userRef = useRef<User | null>(null);
  const isAdminRef = useRef(false);
  const ordersRef = useRef<OrderRecord[]>([]);
  const productsRef = useRef<Product[]>(DEFAULT_PRODUCTS);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified) return false;
    return Boolean(user.email && ADMIN_EMAILS.includes(user.email)) || isAdminDoc;
  }, [user, isAdminDoc]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  const wsSend = useCallback((payload: unknown) => {
    const sock = wsRef.current;
    if (sock && sock.readyState === WebSocket.OPEN) {
      sock.send(JSON.stringify(payload));
    }
  }, []);

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Persistent real-time WebSocket connection (/ws) with automatic backoff reconnect
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: number | null = null;
    let retryMs = 1500;

    const connect = () => {
      if (closedByUnmount) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        retryMs = 1500;
        setWsConnected(true);
        const currentUser = userRef.current;
        if (currentUser) {
          void currentUser
            .getIdToken()
            .then((token) => {
              if (socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({ type: "auth:identify", token }));
              }
            })
            .catch(() => {});
        }
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          const type = typeof msg.type === "string" ? msg.type : "";

          if (type === "presence:count") {
            const count = Number(msg.count || 1);
            if (Number.isFinite(count) && count >= 1) {
              setLiveClientCount(count);
            }
            return;
          }

          if (type === "order:created" && isAdminRef.current) {
            const incoming = msg.order as OrderRecord | undefined;
            if (!incoming || !incoming.id || !incoming.orderNumber) return;
            setOrders((prev) => {
              if (prev.some((o) => o.id === incoming.id)) return prev;
              return [incoming, ...prev];
            });
            showToast(
              `New Pending Order ${incoming.orderNumber} — KSh ${Number(
                incoming.totalKsh || 0
              ).toLocaleString()}`
            );
            return;
          }

          if (type === "order:updated") {
            const orderId = typeof msg.orderId === "string" ? msg.orderId : "";
            if (!orderId) return;
            setOrders((prev) =>
              prev.map((o) =>
                o.id === orderId
                  ? {
                      ...o,
                      status: (msg.status as OrderStatus) || o.status,
                      paymentStatus: (msg.paymentStatus as PaymentStatus) || o.paymentStatus,
                      trackingRef:
                        typeof msg.trackingRef === "string" ? msg.trackingRef : o.trackingRef,
                    }
                  : o
              )
            );
            return;
          }

          if (type === "catalog:sync") {
            if (msg.action === "delete" && typeof msg.productId === "string") {
              setProducts((prev) => prev.filter((p) => p.id !== msg.productId));
            } else if (msg.action === "upsert" && msg.product && typeof msg.product === "object") {
              const incomingProd = msg.product as Product;
              if (!incomingProd.id) return;
              setProducts((prev) => {
                const exists = prev.some((p) => p.id === incomingProd.id);
                if (exists) {
                  return prev.map((p) => (p.id === incomingProd.id ? incomingProd : p));
                }
                return [incomingProd, ...prev];
              });
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
        if (wsRef.current === socket) wsRef.current = null;
        if (!closedByUnmount) {
          const delay = retryMs;
          retryMs = Math.min(15000, Math.round(retryMs * 1.6));
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };

      socket.onerror = () => {
        // onclose handles backoff reconnect
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [showToast]);

  // Re-identify socket whenever authenticated Firebase user changes
  useEffect(() => {
    const sock = wsRef.current;
    if (!sock || sock.readyState !== WebSocket.OPEN) return;
    if (!user) {
      sock.send(JSON.stringify({ type: "auth:identify", token: "" }));
      return;
    }
    void user
      .getIdToken()
      .then((token) => {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(JSON.stringify({ type: "auth:identify", token }));
        }
      })
      .catch(() => {});
  }, [user, isAdmin]);

  // Auth listener + admin doc check + user profile/bag/recentlyViewed sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        if (nextUser.emailVerified) {
          try {
            const adminSnap = await getDoc(doc(db, "admins", nextUser.uid));
            setIsAdminDoc(adminSnap.exists());
          } catch {
            setIsAdminDoc(false);
          }
        } else {
          setIsAdminDoc(false);
        }

        try {
          const userSnap = await getDoc(doc(db, "users", nextUser.uid));
          if (userSnap.exists()) {
            const data = userSnap.data() as UserProfileRecord;
            setUserProfile(data);
            if (Array.isArray(data.wishlistIds) && data.wishlistIds.length > 0) {
              setWishlistIds((prev) => Array.from(new Set([...prev, ...data.wishlistIds])));
            }
            if (Array.isArray(data.cartItems) && data.cartItems.length > 0 && cart.length === 0) {
              setCart(data.cartItems);
            }
            if (Array.isArray(data.recentlyViewedIds) && data.recentlyViewedIds.length > 0) {
              setRecentlyViewedIds((prev) =>
                Array.from(new Set([...prev, ...data.recentlyViewedIds!])).slice(0, 12)
              );
            }
          } else {
            setUserProfile({
              uid: nextUser.uid,
              email: nextUser.email || "",
              displayName: nextUser.displayName || "",
              phone: "",
              addresses: [],
              wishlistIds,
              cartItems: cart,
              recentlyViewedIds,
            });
          }
        } catch {
          setUserProfile(null);
        }
      } else {
        setIsAdminDoc(false);
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist cart, wishlist & recently viewed locally + Firestore when signed in
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
      localStorage.setItem(RECENTLY_VIEWED_STORAGE_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // ignore storage quota errors
    }

    if (user) {
      const userRef = doc(db, "users", user.uid);
      const payload: Record<string, unknown> = {
        uid: user.uid,
        wishlistIds: wishlistIds.slice(0, 50),
        cartItems: cart.slice(0, 30),
        recentlyViewedIds: recentlyViewedIds.slice(0, 20),
        updatedAt: serverTimestamp(),
      };
      if (user.email) payload.email = user.email;
      if (user.displayName) payload.displayName = user.displayName;
      void setDoc(userRef, payload, { merge: true }).catch(() => {
        // non-blocking background persistence
      });
    }
  }, [cart, wishlistIds, recentlyViewedIds, user]);

  // Public catalog, category, collection, delivery region, review & site settings listeners
  useEffect(() => {
    const unsubProducts = onSnapshot(
      collection(db, "products"),
      (snap) => {
        if (!snap.empty) {
          setProducts(snap.docs.map((d) => d.data() as Product));
          setCatalogSynced(true);
        }
      },
      (err) => console.warn("Products snapshot fallback:", err.message)
    );

    const unsubCategories = onSnapshot(
      query(collection(db, "categories"), orderBy("orderIndex", "asc")),
      (snap) => {
        if (!snap.empty) {
          setCategories(snap.docs.map((d) => d.data() as CategoryMeta));
        }
      },
      (err) => console.warn("Categories snapshot fallback:", err.message)
    );

    const unsubCollections = onSnapshot(
      query(collection(db, "collections"), orderBy("orderIndex", "asc")),
      (snap) => {
        if (!snap.empty) {
          setCollections(snap.docs.map((d) => d.data() as CollectionMeta));
        }
      },
      (err) => console.warn("Collections snapshot fallback:", err.message)
    );

    const unsubRegions = onSnapshot(
      collection(db, "deliveryRegions"),
      (snap) => {
        if (!snap.empty) {
          setDeliveryRegions(snap.docs.map((d) => d.data() as DeliveryRegion));
        }
      },
      (err) => console.warn("Delivery regions fallback:", err.message)
    );

    const unsubReviews = onSnapshot(
      query(collection(db, "reviews"), orderBy("createdAt", "desc")),
      (snap) => {
        setReviews(snap.docs.map((d) => d.data() as ProductReview));
      },
      (err) => console.warn("Reviews listener fallback:", err.message)
    );

    const unsubSettings = onSnapshot(
      doc(db, "siteSettings", "homepage"),
      (snap) => {
        if (snap.exists()) {
          setSiteSettings(snap.data() as SiteSettings);
        }
      },
      (err) => console.warn("Settings snapshot fallback:", err.message)
    );

    return () => {
      unsubProducts();
      unsubCategories();
      unsubCollections();
      unsubRegions();
      unsubReviews();
      unsubSettings();
    };
  }, []);

  // Orders, Discount Codes & Customers listeners (Admin sees all; signed-in customer sees own orders)
  useEffect(() => {
    if (!authReady || !user) {
      setOrders([]);
      setAllUsers([]);
      return;
    }

    const ordersQuery = isAdmin
      ? query(collection(db, "orders"), orderBy("createdAt", "desc"))
      : query(
          collection(db, "orders"),
          where("userId", "==", user.uid),
          orderBy("createdAt", "desc")
        );

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        setOrders(snap.docs.map((d) => d.data() as OrderRecord));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, "orders");
      }
    );

    let unsubCodes = () => {};
    let unsubUsers = () => {};
    if (isAdmin) {
      unsubCodes = onSnapshot(
        collection(db, "discountCodes"),
        (snap) => {
          if (!snap.empty) {
            setDiscountCodes(snap.docs.map((d) => d.data() as DiscountCode));
          }
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, "discountCodes");
        }
      );

      unsubUsers = onSnapshot(
        collection(db, "users"),
        (snap) => {
          setAllUsers(snap.docs.map((d) => d.data() as UserProfileRecord));
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, "users");
        }
      );
    }

    return () => {
      unsubOrders();
      unsubCodes();
      unsubUsers();
    };
  }, [authReady, user, isAdmin]);

  // Enrich catalog products with real review aggregates & real order sales counts
  const enrichedProducts = useMemo(() => {
    const reviewsByProd = new Map<string, { sum: number; count: number }>();
    for (const r of reviews) {
      const curr = reviewsByProd.get(r.productId) || { sum: 0, count: 0 };
      curr.sum += r.rating;
      curr.count += 1;
      reviewsByProd.set(r.productId, curr);
    }
    const salesByProd = new Map<string, number>();
    for (const o of orders) {
      if (o.status === "Cancelled") continue;
      for (const item of o.items) {
        salesByProd.set(
          item.productId,
          (salesByProd.get(item.productId) || 0) + item.quantity
        );
      }
    }
    return products.map((p) => {
      const agg = reviewsByProd.get(p.id);
      const count = agg ? agg.count : p.reviewCount || 0;
      const avg = agg && agg.count > 0 ? Number((agg.sum / agg.count).toFixed(1)) : p.ratingAvg || 0;
      const realSales = salesByProd.get(p.id) || p.salesCount || 0;
      return {
        ...p,
        ratingAvg: avg,
        reviewCount: count,
        salesCount: realSales,
      };
    });
  }, [products, reviews, orders]);

  const signInWithGoogle = useCallback(async () => {
    if (authInFlightRef.current) return;
    authInFlightRef.current = true;
    setAuthBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, provider);
      showToast("Signed in to VODGE TRINITY®");
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "auth/cancelled-popup-request" || code === "auth/popup-closed-by-user") {
        showToast("Google sign-in window was closed before completing.");
        return;
      }
      if (code === "auth/popup-blocked") {
        showToast("Pop-up blocked by browser. Allow pop-ups for this site and try again.");
        return;
      }
      showToast(err instanceof Error ? err.message : "Unable to sign in right now.");
    } finally {
      authInFlightRef.current = false;
      setAuthBusy(false);
    }
  }, [showToast]);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      if (authInFlightRef.current) return { ok: false, error: "Sign-in already in progress." };
      authInFlightRef.current = true;
      setAuthBusy(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        await sendEmailVerification(cred.user).catch(() => {});
        await setDoc(
          doc(db, "users", cred.user.uid),
          {
            uid: cred.user.uid,
            email: email.trim().toLowerCase(),
            displayName: name.trim(),
            wishlistIds: wishlistIds.slice(0, 50),
            cartItems: cart.slice(0, 30),
            recentlyViewedIds: recentlyViewedIds.slice(0, 20),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        showToast("Account created! Verification email sent.");
        return { ok: true };
      } catch (err) {
        return { ok: false, error: mapFirebaseAuthError(err) };
      } finally {
        authInFlightRef.current = false;
        setAuthBusy(false);
      }
    },
    [cart, recentlyViewedIds, showToast, wishlistIds]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      if (authInFlightRef.current) return { ok: false, error: "Sign-in already in progress." };
      authInFlightRef.current = true;
      setAuthBusy(true);
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        showToast("Welcome back to VODGE TRINITY®");
        return { ok: true };
      } catch (err) {
        return { ok: false, error: mapFirebaseAuthError(err) };
      } finally {
        authInFlightRef.current = false;
        setAuthBusy(false);
      }
    },
    [showToast]
  );

  const resetPassword = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err) };
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast("Signed out");
  }, [showToast]);

  const updateCustomerProfile = useCallback(
    async (payload: { displayName: string; phone: string }) => {
      if (!user) return;
      try {
        if (payload.displayName.trim() && payload.displayName.trim() !== user.displayName) {
          await updateProfile(user, { displayName: payload.displayName.trim() }).catch(() => {});
        }
        await setDoc(
          doc(db, "users", user.uid),
          {
            uid: user.uid,
            email: user.email || "",
            displayName: payload.displayName.trim().slice(0, 120),
            phone: payload.phone.trim().slice(0, 24),
            wishlistIds: wishlistIds.slice(0, 50),
            cartItems: cart.slice(0, 30),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setUserProfile((prev) => ({
          ...(prev || { uid: user.uid, wishlistIds, cartItems: cart }),
          displayName: payload.displayName.trim(),
          phone: payload.phone.trim(),
        }));
        showToast("Profile updated");
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    },
    [cart, showToast, user, wishlistIds]
  );

  const saveCustomerAddresses = useCallback(
    async (addresses: SavedAddress[]) => {
      if (!user) return;
      const trimmed = addresses.slice(0, 10);
      try {
        await setDoc(
          doc(db, "users", user.uid),
          {
            uid: user.uid,
            addresses: trimmed,
            wishlistIds: wishlistIds.slice(0, 50),
            cartItems: cart.slice(0, 30),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setUserProfile((prev) => ({
          ...(prev || { uid: user.uid, wishlistIds, cartItems: cart }),
          addresses: trimmed,
        }));
        showToast("Saved delivery addresses updated");
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    },
    [cart, showToast, user, wishlistIds]
  );

  const trackRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 12);
      return next;
    });
  }, []);

  const addToCart = useCallback(
    (product: Product, size: string, color: string, quantity = 1) => {
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === product.id && i.size === size && i.color === color
        );
        if (idx > -1) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: Math.min(20, updated[idx].quantity + quantity),
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            priceKsh: product.priceKsh,
            image: product.images[0],
            size,
            color,
            quantity,
          },
        ];
      });
      showToast(`Added ${product.name} (${size}) to bag`);
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, size: string, color: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((i) =>
            i.productId === productId && i.size === size && i.color === color
              ? { ...i, quantity: i.quantity + delta }
              : i
          )
          .filter((i) => i.quantity > 0)
      );
    },
    []
  );

  const updateCartItemSize = useCallback(
    (productId: string, oldSize: string, color: string, newSize: string) => {
      if (oldSize === newSize) return;
      setCart((prev) => {
        const moving = prev.find(
          (i) => i.productId === productId && i.size === oldSize && i.color === color
        );
        if (!moving) return prev;
        const existingTarget = prev.find(
          (i) => i.productId === productId && i.size === newSize && i.color === color
        );
        if (existingTarget) {
          return prev
            .filter(
              (i) => !(i.productId === productId && i.size === oldSize && i.color === color)
            )
            .map((i) =>
              i.productId === productId && i.size === newSize && i.color === color
                ? { ...i, quantity: Math.min(20, i.quantity + moving.quantity) }
                : i
            );
        }
        return prev.map((i) =>
          i.productId === productId && i.size === oldSize && i.color === color
            ? { ...i, size: newSize }
            : i
        );
      });
      showToast(`Updated size to ${newSize}`);
    },
    [showToast]
  );

  const removeFromCart = useCallback((productId: string, size: string, color: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.size === size && i.color === color))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedPromo(null);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        showToast(exists ? "Removed from wishlist" : "Saved to wishlist");
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    },
    [showToast]
  );

  const applyPromoCode = useCallback(async (rawCode: string, subtotalKsh: number) => {
    const clean = rawCode.trim().toUpperCase();
    setPromoError(null);
    if (!clean) {
      setPromoError("Enter a promo code.");
      return false;
    }

    try {
      const snap = await getDoc(doc(db, "discountCodes", clean));
      let found: DiscountCode | null = snap.exists() ? (snap.data() as DiscountCode) : null;
      if (!found) {
        found = DEFAULT_DISCOUNT_CODES.find((d) => d.code === clean) ?? null;
      }

      if (!found || !found.active) {
        setPromoError("Promo code is invalid or inactive.");
        return false;
      }
      if (subtotalKsh < found.minOrderKsh) {
        setPromoError(
          `Minimum order of KSh ${found.minOrderKsh.toLocaleString()} required for ${found.code}.`
        );
        return false;
      }
      setAppliedPromo(found);
      return true;
    } catch {
      const fallback = DEFAULT_DISCOUNT_CODES.find((d) => d.code === clean);
      if (fallback && fallback.active && subtotalKsh >= fallback.minOrderKsh) {
        setAppliedPromo(fallback);
        return true;
      }
      setPromoError("Unable to verify promo code right now.");
      return false;
    }
  }, []);

  const clearPromoCode = useCallback(() => {
    setAppliedPromo(null);
    setPromoError(null);
  }, []);

  const placeOrder = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      phone: string;
      county: string;
      town: string;
      deliveryAddress: string;
      deliveryRegion?: string;
      deliveryEstimate?: string;
      paymentMethod: PaymentMethod;
      subtotalKsh: number;
      discountKsh: number;
      shippingKsh: number;
      totalKsh: number;
    }) => {
      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const orderNumber = `VT-${Math.floor(100000 + Math.random() * 900000)}`;
      const paymentStatus: PaymentStatus =
        payload.paymentMethod === "cod"
          ? "cod_pending"
          : payload.paymentMethod === "mpesa"
          ? "awaiting_mpesa"
          : "awaiting_card_gateway";

      const orderDoc: Record<string, unknown> = {
        id: orderId,
        orderNumber,
        userId: user ? user.uid : "guest",
        fullName: payload.fullName.trim().slice(0, 120),
        email: payload.email.trim().slice(0, 160),
        phone: payload.phone.trim().slice(0, 24),
        county: payload.county.trim().slice(0, 80),
        town: payload.town.trim().slice(0, 80),
        deliveryAddress: payload.deliveryAddress.trim().slice(0, 300),
        paymentMethod: payload.paymentMethod,
        paymentStatus,
        status: "Order placed" satisfies OrderStatus,
        items: cart.slice(0, 25),
        subtotalKsh: payload.subtotalKsh,
        discountKsh: payload.discountKsh,
        shippingKsh: payload.shippingKsh,
        totalKsh: payload.totalKsh,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (payload.deliveryRegion) {
        orderDoc.deliveryRegion = payload.deliveryRegion.slice(0, 100);
      }
      if (payload.deliveryEstimate) {
        orderDoc.deliveryEstimate = payload.deliveryEstimate.slice(0, 120);
      }
      if (appliedPromo?.code) {
        orderDoc.promoCode = appliedPromo.code.slice(0, 32);
      }

      try {
        await setDoc(doc(db, "orders", orderId), orderDoc);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }

      const createdRecord: OrderRecord = {
        ...(orderDoc as unknown as OrderRecord),
        id: orderId,
        orderNumber,
        createdAt: new Date().toISOString(),
      };

      wsSend({ type: "order:created", order: createdRecord });

      return createdRecord;
    },
    [appliedPromo?.code, cart, user, wsSend]
  );

  const submitReview = useCallback(
    async (payload: {
      productId: string;
      orderId: string;
      authorName: string;
      rating: number;
      title: string;
      comment: string;
      photoUrl?: string;
    }) => {
      if (!user) {
        throw new Error("Sign in to submit a verified customer review.");
      }
      const reviewId = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const reviewDoc: Record<string, unknown> = {
        id: reviewId,
        productId: payload.productId,
        orderId: payload.orderId,
        userId: user.uid,
        authorName: payload.authorName.trim().slice(0, 80),
        rating: Math.min(5, Math.max(1, Math.round(payload.rating))),
        title: payload.title.trim().slice(0, 120),
        comment: payload.comment.trim().slice(0, 1000),
        verifiedPurchase: true,
        createdAt: serverTimestamp(),
      };
      if (payload.photoUrl) {
        reviewDoc.photoUrl = payload.photoUrl.slice(0, 500);
      }
      try {
        await setDoc(doc(db, "reviews", reviewId), reviewDoc);
        showToast("Thank you — verified review published");
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
      }
    },
    [showToast, user]
  );

  const subscribeNewsletter = useCallback(async (email: string) => {
    const clean = email.trim().toLowerCase();
    const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, "newsletter", id), {
        email: clean,
        subscribedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `newsletter/${id}`);
    }
  }, []);

  const saveProduct = useCallback(
    async (product: Product) => {
      try {
        const cleanDoc: Record<string, unknown> = {
          id: product.id,
          name: product.name.trim().slice(0, 140),
          slug: product.slug.trim().slice(0, 160),
          category: product.category.trim().slice(0, 80),
          collection: product.collection,
          priceKsh: product.priceKsh,
          description: product.description.trim().slice(0, 2000),
          images: product.images.slice(0, 5),
          colors: product.colors.slice(0, 8),
          sizes: product.sizes.slice(0, 8),
          stock: product.stock,
          featured: product.featured,
          updatedAt: serverTimestamp(),
        };
        if (product.compareAtKsh !== undefined && product.compareAtKsh > 0) {
          cleanDoc.compareAtKsh = product.compareAtKsh;
        }
        if (product.label) {
          cleanDoc.label = product.label.trim().slice(0, 40);
        }
        await setDoc(doc(db, "products", product.id), cleanDoc);
        setProducts((prev) => {
          const exists = prev.some((p) => p.id === product.id);
          return exists ? prev.map((p) => (p.id === product.id ? product : p)) : [product, ...prev];
        });
        wsSend({ type: "catalog:sync", action: "upsert", product });
        showToast(`Saved ${product.name}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${product.id}`);
      }
    },
    [showToast, wsSend]
  );

  const quickUpdateProductPrice = useCallback(
    async (productId: string, priceKsh: number, compareAtKsh?: number) => {
      const target = productsRef.current.find((p) => p.id === productId);
      if (!target) return;
      const safePrice = Math.max(100, Math.round(priceKsh));
      const safeCompareAt =
        compareAtKsh && compareAtKsh > safePrice ? Math.round(compareAtKsh) : undefined;
      const updatedProduct: Product = {
        ...target,
        priceKsh: safePrice,
        compareAtKsh: safeCompareAt,
      };
      const cleanDoc: Record<string, unknown> = {
        id: updatedProduct.id,
        name: updatedProduct.name.trim().slice(0, 140),
        slug: updatedProduct.slug.trim().slice(0, 160),
        category: updatedProduct.category.trim().slice(0, 80),
        collection: updatedProduct.collection,
        priceKsh: updatedProduct.priceKsh,
        description: updatedProduct.description.trim().slice(0, 2000),
        images: updatedProduct.images.slice(0, 5),
        colors: updatedProduct.colors.slice(0, 8),
        sizes: updatedProduct.sizes.slice(0, 8),
        stock: updatedProduct.stock,
        featured: updatedProduct.featured,
        updatedAt: serverTimestamp(),
      };
      if (updatedProduct.compareAtKsh !== undefined) {
        cleanDoc.compareAtKsh = updatedProduct.compareAtKsh;
      }
      if (updatedProduct.label) {
        cleanDoc.label = updatedProduct.label.trim().slice(0, 40);
      }
      try {
        await setDoc(doc(db, "products", productId), cleanDoc);
        setProducts((prev) => prev.map((p) => (p.id === productId ? updatedProduct : p)));
        wsSend({ type: "catalog:sync", action: "upsert", product: updatedProduct });
        showToast(`Price updated: ${updatedProduct.name} → KSh ${safePrice.toLocaleString()}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
      }
    },
    [showToast, wsSend]
  );

  const generateProductMockup = useCallback(
    async (payload: {
      name: string;
      category: string;
      collection: string;
      colors: string;
      description: string;
      stylePreset: string;
      customNotes?: string;
    }): Promise<string> => {
      if (!user) {
        throw new Error("Sign in as store administrator to generate automatic mockups.");
      }
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/generate-mockup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Unable to generate garment mockup.");
      }
      return data.url;
    },
    [user]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      try {
        await deleteDoc(doc(db, "products", productId));
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        wsSend({ type: "catalog:sync", action: "delete", productId });
        showToast("Product removed from catalog");
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
      }
    },
    [showToast, wsSend]
  );

  const saveCategory = useCallback(
    async (cat: CategoryMeta) => {
      try {
        await setDoc(doc(db, "categories", cat.id), {
          id: cat.id,
          name: cat.name.trim().slice(0, 80),
          subtitle: cat.subtitle.trim().slice(0, 200),
          imageUrl: cat.imageUrl.trim().slice(0, 500),
          orderIndex: cat.orderIndex,
          updatedAt: serverTimestamp(),
        });
        showToast(`Saved category ${cat.name}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
      }
    },
    [showToast]
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      try {
        await deleteDoc(doc(db, "categories", categoryId));
        showToast("Category removed");
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
      }
    },
    [showToast]
  );

  const saveCollection = useCallback(
    async (col: CollectionMeta) => {
      try {
        await setDoc(doc(db, "collections", col.id), {
          ...col,
          updatedAt: serverTimestamp(),
        });
        showToast(`Updated ${col.name}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `collections/${col.id}`);
      }
    },
    [showToast]
  );

  const saveDeliveryRegion = useCallback(
    async (region: DeliveryRegion) => {
      try {
        await setDoc(doc(db, "deliveryRegions", region.id), {
          ...region,
          updatedAt: serverTimestamp(),
        });
        showToast(`Saved delivery region ${region.name}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `deliveryRegions/${region.id}`);
      }
    },
    [showToast]
  );

  const deleteDeliveryRegion = useCallback(
    async (regionId: string) => {
      try {
        await deleteDoc(doc(db, "deliveryRegions", regionId));
        showToast("Delivery region removed");
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `deliveryRegions/${regionId}`);
      }
    },
    [showToast]
  );

  const saveSiteSettings = useCallback(
    async (settings: SiteSettings) => {
      try {
        await setDoc(doc(db, "siteSettings", "homepage"), {
          ...settings,
          updatedAt: serverTimestamp(),
        });
        showToast("Homepage campaign & banner settings updated");
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, "siteSettings/homepage");
      }
    },
    [showToast]
  );

  const saveDiscountCode = useCallback(
    async (code: DiscountCode) => {
      const upper = code.code.trim().toUpperCase();
      try {
        await setDoc(doc(db, "discountCodes", upper), {
          ...code,
          code: upper,
          updatedAt: serverTimestamp(),
        });
        showToast(`Saved discount code ${upper}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `discountCodes/${upper}`);
      }
    },
    [showToast]
  );

  const deleteDiscountCode = useCallback(
    async (codeStr: string) => {
      try {
        await deleteDoc(doc(db, "discountCodes", codeStr));
        showToast(`Deleted code ${codeStr}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `discountCodes/${codeStr}`);
      }
    },
    [showToast]
  );

  const updateOrderStatus = useCallback(
    async (
      orderId: string,
      status: OrderStatus,
      paymentStatus?: PaymentStatus,
      trackingRef?: string
    ) => {
      try {
        const updatePayload: Record<string, unknown> = {
          status,
          updatedAt: serverTimestamp(),
        };
        if (paymentStatus) {
          updatePayload.paymentStatus = paymentStatus;
        }
        if (trackingRef !== undefined) {
          updatePayload.trackingRef = trackingRef.trim().slice(0, 120);
        }
        await updateDoc(doc(db, "orders", orderId), updatePayload);
        const targetOrder = ordersRef.current.find((o) => o.id === orderId);
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status,
                  paymentStatus: paymentStatus || o.paymentStatus,
                  trackingRef: trackingRef !== undefined ? trackingRef.trim().slice(0, 120) : o.trackingRef,
                }
              : o
          )
        );
        wsSend({
          type: "order:updated",
          orderId,
          ownerUid: targetOrder?.userId,
          status,
          paymentStatus: paymentStatus || targetOrder?.paymentStatus,
          trackingRef: trackingRef !== undefined ? trackingRef.trim().slice(0, 120) : targetOrder?.trackingRef,
        });
        showToast(`Order updated to ${status}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [showToast, wsSend]
  );

  const seedInitialStoreData = useCallback(async () => {
    for (const p of DEFAULT_PRODUCTS) {
      const cleanDoc: Record<string, unknown> = {
        ...p,
        updatedAt: serverTimestamp(),
      };
      if (p.compareAtKsh === undefined) delete cleanDoc.compareAtKsh;
      await setDoc(doc(db, "products", p.id), cleanDoc);
    }
    for (const cat of DEFAULT_CATEGORIES) {
      await setDoc(doc(db, "categories", cat.id), { ...cat, updatedAt: serverTimestamp() });
    }
    for (const c of DEFAULT_COLLECTIONS) {
      await setDoc(doc(db, "collections", c.id), { ...c, updatedAt: serverTimestamp() });
    }
    for (const r of DEFAULT_DELIVERY_REGIONS) {
      await setDoc(doc(db, "deliveryRegions", r.id), { ...r, updatedAt: serverTimestamp() });
    }
    for (const d of DEFAULT_DISCOUNT_CODES) {
      await setDoc(doc(db, "discountCodes", d.code), { ...d, updatedAt: serverTimestamp() });
    }
    await setDoc(doc(db, "siteSettings", "homepage"), {
      ...DEFAULT_SITE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    setCatalogSynced(true);
    showToast("Catalog, categories, regions, collections & promo codes synced to Firestore");
  }, [showToast]);

  return (
    <StoreContext.Provider
      value={{
        user,
        authReady,
        authBusy,
        isAdmin,
        userProfile,
        allUsers,
        products: enrichedProducts,
        categories,
        collections,
        deliveryRegions,
        siteSettings,
        orders,
        reviews,
        discountCodes,
        cart,
        wishlistIds,
        recentlyViewedIds,
        appliedPromo,
        promoError,
        toastMessage,
        catalogSynced,
        wsConnected,
        liveClientCount,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        resetPassword,
        logout,
        updateCustomerProfile,
        saveCustomerAddresses,
        trackRecentlyViewed,
        addToCart,
        updateCartQty,
        updateCartItemSize,
        removeFromCart,
        clearCart,
        toggleWishlist,
        applyPromoCode,
        clearPromoCode,
        placeOrder,
        submitReview,
        subscribeNewsletter,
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
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
