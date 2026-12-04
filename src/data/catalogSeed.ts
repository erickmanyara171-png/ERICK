import type {
  CategoryMeta,
  CollectionMeta,
  DeliveryRegion,
  DiscountCode,
  OrderStatus,
  Product,
  SiteSettings,
} from "../types/store";

export const VT_IMAGES = {
  heroCampaign: "/src/assets/images/vt_hero_campaign_1796405375993.jpg",
  hoodieChrome: "/src/assets/images/vt_hoodie_chrome_1796405376577.jpg",
  teeLavender: "/src/assets/images/vt_tee_lavender_1796405376895.jpg",
  cargoJacket: "/src/assets/images/vt_cargo_jacket_1796405377498.jpg",
  tracksuitAfterHours: "/src/assets/images/vt_tracksuit_afterhours_1796405377095.jpg",
  capAccessories: "/src/assets/images/vt_cap_accessories_1796405377209.jpg",
} as const;

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  "Order placed",
  "Payment confirmed",
  "Processing",
  "Dispatched",
  "Out for delivery",
  "Delivered",
];

export const ALL_ORDER_STATUSES: OrderStatus[] = [...ORDER_STATUS_FLOW, "Cancelled"];

export const DEFAULT_CATEGORIES: CategoryMeta[] = [
  {
    id: "hoodies",
    name: "Hoodies",
    subtitle: "520gsm French terry silhouettes finished with brushed chrome hardware.",
    imageUrl: VT_IMAGES.hoodieChrome,
    orderIndex: 1,
  },
  {
    id: "oversized-t-shirts",
    name: "Oversized T-shirts",
    subtitle: "Drop-shoulder heavyweight jerseys and boxy everyday foundations.",
    imageUrl: VT_IMAGES.teeLavender,
    orderIndex: 2,
  },
  {
    id: "jeans",
    name: "Jeans",
    subtitle: "Raw-washed wide-leg architectural denim with metallic Y2K hardware.",
    imageUrl: VT_IMAGES.cargoJacket,
    orderIndex: 3,
  },
  {
    id: "cargo-pants",
    name: "Cargo pants",
    subtitle: "Wide-leg utility cargos with articulated knee pleats and chrome toggles.",
    imageUrl: VT_IMAGES.cargoJacket,
    orderIndex: 4,
  },
  {
    id: "jackets",
    name: "Jackets",
    subtitle: "Technical outer shells engineered with liquid-chrome metallic panelling.",
    imageUrl: VT_IMAGES.heroCampaign,
    orderIndex: 5,
  },
  {
    id: "tracksuits",
    name: "Tracksuits",
    subtitle: "Coordinated nocturnal zip-jacket and puddle-hem track sets.",
    imageUrl: VT_IMAGES.tracksuitAfterHours,
    orderIndex: 6,
  },
  {
    id: "accessories",
    name: "Accessories",
    subtitle: "Brushed steel emblems, structured headwear, and signature finishing hardware.",
    imageUrl: VT_IMAGES.capAccessories,
    orderIndex: 7,
  },
];

export const DEFAULT_COLLECTIONS: CollectionMeta[] = [
  {
    id: "trinity-essentials",
    name: "TRINITY ESSENTIALS",
    tagline: "Foundational Uniforms",
    description:
      "Everyday luxury streetwear, heavyweight oversized tees, and structured hoodies engineered for clean daily rotation.",
    imageUrl: VT_IMAGES.teeLavender,
    orderIndex: 1,
  },
  {
    id: "chrome-division",
    name: "CHROME DIVISION",
    tagline: "Metallic Architecture",
    description:
      "Futuristic graphic pieces, custom brushed-chrome zippers, and reflective industrial outerwear.",
    imageUrl: VT_IMAGES.hoodieChrome,
    orderIndex: 2,
  },
  {
    id: "lavender-theory",
    name: "LAVENDER THEORY",
    tagline: "Limited Colourway Capsule",
    description:
      "Signature lavender graphic statements and small-batch tinted releases balancing softness with sharp edges.",
    imageUrl: VT_IMAGES.teeLavender,
    orderIndex: 3,
  },
  {
    id: "after-hours",
    name: "AFTER HOURS",
    tagline: "Midnight Tailoring",
    description:
      "Edgy nocturnal streetwear designed for late-night studios, underground galleries, and after-dark energy.",
    imageUrl: VT_IMAGES.tracksuitAfterHours,
    orderIndex: 4,
  },
  {
    id: "trinity-archive",
    name: "TRINITY ARCHIVE",
    tagline: "Numbered Releases",
    description:
      "Exclusive limited-edition garments, experimental hardware sets, and archival silhouettes never restocked.",
    imageUrl: VT_IMAGES.capAccessories,
    orderIndex: 5,
  },
];

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: "trinity-signature-oversized-tee",
    name: "Trinity Signature Oversized Tee",
    slug: "trinity-signature-oversized-tee",
    category: "Oversized T-shirts",
    collection: "TRINITY ESSENTIALS",
    priceKsh: 2800,
    description:
      "Cut in a boxy drop-shoulder silhouette from 310gsm combed organic cotton. Detailed with a high-density reflective VT chest emblem and reinforced ribbed collar.",
    images: [VT_IMAGES.teeLavender, VT_IMAGES.heroCampaign],
    colors: ["Midnight Black", "Charcoal Slate", "Soft White"],
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    stock: 34,
    label: "BESTSELLER",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
  {
    id: "chrome-division-hoodie",
    name: "Chrome Division Hoodie",
    slug: "chrome-division-hoodie",
    category: "Hoodies",
    collection: "CHROME DIVISION",
    priceKsh: 5500,
    compareAtKsh: 6200,
    description:
      "520gsm heavyweight fleece hoodie built with custom brushed-chrome hardware tips, dual-layered structured hood, and metallic silver Trinity insignia.",
    images: [VT_IMAGES.hoodieChrome, VT_IMAGES.heroCampaign],
    colors: ["Midnight Black", "Chrome Charcoal"],
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    stock: 19,
    label: "NEW DROP",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
  {
    id: "lavender-theory-graphic-tee",
    name: "Lavender Theory Graphic Tee",
    slug: "lavender-theory-graphic-tee",
    category: "Oversized T-shirts",
    collection: "LAVENDER THEORY",
    priceKsh: 3200,
    compareAtKsh: 3600,
    description:
      "Washed carbon-black heavyweight jersey featuring intricate Y2K cyber-schematic linework printed in muted lavender and metallic silver inks.",
    images: [VT_IMAGES.teeLavender, VT_IMAGES.tracksuitAfterHours],
    colors: ["Washed Black / Lavender", "Dark Lavender"],
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    stock: 22,
    label: "LIMITED EDITION",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
  {
    id: "trinity-cargo-pants",
    name: "Trinity Cargo Pants",
    slug: "trinity-cargo-pants",
    category: "Cargo pants",
    collection: "TRINITY ESSENTIALS",
    priceKsh: 5800,
    description:
      "Wide-leg technical cotton-nylon cargo trousers with articulated knee tucks, concealed gusset pockets, removable chrome D-rings, and adjustable hem toggles.",
    images: [VT_IMAGES.cargoJacket, VT_IMAGES.heroCampaign],
    colors: ["Midnight Black", "Deep Charcoal"],
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    stock: 15,
    label: "NEW DROP",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
  {
    id: "trinity-distressed-chrome-jeans",
    name: "Trinity Distressed Chrome Jeans",
    slug: "trinity-distressed-chrome-jeans",
    category: "Jeans",
    collection: "CHROME DIVISION",
    priceKsh: 6200,
    compareAtKsh: 6900,
    description:
      "14oz vintage-washed obsidian denim tailored with a relaxed stacked leg, triple-needle contrast seams, and custom brushed-silver VT rivets.",
    images: [VT_IMAGES.cargoJacket, VT_IMAGES.tracksuitAfterHours],
    colors: ["Midnight Black", "Charcoal Slate"],
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    stock: 12,
    label: "NEW DROP",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
  {
    id: "after-hours-zip-hoodie",
    name: "After Hours Zip Hoodie",
    slug: "after-hours-zip-hoodie",
    category: "Hoodies",
    collection: "AFTER HOURS",
    priceKsh: 4800,
    description:
      "Full-length two-way polished chrome zipper hoodie crafted from dense loopback French terry. Engineered to layer effortlessly over boxy tees.",
    images: [VT_IMAGES.tracksuitAfterHours, VT_IMAGES.hoodieChrome],
    colors: ["Midnight Black", "Obsidian"],
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    stock: 14,
    label: "NEW DROP",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
  {
    id: "chrome-statement-jacket",
    name: "Chrome Statement Jacket",
    slug: "chrome-statement-jacket",
    category: "Jackets",
    collection: "CHROME DIVISION",
    priceKsh: 7500,
    compareAtKsh: 8400,
    description:
      "Structured boxy flight shell with liquid-chrome metallic shoulder panelling, storm-flap collar, matte tactical pockets, and satin-lined interior.",
    images: [VT_IMAGES.cargoJacket, VT_IMAGES.heroCampaign],
    colors: ["Black / Chrome", "Liquid Silver"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    stock: 8,
    label: "LIMITED EDITION",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
  {
    id: "trinity-essential-tracksuit",
    name: "Trinity Essential Tracksuit",
    slug: "trinity-essential-tracksuit",
    category: "Tracksuits",
    collection: "TRINITY ARCHIVE",
    priceKsh: 8500,
    description:
      "Matched two-piece luxury tracksuit set combining our boxy zip jacket and relaxed puddle-hem track pants with tonal piping and chrome zipper pulls.",
    images: [VT_IMAGES.tracksuitAfterHours, VT_IMAGES.cargoJacket],
    colors: ["Midnight Black", "Deep Charcoal / Lavender"],
    sizes: ["XS", "S", "M", "L", "XL"],
    stock: 9,
    label: "ARCHIVE",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
  {
    id: "vt-signature-cap",
    name: "VT Signature Cap",
    slug: "vt-signature-cap",
    category: "Accessories",
    collection: "TRINITY ARCHIVE",
    priceKsh: 1800,
    description:
      "Six-panel structured heavy twill cap crowned with a custom die-cast brushed chrome VT monogram badge and metallic eyelet vents.",
    images: [VT_IMAGES.capAccessories, VT_IMAGES.heroCampaign],
    colors: ["Midnight Black / Chrome", "Charcoal / Lavender"],
    sizes: ["One Size"],
    stock: 42,
    label: "NEW DROP",
    featured: true,
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
  },
];

export const DEFAULT_DELIVERY_REGIONS: DeliveryRegion[] = [
  {
    id: "nairobi-metro",
    name: "Nairobi Metro & Environs",
    counties: ["Nairobi", "Kiambu", "Kajiado", "Machakos"],
    feeKsh: 350,
    freeThresholdKsh: 10000,
    estimateText: "Same-day or Next-day Rider Dispatch (4–24 hrs)",
    active: true,
  },
  {
    id: "coast-rift",
    name: "Coast & Rift Valley Hubs",
    counties: ["Mombasa", "Nakuru", "Uasin Gishu", "Kilifi", "Kericho"],
    feeKsh: 550,
    freeThresholdKsh: 12000,
    estimateText: "24–48 hrs Priority Courier",
    active: true,
  },
  {
    id: "upcountry-nationwide",
    name: "Western, Central & Nationwide",
    counties: ["Kisumu", "Nyeri", "Meru", "Kakamega", "Other County"],
    feeKsh: 650,
    freeThresholdKsh: 12000,
    estimateText: "48–72 hrs Tracked Upcountry Dispatch",
    active: true,
  },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  announcementText: "INTRODUCING A NEW STANDARD OF STREETWEAR · FREE NAIROBI DELIVERY OVER KSH 10,000",
  heroHeadline: "BUILT DIFFERENT. WORN DIFFERENT.",
  heroSubheadline: "Redefining the boundaries of contemporary luxury streetwear.",
  campaignHeadline: "THE TRINITY MOVEMENT.",
  campaignSubtext: "Three dimensions. One identity. No limitations.",
  promoBannerTitle: "SEASON 03 ARCHIVE ACCESS — UP TO 15% OFF WITH LAVENDER15",
  promoBannerSubtitle:
    "Same-day Nairobi rider dispatch & 24–48h nationwide courier. M-Pesa No: 0184781577.",
  instagramUrl: "https://instagram.com/vodgetrinity",
  tiktokUrl: "https://tiktok.com/@vodgetrinity",
  pinterestUrl: "https://pinterest.com/vodgetrinity",
  codEnabled: true,
};

export const DEFAULT_DISCOUNT_CODES: DiscountCode[] = [
  { code: "TRINITY10", percentOff: 10, active: true, minOrderKsh: 2500 },
  { code: "LAVENDER15", percentOff: 15, active: true, minOrderKsh: 5000 },
];

export const KENYAN_COUNTIES = [
  "Nairobi",
  "Mombasa",
  "Kisumu",
  "Nakuru",
  "Kiambu",
  "Uasin Gishu",
  "Machakos",
  "Kajiado",
  "Kilifi",
  "Nyeri",
  "Meru",
  "Kakamega",
  "Kericho",
  "Other County",
];

export function resolveDeliveryForCounty(
  county: string,
  subtotalAfterDiscount: number,
  regions: DeliveryRegion[]
): { regionName: string; feeKsh: number; estimateText: string; freeThresholdKsh: number } {
  const activeRegions = regions.filter((r) => r.active);
  const match =
    activeRegions.find((r) =>
      r.counties.some((c) => c.toLowerCase() === county.trim().toLowerCase())
    ) ||
    activeRegions[activeRegions.length - 1] ||
    DEFAULT_DELIVERY_REGIONS[0];

  const isFree =
    match.freeThresholdKsh > 0 && subtotalAfterDiscount >= match.freeThresholdKsh;
  return {
    regionName: match.name,
    feeKsh: isFree ? 0 : match.feeKsh,
    estimateText: match.estimateText,
    freeThresholdKsh: match.freeThresholdKsh,
  };
}
