import { getAuth } from "@clerk/express";
import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  ilike,
  or,
  type SQL,
} from "drizzle-orm";
import { Router, type IRouter } from "express";
import { db, ordersTable, productsTable, sellersTable } from "@workspace/db";
import {
  CreateProductBody,
  CreateProductResponse,
  GetMarketplaceSummaryResponse,
  GetProductParams,
  GetProductResponse,
  GetProductsQueryParams,
  GetProductsResponse,
  GetProductsResponseItem,
  GetSellerParams,
  GetSellerResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const joinedProductFields = {
  id: productsTable.id,
  title: productsTable.title,
  description: productsTable.description,
  category: productsTable.category,
  pricePi: productsTable.pricePi,
  communityGcvPriceUsd: productsTable.communityGcvPriceUsd,
  imageUrl: productsTable.imageUrl,
  location: productsTable.location,
  condition: productsTable.condition,
  sellerId: productsTable.sellerId,
  sellerName: sellersTable.displayName,
  sellerCountry: sellersTable.country,
  sellerBio: sellersTable.bio,
  sellerEmail: sellersTable.contactEmail,
  isFeatured: productsTable.isFeatured,
  createdAt: productsTable.createdAt,
};

type JoinedProduct = {
  id: number;
  title: string;
  description: string;
  category: string;
  pricePi: number;
  communityGcvPriceUsd: number | null;
  imageUrl: string;
  location: string;
  condition: string | null;
  sellerId: string;
  sellerName: string;
  sellerCountry: string;
  sellerBio: string | null;
  sellerEmail: string;
  isFeatured: boolean;
  createdAt: Date;
};

function toProduct(row: JoinedProduct) {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
  };
}

function isAllowedImageUrl(value: string): boolean {
  if (value.startsWith("/images/")) return true;

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

router.get("/marketplace/summary", async (_req, res): Promise<void> => {
  const [[listingTotal], [sellerTotal], categoryRows] = await Promise.all([
    db.select({ value: count() }).from(productsTable),
    db.select({ value: countDistinct(productsTable.sellerId) }).from(productsTable),
    db
      .select({ category: productsTable.category, count: count() })
      .from(productsTable)
      .groupBy(productsTable.category),
  ]);

  res.json(
    GetMarketplaceSummaryResponse.parse({
      totalListings: listingTotal?.value ?? 0,
      activeSellers: sellerTotal?.value ?? 0,
      categories: categoryRows,
    }),
  );
});

router.get("/products", async (req, res): Promise<void> => {
  const query = GetProductsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions: SQL[] = [];
  const search = query.data.search?.trim();
  if (search) {
    const term = `%${search}%`;
    const searchCondition = or(
      ilike(productsTable.title, term),
      ilike(productsTable.description, term),
      ilike(productsTable.location, term),
      ilike(sellersTable.country, term),
    );
    if (searchCondition) conditions.push(searchCondition);
  }
  if (query.data.category) {
    conditions.push(eq(productsTable.category, query.data.category));
  }

  const order =
    query.data.sort === "newest"
      ? [desc(productsTable.createdAt)]
      : [desc(productsTable.isFeatured), desc(productsTable.createdAt)];
  const rows = await db
    .select(joinedProductFields)
    .from(productsTable)
    .innerJoin(sellersTable, eq(productsTable.sellerId, sellersTable.id))
    .where(and(...conditions))
    .orderBy(...order);

  res.json(GetProductsResponse.parse(rows.map((row) => toProduct(row))));
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select(joinedProductFields)
    .from(productsTable)
    .innerJoin(sellersTable, eq(productsTable.sellerId, sellersTable.id))
    .where(eq(productsTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(GetProductResponse.parse(toProduct(row)));
});

router.get("/sellers/:sellerId", async (req, res): Promise<void> => {
  const params = GetSellerParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [seller] = await db
    .select()
    .from(sellersTable)
    .where(eq(sellersTable.id, params.data.sellerId));

  if (!seller) {
    res.status(404).json({ error: "Seller not found" });
    return;
  }

  const rows = await db
    .select(joinedProductFields)
    .from(productsTable)
    .innerJoin(sellersTable, eq(productsTable.sellerId, sellersTable.id))
    .where(eq(productsTable.sellerId, seller.id))
    .orderBy(desc(productsTable.createdAt));

  res.json(
    GetSellerResponse.parse({
      id: seller.id,
      displayName: seller.displayName,
      country: seller.country,
      bio: seller.bio,
      contactEmail: seller.contactEmail,
      memberSince: seller.memberSince.toISOString(),
      listingCount: rows.length,
      listings: rows.map((row) => toProduct(row)),
    }),
  );
});

router.post("/products", async (req, res, next): Promise<void> => {
  if (!getAuth(req).userId) {
    res.status(401).json({ error: "Sign in to create a listing." });
    return;
  }

  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid marketplace listing");
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (!isAllowedImageUrl(parsed.data.imageUrl)) {
    res.status(400).json({
      error: "Use an HTTPS image URL or a marketplace image under /images/.",
    });
    return;
  }

  try {
    const sellerId = getAuth(req).userId;
    if (!sellerId) {
      res.status(401).json({ error: "Sign in to create a listing." });
      return;
    }

    await db
      .insert(sellersTable)
      .values({
        id: sellerId,
        displayName: parsed.data.sellerDisplayName,
        country: parsed.data.sellerCountry,
        bio: parsed.data.sellerBio ?? null,
        contactEmail: parsed.data.sellerContactEmail,
      })
      .onConflictDoUpdate({
        target: sellersTable.id,
        set: {
          displayName: parsed.data.sellerDisplayName,
          country: parsed.data.sellerCountry,
          bio: parsed.data.sellerBio ?? null,
          contactEmail: parsed.data.sellerContactEmail,
        },
      });

    const [inserted] = await db
      .insert(productsTable)
      .values({
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        pricePi: parsed.data.pricePi,
        communityGcvPriceUsd: parsed.data.communityGcvPriceUsd ?? null,
        imageUrl: parsed.data.imageUrl,
        location: parsed.data.location,
        condition: parsed.data.condition ?? null,
        sellerId,
      })
      .returning();

    if (!inserted) {
      next(new Error("Listing creation did not return a product."));
      return;
    }

    const [row] = await db
      .select(joinedProductFields)
      .from(productsTable)
      .innerJoin(sellersTable, eq(productsTable.sellerId, sellersTable.id))
      .where(eq(productsTable.id, inserted.id));

    if (!row) {
      next(new Error("Created listing could not be loaded."));
      return;
    }

    res.status(201).json(CreateProductResponse.parse(toProduct(row)));
  } catch (error) {
    next(error);
  }
});



const UpdateProductBody = CreateProductBody.pick({
  title: true,
  description: true,
  category: true,
  pricePi: true,
  communityGcvPriceUsd: true,
  imageUrl: true,
  location: true,
  condition: true,
});

router.get("/my/products", async (req, res, next): Promise<void> => {
  try {
    const { userId } = getAuth(req);
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const rows = await db
      .select(joinedProductFields)
      .from(productsTable)
      .innerJoin(sellersTable, eq(productsTable.sellerId, sellersTable.id))
      .where(eq(productsTable.sellerId, userId))
      .orderBy(desc(productsTable.createdAt));

    res.json(rows.map(toProduct));
  } catch (error) {
    next(error);
  }
});

router.patch("/products/:id", async (req, res, next): Promise<void> => {
  try {
    const { userId } = getAuth(req);
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const id = Number(req.params.id);
    const parsed = UpdateProductBody.safeParse(req.body);
    if (!Number.isInteger(id) || id < 1 || !parsed.success) {
      res.status(400).json({ error: "Invalid product details" });
      return;
    }

    const [updated] = await db
      .update(productsTable)
      .set(parsed.data)
      .where(and(eq(productsTable.id, id), eq(productsTable.sellerId, userId)))
      .returning({ id: productsTable.id });

    if (!updated) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const [row] = await db
      .select(joinedProductFields)
      .from(productsTable)
      .innerJoin(sellersTable, eq(productsTable.sellerId, sellersTable.id))
      .where(eq(productsTable.id, id));

    res.json(GetProductResponse.parse(toProduct(row!)));
  } catch (error) {
    next(error);
  }
});

router.delete("/products/:id", async (req, res, next): Promise<void> => {
  try {
    const { userId } = getAuth(req);
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid product ID" });
      return;
    }

    const [deleted] = await db
      .delete(productsTable)
      .where(and(eq(productsTable.id, id), eq(productsTable.sellerId, userId)))
      .returning({ id: productsTable.id });

    if (!deleted) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});


router.get("/my/profile", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) { res.status(401).json({ error: "Sign in required" }); return; }
  const [profile] = await db.select().from(sellersTable).where(eq(sellersTable.id, userId));
  res.json({ profile: profile ?? null });
});

router.patch("/my/profile", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) { res.status(401).json({ error: "Sign in required" }); return; }
  const b = req.body ?? {};
  const displayName = typeof b.displayName === "string" ? b.displayName.trim() : "";
  const country = typeof b.country === "string" ? b.country.trim() : "";
  const contactEmail = typeof b.contactEmail === "string" ? b.contactEmail.trim() : "";
  const bio = typeof b.bio === "string" ? b.bio.trim() : "";
  if (!displayName || !country || !contactEmail || !contactEmail.includes("@")) {
    res.status(400).json({ error: "Enter name, country and valid email." }); return;
  }
  const [profile] = await db.insert(sellersTable).values({
    id: userId, displayName, country, contactEmail, bio: bio || null,
  }).onConflictDoUpdate({
    target: sellersTable.id,
    set: { displayName, country, contactEmail, bio: bio || null },
  }).returning();
  res.json({ profile });
});

router.get("/my/orders", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) { res.status(401).json({ error: "Sign in required" }); return; }
  const orders = await db.select().from(ordersTable)
    .where(eq(ordersTable.buyerId, userId))
    .orderBy(desc(ordersTable.createdAt));
  res.json({ orders });
});

router.get("/seller/orders", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) { res.status(401).json({ error: "Sign in required" }); return; }
  const orders = await db.select().from(ordersTable)
    .where(eq(ordersTable.sellerId, userId))
    .orderBy(desc(ordersTable.createdAt));
  res.json({ orders });
});

export default router;
