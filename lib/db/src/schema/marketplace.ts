import { createInsertSchema } from "drizzle-zod";
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const sellersTable = pgTable("marketplace_sellers", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  country: text("country").notNull(),
  bio: text("bio"),
  contactEmail: text("contact_email").notNull(),
  memberSince: timestamp("member_since", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const productsTable = pgTable(
  "marketplace_products",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    pricePi: numeric("price_pi", { precision: 20, scale: 8, mode: "number" })
      .notNull(),
    communityGcvPriceUsd: numeric("community_gcv_price_usd", {
      precision: 20,
      scale: 2,
      mode: "number",
    }),
    imageUrl: text("image_url").notNull(),
    location: text("location").notNull(),
    condition: text("condition"),
    sellerId: text("seller_id")
      .notNull()
      .references(() => sellersTable.id, { onDelete: "cascade" }),
    isFeatured: boolean("is_featured").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("marketplace_products_category_idx").on(table.category),
    index("marketplace_products_seller_idx").on(table.sellerId),
    index("marketplace_products_created_at_idx").on(table.createdAt),
  ],
);

export const insertSellerSchema = createInsertSchema(sellersTable).omit({
  memberSince: true,
});
export const insertProductSchema = createInsertSchema(productsTable).omit({
  id: true,
  createdAt: true,
});

export type InsertSeller = z.infer<typeof insertSellerSchema>;
export type Seller = typeof sellersTable.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;
