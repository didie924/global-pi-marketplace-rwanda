import { db, productsTable, sellersTable } from "@workspace/db";

const demoSellers = [
  {
    id: "demo-kigali-auto",
    displayName: "Kigali Auto Collective",
    country: "Rwanda",
    bio: "Carefully sourced cars from trusted local owners.",
    contactEmail: "kigali-auto@example.com",
  },
  {
    id: "demo-circuit-finds",
    displayName: "Circuit Finds",
    country: "Kenya",
    bio: "Quality-tested everyday technology and accessories.",
    contactEmail: "circuit-finds@example.com",
  },
  {
    id: "demo-nyamirambo-living",
    displayName: "Nyamirambo Living",
    country: "Rwanda",
    bio: "Homes and spaces selected for the way people really live.",
    contactEmail: "nyamirambo-living@example.com",
  },
  {
    id: "demo-studio-imbuto",
    displayName: "Studio Imbuto",
    country: "Rwanda",
    bio: "Independent fashion with a distinctly local point of view.",
    contactEmail: "studio-imbuto@example.com",
  },
  {
    id: "demo-good-things",
    displayName: "Good Things Studio",
    country: "Uganda",
    bio: "Thoughtful objects made for everyday use.",
    contactEmail: "good-things@example.com",
  },
];

const demoProducts = [
  {
    title: "2022 Electric Sedan",
    description:
      "Low-mileage electric sedan with a quiet ride, clean interior, and included home charging cable.",
    category: "cars",
    pricePi: 14200,
    communityGcvPriceUsd: 26800,
    imageUrl: "/images/electric-sedan.jpg",
    location: "Kigali, Rwanda",
    condition: "Used · Excellent",
    sellerId: "demo-kigali-auto",
    isFeatured: true,
  },
  {
    title: "Toyota Prado TX-L",
    description:
      "Well-maintained 4x4 with full service records, recent tires, and room for the whole family.",
    category: "cars",
    pricePi: 21800,
    communityGcvPriceUsd: null,
    imageUrl: "/images/electric-sedan.jpg",
    location: "Nairobi, Kenya",
    condition: "Used · Good",
    sellerId: "demo-kigali-auto",
    isFeatured: true,
  },
  {
    title: "Lightweight Creator Laptop",
    description:
      "Bright display, fast solid-state storage, and a fresh battery. Includes charger and protective sleeve.",
    category: "electronics",
    pricePi: 780,
    communityGcvPriceUsd: 1190,
    imageUrl: "/images/laptop.jpg",
    location: "Kampala, Uganda",
    condition: "Used · Excellent",
    sellerId: "demo-circuit-finds",
    isFeatured: true,
  },
  {
    title: "Wireless Studio Headphones",
    description:
      "Comfortable over-ear headphones with clear sound, long battery life, and a travel case.",
    category: "electronics",
    pricePi: 95,
    communityGcvPriceUsd: null,
    imageUrl: "/images/headphones.jpg",
    location: "Kigali, Rwanda",
    condition: "New",
    sellerId: "demo-circuit-finds",
    isFeatured: false,
  },
  {
    title: "Bright Two-Bedroom Apartment",
    description:
      "Move-in ready apartment with a sunny balcony, secure parking, and easy access to central Kigali.",
    category: "real-estate",
    pricePi: 68000,
    communityGcvPriceUsd: 104000,
    imageUrl: "/images/apartment.jpg",
    location: "Kigali, Rwanda",
    condition: "For sale",
    sellerId: "demo-nyamirambo-living",
    isFeatured: true,
  },
  {
    title: "Everyday Heritage Jacket",
    description:
      "A comfortable statement layer in warm earth tones, made in a small run by local designers.",
    category: "fashion",
    pricePi: 125,
    communityGcvPriceUsd: null,
    imageUrl: "/images/jacket.jpg",
    location: "Kigali, Rwanda",
    condition: "New",
    sellerId: "demo-studio-imbuto",
    isFeatured: true,
  },
  {
    title: "Hand-finished Walnut Side Table",
    description:
      "Compact solid-walnut accent table with a smooth finish and a simple, sturdy silhouette.",
    category: "home-living",
    pricePi: 82,
    communityGcvPriceUsd: 145,
    imageUrl: "/images/side-table.jpg",
    location: "Kampala, Uganda",
    condition: "New",
    sellerId: "demo-good-things",
    isFeatured: false,
  },
  {
    title: "Wireless Travel Headphones",
    description:
      "Lightweight, foldable headphones for everyday commuting and long trips.",
    category: "other",
    pricePi: 68,
    communityGcvPriceUsd: null,
    imageUrl: "/images/headphones.jpg",
    location: "Nairobi, Kenya",
    condition: "Used · Very good",
    sellerId: "demo-circuit-finds",
    isFeatured: false,
  },
];

export async function seedSampleMarketplaceData(): Promise<void> {
  const [existing] = await db
    .select({ id: productsTable.id })
    .from(productsTable)
    .limit(1);
  if (existing) return;

  await db.insert(sellersTable).values(demoSellers).onConflictDoNothing();
  await db.insert(productsTable).values(demoProducts);
}
