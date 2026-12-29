import type { DiscoveryEventCard } from "./sample-fixtures";

export interface EventCategoryDetail {
  id: string;
  name: string;
  distanceKm?: number;
  registrationMode: "individual" | "team";
  teamSizeMin: number;
  teamSizeMax: number;
  pricePaise: number;
  earlyBirdPricePaise?: number;
  earlyBirdEndsAt?: string;
  capacity: number;
  confirmedCount: number;
}

export interface EventAddonDetail {
  id: string;
  name: string;
  description: string;
  pricePaise: number;
  showAtExpo: boolean;
}

export interface FullEventDetail extends DiscoveryEventCard {
  organizerSlug: string;
  organizerVerified: boolean;
  startAtIso: string;
  registrationClosesAtIso: string;
  transferCutoffAtIso: string;
  allowSelfTransfer: boolean;
  allowWaitlist: boolean;
  venueAddress: string;
  description: string;
  expoVenue: string;
  expoTimings: string;
  waiverText: string;
  categories: EventCategoryDetail[];
  addons: EventAddonDetail[];
}

export interface ClubDetail {
  id: string;
  slug: string;
  name: string;
  city: string;
  sportType: string;
  scheduleLabel: string;
  defaultVenue: string;
  isFree: boolean;
  memberCount: number;
  imageSrc: string;
  description: string;
  upcomingEventSlug: string;
  streakLeaders: { name: string; weeks: number; totalRuns: number }[];
}

export const FULL_EVENTS_CATALOG: FullEventDetail[] = [
  {
    id: "dev-rajpur-coffee-run",
    slug: "rajpur-road-coffee-run",
    title: "Rajpur Road Coffee Run",
    organizerName: "Doon Runners Club",
    organizerSlug: "doon-runners-club",
    organizerVerified: true,
    venueName: "Rajpur Road Trailhead",
    venueAddress: "Near Jakhan Chowk, Rajpur Road, Dehradun, Uttarakhand 248001",
    citySlug: "dehradun",
    sportCategory: "Run Clubs",
    statusTag: "FREE RSVP",
    statusTone: "open",
    scheduleMeta: "EVERY SUN · 6:00 AM",
    detailsMeta: "5K & 10K · Weekly Club Run",
    pricePaise: 0,
    imageSrc: "/images/hero-dehradun-run.webp",
    imageAlt: "Runners jogging along a sunlit tree-lined morning road in Dehradun",
    startAtIso: "2027-01-10T00:30:00.000Z",
    registrationClosesAtIso: "2027-01-09T18:29:59.000Z",
    transferCutoffAtIso: "2027-01-09T12:00:00.000Z",
    allowSelfTransfer: true,
    allowWaitlist: true,
    description:
      "Dehradun's favorite Sunday morning social run along tree-lined Rajpur Road. Pace groups for 5K beginners and 10K tempo runners, followed by optional pour-over coffee and stretching at the finish café.",
    expoVenue: "Rajpur Road Start Point",
    expoTimings: "Sunday 5:45 AM QR check-in at start line",
    waiverText:
      "I confirm I am medically fit to participate in this community run and follow all traffic and hydration marshals along Rajpur Road.",
    categories: [
      {
        id: "cat-coffee-5k",
        name: "5K Conversational Pace",
        distanceKm: 5,
        registrationMode: "individual",
        teamSizeMin: 1,
        teamSizeMax: 1,
        pricePaise: 0,
        capacity: 80,
        confirmedCount: 64,
      },
      {
        id: "cat-coffee-10k",
        name: "10K Tempo Group",
        distanceKm: 10,
        registrationMode: "individual",
        teamSizeMin: 1,
        teamSizeMax: 1,
        pricePaise: 0,
        capacity: 50,
        confirmedCount: 38,
      },
    ],
    addons: [
      {
        id: "addon-espresso",
        name: "Post-Run Coffee & Banana Bread Pass",
        description: "Redeemable immediately after check-in at the finish café",
        pricePaise: 19900,
        showAtExpo: true,
      },
    ],
  },
  {
    id: "dev-foothills-half",
    slug: "dehradun-foothills-half-marathon",
    title: "Dehradun Foothills Half Marathon",
    organizerName: "Himalayan Striders",
    organizerSlug: "himalayan-striders",
    organizerVerified: true,
    venueName: "Malsi Foothills Start Arena",
    venueAddress: "Mussoorie Diversion Road, Malsi, Dehradun, Uttarakhand 248009",
    citySlug: "dehradun",
    sportCategory: "Marathons",
    statusTag: "EARLY BIRD",
    statusTone: "accent",
    scheduleMeta: "SUN, JAN 24 · 5:30 AM",
    detailsMeta: "21.1K · 10K · 5K · Timed Race",
    pricePaise: 69900,
    imageSrc: "/images/foothills-trail.webp",
    imageAlt: "Distance runners ascending a scenic foothill road above Dehradun valley",
    startAtIso: "2027-01-24T00:00:00.000Z",
    registrationClosesAtIso: "2027-01-20T18:29:59.000Z",
    transferCutoffAtIso: "2027-01-18T18:29:59.000Z",
    allowSelfTransfer: true,
    allowWaitlist: true,
    description:
      "A chip-timed road and rolling foothill race overlooking the Mussoorie ridge. Includes disposable UHF RFID timing BIB, hydration stations every 2.5 km, medical support, finisher medal, hot breakfast, and same-day QR-verified e-certificate.",
    expoVenue: "Pacific Golf Estate Clubhouse, Dehradun",
    expoTimings: "Sat, Jan 23 · 10:00 AM – 6:30 PM IST (Bring QR Pass + Photo ID)",
    waiverText:
      "I acknowledge the physical demands of endurance road running, certify I have trained adequately, and agree to official cut-off timings and medical volunteer instructions.",
    categories: [
      {
        id: "cat-hm-21k",
        name: "21.1K Half Marathon (Timed)",
        distanceKm: 21.1,
        registrationMode: "individual",
        teamSizeMin: 1,
        teamSizeMax: 1,
        pricePaise: 129900,
        earlyBirdPricePaise: 99900,
        earlyBirdEndsAt: "2027-01-15T18:29:59.000Z",
        capacity: 500,
        confirmedCount: 412,
      },
      {
        id: "cat-hm-10k",
        name: "10K Timed Foothills Run",
        distanceKm: 10,
        registrationMode: "individual",
        teamSizeMin: 1,
        teamSizeMax: 1,
        pricePaise: 89900,
        earlyBirdPricePaise: 69900,
        earlyBirdEndsAt: "2027-01-15T18:29:59.000Z",
        capacity: 600,
        confirmedCount: 586,
      },
      {
        id: "cat-hm-5k",
        name: "5K Fun & Youth Run",
        distanceKm: 5,
        registrationMode: "individual",
        teamSizeMin: 1,
        teamSizeMax: 1,
        pricePaise: 49900,
        capacity: 400,
        confirmedCount: 310,
      },
    ],
    addons: [
      {
        id: "addon-dryfit",
        name: "Official Dri-Fit Race Tee",
        description: "Collected with your BIB kit at Saturday Expo",
        pricePaise: 29900,
        showAtExpo: true,
      },
      {
        id: "addon-shuttle",
        name: "Clock Tower → Malsi Morning Shuttle",
        description: "Departs Clock Tower at 4:45 AM sharp",
        pricePaise: 15000,
        showAtExpo: true,
      },
    ],
  },
  {
    id: "dev-pickleball-cup",
    slug: "doon-open-pickleball-cup",
    title: "Doon Open Pickleball Cup",
    organizerName: "Doon Sports Arena",
    organizerSlug: "doon-sports-arena",
    organizerVerified: true,
    venueName: "Doon Sports Arena, Vasant Vihar",
    venueAddress: "Phase 2, Vasant Vihar, Dehradun, Uttarakhand 248006",
    citySlug: "dehradun",
    sportCategory: "Pickleball",
    statusTag: "8 SLOTS LEFT",
    statusTone: "neutral",
    scheduleMeta: "SAT, JAN 16 · 7:00 AM",
    detailsMeta: "Doubles & Singles · Tournament",
    pricePaise: 40000,
    spotsLeft: 8,
    imageSrc: "/images/pickleball-court.webp",
    imageAlt: "Four players competing in an outdoor pickleball doubles match in Dehradun",
    startAtIso: "2027-01-16T01:30:00.000Z",
    registrationClosesAtIso: "2027-01-14T18:29:59.000Z",
    transferCutoffAtIso: "2027-01-14T12:00:00.000Z",
    allowSelfTransfer: true,
    allowWaitlist: true,
    description:
      "Dehradun's weekend knockout and round-robin pickleball tournament across 4 dedicated outdoor courts. Guaranteed minimum 3 matches per player/pair, official referees, hydration bar, and digital certificates.",
    expoVenue: "Court 1 Registration Desk, Doon Sports Arena",
    expoTimings: "Sat, Jan 16 · 6:30 AM QR check-in",
    waiverText:
      "I agree to abide by USAPA/AIPA pickleball rules, tournament referee calls, and venue safety guidelines.",
    categories: [
      {
        id: "cat-pb-singles",
        name: "Open Singles",
        registrationMode: "individual",
        teamSizeMin: 1,
        teamSizeMax: 1,
        pricePaise: 40000,
        capacity: 32,
        confirmedCount: 28,
      },
      {
        id: "cat-pb-doubles",
        name: "Mixed & Men's Doubles (Team of 2)",
        registrationMode: "team",
        teamSizeMin: 2,
        teamSizeMax: 2,
        pricePaise: 70000,
        capacity: 24,
        confirmedCount: 20,
      },
    ],
    addons: [
      {
        id: "addon-paddle-rent",
        name: "Carbon Paddle Rental (Full Day)",
        description: "Pick up at Court 1 check-in desk",
        pricePaise: 15000,
        showAtExpo: true,
      },
    ],
  },
];

export const DEHRADUN_CLUBS: ClubDetail[] = [
  {
    id: "club-doon-runners",
    slug: "doon-runners-club",
    name: "Doon Runners Club",
    city: "Dehradun",
    sportType: "Run Club",
    scheduleLabel: "Every Sun · 6:00 AM",
    defaultVenue: "Rajpur Road Trailhead",
    isFree: true,
    memberCount: 248,
    imageSrc: "/images/hero-dehradun-run.webp",
    description:
      "Dehradun's welcoming Sunday morning run crew. All paces welcome—from your first 5K to marathon tempo blocks—with IST attendance streaks and post-run coffee.",
    upcomingEventSlug: "rajpur-road-coffee-run",
    streakLeaders: [
      { name: "Meera Rawat", weeks: 14, totalRuns: 22 },
      { name: "Aarav Negi", weeks: 11, totalRuns: 19 },
      { name: "Kabir Bisht", weeks: 9, totalRuns: 15 },
    ],
  },
  {
    id: "club-doon-pickleball",
    slug: "doon-pickleball-social",
    name: "Doon Pickleball Social",
    city: "Dehradun",
    sportType: "Pickleball",
    scheduleLabel: "Every Sat · 7:00 AM",
    defaultVenue: "Doon Sports Arena, Vasant Vihar",
    isFree: false,
    memberCount: 112,
    imageSrc: "/images/pickleball-court.webp",
    description:
      "Weekly Saturday morning ladder games and monthly knockout cups for Dehradun's fast-growing pickleball community.",
    upcomingEventSlug: "doon-open-pickleball-cup",
    streakLeaders: [
      { name: "Riya Joshi", weeks: 8, totalRuns: 12 },
      { name: "Siddharth Verma", weeks: 6, totalRuns: 10 },
    ],
  },
];

export function getEventBySlug(slug: string): FullEventDetail | undefined {
  return FULL_EVENTS_CATALOG.find((e) => e.slug === slug);
}

export function getClubBySlug(slug: string): ClubDetail | undefined {
  return DEHRADUN_CLUBS.find((c) => c.slug === slug);
}
