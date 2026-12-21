import {
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { createInsertSchema } from "drizzle-zod";
import { productsTable, sellersTable } from "./marketplace";

export const piIdentitiesTable = pgTable(
  "marketplace_pi_identities",
  {
    clerkUserId: text("clerk_user_id").primaryKey(),
    piUid: text("pi_uid").notNull(),
    username: text("username"),
    linkedAt: timestamp("linked_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("marketplace_pi_identities_uid_idx").on(table.piUid)],
);

export const ordersTable = pgTable(
  "marketplace_orders",
  {
    id: serial("id").primaryKey(),
    buyerId: text("buyer_id").notNull(),
    buyerPiUid: text("buyer_pi_uid").notNull(),
    productId: integer("product_id")
      .notNull()
      .references(() => productsTable.id, { onDelete: "restrict" }),
    sellerId: text("seller_id")
      .notNull()
      .references(() => sellersTable.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    sellerName: text("seller_name").notNull(),
    amountPi: numeric("amount_pi", { precision: 20, scale: 8, mode: "string" })
      .notNull(),
    paymentMemo: text("payment_memo").notNull(),
    status: text("status").notNull().default("pending_payment"),
    piPaymentId: text("pi_payment_id"),
    piTxid: text("pi_txid"),
    piNetwork: text("pi_network").notNull().default("Pi Testnet"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("marketplace_orders_pi_payment_id_idx").on(table.piPaymentId),
    index("marketplace_orders_buyer_created_idx").on(
      table.buyerId,
      table.createdAt,
    ),
    index("marketplace_orders_seller_idx").on(table.sellerId),
  ],
);

export const insertPiIdentitySchema = createInsertSchema(piIdentitiesTable).omit({
  linkedAt: true,
});
export const insertOrderSchema = createInsertSchema(ordersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
});

export type InsertPiIdentity = z.infer<typeof insertPiIdentitySchema>;
export type PiIdentity = typeof piIdentitiesTable.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type MarketplaceOrder = typeof ordersTable.$inferSelect;
