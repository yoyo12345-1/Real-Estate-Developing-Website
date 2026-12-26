-- Kestrel Estates — MySQL / MariaDB Schema & Starter Data for InfinityFree
-- Import this file via phpMyAdmin into your InfinityFree database.

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uid` VARCHAR(128) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `full_name` VARCHAR(160) NOT NULL DEFAULT '',
  `phone` VARCHAR(64) NOT NULL DEFAULT '',
  `bio` TEXT NOT NULL,
  `avatar_url` VARCHAR(512) NOT NULL DEFAULT '',
  `role` ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_uid_unique` (`uid`),
  KEY `users_email_idx` (`email`),
  KEY `users_role_idx` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `property_types` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(100) NOT NULL,
  `description` TEXT NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `property_types_name_unique` (`name`),
  UNIQUE KEY `property_types_slug_unique` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `properties` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `price` DECIMAL(14,2) NOT NULL,
  `location` VARCHAR(140) NOT NULL,
  `address` VARCHAR(240) NOT NULL,
  `property_type_id` INT UNSIGNED NOT NULL,
  `bedrooms` INT NOT NULL DEFAULT 0,
  `bathrooms` INT NOT NULL DEFAULT 0,
  `area_sqm` INT NOT NULL DEFAULT 0,
  `status` ENUM('For Sale', 'For Rent', 'Sold', 'Rented') NOT NULL DEFAULT 'For Sale',
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `year_built` INT NULL DEFAULT NULL,
  `parking_spaces` INT NOT NULL DEFAULT 0,
  `created_by` INT UNSIGNED NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `properties_slug_unique` (`slug`),
  KEY `properties_type_idx` (`property_type_id`),
  KEY `properties_status_idx` (`status`),
  KEY `properties_featured_idx` (`is_featured`),
  KEY `properties_location_idx` (`location`),
  KEY `properties_price_idx` (`price`),
  CONSTRAINT `fk_properties_type` FOREIGN KEY (`property_type_id`) REFERENCES `property_types` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_properties_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `property_images` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `property_id` INT UNSIGNED NOT NULL,
  `image_url` VARCHAR(512) NOT NULL,
  `caption` VARCHAR(255) NOT NULL DEFAULT '',
  `is_primary` TINYINT(1) NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `property_images_property_idx` (`property_id`),
  CONSTRAINT `fk_property_images_property` FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `favorites` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `property_id` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `favorites_user_property_unique` (`user_id`, `property_id`),
  KEY `favorites_user_idx` (`user_id`),
  CONSTRAINT `fk_favorites_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_favorites_property` FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `inquiries` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `property_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NULL DEFAULT NULL,
  `full_name` VARCHAR(160) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(64) NOT NULL DEFAULT '',
  `message` TEXT NOT NULL,
  `preferred_date` VARCHAR(64) NOT NULL DEFAULT '',
  `status` ENUM('New', 'In Review', 'Scheduled', 'Closed') NOT NULL DEFAULT 'New',
  `admin_notes` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `inquiries_property_idx` (`property_id`),
  KEY `inquiries_user_idx` (`user_id`),
  KEY `inquiries_status_idx` (`status`),
  CONSTRAINT `fk_inquiries_property` FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_inquiries_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `reviews` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `property_id` INT UNSIGNED NULL DEFAULT NULL,
  `user_id` INT UNSIGNED NULL DEFAULT NULL,
  `author_name` VARCHAR(160) NOT NULL,
  `author_role` VARCHAR(140) NOT NULL DEFAULT 'Property Buyer',
  `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `comment` TEXT NOT NULL,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `is_demo` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `reviews_published_idx` (`is_published`),
  CONSTRAINT `fk_reviews_property` FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_reviews_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `faqs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category` VARCHAR(100) NOT NULL DEFAULT 'General',
  `question` VARCHAR(320) NOT NULL,
  `answer` TEXT NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contact_messages` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(160) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(64) NOT NULL DEFAULT '',
  `subject` VARCHAR(191) NOT NULL,
  `message` TEXT NOT NULL,
  `status` ENUM('Unread', 'Read', 'Replied') NOT NULL DEFAULT 'Unread',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `key` VARCHAR(120) NOT NULL,
  `value` TEXT NOT NULL,
  `group_name` VARCHAR(80) NOT NULL DEFAULT 'general',
  `label` VARCHAR(160) NOT NULL DEFAULT '',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `settings_key_unique` (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed Property Types
INSERT IGNORE INTO `property_types` (`id`, `name`, `slug`, `description`, `sort_order`) VALUES
(1, 'Apartments', 'apartments', 'Light-filled urban residences and full-floor penthouses with architectural finishes.', 1),
(2, 'Villas', 'villas', 'Private hillside and coastal villas built in stone, lime plaster, and natural timber.', 2),
(3, 'Houses', 'houses', 'Detached family homes combining quiet gardens with generous interior proportions.', 3),
(4, 'Commercial', 'commercial', 'Boutique mixed-use and ground-floor retail spaces positioned along thriving corridors.', 4),
(5, 'Offices', 'offices', 'Flexible studio floors and daylight-rich headquarters designed for modern teams.', 5),
(6, 'Land', 'land', 'Serviced residential plots and greenfield parcels ready for bespoke development.', 6);

-- Seed Demo Properties
INSERT IGNORE INTO `properties` (`id`, `title`, `slug`, `description`, `price`, `location`, `address`, `property_type_id`, `bedrooms`, `bathrooms`, `area_sqm`, `status`, `is_featured`, `year_built`, `parking_spaces`) VALUES
(1, 'Limestone Court Residence (Demo Listing)', 'limestone-court-residence', 'Set behind mature olive trees, Limestone Court balances honed limestone walls with bronze-framed glazing opening onto a full-length reflecting pool. Designed for effortless indoor-outdoor living, the main pavilion houses a double-height reception room, custom oak kitchen, library study, and sheltered garden terrace. Demonstration listing created for showcase purposes.', 2850000.00, 'Cotswolds', '14 Alder Ridge Lane, Burford', 2, 5, 4, 490, 'For Sale', 1, 2025, 3),
(2, 'The Terrace Villa at Olive Grove (Demo Listing)', 'terrace-villa-olive-grove', 'A sunlit hillside villa framed in lime plaster and natural travertine. Wide timber pergolas cast structured shade across the dining terrace and lap pool overlooking protected coastal hills. Includes three en-suite guest suites, radiant floor cooling, and a private orchard path. Demonstration listing.', 1940000.00, 'Bath', '82 Meadow View Terrace, Lansdown', 2, 4, 4, 385, 'For Sale', 1, 2024, 2),
(3, 'Alderhouse Corner Penthouse (Demo Listing)', 'alderhouse-corner-penthouse', 'Occupying the full top floor of Alderhouse, this corner residence offers dual-aspect skyline views through floor-to-ceiling dark steel glazing. Wide-plank smoked oak floors, a monolithic travertine fireplace, and private lift access define the calm interior. Demonstration listing.', 1320000.00, 'London', 'Penthouse B, 28 Mercer Row, Clerkenwell', 1, 3, 3, 224, 'For Sale', 1, 2025, 1),
(4, 'Sandstone Gable House (Demo Listing)', 'sandstone-gable-house', 'A contemporary four-bedroom family house crafted in pale sand brick and natural larch cladding. A slate stone walkway leads through ornamental grasses into an airy kitchen-dining wing, upper balcony suite, and secluded woodland garden. Demonstration listing.', 985000.00, 'Oxford', '7 Orchard End, Woodstock', 3, 4, 3, 268, 'For Sale', 1, 2024, 2),
(5, 'St. Jude Courtyard Offices (Demo Listing)', 'st-jude-courtyard-offices', 'Low-rise boutique commercial offices clad in pale sandstone with deep teal-slate bronze mullions. Features a double-height timber lobby, landscaped public courtyard, raised access flooring, rooftop terrace, and high-efficiency heat recovery. Demonstration listing.', 18500.00, 'Bristol', '101 Harbour Quarter, Redcliffe', 5, 0, 4, 640, 'For Rent', 0, 2025, 8),
(6, 'Westbrook Ridge Development Parcel (Demo Listing)', 'westbrook-ridge-development-parcel', 'A gently sloping 4.2-acre greenfield parcel bordered by mature oak and cypress shelterbelts overlooking the valley floor. Road frontage, mains water, and electrical easements are documented for residential development feasibility. Demonstration listing.', 1450000.00, 'Cotswolds', 'Plot 3, Westbrook Ridge Road, Stow', 6, 0, 0, 16990, 'For Sale', 0, NULL, 0),
(7, 'Clerkenwell Loft Apartment (Demo Listing)', 'clerkenwell-loft-apartment', 'Refined two-bedroom apartment available for long-term lease in a quiet architectural block. Highlights include tall casement windows, bespoke joinery, underfloor heating, and concierge parcel service within walking distance of rail links. Demonstration listing.', 4200.00, 'London', 'Apartment 4C, 28 Mercer Row, Clerkenwell', 1, 2, 2, 128, 'For Rent', 0, 2024, 1),
(8, 'Harbour Walk Retail Pavilion (Demo Listing)', 'harbour-walk-retail-pavilion', 'Corner ground-floor commercial unit with double-height glazing facing a landscaped pedestrian plaza. Suitable for architectural showrooms, galleries, or specialty hospitality overlooking the courtyard. Demonstration listing.', 1150000.00, 'Bristol', 'Unit 2, 101 Harbour Quarter, Redcliffe', 4, 0, 2, 310, 'For Sale', 0, 2025, 3),
(9, 'Cedar Lane Town House (Demo Listing)', 'cedar-lane-town-house', 'Recently completed three-bedroom detached home arranged over two serene floors. Natural cedar soffits, acoustic triple glazing, and a south-facing walled lawn make this an exemplary low-energy residence. Previously sold demonstration record.', 845000.00, 'Cambridge', '19 Cedar Lane, Grantchester', 3, 3, 2, 196, 'Sold', 0, 2023, 2);

-- Seed Property Images
INSERT IGNORE INTO `property_images` (`id`, `property_id`, `image_url`, `caption`, `is_primary`, `sort_order`) VALUES
(1, 1, '/src/assets/images/hero_modern_estate_1798224795205.jpg', 'South twilight elevation & reflecting pool', 1, 0),
(2, 1, '/src/assets/images/prop_coastal_villa_1798224796655.jpg', 'Travertine garden terrace pergola', 0, 1),
(3, 1, '/src/assets/images/prop_city_apartment_1798224795515.jpg', 'Main reception lounge interior', 0, 2),
(4, 2, '/src/assets/images/prop_coastal_villa_1798224796655.jpg', 'Pool terrace and oak pergola', 1, 0),
(5, 2, '/src/assets/images/hero_modern_estate_1798224795205.jpg', 'Evening courtyard lighting', 0, 1),
(6, 3, '/src/assets/images/prop_city_apartment_1798224795515.jpg', 'Corner living salon overlooking skyline', 1, 0),
(7, 3, '/src/assets/images/prop_commercial_office_1798224798819.jpg', 'Building sandstone entrance plaza', 0, 1),
(8, 4, '/src/assets/images/prop_family_house_1798224798002.jpg', 'Front brick and timber elevation', 1, 0),
(9, 4, '/src/assets/images/prop_development_land_1798224797733.jpg', 'Adjacent meadow aspect', 0, 1),
(10, 5, '/src/assets/images/prop_commercial_office_1798224798819.jpg', 'Sandstone facade and landscaped plaza', 1, 0),
(11, 5, '/src/assets/images/prop_city_apartment_1798224795515.jpg', 'Example executive suite finish', 0, 1),
(12, 6, '/src/assets/images/prop_development_land_1798224797733.jpg', 'Elevated aerial aspect of valley parcel', 1, 0),
(13, 7, '/src/assets/images/prop_city_apartment_1798224795515.jpg', 'Open-plan living room and terrace view', 1, 0),
(14, 8, '/src/assets/images/prop_commercial_office_1798224798819.jpg', 'Plaza frontage and glazed double-height bay', 1, 0),
(15, 9, '/src/assets/images/prop_family_house_1798224798002.jpg', 'Completed exterior and stone path', 1, 0);

-- Seed Reviews
INSERT IGNORE INTO `reviews` (`id`, `author_name`, `author_role`, `rating`, `comment`, `is_published`, `is_demo`) VALUES
(1, 'Sample Homebuyer (Demo)', 'Demonstration Entry — Villa Buyer', 5, 'Clear documentation, unhurried site visits, and thoughtful architectural details throughout the handover process. (Demonstration review placeholder.)', 1, 1),
(2, 'Sample Commercial Tenant (Demo)', 'Demonstration Entry — Office Lease', 5, 'Natural daylight and acoustic insulation immediately improved how our studio works every day. Responsive management from inquiry to move-in. (Demonstration review placeholder.)', 1, 1),
(3, 'Sample Land Partner (Demo)', 'Demonstration Entry — Parcel Acquisition', 5, 'Every planning constraint, boundary survey, and utility note was organized transparently prior to signing. (Demonstration review placeholder.)', 1, 1);

-- Seed FAQs
INSERT IGNORE INTO `faqs` (`id`, `category`, `question`, `answer`, `sort_order`, `is_published`) VALUES
(1, 'Buying & Leasing', 'How do I schedule a private property viewing?', 'Open any listing page and complete the property inquiry form with your preferred viewing date. Our development advisory team tracks every inquiry inside your customer dashboard and confirms access within one business day.', 1, 1),
(2, 'Buying & Leasing', 'Can I save properties and compare them later?', 'Yes. Sign in with your account and click the save icon on any property card or detail page. All saved homes, commercial units, and land parcels remain available in your Saved Properties dashboard.', 2, 1),
(3, 'Search & Filters', 'Do multiple search filters combine together?', 'Yes. Location, property type, status (For Sale, For Rent, Sold, Rented), price range, bedrooms, bathrooms, floor or parcel area, and featured status all query our relational database together with live sorting and pagination.', 3, 1),
(4, 'Development Process', 'Are listings marked "Demo" real properties for sale?', 'No. The starter catalog ships with clearly marked demonstration listings, placeholder reviews, and illustrative statistics so you can test the full platform immediately. Administrators can edit or replace every record from the Admin Dashboard.', 4, 1),
(5, 'Accounts & Security', 'How is administrator access protected?', 'Every protected customer and administrator API route verifies a signed authentication token server-side and checks the user role and active status directly against the users table.', 5, 1),
(6, 'Accounts & Security', 'Can administrators upload multiple images per property?', 'Yes. Inside the Admin Dashboard property editor, administrators can upload JPEG, PNG, or WebP images, preview them, assign a primary cover photograph, and remove unused images safely.', 6, 1);

-- Seed Site Settings
INSERT IGNORE INTO `settings` (`key`, `value`, `group_name`, `label`) VALUES
('company_name', 'Kestrel Estates', 'brand', 'Brand / Company Name'),
('hero_headline', 'Residences and spaces shaped for lasting calm', 'homepage', 'Hero Headline'),
('hero_subtitle', 'Explore architectural apartments, stone villas, detached homes, boutique offices, and serviced land parcels across regional developments.', 'homepage', 'Hero Subtitle'),
('about_headline', 'Built with natural materials and honest proportions', 'homepage', 'About Section Headline'),
('about_body', 'Kestrel Estates plans and delivers residential, commercial, and land developments rooted in daylight, thermal efficiency, and enduring site craft. All figures, listings, and reviews shown in this initial workspace are clearly marked demonstration entries ready to be replaced from the Admin Dashboard.', 'homepage', 'About Section Body'),
('stat_delivered_value', '9', 'stats', 'Statistic 1 Value (Demo)'),
('stat_delivered_label', 'Demo Listings Active', 'stats', 'Statistic 1 Label'),
('stat_pipeline_value', '6', 'stats', 'Statistic 2 Value (Demo)'),
('stat_pipeline_label', 'Property Categories', 'stats', 'Statistic 2 Label'),
('stat_regions_value', '5', 'stats', 'Statistic 3 Value (Demo)'),
('stat_regions_label', 'Showcase Regions', 'stats', 'Statistic 3 Label'),
('stat_occupancy_value', '100%', 'stats', 'Statistic 4 Value (Demo)'),
('stat_occupancy_label', 'Database-Backed CRUD', 'stats', 'Statistic 4 Label'),
('contact_email', 'enquiries@kestrel-estates.example', 'contact', 'Contact Email'),
('contact_phone', '+44 (0) 20 7946 0198', 'contact', 'Contact Phone'),
('office_address', '28 Mercer Row, Clerkenwell, London EC1R 0AX (Demo Address)', 'contact', 'Office Address'),
('office_hours', 'Mon – Fri: 09:00 – 18:00 · Sat by appointment', 'contact', 'Office Hours'),
('demo_notice', 'Showcase catalog uses demonstration listings, sample reviews, and placeholder contact details.', 'brand', 'Demonstration Notice');

SET FOREIGN_KEY_CHECKS = 1;
