import { getDb, cities } from "./index";
import { SEED_CITIES } from "../lib/cities";

export { SEED_CITIES };

async function main() {
  const db = getDb();
  console.log("Seeding Startline cities (Dehradun active launch)...");

  await db
    .insert(cities)
    .values([...SEED_CITIES])
    .onConflictDoNothing({ target: cities.slug });

  console.log(`Seeded ${SEED_CITIES.length} cities cleanly in 1 batched query.`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}
