import { z } from 'zod';

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const propertyStatusSchema = z.enum(['For Sale', 'For Rent', 'Sold', 'Rented']);
export const inquiryStatusSchema = z.enum(['New', 'In Review', 'Scheduled', 'Closed']);
export const contactStatusSchema = z.enum(['Unread', 'Read', 'Replied']);
export const userRoleSchema = z.enum(['admin', 'customer']);

export const propertyCreateSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(140),
  description: z.string().trim().min(20, 'Description must be at least 20 characters.').max(5000),
  price: z.coerce.number().finite().positive('Price must be greater than zero.').max(1_000_000_000),
  location: z.string().trim().min(2, 'Location is required.').max(120),
  address: z.string().trim().min(4, 'Street address is required.').max(220),
  propertyTypeId: z.coerce.number().int().positive('Please select a property type.'),
  bedrooms: z.coerce.number().int().min(0).max(50).default(0),
  bathrooms: z.coerce.number().int().min(0).max(50).default(0),
  areaSqm: z.coerce.number().int().positive('Area must be greater than zero.').max(1_000_000),
  status: propertyStatusSchema.default('For Sale'),
  isFeatured: z.boolean().default(false),
  yearBuilt: z.union([z.coerce.number().int().min(1800).max(2035), z.null(), z.literal('')]).optional(),
  parkingSpaces: z.coerce.number().int().min(0).max(100).default(0),
  primaryImageUrl: z.string().trim().optional(),
});

export const propertyUpdateSchema = propertyCreateSchema.partial();

export const inquiryCreateSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(180),
  phone: z.string().trim().max(40).default(''),
  message: z.string().trim().min(10, 'Please include a short message (10+ characters).').max(2000),
  preferredDate: z.string().trim().max(40).default(''),
});

export const inquiryUpdateSchema = z.object({
  status: inquiryStatusSchema.optional(),
  adminNotes: z.string().trim().max(2000).optional(),
});

export const contactCreateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(180),
  phone: z.string().trim().max(40).default(''),
  subject: z.string().trim().min(3, 'Subject is required.').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(3000),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  phone: z.string().trim().max(40).default(''),
  bio: z.string().trim().max(600).default(''),
});

export const adminUserUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  role: userRoleSchema.optional(),
  isActive: z.boolean().optional(),
});

export const reviewCreateSchema = z.object({
  propertyId: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
  authorName: z.string().trim().min(2).max(120),
  authorRole: z.string().trim().min(2).max(100).default('Client (Demo)'),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  comment: z.string().trim().min(10).max(1500),
  isPublished: z.boolean().default(true),
  isDemo: z.boolean().default(false),
});

export const faqCreateSchema = z.object({
  category: z.string().trim().min(2).max(80).default('General'),
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(10).max(2500),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isPublished: z.boolean().default(true),
});

export const settingUpdateSchema = z.object({
  updates: z.array(
    z.object({
      key: z.string().trim().min(1).max(100),
      value: z.string().max(4000),
    }),
  ),
});

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}
