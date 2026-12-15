import type { Crop } from "@/lib/api";

export type Verdict = "ok" | "warn" | "bad" | "none";
export type RotationCheck = { verdict: Verdict; reason: string };

/** What grew on a field in one earlier season; `crop` is null where nothing was planned. */
export type PastSeason = { seasonName: string; crop: Crop | null };

const OILSEED_BREAK = 4;
const LEGUME_BREAK = 3;
const FORAGE_STAND_YEARS = 3;

/**
 * A field kept as grassland in every season on record. Only a field with three seasons of
 * history counts: one season of grass is a ley, not permanent grassland.
 */
export function isGrassland(history: PastSeason[]) {
  const known = history.filter((season) => season.crop);
  return (
    known.length >= 3 &&
    known.every((season) => season.crop!.category === "pasture")
  );
}

/** How well `crop` follows what grew on the field before; `history` runs oldest first. */
export function checkRotation(
  history: PastSeason[],
  crop: Crop | null,
): RotationCheck {
  if (!crop) return { verdict: "none", reason: "Not chosen yet" };
  const name = crop.name;
  const previous = history.at(-1)?.crop ?? null;
  // Seasons since this crop (or a crop matching `test`) last grew here; null when it never did.
  const seasonsSince = (test: (past: Crop) => boolean) => {
    for (let index = history.length - 1; index >= 0; index--) {
      const past = history[index].crop;
      if (past && test(past)) return history.length - index;
    }
    return null;
  };

  if (isGrassland(history))
    return crop.category === "pasture"
      ? { verdict: "ok", reason: "Grassland stays grassland" }
      : {
          verdict: "bad",
          reason: "Long-term grassland: ploughing it up may need approval",
        };
  if (crop.category === "pasture")
    return { verdict: "warn", reason: "Turns arable land into grassland" };

  if (crop.category === "forage") {
    if (previous?.id === crop.id) {
      const year = standYears(history, crop) + 1;
      return year > FORAGE_STAND_YEARS
        ? {
            verdict: "warn",
            reason: `Year ${year} of ${name.toLowerCase()}: yields drop, plan the break`,
          }
        : { verdict: "ok", reason: `Stand continues, year ${year}` };
    }
    return seasonsSince((past) => past.id === crop.id)
      ? {
          verdict: "bad",
          reason: `${name} again within ${history.length} years: the old stand holds it back`,
        }
      : { verdict: "ok", reason: "Good break crop for the arable rotation" };
  }

  if (previous?.category === "forage")
    return crop.category === "cereal"
      ? {
          verdict: "ok",
          reason: `Ideal after ${previous.name.toLowerCase()}: uses the nitrogen it left`,
        }
      : {
          verdict: "warn",
          reason: `Better to follow ${previous.name.toLowerCase()} with a cereal`,
        };

  if (crop.category === "oilseed") {
    const since = seasonsSince((past) => past.id === crop.id);
    if (since && since < OILSEED_BREAK)
      return {
        verdict: since <= 2 ? "bad" : "warn",
        reason: `${name} ${since} ${since === 1 ? "year" : "years"} after the last (${history[history.length - since].seasonName}), keep ${OILSEED_BREAK}+`,
      };
    if (previous?.category === "oilseed")
      return {
        verdict: "warn",
        reason: `Right after ${previous.name.toLowerCase()}: shared sclerotinia risk`,
      };
  }

  if (crop.category === "legume") {
    const since = seasonsSince((past) => past.category === "legume");
    return since && since < LEGUME_BREAK
      ? {
          verdict: "bad",
          reason: `Legume again within ${LEGUME_BREAK} years: root diseases`,
        }
      : { verdict: "ok", reason: "Breaks the cereal cycle, leaves nitrogen" };
  }

  if (crop.category === "cereal" && previous) {
    if (previous.id === crop.id)
      return {
        verdict: "warn",
        reason: `${name} after ${previous.name.toLowerCase()}: more disease and weeds`,
      };
    if (previous.category === "legume" || previous.category === "oilseed")
      return {
        verdict: "ok",
        reason: `Very good after ${previous.name.toLowerCase()}`,
      };
    // Sown in autumn into the stubble of another cereal, it inherits its diseases.
    if (previous.category === "cereal" && crop.growing_season === "winter")
      return {
        verdict: "warn",
        reason: `After ${previous.name.toLowerCase()}: fusarium risk, plough the residues`,
      };
  }

  if (crop.category === "fallow")
    return { verdict: "ok", reason: "Rest year, counts for diversity" };
  if (previous?.id === crop.id)
    return { verdict: "warn", reason: "Same crop two years running" };
  return { verdict: "ok", reason: "No rule against it" };
}

/** Seasons in a row the crop has grown up to the last one. */
function standYears(history: PastSeason[], crop: Crop) {
  let years = 0;
  for (let index = history.length - 1; index >= 0; index--) {
    if (history[index].crop?.id !== crop.id) break;
    years++;
  }
  return years;
}

export const VERDICT_ORDER: Record<Verdict, number> = {
  ok: 0,
  warn: 1,
  bad: 2,
  none: 3,
};
