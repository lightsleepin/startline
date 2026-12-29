import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  numeric,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// ============================================================================
// Enums
// ============================================================================

export const userRoleEnum = pgEnum("user_role", ["runner", "organizer", "admin"]);

export const organizerTypeEnum = pgEnum("organizer_type", [
  "race_organizer",
  "run_club",
  "venue",
  "college",
  "community",
]);

export const kycStatusEnum = pgEnum("kyc_status", [
  "unverified",
  "pending",
  "verified",
  "suspended",
]);

export const sportTypeEnum = pgEnum("sport_type", [
  "running",
  "run_club",
  "cycling",
  "trek",
  "pickleball",
  "badminton",
  "turf_cricket",
  "turf_football",
  "triathlon",
  "other",
]);

export const eventFormatEnum = pgEnum("event_format", [
  "race",
  "club_meetup",
  "tournament",
  "workshop",
]);

export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "pending_review",
  "published",
  "cancelled",
  "completed",
]);

export const registrationModeEnum = pgEnum("registration_mode", [
  "individual",
  "team",
]);

export const checkoutHoldStatusEnum = pgEnum("checkout_hold_status", [
  "active",
  "converted",
  "expired",
  "released",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "paid",
  "failed",
  "partially_refunded",
  "refunded",
  "capacity_exceeded_refund_pending",
]);

export const registrationStatusEnum = pgEnum("registration_status", [
  "confirmed",
  "cancelled",
  "refunded",
  "transferred",
]);

export const couponDiscountTypeEnum = pgEnum("coupon_discount_type", [
  "percent",
  "flat_paise",
]);

export const waitlistStatusEnum = pgEnum("waitlist_status", [
  "waiting",
  "notified",
  "converted",
  "expired",
]);

export const transferTypeEnum = pgEnum("transfer_type", [
  "bib_transfer",
  "category_switch",
]);

export const timingStatusEnum = pgEnum("timing_status", [
  "ok",
  "dnf",
  "dq",
  "dns",
]);

export const correctionStatusEnum = pgEnum("correction_status", [
  "pending",
  "approved",
  "rejected",
]);

export const payoutStatusEnum = pgEnum("payout_status", [
  "accruing",
  "hold",
  "eligible",
  "paid",
]);

export const webhookStatusEnum = pgEnum("webhook_status", [
  "processed",
  "failed_dead_letter",
]);

// ============================================================================
// 1. Cities (Dehradun launch, nationwide multi-city toggle)
// ============================================================================

export const cities = pgTable(
  "cities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    state: text("state").notNull(),
    isActive: boolean("is_active").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    displayOrder: integer("display_order").notNull().default(100),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("cities_slug_idx").on(table.slug)]
);

// ============================================================================
// 2. Users & Quick-Fill Athlete Profiles (DPDPA 2023 anonymization ready)
// ============================================================================

export interface AthleteProfileJson {
  dob?: string; // YYYY-MM-DD
  gender?: "male" | "female" | "non_binary" | "prefer_not_to_say";
  bloodGroup?: string;
  tshirtSize?: "XS" | "S" | "M" | "L" | "XL" | "XXL";
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  medicalNotes?: string;
}

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    phone: text("phone"),
    name: text("name").notNull(),
    role: userRoleEnum("role").notNull().default("runner"),
    avatarUrl: text("avatar_url"),
    profileJson: jsonb("profile_json").$type<AthleteProfileJson>().default({}).notNull(),
    anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)]
);

// ============================================================================
// 3. Sessions & OTP Tokens (Workers-native auth & passwordless Runner Hub)
// ============================================================================

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_idx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
  ]
);

export const otpTokens = pgTable(
  "otp_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    identifier: text("identifier").notNull(), // lowercased email or phone
    codeHash: text("code_hash").notNull(),
    purpose: text("purpose").notNull(), // "login" | "runner_hub" | "transfer_verify"
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("otp_tokens_identifier_idx").on(table.identifier, table.purpose)]
);

// ============================================================================
// 4. Organizers (KYC verification gate + Razorpay Route ready)
// ============================================================================

export interface OrganizerSocialsJson {
  instagram?: string;
  whatsapp?: string;
  website?: string;
  strava?: string;
}

export const organizers = pgTable(
  "organizers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    type: organizerTypeEnum("type").notNull().default("race_organizer"),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "restrict" }),
    kycStatus: kycStatusEnum("kyc_status").notNull().default("unverified"),
    kycRejectionReason: text("kyc_rejection_reason"),
    kycDocsR2Key: text("kyc_docs_r2_key"),
    gstin: text("gstin"),
    bankDetailsEncrypted: text("bank_details_encrypted"),
    razorpayLinkedAccountId: text("razorpay_linked_account_id"),
    bio: text("bio"),
    supportEmail: text("support_email"),
    supportPhone: text("support_phone"),
    socialsJson: jsonb("socials_json").$type<OrganizerSocialsJson>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("organizers_slug_idx").on(table.slug),
    index("organizers_city_kyc_idx").on(table.cityId, table.kycStatus),
  ]
);

// ============================================================================
// 5. Clubs & Club Memberships (Weekly/Monthly Run Clubs & Streaks)
// ============================================================================

export const clubs = pgTable(
  "clubs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "cascade" }),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    sportType: sportTypeEnum("sport_type").notNull().default("run_club"),
    description: text("description"),
    recurrenceRule: text("recurrence_rule").notNull(), // e.g. "WEEKLY:SUN:06:00" or "MONTHLY:1ST_SAT:07:00"
    scheduleLabel: text("schedule_label").notNull(), // e.g. "Every Sun · 6:00 AM"
    defaultVenue: text("default_venue").notNull(),
    isFree: boolean("is_free").notNull().default(true),
    coverR2Key: text("cover_r2_key"),
    memberCount: integer("member_count").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("clubs_slug_idx").on(table.slug),
    index("clubs_city_active_idx").on(table.cityId, table.isActive),
  ]
);

export const clubMemberships = pgTable(
  "club_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clubId: uuid("club_id")
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    attendanceCount: integer("attendance_count").notNull().default(0),
    currentStreak: integer("current_streak").notNull().default(0),
    longestStreak: integer("longest_streak").notNull().default(0),
    lastAttendedAt: timestamp("last_attended_at", { withTimezone: true }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("club_memberships_club_user_idx").on(table.clubId, table.userId),
  ]
);

// ============================================================================
// 6. Events (One-Off Races, Tournaments & Recurring Club Occurrences)
// ============================================================================

export interface ExpoDetailsJson {
  venue?: string;
  dates?: string;
  timings?: string;
  instructions?: string;
}

export interface CustomFieldDef {
  id: string;
  label: string;
  type: "text" | "select" | "checkbox";
  required: boolean;
  options?: string[];
}

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "restrict" }),
    clubId: uuid("club_id").references(() => clubs.id, { onDelete: "set null" }),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    subtitle: text("subtitle"),
    description: text("description"),
    sportType: sportTypeEnum("sport_type").notNull(),
    format: eventFormatEnum("format").notNull(),
    status: eventStatusEnum("status").notNull().default("draft"),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }),
    registrationClosesAt: timestamp("registration_closes_at", { withTimezone: true }).notNull(),
    transferCutoffAt: timestamp("transfer_cutoff_at", { withTimezone: true }),
    allowSelfTransfer: boolean("allow_self_transfer").notNull().default(true),
    allowWaitlist: boolean("allow_waitlist").notNull().default(true),
    venueName: text("venue_name").notNull(),
    venueAddress: text("venue_address"),
    venueLat: numeric("venue_lat", { precision: 9, scale: 6 }),
    venueLng: numeric("venue_lng", { precision: 9, scale: 6 }),
    expoDetailsJson: jsonb("expo_details_json").$type<ExpoDetailsJson>().default({}).notNull(),
    customFieldsSchema: jsonb("custom_fields_schema").$type<CustomFieldDef[]>().default([]).notNull(),
    waiverText: text("waiver_text"),
    posterR2Key: text("poster_r2_key"),
    volunteerPinHash: text("volunteer_pin_hash"),
    isFeatured: boolean("is_featured").notNull().default(false),
    reminder24hSentAt: timestamp("reminder_24h_sent_at", { withTimezone: true }),
    reminder2hSentAt: timestamp("reminder_2h_sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("events_slug_idx").on(table.slug),
    index("events_city_status_start_idx").on(table.cityId, table.status, table.startAt),
    index("events_organizer_idx").on(table.organizerId),
  ]
);

// ============================================================================
// 7. Event Categories (Atomic capacity counters + Early Bird + BIB ranges)
// ============================================================================

export const eventCategories = pgTable(
  "event_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(), // e.g. "21.1K Half Marathon", "Doubles Open", "Sunday 5K RSVP"
    distanceKm: numeric("distance_km", { precision: 6, scale: 2 }),
    registrationMode: registrationModeEnum("registration_mode").notNull().default("individual"),
    teamSizeMin: integer("team_size_min").notNull().default(1),
    teamSizeMax: integer("team_size_max").notNull().default(1),
    pricePaise: integer("price_paise").notNull().default(0),
    earlyBirdPricePaise: integer("early_bird_price_paise"),
    earlyBirdEndsAt: timestamp("early_bird_ends_at", { withTimezone: true }),
    capacity: integer("capacity").notNull(),
    reservedCount: integer("reserved_count").notNull().default(0),
    confirmedCount: integer("confirmed_count").notNull().default(0),
    minAge: integer("min_age"),
    maxAge: integer("max_age"),
    genderRestriction: text("gender_restriction"), // null | "male" | "female"
    bibPrefix: text("bib_prefix"),
    bibStartNum: integer("bib_start_num").default(1001),
    nextBibNum: integer("next_bib_num").default(1001),
    isArchived: boolean("is_archived").notNull().default(false),
    displayOrder: integer("display_order").notNull().default(0),
  },
  (table) => [index("event_categories_event_idx").on(table.eventId)]
);

// ============================================================================
// 8. Event Add-Ons (T-Shirts, Breakfast, Shuttles -> Expo Kit Checklist)
// ============================================================================

export const eventAddons = pgTable(
  "event_addons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    pricePaise: integer("price_paise").notNull().default(0),
    capacity: integer("capacity"), // null = unlimited
    claimedCount: integer("claimed_count").notNull().default(0),
    showAtExpo: boolean("show_at_expo").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [index("event_addons_event_idx").on(table.eventId)]
);

// ============================================================================
// 9. Coupons & Affiliates (Including 1-Click Sponsor/College Voucher Batches)
// ============================================================================

export const coupons = pgTable(
  "coupons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    batchLabel: text("batch_label"), // e.g. "UPES-SPONSOR-2027"
    discountType: couponDiscountTypeEnum("discount_type").notNull(),
    value: integer("value").notNull(), // percent (1-100) or flat paise
    maxUses: integer("max_uses").notNull().default(1),
    usedCount: integer("used_count").notNull().default(0),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("coupons_event_code_idx").on(table.eventId, table.code)]
);

export const affiliates = pgTable(
  "affiliates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    partnerName: text("partner_name").notNull(),
    partnerEmail: text("partner_email"),
    commissionBps: integer("commission_bps").notNull().default(500), // 500 = 5%
    clicks: integer("clicks").notNull().default(0),
    conversions: integer("conversions").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("affiliates_code_idx").on(table.code)]
);

// ============================================================================
// 10. Checkout Holds (10-Min Atomic Slot Reservations)
// ============================================================================

export const checkoutHolds = pgTable(
  "checkout_holds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => eventCategories.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
    unitPricePaise: integer("unit_price_paise").notNull(),
    addonsTotalPaise: integer("addons_total_paise").notNull().default(0),
    couponId: uuid("coupon_id").references(() => coupons.id, { onDelete: "set null" }),
    affiliateCode: text("affiliate_code"),
    status: checkoutHoldStatusEnum("status").notNull().default("active"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("checkout_holds_status_expires_idx").on(table.status, table.expiresAt)]
);

// ============================================================================
// 11. Orders (Razorpay Idempotency + GST Accounting)
// ============================================================================

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderNumber: text("order_number").notNull(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    holdId: uuid("hold_id").references(() => checkoutHolds.id, { onDelete: "set null" }),
    buyerUserId: uuid("buyer_user_id").references(() => users.id, { onDelete: "set null" }),
    buyerEmail: text("buyer_email").notNull(),
    buyerPhone: text("buyer_phone").notNull(),
    subtotalPaise: integer("subtotal_paise").notNull(),
    addonsPaise: integer("addons_paise").notNull().default(0),
    discountPaise: integer("discount_paise").notNull().default(0),
    platformFeePaise: integer("platform_fee_paise").notNull().default(0),
    gstPaise: integer("gst_paise").notNull().default(0),
    totalPaise: integer("total_paise").notNull(),
    status: orderStatusEnum("status").notNull().default("pending"),
    razorpayOrderId: text("razorpay_order_id"),
    razorpayPaymentId: text("razorpay_payment_id"),
    gstInvoiceNumber: text("gst_invoice_number"),
    affiliateCode: text("affiliate_code"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("orders_order_number_idx").on(table.orderNumber),
    uniqueIndex("orders_razorpay_order_idx").on(table.razorpayOrderId),
    uniqueIndex("orders_razorpay_payment_idx").on(table.razorpayPaymentId),
    index("orders_event_status_idx").on(table.eventId, table.status),
  ]
);

// ============================================================================
// 12. Registrations & Registration Add-Ons (QR HMAC + Offline Expo Check-In)
// ============================================================================

export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationCode: text("registration_code").notNull(), // e.g. "SL-7HW4P2"
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => eventCategories.id, { onDelete: "restrict" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    teamName: text("team_name"),
    participantName: text("participant_name").notNull(),
    participantEmail: text("participant_email").notNull(),
    participantPhone: text("participant_phone").notNull(),
    dob: text("dob"), // YYYY-MM-DD
    gender: text("gender"),
    tshirtSize: text("tshirt_size"),
    emergencyContact: text("emergency_contact"),
    customAnswersJson: jsonb("custom_answers_json").$type<Record<string, string>>().default({}).notNull(),
    waiverAcceptedAt: timestamp("waiver_accepted_at", { withTimezone: true }).notNull(),
    waiverIp: text("waiver_ip"),
    bibNumber: text("bib_number"),
    qrHmac: text("qr_hmac").notNull(),
    status: registrationStatusEnum("status").notNull().default("confirmed"),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    checkedInBy: text("checked_in_by"),
    checkinNote: text("checkin_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("registrations_code_idx").on(table.registrationCode),
    index("registrations_event_email_idx").on(table.eventId, table.participantEmail),
    index("registrations_event_bib_idx").on(table.eventId, table.bibNumber),
  ]
);

export const registrationAddons = pgTable(
  "registration_addons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    addonId: uuid("addon_id")
      .notNull()
      .references(() => eventAddons.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull().default(1),
    unitPricePaise: integer("unit_price_paise").notNull(),
    fulfilledAt: timestamp("fulfilled_at", { withTimezone: true }),
  },
  (table) => [index("registration_addons_reg_idx").on(table.registrationId)]
);

// ============================================================================
// 13. Waitlist Entries & Self-Serve Ticket Transfers
// ============================================================================

export const waitlistEntries = pgTable(
  "waitlist_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => eventCategories.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    phone: text("phone"),
    position: integer("position").notNull(),
    status: waitlistStatusEnum("status").notNull().default("waiting"),
    notifiedUntil: timestamp("notified_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("waitlist_cat_status_pos_idx").on(table.categoryId, table.status, table.position)]
);

export const registrationTransfers = pgTable(
  "registration_transfers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    transferType: transferTypeEnum("transfer_type").notNull(),
    fromJson: jsonb("from_json").$type<Record<string, unknown>>().notNull(),
    toJson: jsonb("to_json").$type<Record<string, unknown>>().notNull(),
    oldQrHmacRevoked: text("old_qr_hmac_revoked").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("registration_transfers_reg_idx").on(table.registrationId)]
);

// ============================================================================
// 14. Timing Results, Correction Requests & E-Certificates
// ============================================================================

export interface SplitCheckpoint {
  label: string;
  distanceKm: number;
  elapsedMs: number;
}

export const timingResults = pgTable(
  "timing_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    gunTimeMs: integer("gun_time_ms"),
    netTimeMs: integer("net_time_ms"),
    paceSecPerKm: integer("pace_sec_per_km"),
    splitsJson: jsonb("splits_json").$type<SplitCheckpoint[]>().default([]).notNull(),
    overallRank: integer("overall_rank"),
    genderRank: integer("gender_rank"),
    ageGroupRank: integer("age_group_rank"),
    ageGroupLabel: text("age_group_label"),
    status: timingStatusEnum("status").notNull().default("ok"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("timing_results_reg_idx").on(table.registrationId)]
);

export const resultCorrections = pgTable(
  "result_corrections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    requestedNote: text("requested_note").notNull(),
    status: correctionStatusEnum("status").notNull().default("pending"),
    resolutionNote: text("resolution_note"),
    resolvedByUserId: uuid("resolved_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [index("result_corrections_reg_status_idx").on(table.registrationId, table.status)]
);

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    verifyHash: text("verify_hash").notNull(),
    templateR2Key: text("template_r2_key"),
    pdfR2Key: text("pdf_r2_key"),
    version: integer("version").notNull().default(1),
    issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("certificates_verify_hash_idx").on(table.verifyHash),
    index("certificates_reg_idx").on(table.registrationId),
  ]
);

// ============================================================================
// 15. Payout Ledger, Organizer Broadcasts, Webhook Idempotency & Audit Logs
// ============================================================================

export const payoutLedger = pgTable(
  "payout_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "restrict" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    grossPaise: integer("gross_paise").notNull().default(0),
    gatewayFeePaise: integer("gateway_fee_paise").notNull().default(0),
    platformFeePaise: integer("platform_fee_paise").notNull().default(0),
    refundsPaise: integer("refunds_paise").notNull().default(0),
    netPayablePaise: integer("net_payable_paise").notNull().default(0),
    status: payoutStatusEnum("status").notNull().default("accruing"),
    utrNumber: text("utr_number"),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("payout_ledger_event_idx").on(table.eventId)]
);

export const eventBroadcasts = pgTable(
  "event_broadcasts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    senderUserId: uuid("sender_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    recipientCount: integer("recipient_count").notNull().default(0),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("event_broadcasts_event_idx").on(table.eventId)]
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull(), // "razorpay"
    externalId: text("external_id").notNull(),
    eventType: text("event_type").notNull(),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
    status: webhookStatusEnum("status").notNull().default("processed"),
    errorMessage: text("error_message"),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("webhook_events_provider_ext_idx").on(table.provider, table.externalId)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    metaJson: jsonb("meta_json").$type<Record<string, unknown>>().default({}).notNull(),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("audit_logs_entity_idx").on(table.entityType, table.entityId)]
);
