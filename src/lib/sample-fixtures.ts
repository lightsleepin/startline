export interface DiscoveryEventCard {
  id: string;
  slug: string;
  title: string;
  organizerName: string;
  venueName: string;
  citySlug: string;
  sportCategory: "Run Clubs" | "Marathons" | "Cycling" | "Pickleball" | "Badminton";
  statusTag: string;
  statusTone: "accent" | "open" | "neutral";
  scheduleMeta: string;
  detailsMeta: string;
  pricePaise: number;
  imageSrc: string;
  imageAlt: string;
  spotsLeft?: number;
}

export const DEHRADUN_DEV_FIXTURES: DiscoveryEventCard[] = [
  {
    id: "dev-rajpur-coffee-run",
    slug: "rajpur-road-coffee-run",
    title: "Rajpur Road Coffee Run",
    organizerName: "Doon Runners Club",
    venueName: "Rajpur Road",
    citySlug: "dehradun",
    sportCategory: "Run Clubs",
    statusTag: "FREE RSVP",
    statusTone: "open",
    scheduleMeta: "EVERY SUN · 6:00 AM",
    detailsMeta: "5K & 10K · Weekly Club Run",
    pricePaise: 0,
    imageSrc: "/images/hero-dehradun-run.webp",
    imageAlt: "Runners jogging along a sunlit tree-lined morning road in Dehradun",
  },
  {
    id: "dev-foothills-half",
    slug: "dehradun-foothills-half-marathon",
    title: "Dehradun Foothills Half Marathon",
    organizerName: "Himalayan Striders",
    venueName: "Malsi Foothills",
    citySlug: "dehradun",
    sportCategory: "Marathons",
    statusTag: "EARLY BIRD",
    statusTone: "accent",
    scheduleMeta: "SUN, JAN 24 · 5:30 AM",
    detailsMeta: "21.1K · 10K · 5K · Timed Race",
    pricePaise: 69900,
    imageSrc: "/images/foothills-trail.webp",
    imageAlt: "Distance runners ascending a scenic foothill road above Dehradun valley",
  },
  {
    id: "dev-pickleball-cup",
    slug: "doon-open-pickleball-cup",
    title: "Doon Open Pickleball Cup",
    organizerName: "Doon Sports Arena",
    venueName: "Vasant Vihar",
    citySlug: "dehradun",
    sportCategory: "Pickleball",
    statusTag: "8 SLOTS LEFT",
    statusTone: "neutral",
    scheduleMeta: "SAT, JAN 16 · 7:00 AM",
    detailsMeta: "Doubles & Singles · Tournament",
    pricePaise: 40000,
    imageSrc: "/images/pickleball-court.webp",
    imageAlt: "Four players competing in an outdoor pickleball doubles match in Dehradun",
    spotsLeft: 8,
  },
];
