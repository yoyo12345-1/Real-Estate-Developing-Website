import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  faqs,
  properties,
  propertyImages,
  propertyTypes,
  reviews,
  settings,
} from './schema.ts';
import { MEDIA } from '../lib/media.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      console.error('Seed failed:', err);
    });
  }
  await seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const existingTypes = await db.select({ value: count() }).from(propertyTypes);
  if ((existingTypes[0]?.value ?? 0) > 0) {
    return;
  }

  console.log('Seeding initial real estate catalog (demonstration records)...');

  const typeSeeds = [
    {
      name: 'Apartments',
      slug: 'apartments',
      description: 'Light-filled urban residences and full-floor penthouses with architectural finishes.',
      sortOrder: 1,
    },
    {
      name: 'Villas',
      slug: 'villas',
      description: 'Private hillside and coastal villas built in stone, lime plaster, and natural timber.',
      sortOrder: 2,
    },
    {
      name: 'Houses',
      slug: 'houses',
      description: 'Detached family homes combining quiet gardens with generous interior proportions.',
      sortOrder: 3,
    },
    {
      name: 'Commercial',
      slug: 'commercial',
      description: 'Boutique mixed-use and ground-floor retail spaces positioned along thriving corridors.',
      sortOrder: 4,
    },
    {
      name: 'Offices',
      slug: 'offices',
      description: 'Flexible studio floors and daylight-rich headquarters designed for modern teams.',
      sortOrder: 5,
    },
    {
      name: 'Land',
      slug: 'land',
      description: 'Serviced residential plots and greenfield parcels ready for bespoke development.',
      sortOrder: 6,
    },
  ];

  const insertedTypes = await db
    .insert(propertyTypes)
    .values(typeSeeds)
    .onConflictDoNothing()
    .returning();

  const allTypes = insertedTypes.length > 0 ? insertedTypes : await db.select().from(propertyTypes);
  const typeBySlug = new Map(allTypes.map((t) => [t.slug, t.id]));

  const propertySeeds = [
    {
      title: 'Limestone Court Residence (Demo Listing)',
      slug: 'limestone-court-residence',
      description:
        'Set behind mature olive trees, Limestone Court balances honed limestone walls with bronze-framed glazing opening onto a full-length reflecting pool. Designed for effortless indoor-outdoor living, the main pavilion houses a double-height reception room, custom oak kitchen, library study, and sheltered garden terrace. Demonstration listing created for showcase purposes.',
      price: '2850000.00',
      location: 'Cotswolds',
      address: '14 Alder Ridge Lane, Burford',
      propertyTypeId: typeBySlug.get('villas')!,
      bedrooms: 5,
      bathrooms: 4,
      areaSqm: 490,
      status: 'For Sale',
      isFeatured: true,
      yearBuilt: 2025,
      parkingSpaces: 3,
      images: [
        { url: MEDIA.heroEstate, caption: 'South twilight elevation & reflecting pool', primary: true },
        { url: MEDIA.coastalVilla, caption: 'Travertine garden terrace pergola', primary: false },
        { url: MEDIA.cityApartment, caption: 'Main reception lounge interior', primary: false },
      ],
    },
    {
      title: 'The Terrace Villa at Olive Grove (Demo Listing)',
      slug: 'terrace-villa-olive-grove',
      description:
        'A sunlit hillside villa framed in lime plaster and natural travertine. Wide timber pergolas cast structured shade across the dining terrace and lap pool overlooking protected coastal hills. Includes three en-suite guest suites, radiant floor cooling, and a private orchard path. Demonstration listing.',
      price: '1940000.00',
      location: 'Bath',
      address: '82 Meadow View Terrace, Lansdown',
      propertyTypeId: typeBySlug.get('villas')!,
      bedrooms: 4,
      bathrooms: 4,
      areaSqm: 385,
      status: 'For Sale',
      isFeatured: true,
      yearBuilt: 2024,
      parkingSpaces: 2,
      images: [
        { url: MEDIA.coastalVilla, caption: 'Pool terrace and oak pergola', primary: true },
        { url: MEDIA.heroEstate, caption: 'Evening courtyard lighting', primary: false },
      ],
    },
    {
      title: 'Alderhouse Corner Penthouse (Demo Listing)',
      slug: 'alderhouse-corner-penthouse',
      description:
        'Occupying the full top floor of Alderhouse, this corner residence offers dual-aspect skyline views through floor-to-ceiling dark steel glazing. Wide-plank smoked oak floors, a monolithic travertine fireplace, and private lift access define the calm interior. Demonstration listing.',
      price: '1320000.00',
      location: 'London',
      address: 'Penthouse B, 28 Mercer Row, Clerkenwell',
      propertyTypeId: typeBySlug.get('apartments')!,
      bedrooms: 3,
      bathrooms: 3,
      areaSqm: 224,
      status: 'For Sale',
      isFeatured: true,
      yearBuilt: 2025,
      parkingSpaces: 1,
      images: [
        { url: MEDIA.cityApartment, caption: 'Corner living salon overlooking skyline', primary: true },
        { url: MEDIA.commercialOffice, caption: 'Building sandstone entrance plaza', primary: false },
      ],
    },
    {
      title: 'Sandstone Gable House (Demo Listing)',
      slug: 'sandstone-gable-house',
      description:
        'A contemporary four-bedroom family house crafted in pale sand brick and natural larch cladding. A slate stone walkway leads through ornamental grasses into an airy kitchen-dining wing, upper balcony suite, and secluded woodland garden. Demonstration listing.',
      price: '985000.00',
      location: 'Oxford',
      address: '7 Orchard End, Woodstock',
      propertyTypeId: typeBySlug.get('houses')!,
      bedrooms: 4,
      bathrooms: 3,
      areaSqm: 268,
      status: 'For Sale',
      isFeatured: true,
      yearBuilt: 2024,
      parkingSpaces: 2,
      images: [
        { url: MEDIA.familyHouse, caption: 'Front brick and timber elevation', primary: true },
        { url: MEDIA.developmentLand, caption: 'Adjacent meadow aspect', primary: false },
      ],
    },
    {
      title: 'St. Jude Courtyard Offices (Demo Listing)',
      slug: 'st-jude-courtyard-offices',
      description:
        'Low-rise boutique commercial offices clad in pale sandstone with deep teal-slate bronze mullions. Features a double-height timber lobby, landscaped public courtyard, raised access flooring, rooftop terrace, and high-efficiency heat recovery. Demonstration listing.',
      price: '18500.00',
      location: 'Bristol',
      address: '101 Harbour Quarter, Redcliffe',
      propertyTypeId: typeBySlug.get('offices')!,
      bedrooms: 0,
      bathrooms: 4,
      areaSqm: 640,
      status: 'For Rent',
      isFeatured: false,
      yearBuilt: 2025,
      parkingSpaces: 8,
      images: [
        { url: MEDIA.commercialOffice, caption: 'Sandstone facade and landscaped plaza', primary: true },
        { url: MEDIA.cityApartment, caption: 'Example executive suite finish', primary: false },
      ],
    },
    {
      title: 'Westbrook Ridge Development Parcel (Demo Listing)',
      slug: 'westbrook-ridge-development-parcel',
      description:
        'A gently sloping 4.2-acre greenfield parcel bordered by mature oak and cypress shelterbelts overlooking the valley floor. Road frontage, mains water, and electrical easements are documented for residential development feasibility. Demonstration listing.',
      price: '1450000.00',
      location: 'Cotswolds',
      address: 'Plot 3, Westbrook Ridge Road, Stow',
      propertyTypeId: typeBySlug.get('land')!,
      bedrooms: 0,
      bathrooms: 0,
      areaSqm: 16990,
      status: 'For Sale',
      isFeatured: false,
      yearBuilt: null,
      parkingSpaces: 0,
      images: [
        { url: MEDIA.developmentLand, caption: 'Elevated aerial aspect of valley parcel', primary: true },
      ],
    },
    {
      title: 'Clerkenwell Loft Apartment (Demo Listing)',
      slug: 'clerkenwell-loft-apartment',
      description:
        'Refined two-bedroom apartment available for long-term lease in a quiet architectural block. Highlights include tall casement windows, bespoke joinery, underfloor heating, and concierge parcel service within walking distance of rail links. Demonstration listing.',
      price: '4200.00',
      location: 'London',
      address: 'Apartment 4C, 28 Mercer Row, Clerkenwell',
      propertyTypeId: typeBySlug.get('apartments')!,
      bedrooms: 2,
      bathrooms: 2,
      areaSqm: 128,
      status: 'For Rent',
      isFeatured: false,
      yearBuilt: 2024,
      parkingSpaces: 1,
      images: [
        { url: MEDIA.cityApartment, caption: 'Open-plan living room and terrace view', primary: true },
      ],
    },
    {
      title: 'Harbour Walk Retail Pavilion (Demo Listing)',
      slug: 'harbour-walk-retail-pavilion',
      description:
        'Corner ground-floor commercial unit with double-height glazing facing a landscaped pedestrian plaza. Suitable for architectural showrooms, galleries, or specialty hospitality overlooking the courtyard. Demonstration listing.',
      price: '1150000.00',
      location: 'Bristol',
      address: 'Unit 2, 101 Harbour Quarter, Redcliffe',
      propertyTypeId: typeBySlug.get('commercial')!,
      bedrooms: 0,
      bathrooms: 2,
      areaSqm: 310,
      status: 'For Sale',
      isFeatured: false,
      yearBuilt: 2025,
      parkingSpaces: 3,
      images: [
        { url: MEDIA.commercialOffice, caption: 'Plaza frontage and glazed double-height bay', primary: true },
      ],
    },
    {
      title: 'Cedar Lane Town House (Demo Listing)',
      slug: 'cedar-lane-town-house',
      description:
        'Recently completed three-bedroom detached home arranged over two serene floors. Natural cedar soffits, acoustic triple glazing, and a south-facing walled lawn make this an exemplary low-energy residence. Previously sold demonstration record.',
      price: '845000.00',
      location: 'Cambridge',
      address: '19 Cedar Lane, Grantchester',
      propertyTypeId: typeBySlug.get('houses')!,
      bedrooms: 3,
      bathrooms: 2,
      areaSqm: 196,
      status: 'Sold',
      isFeatured: false,
      yearBuilt: 2023,
      parkingSpaces: 2,
      images: [
        { url: MEDIA.familyHouse, caption: 'Completed exterior and stone path', primary: true },
      ],
    },
  ];

  for (const prop of propertySeeds) {
    const { images, ...propData } = prop;
    const inserted = await db
      .insert(properties)
      .values(propData)
      .onConflictDoNothing()
      .returning();

    const targetProperty =
      inserted[0] ??
      (await db.select().from(properties).where(eq(properties.slug, prop.slug)).limit(1))[0];

    if (targetProperty && images.length > 0) {
      await db.insert(propertyImages).values(
        images.map((img, index) => ({
          propertyId: targetProperty.id,
          imageUrl: img.url,
          caption: img.caption,
          isPrimary: img.primary,
          sortOrder: index,
        })),
      );
    }
  }

  await db.insert(reviews).values([
    {
      authorName: 'Sample Homebuyer (Demo)',
      authorRole: 'Demonstration Entry — Villa Buyer',
      rating: 5,
      comment:
        'Clear documentation, unhurried site visits, and thoughtful architectural details throughout the handover process. (Demonstration review placeholder.)',
      isPublished: true,
      isDemo: true,
    },
    {
      authorName: 'Sample Commercial Tenant (Demo)',
      authorRole: 'Demonstration Entry — Office Lease',
      rating: 5,
      comment:
        'Natural daylight and acoustic insulation immediately improved how our studio works every day. Responsive management from inquiry to move-in. (Demonstration review placeholder.)',
      isPublished: true,
      isDemo: true,
    },
    {
      authorName: 'Sample Land Partner (Demo)',
      authorRole: 'Demonstration Entry — Parcel Acquisition',
      rating: 5,
      comment:
        'Every planning constraint, boundary survey, and utility note was organized transparently prior to signing. (Demonstration review placeholder.)',
      isPublished: true,
      isDemo: true,
    },
  ]);

  await db.insert(faqs).values([
    {
      category: 'Buying & Leasing',
      question: 'How do I schedule a private property viewing?',
      answer:
        'Open any listing page and complete the property inquiry form with your preferred viewing date. Our development advisory team tracks every inquiry inside your customer dashboard and confirms access within one business day.',
      sortOrder: 1,
      isPublished: true,
    },
    {
      category: 'Buying & Leasing',
      question: 'Can I save properties and compare them later?',
      answer:
        'Yes. Sign in with your account and click the save icon on any property card or detail page. All saved homes, commercial units, and land parcels remain available in your Saved Properties dashboard.',
      sortOrder: 2,
      isPublished: true,
    },
    {
      category: 'Search & Filters',
      question: 'Do multiple search filters combine together?',
      answer:
        'Yes. Location, property type, status (For Sale, For Rent, Sold, Rented), price range, bedrooms, bathrooms, floor or parcel area, and featured status all query our relational database together with live sorting and pagination.',
      sortOrder: 3,
      isPublished: true,
    },
    {
      category: 'Development Process',
      question: 'Are listings marked "Demo" real properties for sale?',
      answer:
        'No. The starter catalog ships with clearly marked demonstration listings, placeholder reviews, and illustrative statistics so you can test the full platform immediately. Administrators can edit or replace every record from the Admin Dashboard.',
      sortOrder: 4,
      isPublished: true,
    },
    {
      category: 'Accounts & Security',
      question: 'How is administrator access protected?',
      answer:
        'Every protected customer and administrator API route verifies a signed authentication token server-side and checks the user role and active status directly against the PostgreSQL users table.',
      sortOrder: 5,
      isPublished: true,
    },
    {
      category: 'Accounts & Security',
      question: 'Can administrators upload multiple images per property?',
      answer:
        'Yes. Inside the Admin Dashboard property editor, administrators can upload multiple JPEG, PNG, or WebP images, preview them, assign a primary cover photograph, and remove unused images safely.',
      sortOrder: 6,
      isPublished: true,
    },
  ]);

  await db
    .insert(settings)
    .values([
      {
        key: 'company_name',
        value: 'Kestrel Estates',
        groupName: 'brand',
        label: 'Brand / Company Name',
      },
      {
        key: 'hero_headline',
        value: 'Residences and spaces shaped for lasting calm',
        groupName: 'homepage',
        label: 'Hero Headline',
      },
      {
        key: 'hero_subtitle',
        value:
          'Explore architectural apartments, stone villas, detached homes, boutique offices, and serviced land parcels across regional developments.',
        groupName: 'homepage',
        label: 'Hero Subtitle',
      },
      {
        key: 'about_headline',
        value: 'Built with natural materials and honest proportions',
        groupName: 'homepage',
        label: 'About Section Headline',
      },
      {
        key: 'about_body',
        value:
          'Kestrel Estates plans and delivers residential, commercial, and land developments rooted in daylight, thermal efficiency, and enduring site craft. All figures, listings, and reviews shown in this initial workspace are clearly marked demonstration entries ready to be replaced from the Admin Dashboard.',
        groupName: 'homepage',
        label: 'About Section Body',
      },
      {
        key: 'stat_delivered_value',
        value: '9',
        groupName: 'stats',
        label: 'Statistic 1 Value (Demo)',
      },
      {
        key: 'stat_delivered_label',
        value: 'Demo Listings Active',
        groupName: 'stats',
        label: 'Statistic 1 Label',
      },
      {
        key: 'stat_pipeline_value',
        value: '6',
        groupName: 'stats',
        label: 'Statistic 2 Value (Demo)',
      },
      {
        key: 'stat_pipeline_label',
        value: 'Property Categories',
        groupName: 'stats',
        label: 'Statistic 2 Label',
      },
      {
        key: 'stat_regions_value',
        value: '5',
        groupName: 'stats',
        label: 'Statistic 3 Value (Demo)',
      },
      {
        key: 'stat_regions_label',
        value: 'Showcase Regions',
        groupName: 'stats',
        label: 'Statistic 3 Label',
      },
      {
        key: 'stat_occupancy_value',
        value: '100%',
        groupName: 'stats',
        label: 'Statistic 4 Value (Demo)',
      },
      {
        key: 'stat_occupancy_label',
        value: 'Database-Backed CRUD',
        groupName: 'stats',
        label: 'Statistic 4 Label',
      },
      {
        key: 'contact_email',
        value: 'enquiries@kestrel-estates.example',
        groupName: 'contact',
        label: 'Contact Email',
      },
      {
        key: 'contact_phone',
        value: '+44 (0) 20 7946 0198',
        groupName: 'contact',
        label: 'Contact Phone',
      },
      {
        key: 'office_address',
        value: '28 Mercer Row, Clerkenwell, London EC1R 0AX (Demo Address)',
        groupName: 'contact',
        label: 'Office Address',
      },
      {
        key: 'office_hours',
        value: 'Mon – Fri: 09:00 – 18:00 · Sat by appointment',
        groupName: 'contact',
        label: 'Office Hours',
      },
      {
        key: 'demo_notice',
        value:
          'Showcase catalog uses demonstration listings, sample reviews, and placeholder contact details.',
        groupName: 'brand',
        label: 'Demonstration Notice',
      },
    ])
    .onConflictDoNothing();

  console.log('Seed complete.');
}
