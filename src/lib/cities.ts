export interface SeedCity {
  slug: string;
  name: string;
  state: string;
  isActive: boolean;
  isFeatured: boolean;
  displayOrder: number;
}

export const SEED_CITIES: readonly SeedCity[] = [
  {
    slug: "dehradun",
    name: "Dehradun",
    state: "Uttarakhand",
    isActive: true,
    isFeatured: true,
    displayOrder: 1,
  },
  {
    slug: "mussoorie",
    name: "Mussoorie",
    state: "Uttarakhand",
    isActive: true,
    isFeatured: false,
    displayOrder: 2,
  },
  {
    slug: "rishikesh",
    name: "Rishikesh",
    state: "Uttarakhand",
    isActive: true,
    isFeatured: false,
    displayOrder: 3,
  },
  {
    slug: "haridwar",
    name: "Haridwar",
    state: "Uttarakhand",
    isActive: true,
    isFeatured: false,
    displayOrder: 4,
  },
  {
    slug: "chandigarh",
    name: "Chandigarh",
    state: "Chandigarh",
    isActive: false,
    isFeatured: false,
    displayOrder: 10,
  },
  {
    slug: "delhi-ncr",
    name: "Delhi NCR",
    state: "Delhi",
    isActive: false,
    isFeatured: false,
    displayOrder: 11,
  },
  {
    slug: "bengaluru",
    name: "Bengaluru",
    state: "Karnataka",
    isActive: false,
    isFeatured: false,
    displayOrder: 12,
  },
  {
    slug: "mumbai",
    name: "Mumbai",
    state: "Maharashtra",
    isActive: false,
    isFeatured: false,
    displayOrder: 13,
  },
  {
    slug: "pune",
    name: "Pune",
    state: "Maharashtra",
    isActive: false,
    isFeatured: false,
    displayOrder: 14,
  },
];
