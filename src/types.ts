export type UserRole = 'admin' | 'customer';
export type PropertyStatus = 'For Sale' | 'For Rent' | 'Sold' | 'Rented';
export type InquiryStatus = 'New' | 'In Review' | 'Scheduled' | 'Closed';
export type ContactStatus = 'Unread' | 'Read' | 'Replied';

export interface AppUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  bio: string;
  avatarUrl: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface PropertyType {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  propertyCount?: number;
}

export interface PropertyImage {
  id: number;
  propertyId: number;
  imageUrl: string;
  caption: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface PropertyItem {
  id: number;
  title: string;
  slug: string;
  description: string;
  price: number;
  location: string;
  address: string;
  propertyTypeId: number;
  propertyTypeName?: string;
  propertyTypeSlug?: string;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  status: PropertyStatus;
  isFeatured: boolean;
  yearBuilt: number | null;
  parkingSpaces: number;
  primaryImage: string;
  images?: PropertyImage[];
  isFavorited?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface InquiryItem {
  id: number;
  propertyId: number;
  propertyTitle?: string;
  propertySlug?: string;
  propertyLocation?: string;
  propertyImage?: string;
  userId: number | null;
  fullName: string;
  email: string;
  phone: string;
  message: string;
  preferredDate: string;
  status: InquiryStatus;
  adminNotes: string;
  createdAt: string;
}

export interface ReviewItem {
  id: number;
  propertyId: number | null;
  propertyTitle?: string | null;
  authorName: string;
  authorRole: string;
  rating: number;
  comment: string;
  isPublished: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface FaqItem {
  id: number;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
}

export interface ContactMessageItem {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: ContactStatus;
  createdAt: string;
}

export interface SettingItem {
  id: number;
  key: string;
  value: string;
  groupName: string;
  label: string;
}

export interface SiteSettingsMap {
  company_name?: string;
  hero_headline?: string;
  hero_subtitle?: string;
  hero_cta_label?: string;
  about_headline?: string;
  about_body?: string;
  contact_email?: string;
  contact_phone?: string;
  office_address?: string;
  office_hours?: string;
  stat_delivered_label?: string;
  stat_delivered_value?: string;
  stat_pipeline_label?: string;
  stat_pipeline_value?: string;
  stat_regions_label?: string;
  stat_regions_value?: string;
  stat_occupancy_label?: string;
  stat_occupancy_value?: string;
  demo_notice?: string;
  [key: string]: string | undefined;
}

export interface AdminOverview {
  totalProperties: number;
  activeProperties: number;
  soldOrRentedProperties: number;
  featuredProperties: number;
  totalCustomers: number;
  totalInquiries: number;
  newInquiries: number;
  unreadMessages: number;
  statusBreakdown: { status: string; count: number }[];
  typeBreakdown: { name: string; count: number }[];
  recentInquiries: InquiryItem[];
  recentProperties: PropertyItem[];
}
