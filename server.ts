import dotenv from 'dotenv';
dotenv.config();

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  contactMessages,
  faqs,
  favorites,
  inquiries,
  properties,
  propertyImages,
  propertyTypes,
  reviews,
  settings,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  adminUserUpdateSchema,
  contactCreateSchema,
  contactStatusSchema,
  faqCreateSchema,
  inquiryCreateSchema,
  inquiryUpdateSchema,
  isSafeImageUrl,
  profileUpdateSchema,
  propertyCreateSchema,
  propertyUpdateSchema,
  reviewCreateSchema,
  settingUpdateSchema,
  slugify,
} from './src/lib/validation.ts';
import { MEDIA } from './src/lib/media.ts';

const PORT = Number(process.env['PORT'] || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXT[file.mimetype]) {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function parseId(raw: string | string[] | undefined): number | null {
  if (typeof raw !== 'string') return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function serializeProperty(
  row: typeof properties.$inferSelect,
  typeMap: Map<number, { name: string; slug: string }>,
  imagesByProp: Map<number, (typeof propertyImages.$inferSelect)[]>,
  favoriteSet?: Set<number>,
) {
  const imgs = (imagesByProp.get(row.id) ?? []).sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return a.sortOrder - b.sortOrder;
  });
  const typeInfo = typeMap.get(row.propertyTypeId);
  const primaryImage = imgs[0]?.imageUrl || MEDIA.heroEstate;

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    price: Number(row.price),
    location: row.location,
    address: row.address,
    propertyTypeId: row.propertyTypeId,
    propertyTypeName: typeInfo?.name ?? 'Property',
    propertyTypeSlug: typeInfo?.slug ?? 'property',
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    areaSqm: row.areaSqm,
    status: row.status,
    isFeatured: row.isFeatured,
    yearBuilt: row.yearBuilt,
    parkingSpaces: row.parkingSpaces,
    primaryImage,
    images: imgs.map((img) => ({
      id: img.id,
      propertyId: img.propertyId,
      imageUrl: img.imageUrl,
      caption: img.caption,
      isPrimary: img.isPrimary,
      sortOrder: img.sortOrder,
    })),
    isFavorited: favoriteSet ? favoriteSet.has(row.id) : false,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function hydrateProperties(
  propRows: (typeof properties.$inferSelect)[],
  currentUserId?: number,
) {
  if (propRows.length === 0) return [];
  const propIds = propRows.map((p) => p.id);
  const [types, imgs, favRows] = await Promise.all([
    db.select().from(propertyTypes),
    db
      .select()
      .from(propertyImages)
      .where(inArray(propertyImages.propertyId, propIds))
      .orderBy(desc(propertyImages.isPrimary), asc(propertyImages.sortOrder)),
    currentUserId
      ? db
          .select({ propertyId: favorites.propertyId })
          .from(favorites)
          .where(
            and(
              eq(favorites.userId, currentUserId),
              inArray(favorites.propertyId, propIds),
            ),
          )
      : Promise.resolve([]),
  ]);

  const typeMap = new Map(types.map((t) => [t.id, { name: t.name, slug: t.slug }]));
  const imagesByProp = new Map<number, (typeof propertyImages.$inferSelect)[]>();
  for (const img of imgs) {
    const list = imagesByProp.get(img.propertyId) ?? [];
    list.push(img);
    imagesByProp.set(img.propertyId, list);
  }
  const favoriteSet = new Set(favRows.map((f) => f.propertyId));

  return propRows.map((row) => serializeProperty(row, typeMap, imagesByProp, favoriteSet));
}

function serializeUser(row: typeof users.$inferSelect) {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    bio: row.bio,
    avatarUrl: row.avatarUrl,
    role: row.role,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

async function removeUploadFileIfLocal(imageUrl: string): Promise<void> {
  if (!imageUrl.startsWith('/uploads/')) return;
  const filename = path.basename(imageUrl);
  if (!filename || filename === '.' || filename === '..') return;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return;
  try {
    await fs.promises.unlink(resolved);
  } catch {
    // Ignore missing file on cleanup
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Safe image upload serving strictly confined to UPLOADS_DIR
  app.get('/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    if (!safeName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
      res.status(400).json({ error: 'Invalid file name.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, safeName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  // =========================================================
  // PUBLIC API ROUTES
  // =========================================================

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/public/settings', async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db.select().from(settings);
      const map: Record<string, string> = {};
      for (const r of rows) map[r.key] = r.value;
      res.json({ settings: map });
    } catch (error) {
      console.error('Failed to load settings:', error);
      res.status(500).json({ error: 'Unable to load site settings.' });
    }
  });

  app.get('/api/property-types', async (_req, res) => {
    try {
      await ensureSeeded();
      const [typeRows, countRows] = await Promise.all([
        db.select().from(propertyTypes).orderBy(asc(propertyTypes.sortOrder), asc(propertyTypes.name)),
        db
          .select({
            propertyTypeId: properties.propertyTypeId,
            total: count(),
          })
          .from(properties)
          .groupBy(properties.propertyTypeId),
      ]);
      const counts = new Map(countRows.map((c) => [c.propertyTypeId, Number(c.total)]));
      res.json({
        propertyTypes: typeRows.map((t) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          description: t.description,
          sortOrder: t.sortOrder,
          propertyCount: counts.get(t.id) ?? 0,
        })),
      });
    } catch (error) {
      console.error('Failed to load property types:', error);
      res.status(500).json({ error: 'Unable to load property categories.' });
    }
  });

  app.get('/api/public/home', optionalAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const currentUserId = req.appUser?.id;

      const [featuredRows, latestRows, typeRows, typeCounts, reviewRows, settingRows, locationRows] =
        await Promise.all([
          db
            .select()
            .from(properties)
            .where(eq(properties.isFeatured, true))
            .orderBy(desc(properties.createdAt))
            .limit(6),
          db
            .select()
            .from(properties)
            .orderBy(desc(properties.createdAt))
            .limit(6),
          db.select().from(propertyTypes).orderBy(asc(propertyTypes.sortOrder)),
          db
            .select({
              propertyTypeId: properties.propertyTypeId,
              total: count(),
            })
            .from(properties)
            .groupBy(properties.propertyTypeId),
          db
            .select()
            .from(reviews)
            .where(eq(reviews.isPublished, true))
            .orderBy(desc(reviews.createdAt))
            .limit(6),
          db.select().from(settings),
          db
            .selectDistinct({ location: properties.location })
            .from(properties)
            .orderBy(asc(properties.location)),
        ]);

      const [featured, latest] = await Promise.all([
        hydrateProperties(featuredRows, currentUserId),
        hydrateProperties(latestRows, currentUserId),
      ]);

      const counts = new Map(typeCounts.map((c) => [c.propertyTypeId, Number(c.total)]));
      const settingsMap: Record<string, string> = {};
      for (const s of settingRows) settingsMap[s.key] = s.value;

      res.json({
        featured,
        latest,
        propertyTypes: typeRows.map((t) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          description: t.description,
          sortOrder: t.sortOrder,
          propertyCount: counts.get(t.id) ?? 0,
        })),
        reviews: reviewRows.map((r) => ({
          id: r.id,
          propertyId: r.propertyId,
          authorName: r.authorName,
          authorRole: r.authorRole,
          rating: r.rating,
          comment: r.comment,
          isPublished: r.isPublished,
          isDemo: r.isDemo,
          createdAt: r.createdAt.toISOString(),
        })),
        locations: locationRows.map((l) => l.location),
        settings: settingsMap,
      });
    } catch (error) {
      console.error('Failed to load homepage data:', error);
      res.status(500).json({ error: 'Unable to load homepage content.' });
    }
  });

  app.get('/api/properties', optionalAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
      const location = typeof req.query['location'] === 'string' ? req.query['location'].trim() : '';
      const typeParam = typeof req.query['type'] === 'string' ? req.query['type'].trim() : '';
      const status = typeof req.query['status'] === 'string' ? req.query['status'].trim() : '';
      const minPrice = Number(req.query['minPrice']);
      const maxPrice = Number(req.query['maxPrice']);
      const bedrooms = Number(req.query['bedrooms']);
      const bathrooms = Number(req.query['bathrooms']);
      const minArea = Number(req.query['minArea']);
      const maxArea = Number(req.query['maxArea']);
      const featured = req.query['featured'] === 'true' || req.query['featured'] === '1';
      const sort = typeof req.query['sort'] === 'string' ? req.query['sort'] : 'newest';
      const page = Math.max(1, Math.floor(Number(req.query['page']) || 1));
      const limit = Math.min(48, Math.max(1, Math.floor(Number(req.query['limit']) || 9)));

      const conditions: SQL[] = [];

      if (q) {
        const pattern = `%${q}%`;
        const searchCond = or(
          ilike(properties.title, pattern),
          ilike(properties.description, pattern),
          ilike(properties.location, pattern),
          ilike(properties.address, pattern),
        );
        if (searchCond) conditions.push(searchCond);
      }

      if (location && location.toLowerCase() !== 'all') {
        conditions.push(ilike(properties.location, `%${location}%`));
      }

      if (typeParam && typeParam.toLowerCase() !== 'all') {
        const typeRows = await db
          .select({ id: propertyTypes.id })
          .from(propertyTypes)
          .where(
            or(
              eq(propertyTypes.slug, typeParam.toLowerCase()),
              sql`CAST(${propertyTypes.id} AS TEXT) = ${typeParam}`,
            ),
          )
          .limit(1);
        if (typeRows.length === 0) {
          res.json({
            properties: [],
            total: 0,
            page,
            limit,
            totalPages: 1,
            locations: [],
          });
          return;
        }
        conditions.push(eq(properties.propertyTypeId, typeRows[0].id));
      }

      if (status && ['For Sale', 'For Rent', 'Sold', 'Rented'].includes(status)) {
        conditions.push(eq(properties.status, status));
      }

      if (Number.isFinite(minPrice) && minPrice > 0) {
        conditions.push(gte(sql`CAST(${properties.price} AS NUMERIC)`, minPrice));
      }
      if (Number.isFinite(maxPrice) && maxPrice > 0) {
        conditions.push(lte(sql`CAST(${properties.price} AS NUMERIC)`, maxPrice));
      }
      if (Number.isFinite(bedrooms) && bedrooms > 0) {
        conditions.push(gte(properties.bedrooms, Math.floor(bedrooms)));
      }
      if (Number.isFinite(bathrooms) && bathrooms > 0) {
        conditions.push(gte(properties.bathrooms, Math.floor(bathrooms)));
      }
      if (Number.isFinite(minArea) && minArea > 0) {
        conditions.push(gte(properties.areaSqm, Math.floor(minArea)));
      }
      if (Number.isFinite(maxArea) && maxArea > 0) {
        conditions.push(lte(properties.areaSqm, Math.floor(maxArea)));
      }
      if (featured) {
        conditions.push(eq(properties.isFeatured, true));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      let orderByClause = desc(properties.createdAt);
      switch (sort) {
        case 'price_asc':
          orderByClause = asc(sql`CAST(${properties.price} AS NUMERIC)`);
          break;
        case 'price_desc':
          orderByClause = desc(sql`CAST(${properties.price} AS NUMERIC)`);
          break;
        case 'area_desc':
          orderByClause = desc(properties.areaSqm);
          break;
        case 'oldest':
          orderByClause = asc(properties.createdAt);
          break;
        default:
          orderByClause = desc(properties.createdAt);
      }

      const offset = (page - 1) * limit;

      const [rows, totalResult, locationRows] = await Promise.all([
        db
          .select()
          .from(properties)
          .where(whereClause)
          .orderBy(orderByClause, desc(properties.id))
          .limit(limit)
          .offset(offset),
        db.select({ value: count() }).from(properties).where(whereClause),
        db
          .selectDistinct({ location: properties.location })
          .from(properties)
          .orderBy(asc(properties.location)),
      ]);

      const total = Number(totalResult[0]?.value ?? 0);
      const hydrated = await hydrateProperties(rows, req.appUser?.id);

      res.json({
        properties: hydrated,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        locations: locationRows.map((l) => l.location),
      });
    } catch (error) {
      console.error('Property search failed:', error);
      res.status(500).json({ error: 'Unable to search properties right now.' });
    }
  });

  app.get('/api/properties/:identifier', optionalAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const ident = req.params.identifier;
      const numericId = /^\d+$/.test(ident) ? Number(ident) : null;

      const rows = await db
        .select()
        .from(properties)
        .where(
          numericId !== null
            ? or(eq(properties.id, numericId), eq(properties.slug, ident))
            : eq(properties.slug, ident),
        )
        .limit(1);

      if (rows.length === 0) {
        res.status(404).json({ error: 'Property not found.' });
        return;
      }

      const [item] = await hydrateProperties(rows, req.appUser?.id);

      const [relatedRows, propReviews] = await Promise.all([
        db
          .select()
          .from(properties)
          .where(
            and(
              eq(properties.propertyTypeId, rows[0].propertyTypeId),
              sql`${properties.id} != ${rows[0].id}`,
            ),
          )
          .orderBy(desc(properties.isFeatured), desc(properties.createdAt))
          .limit(3),
        db
          .select()
          .from(reviews)
          .where(
            and(eq(reviews.propertyId, rows[0].id), eq(reviews.isPublished, true)),
          )
          .orderBy(desc(reviews.createdAt)),
      ]);

      const related = await hydrateProperties(relatedRows, req.appUser?.id);

      res.json({
        property: item,
        related,
        reviews: propReviews.map((r) => ({
          id: r.id,
          propertyId: r.propertyId,
          authorName: r.authorName,
          authorRole: r.authorRole,
          rating: r.rating,
          comment: r.comment,
          isPublished: r.isPublished,
          isDemo: r.isDemo,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('Failed to fetch property detail:', error);
      res.status(500).json({ error: 'Unable to load property details.' });
    }
  });

  app.get('/api/faqs', async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db
        .select()
        .from(faqs)
        .where(eq(faqs.isPublished, true))
        .orderBy(asc(faqs.sortOrder), asc(faqs.id));
      res.json({
        faqs: rows.map((f) => ({
          id: f.id,
          category: f.category,
          question: f.question,
          answer: f.answer,
          sortOrder: f.sortOrder,
          isPublished: f.isPublished,
        })),
      });
    } catch (error) {
      console.error('Failed to load FAQs:', error);
      res.status(500).json({ error: 'Unable to load FAQs.' });
    }
  });

  app.get('/api/reviews', async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db
        .select()
        .from(reviews)
        .where(eq(reviews.isPublished, true))
        .orderBy(desc(reviews.createdAt));
      res.json({
        reviews: rows.map((r) => ({
          id: r.id,
          propertyId: r.propertyId,
          authorName: r.authorName,
          authorRole: r.authorRole,
          rating: r.rating,
          comment: r.comment,
          isPublished: r.isPublished,
          isDemo: r.isDemo,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('Failed to load reviews:', error);
      res.status(500).json({ error: 'Unable to load reviews.' });
    }
  });

  app.post('/api/inquiries', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = inquiryCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Please check the inquiry form fields.',
        });
        return;
      }

      const [prop] = await db
        .select({ id: properties.id, title: properties.title })
        .from(properties)
        .where(eq(properties.id, parsed.data.propertyId))
        .limit(1);

      if (!prop) {
        res.status(404).json({ error: 'Selected property could not be found.' });
        return;
      }

      const [created] = await db
        .insert(inquiries)
        .values({
          propertyId: parsed.data.propertyId,
          userId: req.appUser?.id ?? null,
          fullName: parsed.data.fullName,
          email: parsed.data.email,
          phone: parsed.data.phone,
          message: parsed.data.message,
          preferredDate: parsed.data.preferredDate,
          status: 'New',
        })
        .returning();

      res.status(201).json({
        inquiry: {
          id: created.id,
          propertyId: created.propertyId,
          propertyTitle: prop.title,
          status: created.status,
          createdAt: created.createdAt.toISOString(),
        },
        message: 'Inquiry submitted successfully. Our team will respond within one business day.',
      });
    } catch (error) {
      console.error('Inquiry submission failed:', error);
      res.status(500).json({ error: 'Unable to submit inquiry. Please try again.' });
    }
  });

  app.post('/api/contact', async (req, res) => {
    try {
      const parsed = contactCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Please check all required contact fields.',
        });
        return;
      }
      const [created] = await db
        .insert(contactMessages)
        .values({
          fullName: parsed.data.fullName,
          email: parsed.data.email,
          phone: parsed.data.phone,
          subject: parsed.data.subject,
          message: parsed.data.message,
          status: 'Unread',
        })
        .returning();

      res.status(201).json({
        id: created.id,
        message: 'Thank you for reaching out. Your message has been received.',
      });
    } catch (error) {
      console.error('Contact form submission failed:', error);
      res.status(500).json({ error: 'Unable to send message. Please try again.' });
    }
  });

  // =========================================================
  // CUSTOMER DASHBOARD / AUTHENTICATED ROUTES
  // =========================================================

  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    const user = req.appUser!;
    const [favCount, inqCount] = await Promise.all([
      db.select({ value: count() }).from(favorites).where(eq(favorites.userId, user.id)),
      db.select({ value: count() }).from(inquiries).where(eq(inquiries.userId, user.id)),
    ]);
    res.json({
      user: serializeUser(user),
      stats: {
        savedCount: Number(favCount[0]?.value ?? 0),
        inquiriesCount: Number(inqCount[0]?.value ?? 0),
      },
    });
  });

  app.put('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
        return;
      }
      const [updated] = await db
        .update(users)
        .set({
          fullName: parsed.data.fullName,
          phone: parsed.data.phone,
          bio: parsed.data.bio,
          updatedAt: sql`now()`,
        })
        .where(eq(users.id, req.appUser!.id))
        .returning();

      res.json({ user: serializeUser(updated), message: 'Profile updated successfully.' });
    } catch (error) {
      console.error('Profile update failed:', error);
      res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  app.get('/api/me/favorites', requireAuth, async (req: AuthRequest, res) => {
    try {
      const favRows = await db
        .select({ propertyId: favorites.propertyId, createdAt: favorites.createdAt })
        .from(favorites)
        .where(eq(favorites.userId, req.appUser!.id))
        .orderBy(desc(favorites.createdAt));

      if (favRows.length === 0) {
        res.json({ properties: [] });
        return;
      }
      const ids = favRows.map((f) => f.propertyId);
      const propRows = await db.select().from(properties).where(inArray(properties.id, ids));
      const orderMap = new Map(favRows.map((f, idx) => [f.propertyId, idx]));
      propRows.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
      const hydrated = await hydrateProperties(propRows, req.appUser!.id);
      res.json({ properties: hydrated });
    } catch (error) {
      console.error('Failed to load favorites:', error);
      res.status(500).json({ error: 'Unable to load saved properties.' });
    }
  });

  app.post('/api/favorites/:propertyId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const propertyId = parseId(req.params.propertyId);
      if (!propertyId) {
        res.status(400).json({ error: 'Invalid property ID.' });
        return;
      }
      const [exists] = await db
        .select({ id: properties.id })
        .from(properties)
        .where(eq(properties.id, propertyId))
        .limit(1);
      if (!exists) {
        res.status(404).json({ error: 'Property not found.' });
        return;
      }
      await db
        .insert(favorites)
        .values({ userId: req.appUser!.id, propertyId })
        .onConflictDoNothing();

      res.json({ saved: true, propertyId });
    } catch (error) {
      console.error('Failed to save property:', error);
      res.status(500).json({ error: 'Unable to save property.' });
    }
  });

  app.delete('/api/favorites/:propertyId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const propertyId = parseId(req.params.propertyId);
      if (!propertyId) {
        res.status(400).json({ error: 'Invalid property ID.' });
        return;
      }
      await db
        .delete(favorites)
        .where(and(eq(favorites.userId, req.appUser!.id), eq(favorites.propertyId, propertyId)));
      res.json({ saved: false, propertyId });
    } catch (error) {
      console.error('Failed to remove favorite:', error);
      res.status(500).json({ error: 'Unable to remove saved property.' });
    }
  });

  app.get('/api/me/inquiries', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select({
          inquiry: inquiries,
          propertyTitle: properties.title,
          propertySlug: properties.slug,
          propertyLocation: properties.location,
        })
        .from(inquiries)
        .innerJoin(properties, eq(inquiries.propertyId, properties.id))
        .where(eq(inquiries.userId, req.appUser!.id))
        .orderBy(desc(inquiries.createdAt));

      res.json({
        inquiries: rows.map((r) => ({
          id: r.inquiry.id,
          propertyId: r.inquiry.propertyId,
          propertyTitle: r.propertyTitle,
          propertySlug: r.propertySlug,
          propertyLocation: r.propertyLocation,
          userId: r.inquiry.userId,
          fullName: r.inquiry.fullName,
          email: r.inquiry.email,
          phone: r.inquiry.phone,
          message: r.inquiry.message,
          preferredDate: r.inquiry.preferredDate,
          status: r.inquiry.status,
          adminNotes: r.inquiry.adminNotes,
          createdAt: r.inquiry.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('Failed to load user inquiries:', error);
      res.status(500).json({ error: 'Unable to load your inquiries.' });
    }
  });

  // =========================================================
  // ADMIN API ROUTES (requireAdmin)
  // =========================================================

  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      await ensureSeeded();
      const [
        totalProps,
        activeProps,
        soldRentedProps,
        featuredProps,
        customerCount,
        inquiryCount,
        newInqCount,
        unreadMsgCount,
        statusRows,
        typeCounts,
        typeRows,
        recentInqRows,
        recentPropRows,
      ] = await Promise.all([
        db.select({ value: count() }).from(properties),
        db
          .select({ value: count() })
          .from(properties)
          .where(or(eq(properties.status, 'For Sale'), eq(properties.status, 'For Rent'))),
        db
          .select({ value: count() })
          .from(properties)
          .where(or(eq(properties.status, 'Sold'), eq(properties.status, 'Rented'))),
        db.select({ value: count() }).from(properties).where(eq(properties.isFeatured, true)),
        db.select({ value: count() }).from(users).where(eq(users.role, 'customer')),
        db.select({ value: count() }).from(inquiries),
        db.select({ value: count() }).from(inquiries).where(eq(inquiries.status, 'New')),
        db.select({ value: count() }).from(contactMessages).where(eq(contactMessages.status, 'Unread')),
        db
          .select({ status: properties.status, total: count() })
          .from(properties)
          .groupBy(properties.status),
        db
          .select({ propertyTypeId: properties.propertyTypeId, total: count() })
          .from(properties)
          .groupBy(properties.propertyTypeId),
        db.select().from(propertyTypes).orderBy(asc(propertyTypes.sortOrder)),
        db
          .select({
            inquiry: inquiries,
            propertyTitle: properties.title,
            propertySlug: properties.slug,
            propertyLocation: properties.location,
          })
          .from(inquiries)
          .innerJoin(properties, eq(inquiries.propertyId, properties.id))
          .orderBy(desc(inquiries.createdAt))
          .limit(6),
        db.select().from(properties).orderBy(desc(properties.createdAt)).limit(5),
      ]);

      const countByTypeId = new Map(typeCounts.map((c) => [c.propertyTypeId, Number(c.total)]));
      const recentProperties = await hydrateProperties(recentPropRows);

      res.json({
        overview: {
          totalProperties: Number(totalProps[0]?.value ?? 0),
          activeProperties: Number(activeProps[0]?.value ?? 0),
          soldOrRentedProperties: Number(soldRentedProps[0]?.value ?? 0),
          featuredProperties: Number(featuredProps[0]?.value ?? 0),
          totalCustomers: Number(customerCount[0]?.value ?? 0),
          totalInquiries: Number(inquiryCount[0]?.value ?? 0),
          newInquiries: Number(newInqCount[0]?.value ?? 0),
          unreadMessages: Number(unreadMsgCount[0]?.value ?? 0),
          statusBreakdown: statusRows.map((s) => ({ status: s.status, count: Number(s.total) })),
          typeBreakdown: typeRows.map((t) => ({
            name: t.name,
            count: countByTypeId.get(t.id) ?? 0,
          })),
          recentInquiries: recentInqRows.map((r) => ({
            id: r.inquiry.id,
            propertyId: r.inquiry.propertyId,
            propertyTitle: r.propertyTitle,
            propertySlug: r.propertySlug,
            propertyLocation: r.propertyLocation,
            userId: r.inquiry.userId,
            fullName: r.inquiry.fullName,
            email: r.inquiry.email,
            phone: r.inquiry.phone,
            message: r.inquiry.message,
            preferredDate: r.inquiry.preferredDate,
            status: r.inquiry.status,
            adminNotes: r.inquiry.adminNotes,
            createdAt: r.inquiry.createdAt.toISOString(),
          })),
          recentProperties,
        },
      });
    } catch (error) {
      console.error('Failed to load admin overview:', error);
      res.status(500).json({ error: 'Unable to load dashboard overview.' });
    }
  });

  // --- Admin Properties CRUD ---
  app.get('/api/admin/properties', requireAdmin, async (_req, res) => {
    try {
      const rows = await db.select().from(properties).orderBy(desc(properties.createdAt));
      const hydrated = await hydrateProperties(rows);
      res.json({ properties: hydrated });
    } catch (error) {
      console.error('Failed to load admin properties:', error);
      res.status(500).json({ error: 'Unable to load properties.' });
    }
  });

  app.post('/api/admin/properties', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const parsed = propertyCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid property data.' });
        return;
      }

      const [typeRow] = await db
        .select({ id: propertyTypes.id })
        .from(propertyTypes)
        .where(eq(propertyTypes.id, parsed.data.propertyTypeId))
        .limit(1);
      if (!typeRow) {
        res.status(400).json({ error: 'Selected property type does not exist.' });
        return;
      }

      const baseSlug = slugify(parsed.data.title) || 'property';
      const uniqueSlug = `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;
      const yearBuilt =
        parsed.data.yearBuilt === '' || parsed.data.yearBuilt === undefined
          ? null
          : parsed.data.yearBuilt;

      const [created] = await db
        .insert(properties)
        .values({
          title: parsed.data.title,
          slug: uniqueSlug,
          description: parsed.data.description,
          price: parsed.data.price.toFixed(2),
          location: parsed.data.location,
          address: parsed.data.address,
          propertyTypeId: parsed.data.propertyTypeId,
          bedrooms: parsed.data.bedrooms,
          bathrooms: parsed.data.bathrooms,
          areaSqm: parsed.data.areaSqm,
          status: parsed.data.status,
          isFeatured: parsed.data.isFeatured,
          yearBuilt,
          parkingSpaces: parsed.data.parkingSpaces,
          createdBy: req.appUser!.id,
        })
        .returning();

      if (parsed.data.primaryImageUrl && isSafeImageUrl(parsed.data.primaryImageUrl)) {
        await db.insert(propertyImages).values({
          propertyId: created.id,
          imageUrl: parsed.data.primaryImageUrl,
          caption: created.title,
          isPrimary: true,
          sortOrder: 0,
        });
      }

      const [hydrated] = await hydrateProperties([created]);
      res.status(201).json({ property: hydrated });
    } catch (error) {
      console.error('Failed to create property:', error);
      res.status(500).json({ error: 'Unable to create property.' });
    }
  });

  app.put('/api/admin/properties/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid property ID.' });
        return;
      }
      const parsed = propertyUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid property data.' });
        return;
      }

      const updateValues: Partial<typeof properties.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (parsed.data.title !== undefined) updateValues.title = parsed.data.title;
      if (parsed.data.description !== undefined) updateValues.description = parsed.data.description;
      if (parsed.data.price !== undefined) updateValues.price = parsed.data.price.toFixed(2);
      if (parsed.data.location !== undefined) updateValues.location = parsed.data.location;
      if (parsed.data.address !== undefined) updateValues.address = parsed.data.address;
      if (parsed.data.propertyTypeId !== undefined)
        updateValues.propertyTypeId = parsed.data.propertyTypeId;
      if (parsed.data.bedrooms !== undefined) updateValues.bedrooms = parsed.data.bedrooms;
      if (parsed.data.bathrooms !== undefined) updateValues.bathrooms = parsed.data.bathrooms;
      if (parsed.data.areaSqm !== undefined) updateValues.areaSqm = parsed.data.areaSqm;
      if (parsed.data.status !== undefined) updateValues.status = parsed.data.status;
      if (parsed.data.isFeatured !== undefined) updateValues.isFeatured = parsed.data.isFeatured;
      if (parsed.data.parkingSpaces !== undefined)
        updateValues.parkingSpaces = parsed.data.parkingSpaces;
      if (parsed.data.yearBuilt !== undefined) {
        updateValues.yearBuilt = parsed.data.yearBuilt === '' ? null : parsed.data.yearBuilt;
      }

      const [updated] = await db
        .update(properties)
        .set(updateValues)
        .where(eq(properties.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Property not found.' });
        return;
      }

      const [hydrated] = await hydrateProperties([updated]);
      res.json({ property: hydrated });
    } catch (error) {
      console.error('Failed to update property:', error);
      res.status(500).json({ error: 'Unable to update property.' });
    }
  });

  app.delete('/api/admin/properties/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid property ID.' });
        return;
      }
      const imgs = await db
        .select()
        .from(propertyImages)
        .where(eq(propertyImages.propertyId, id));

      const deleted = await db.delete(properties).where(eq(properties.id, id)).returning();
      if (deleted.length === 0) {
        res.status(404).json({ error: 'Property not found.' });
        return;
      }

      await Promise.all(imgs.map((img) => removeUploadFileIfLocal(img.imageUrl)));
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Failed to delete property:', error);
      res.status(500).json({ error: 'Unable to delete property.' });
    }
  });

  // --- Admin Image Uploads & Management ---
  app.post(
    '/api/admin/properties/:id/images',
    requireAdmin,
    (req, res, next) => {
      upload.array('images', 10)(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Invalid image upload.' });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      try {
        const propertyId = parseId(req.params.id);
        if (!propertyId) {
          res.status(400).json({ error: 'Invalid property ID.' });
          return;
        }

        const [prop] = await db
          .select({ id: properties.id })
          .from(properties)
          .where(eq(properties.id, propertyId))
          .limit(1);
        if (!prop) {
          res.status(404).json({ error: 'Property not found.' });
          return;
        }

        const files = (req.files as Express.Multer.File[] | undefined) ?? [];
        const existingImgs = await db
          .select()
          .from(propertyImages)
          .where(eq(propertyImages.propertyId, propertyId));

        const hasPrimary = existingImgs.some((i) => i.isPrimary);
        const startOrder = existingImgs.length;
        const caption =
          typeof req.body?.caption === 'string' ? req.body.caption.trim().slice(0, 200) : '';

        // Support optional image URL addition alongside file uploads
        const directUrl =
          typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';

        const toInsert: (typeof propertyImages.$inferInsert)[] = [];
        files.forEach((file, idx) => {
          toInsert.push({
            propertyId,
            imageUrl: `/uploads/${file.filename}`,
            caption: caption || file.originalname.slice(0, 120),
            isPrimary: !hasPrimary && idx === 0,
            sortOrder: startOrder + idx,
          });
        });

        if (directUrl) {
          if (!isSafeImageUrl(directUrl)) {
            res.status(400).json({ error: 'Please provide a valid HTTP(S) or local image URL.' });
            return;
          }
          toInsert.push({
            propertyId,
            imageUrl: directUrl,
            caption: caption || 'Property photograph',
            isPrimary: !hasPrimary && toInsert.length === 0,
            sortOrder: startOrder + toInsert.length,
          });
        }

        if (toInsert.length === 0) {
          res.status(400).json({ error: 'Please select at least one image file or provide an image URL.' });
          return;
        }

        const inserted = await db.insert(propertyImages).values(toInsert).returning();
        res.status(201).json({ images: inserted });
      } catch (error) {
        console.error('Image upload failed:', error);
        res.status(500).json({ error: 'Unable to save uploaded images.' });
      }
    },
  );

  app.patch('/api/admin/images/:imageId/primary', requireAdmin, async (req, res) => {
    try {
      const imageId = parseId(req.params.imageId);
      if (!imageId) {
        res.status(400).json({ error: 'Invalid image ID.' });
        return;
      }
      const [img] = await db
        .select()
        .from(propertyImages)
        .where(eq(propertyImages.id, imageId))
        .limit(1);
      if (!img) {
        res.status(404).json({ error: 'Image not found.' });
        return;
      }
      await db
        .update(propertyImages)
        .set({ isPrimary: false })
        .where(eq(propertyImages.propertyId, img.propertyId));
      const [updated] = await db
        .update(propertyImages)
        .set({ isPrimary: true })
        .where(eq(propertyImages.id, imageId))
        .returning();

      res.json({ image: updated });
    } catch (error) {
      console.error('Failed to set primary image:', error);
      res.status(500).json({ error: 'Unable to update primary image.' });
    }
  });

  app.delete('/api/admin/images/:imageId', requireAdmin, async (req, res) => {
    try {
      const imageId = parseId(req.params.imageId);
      if (!imageId) {
        res.status(400).json({ error: 'Invalid image ID.' });
        return;
      }
      const [deleted] = await db
        .delete(propertyImages)
        .where(eq(propertyImages.id, imageId))
        .returning();
      if (!deleted) {
        res.status(404).json({ error: 'Image not found.' });
        return;
      }
      await removeUploadFileIfLocal(deleted.imageUrl);

      if (deleted.isPrimary) {
        const remaining = await db
          .select()
          .from(propertyImages)
          .where(eq(propertyImages.propertyId, deleted.propertyId))
          .orderBy(asc(propertyImages.sortOrder))
          .limit(1);
        if (remaining[0]) {
          await db
            .update(propertyImages)
            .set({ isPrimary: true })
            .where(eq(propertyImages.id, remaining[0].id));
        }
      }
      res.json({ deleted: true, id: imageId });
    } catch (error) {
      console.error('Failed to delete image:', error);
      res.status(500).json({ error: 'Unable to delete image.' });
    }
  });

  // --- Admin Users Management ---
  app.get('/api/admin/users', requireAdmin, async (_req, res) => {
    try {
      const rows = await db.select().from(users).orderBy(desc(users.createdAt));
      res.json({ users: rows.map(serializeUser) });
    } catch (error) {
      console.error('Failed to load users:', error);
      res.status(500).json({ error: 'Unable to load users.' });
    }
  });

  app.patch('/api/admin/users/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }
      const parsed = adminUserUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user update.' });
        return;
      }
      if (id === req.appUser!.id) {
        if (parsed.data.role === 'customer') {
          res.status(400).json({ error: 'You cannot remove your own administrator role.' });
          return;
        }
        if (parsed.data.isActive === false) {
          res.status(400).json({ error: 'You cannot deactivate your own account.' });
          return;
        }
      }
      const updateSet: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
      if (parsed.data.fullName !== undefined) updateSet.fullName = parsed.data.fullName;
      if (parsed.data.phone !== undefined) updateSet.phone = parsed.data.phone;
      if (parsed.data.role !== undefined) updateSet.role = parsed.data.role;
      if (parsed.data.isActive !== undefined) updateSet.isActive = parsed.data.isActive;

      const [updated] = await db.update(users).set(updateSet).where(eq(users.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user: serializeUser(updated) });
    } catch (error) {
      console.error('Failed to update user:', error);
      res.status(500).json({ error: 'Unable to update user.' });
    }
  });

  app.delete('/api/admin/users/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }
      if (id === req.appUser!.id) {
        res.status(400).json({ error: 'You cannot delete your own administrator account.' });
        return;
      }
      const deleted = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
      if (deleted.length === 0) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Failed to delete user:', error);
      res.status(500).json({ error: 'Unable to delete user.' });
    }
  });

  // --- Admin Inquiries Management ---
  app.get('/api/admin/inquiries', requireAdmin, async (_req, res) => {
    try {
      const rows = await db
        .select({
          inquiry: inquiries,
          propertyTitle: properties.title,
          propertySlug: properties.slug,
          propertyLocation: properties.location,
        })
        .from(inquiries)
        .innerJoin(properties, eq(inquiries.propertyId, properties.id))
        .orderBy(desc(inquiries.createdAt));

      res.json({
        inquiries: rows.map((r) => ({
          id: r.inquiry.id,
          propertyId: r.inquiry.propertyId,
          propertyTitle: r.propertyTitle,
          propertySlug: r.propertySlug,
          propertyLocation: r.propertyLocation,
          userId: r.inquiry.userId,
          fullName: r.inquiry.fullName,
          email: r.inquiry.email,
          phone: r.inquiry.phone,
          message: r.inquiry.message,
          preferredDate: r.inquiry.preferredDate,
          status: r.inquiry.status,
          adminNotes: r.inquiry.adminNotes,
          createdAt: r.inquiry.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('Failed to load inquiries:', error);
      res.status(500).json({ error: 'Unable to load inquiries.' });
    }
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid inquiry ID.' });
        return;
      }
      const parsed = inquiryUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid inquiry update.' });
        return;
      }
      const updateSet: Partial<typeof inquiries.$inferInsert> = { updatedAt: new Date() };
      if (parsed.data.status !== undefined) updateSet.status = parsed.data.status;
      if (parsed.data.adminNotes !== undefined) updateSet.adminNotes = parsed.data.adminNotes;

      const [updated] = await db
        .update(inquiries)
        .set(updateSet)
        .where(eq(inquiries.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      res.json({ inquiry: updated });
    } catch (error) {
      console.error('Failed to update inquiry:', error);
      res.status(500).json({ error: 'Unable to update inquiry.' });
    }
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid inquiry ID.' });
        return;
      }
      const deleted = await db.delete(inquiries).where(eq(inquiries.id, id)).returning();
      if (deleted.length === 0) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Failed to delete inquiry:', error);
      res.status(500).json({ error: 'Unable to delete inquiry.' });
    }
  });

  // --- Admin Reviews Management ---
  app.get('/api/admin/reviews', requireAdmin, async (_req, res) => {
    try {
      const rows = await db
        .select({
          review: reviews,
          propertyTitle: properties.title,
        })
        .from(reviews)
        .leftJoin(properties, eq(reviews.propertyId, properties.id))
        .orderBy(desc(reviews.createdAt));

      res.json({
        reviews: rows.map((r) => ({
          id: r.review.id,
          propertyId: r.review.propertyId,
          propertyTitle: r.propertyTitle,
          authorName: r.review.authorName,
          authorRole: r.review.authorRole,
          rating: r.review.rating,
          comment: r.review.comment,
          isPublished: r.review.isPublished,
          isDemo: r.review.isDemo,
          createdAt: r.review.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('Failed to load admin reviews:', error);
      res.status(500).json({ error: 'Unable to load reviews.' });
    }
  });

  app.post('/api/admin/reviews', requireAdmin, async (req, res) => {
    try {
      const parsed = reviewCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review data.' });
        return;
      }
      const [created] = await db
        .insert(reviews)
        .values({
          propertyId: parsed.data.propertyId ?? null,
          authorName: parsed.data.authorName,
          authorRole: parsed.data.authorRole,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
          isPublished: parsed.data.isPublished,
          isDemo: parsed.data.isDemo,
        })
        .returning();
      res.status(201).json({ review: created });
    } catch (error) {
      console.error('Failed to create review:', error);
      res.status(500).json({ error: 'Unable to create review.' });
    }
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid review ID.' });
        return;
      }
      const parsed = reviewCreateSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review data.' });
        return;
      }
      const [updated] = await db
        .update(reviews)
        .set(parsed.data)
        .where(eq(reviews.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Review not found.' });
        return;
      }
      res.json({ review: updated });
    } catch (error) {
      console.error('Failed to update review:', error);
      res.status(500).json({ error: 'Unable to update review.' });
    }
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid review ID.' });
        return;
      }
      await db.delete(reviews).where(eq(reviews.id, id));
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Failed to delete review:', error);
      res.status(500).json({ error: 'Unable to delete review.' });
    }
  });

  // --- Admin FAQs Management ---
  app.get('/api/admin/faqs', requireAdmin, async (_req, res) => {
    try {
      const rows = await db.select().from(faqs).orderBy(asc(faqs.sortOrder), asc(faqs.id));
      res.json({ faqs: rows });
    } catch (error) {
      console.error('Failed to load admin FAQs:', error);
      res.status(500).json({ error: 'Unable to load FAQs.' });
    }
  });

  app.post('/api/admin/faqs', requireAdmin, async (req, res) => {
    try {
      const parsed = faqCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid FAQ data.' });
        return;
      }
      const [created] = await db.insert(faqs).values(parsed.data).returning();
      res.status(201).json({ faq: created });
    } catch (error) {
      console.error('Failed to create FAQ:', error);
      res.status(500).json({ error: 'Unable to create FAQ.' });
    }
  });

  app.patch('/api/admin/faqs/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid FAQ ID.' });
        return;
      }
      const parsed = faqCreateSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid FAQ data.' });
        return;
      }
      const [updated] = await db
        .update(faqs)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(faqs.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'FAQ not found.' });
        return;
      }
      res.json({ faq: updated });
    } catch (error) {
      console.error('Failed to update FAQ:', error);
      res.status(500).json({ error: 'Unable to update FAQ.' });
    }
  });

  app.delete('/api/admin/faqs/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid FAQ ID.' });
        return;
      }
      await db.delete(faqs).where(eq(faqs.id, id));
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Failed to delete FAQ:', error);
      res.status(500).json({ error: 'Unable to delete FAQ.' });
    }
  });

  // --- Admin Contact Messages ---
  app.get('/api/admin/contact-messages', requireAdmin, async (_req, res) => {
    try {
      const rows = await db
        .select()
        .from(contactMessages)
        .orderBy(desc(contactMessages.createdAt));
      res.json({
        messages: rows.map((m) => ({
          id: m.id,
          fullName: m.fullName,
          email: m.email,
          phone: m.phone,
          subject: m.subject,
          message: m.message,
          status: m.status,
          createdAt: m.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('Failed to load contact messages:', error);
      res.status(500).json({ error: 'Unable to load contact messages.' });
    }
  });

  app.patch('/api/admin/contact-messages/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid message ID.' });
        return;
      }
      const parsed = contactStatusSchema.safeParse(req.body?.status);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid status.' });
        return;
      }
      const [updated] = await db
        .update(contactMessages)
        .set({ status: parsed.data })
        .where(eq(contactMessages.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Message not found.' });
        return;
      }
      res.json({ message: updated });
    } catch (error) {
      console.error('Failed to update message status:', error);
      res.status(500).json({ error: 'Unable to update message status.' });
    }
  });

  app.delete('/api/admin/contact-messages/:id', requireAdmin, async (req, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid message ID.' });
        return;
      }
      await db.delete(contactMessages).where(eq(contactMessages.id, id));
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Failed to delete message:', error);
      res.status(500).json({ error: 'Unable to delete message.' });
    }
  });

  // --- Admin Settings & Homepage Content ---
  app.get('/api/admin/settings', requireAdmin, async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db
        .select()
        .from(settings)
        .orderBy(asc(settings.groupName), asc(settings.id));
      res.json({ settings: rows });
    } catch (error) {
      console.error('Failed to load settings:', error);
      res.status(500).json({ error: 'Unable to load settings.' });
    }
  });

  app.patch('/api/admin/settings', requireAdmin, async (req, res) => {
    try {
      const parsed = settingUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid settings update payload.' });
        return;
      }
      for (const item of parsed.data.updates) {
        await db
          .insert(settings)
          .values({
            key: item.key,
            value: item.value,
            groupName: 'general',
            label: item.key,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: settings.key,
            set: { value: item.value, updatedAt: new Date() },
          });
      }
      const rows = await db
        .select()
        .from(settings)
        .orderBy(asc(settings.groupName), asc(settings.id));
      res.json({ settings: rows, message: 'Settings saved successfully.' });
    } catch (error) {
      console.error('Failed to save settings:', error);
      res.status(500).json({ error: 'Unable to save settings.' });
    }
  });

  // Unknown API route returns JSON 404
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware or production static serving
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kestrel Estates server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
