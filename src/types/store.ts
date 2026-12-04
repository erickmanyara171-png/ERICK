export type ProductCategory = string;

export type ProductCollection =
  | "TRINITY ESSENTIALS"
  | "CHROME DIVISION"
  | "LAVENDER THEORY"
  | "AFTER HOURS"
  | "TRINITY ARCHIVE";

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  collection: ProductCollection;
  priceKsh: number;
  compareAtKsh?: number;
  description: string;
  images: string[];
  colors: string[];
  sizes: string[];
  stock: number;
  label?: string;
  featured: boolean;
  ratingAvg?: number;
  reviewCount?: number;
  salesCount?: number;
}

export interface CategoryMeta {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  orderIndex: number;
}

export interface CollectionMeta {
  id: string;
  name: ProductCollection;
  tagline: string;
  description: string;
  imageUrl: string;
  orderIndex: number;
}

export interface DeliveryRegion {
  id: string;
  name: string;
  counties: string[];
  feeKsh: number;
  freeThresholdKsh: number;
  estimateText: string;
  active: boolean;
}

export interface SiteSettings {
  announcementText: string;
  heroHeadline: string;
  heroSubheadline: string;
  campaignHeadline: string;
  campaignSubtext: string;
  promoBannerTitle?: string;
  promoBannerSubtitle?: string;
  instagramUrl: string;
  tiktokUrl: string;
  pinterestUrl: string;
  codEnabled: boolean;
}

export interface DiscountCode {
  code: string;
  percentOff: number;
  active: boolean;
  minOrderKsh: number;
}

export interface CartItem {
  productId: string;
  name: string;
  priceKsh: number;
  image: string;
  size: string;
  color: string;
  quantity: number;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  county: string;
  town: string;
  deliveryAddress: string;
  isDefault?: boolean;
}

export interface UserProfileRecord {
  uid: string;
  email?: string;
  displayName?: string;
  phone?: string;
  addresses?: SavedAddress[];
  wishlistIds: string[];
  cartItems: CartItem[];
  recentlyViewedIds?: string[];
  updatedAt?: unknown;
}

export type PaymentMethod = "mpesa" | "visa" | "mastercard" | "cod";

export type OrderStatus =
  | "Order placed"
  | "Payment confirmed"
  | "Processing"
  | "Dispatched"
  | "Out for delivery"
  | "Delivered"
  | "Cancelled";

export type PaymentStatus =
  | "awaiting_mpesa"
  | "awaiting_card_gateway"
  | "cod_pending"
  | "paid"
  | "failed";

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  county: string;
  town: string;
  deliveryAddress: string;
  deliveryRegion?: string;
  deliveryEstimate?: string;
  trackingRef?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  items: CartItem[];
  subtotalKsh: number;
  discountKsh: number;
  shippingKsh: number;
  totalKsh: number;
  promoCode?: string;
  paymentReference?: string;
  createdAt?: unknown;
}

export interface ProductReview {
  id: string;
  productId: string;
  orderId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  photoUrl?: string;
  verifiedPurchase: boolean;
  createdAt?: unknown;
}
