// Shared root-relative URL constants for generated architectural photography.
// Never import .jpg assets directly inside server.ts (tsx cannot import images).
export const MEDIA = {
  heroEstate: '/src/assets/images/hero_modern_estate_1798224795205.jpg',
  coastalVilla: '/src/assets/images/prop_coastal_villa_1798224796655.jpg',
  cityApartment: '/src/assets/images/prop_city_apartment_1798224795515.jpg',
  familyHouse: '/src/assets/images/prop_family_house_1798224798002.jpg',
  commercialOffice: '/src/assets/images/prop_commercial_office_1798224798819.jpg',
  developmentLand: '/src/assets/images/prop_development_land_1798224797733.jpg',
} as const;
