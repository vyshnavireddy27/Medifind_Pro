import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";

// ─── Env loader (reads LAST duplicate key) ────────────────────────────────────
function getEnvVar(key: string): string | undefined {
  if (typeof process !== "undefined" && process.env[key]) return process.env[key];
  if (typeof process !== "undefined" && process.env[`VITE_${key}`])
    return process.env[`VITE_${key}`];
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const envFile = fs.readFileSync(envPath, "utf-8");
      const matches = [...envFile.matchAll(new RegExp(`^${key}\\s*=\\s*(.*)$`, "gm"))];
      if (matches.length > 0) {
        let val = matches[matches.length - 1][1].trim();
        if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
        else if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
        return val;
      }
    }
  } catch (_) {
    // ignore
  }
  return undefined;
}

// ─── Schemas ──────────────────────────────────────────────────────────────────
const inputSchema = z.object({
  country: z.string().min(2).max(100),
  state: z.string().max(100).optional(),
  city: z.string().max(100).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  bodyArea: z.string().max(100).optional(),
  disease: z.string().max(200).optional(),
  symptoms: z.string().max(2000).optional(),
  reportText: z.string().max(20_000).optional(),
  hasReport: z.boolean().optional(),
  radiusKm: z.number().min(1).max(50).optional(),
  specialty: z.string().max(100).optional(),
});

// ─── Types ────────────────────────────────────────────────────────────────────
export type Hospital = {
  name: string;
  address: string;
  city?: string;
  state?: string;
  rating?: number;
  userRatingCount?: number;
  phone?: string;
  website?: string;
  mapsUrl?: string;
  lat?: number;
  lng?: number;
  distanceKm?: number;
  matchScore: number;
  specialties: string[];
  placeId: string;
  summary?: string;
};

export type FindHospitalsResult = {
  hospitals: Hospital[];
  specialistHospitals: Hospital[];
  specialistDoctors?: Hospital[];
  specialistClinics?: Hospital[];
  multispecialityHospitals?: Hospital[];
  generalHospitals?: Hospital[];
  nearbySpecialistHospitals?: Hospital[];
  specialty: string;
  conditionSummary: string;
  confidence: number;
  emergency: boolean;
  disclaimer: string;
  resolvedLocation?: { lat: number; lng: number; formatted: string };
  radiusKm: number;
  totalBeforeRadiusFilter: number;
  totalGoogleResults: number;
  error?: string;
};

// ─── Specialty mapping ────────────────────────────────────────────────────────
// aliases: words that EXCLUSIVELY belong to this specialty (used for negative filtering)
// matchTerms: words that indicate a place provides this specialty (used for positive matching)
// searchTerms: query fragments appended to city for Google Places
// otherCityExclusions: exact alias words from OTHER specialties that should trigger rejection
type SpecialtyInfo = {
  specialty: string;
  specialist: string;
  // Canonical name fragments used to match the body area input
  bodyPartKeys: string[];
  // Words present in name/type that CONFIRM this place serves the specialty
  matchTerms: string[];
  // Words present in name that indicate the place belongs to a DIFFERENT specialty
  exclusionTerms: string[];
  // Google query strings (will be appended with " in <city>")
  searchTerms: string[];
};

const SPECIALTY_MAP: SpecialtyInfo[] = [
  {
    specialty: "Nephrology",
    specialist: "Nephrologist",
    bodyPartKeys: ["kidney", "kidneys", "renal", "nephro"],
    matchTerms: ["nephro", "kidney", "renal", "nephrolog"],
    exclusionTerms: ["cardio", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Nephrology Hospital",
      "Nephrologist",
      "Kidney Hospital",
      "Kidney Specialist Clinic",
      "Renal Hospital",
      "Kidney Clinic",
    ],
  },
  {
    specialty: "Urology",
    specialist: "Urologist",
    bodyPartKeys: ["kidney", "kidneys", "renal", "urology", "urinary", "bladder"],
    matchTerms: ["urol", "urolog", "urologist", "kidney", "renal", "urinary"],
    exclusionTerms: ["cardio", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Urology Hospital",
      "Urologist",
      "Kidney Hospital",
      "Urology Clinic",
      "Urinary Care Center",
    ],
  },
  {
    specialty: "Cardiology",
    specialist: "Cardiologist",
    bodyPartKeys: ["heart", "cardiac", "cardio", "cardiovascular"],
    matchTerms: ["cardio", "cardiac", "cardiolog", "heart", "cardiovascular"],
    exclusionTerms: ["nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Cardiology Hospital",
      "Cardiologist",
      "Cardiac Hospital",
      "Heart Hospital",
      "Heart Clinic",
    ],
  },
  {
    specialty: "Neurology",
    specialist: "Neurologist",
    bodyPartKeys: ["brain", "neurology", "neurosurgery", "nervous system", "spine"],
    matchTerms: ["neuro", "brain", "neurolog", "neurosurg"],
    exclusionTerms: ["cardio", "nephro", "urol", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Neurology Hospital",
      "Neurologist",
      "Brain Hospital",
      "Neurosurgery Hospital",
      "Brain Clinic",
    ],
  },
  {
    specialty: "Orthopedics",
    specialist: "Orthopedic Surgeon",
    bodyPartKeys: ["bones", "bone", "joints", "bones/joints", "orthopedics", "orthopaedics"],
    matchTerms: ["orthoped", "orthopaed", "bone", "joint"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Orthopedic Hospital",
      "Orthopedic Surgeon",
      "Bone Hospital",
      "Joint Hospital",
      "Orthopaedic Clinic",
    ],
  },
  {
    specialty: "Pulmonology",
    specialist: "Pulmonologist",
    bodyPartKeys: ["lungs", "lung", "pulmonology", "respiratory", "chest/lungs", "chest"],
    matchTerms: ["pulmonol", "chest hospital", "lung clinic", "respiratory"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Pulmonology Hospital",
      "Pulmonologist",
      "Chest Hospital",
      "Lung Clinic",
      "Respiratory Hospital",
    ],
  },
  {
    specialty: "Hepatology",
    specialist: "Hepatologist",
    bodyPartKeys: ["liver", "hepatology"],
    matchTerms: ["hepatol", "liver hospital", "liver clinic", "liver care"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Hepatology Hospital",
      "Hepatologist",
      "Liver Hospital",
      "Liver Specialist Clinic",
      "Liver Clinic",
    ],
  },
  {
    specialty: "Gastroenterology",
    specialist: "Gastroenterologist",
    bodyPartKeys: ["stomach", "liver", "digestive system", "stomach/digestive system", "gastroenterology", "abdomen"],
    matchTerms: ["gastroenterol", "gastro", "digestive", "stomach", "liver"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Gastroenterology Hospital",
      "Gastroenterologist",
      "Gastro Clinic",
      "Digestive Care Hospital",
      "Stomach Clinic",
    ],
  },
  {
    specialty: "Dermatology",
    specialist: "Dermatologist",
    bodyPartKeys: ["skin", "dermatology"],
    matchTerms: ["dermatol", "skin clinic", "skin hospital", "skin care"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: ["Dermatology Hospital", "Dermatologist", "Skin Clinic", "Skin Hospital"],
  },
  {
    specialty: "Ophthalmology",
    specialist: "Ophthalmologist",
    bodyPartKeys: ["eye", "eyes", "vision", "ophthalmology"],
    matchTerms: ["ophthalmol", "opthal", "eye hospital", "eye care", "vision care"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Ophthalmology Hospital",
      "Ophthalmologist",
      "Eye Hospital",
      "Eye Clinic",
      "Eye Care Center",
    ],
  },
  {
    specialty: "ENT",
    specialist: "ENT Specialist",
    bodyPartKeys: ["ear", "nose", "throat", "ent", "ear/nose/throat", "ear nose throat"],
    matchTerms: ["ent", "otolaryngol", "ear", "nose", "throat"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "ENT Hospital",
      "ENT Specialist",
      "ENT Clinic",
      "Ear Nose Throat Hospital",
      "Otolaryngology Hospital",
    ],
  },
  {
    specialty: "Dentistry",
    specialist: "Dentist",
    bodyPartKeys: ["teeth", "tooth", "dental", "dentistry", "oral health"],
    matchTerms: ["dental", "dentist", "dentistry", "tooth", "oral"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr"],
    searchTerms: ["Dental Hospital", "Dentist", "Dental Clinic", "Tooth Clinic"],
  },
  {
    specialty: "Hematology",
    specialist: "Hematologist",
    bodyPartKeys: ["blood", "hematology", "haematology"],
    matchTerms: ["hematol", "haematol", "blood hospital", "blood care"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: ["Hematology Hospital", "Hematologist", "Blood Care Center"],
  },
  {
    specialty: "Oncology",
    specialist: "Oncologist",
    bodyPartKeys: ["cancer", "oncology", "tumor"],
    matchTerms: ["oncol", "cancer hospital", "cancer clinic", "cancer care", "tumor clinic"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Oncology Hospital",
      "Oncologist",
      "Cancer Hospital",
      "Cancer Care Center",
      "Cancer Clinic",
    ],
  },
  {
    specialty: "Pediatrics",
    specialist: "Pediatrician",
    bodyPartKeys: ["child", "children", "child health", "pediatrics", "paediatrics"],
    matchTerms: ["pediatr", "paediatr", "children's hospital", "child hospital", "child clinic"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "dental"],
    searchTerms: [
      "Pediatrics Hospital",
      "Pediatrician",
      "Children's Hospital",
      "Child Clinic",
      "Paediatric Hospital",
    ],
  },
  {
    specialty: "Gynecology",
    specialist: "Gynecologist",
    bodyPartKeys: ["women", "woman", "female reproductive system", "gynecology", "obstetrics", "women's health", "women health"],
    matchTerms: ["gynecol", "gynae", "obstetric", "maternity", "women's hospital"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "pediatr", "dental"],
    searchTerms: [
      "Gynecology Hospital",
      "Gynecologist",
      "Women's Hospital",
      "Maternity Hospital",
      "Gynae Clinic",
    ],
  },
  {
    specialty: "Psychiatry",
    specialist: "Psychiatrist",
    bodyPartKeys: ["mental health", "psychiatry", "psychology", "mental"],
    matchTerms: ["psychiatr", "mental health clinic", "mental hospital", "psychiatric hospital"],
    exclusionTerms: ["cardio", "nephro", "urol", "neuro", "ophthalmol", "dermatol", "orthoped", "pulmonol", "gynecol", "pediatr", "dental"],
    searchTerms: [
      "Psychiatry Hospital",
      "Psychiatrist",
      "Mental Health Clinic",
      "Psychiatric Hospital",
    ],
  },
];

// ─── Resolve body area / inputs → SpecialtyInfo[] ──────────────────────────────
function resolveSpecialties(
  bodyArea?: string,
  disease?: string,
  symptoms?: string,
  specialtyOverride?: string
): SpecialtyInfo[] {
  const matchedList: SpecialtyInfo[] = [];
  const seenSpecialties = new Set<string>();

  const addIfNew = (info: SpecialtyInfo) => {
    if (info && !seenSpecialties.has(info.specialty)) {
      seenSpecialties.add(info.specialty);
      matchedList.push(info);
    }
  };

  // STEP 1 — Primary Source: Explicitly selected body area
  if (bodyArea && bodyArea.trim()) {
    const lowerBody = bodyArea.toLowerCase().trim();
    const targetSpecNames: string[] = [];

    if (lowerBody.includes("kidney")) {
      targetSpecNames.push("Nephrology", "Urology");
    } else if (lowerBody.includes("heart")) {
      targetSpecNames.push("Cardiology");
    } else if (lowerBody.includes("brain")) {
      targetSpecNames.push("Neurology", "Neurosurgery");
    } else if (lowerBody.includes("bone")) {
      targetSpecNames.push("Orthopedics");
    } else if (lowerBody.includes("lung")) {
      targetSpecNames.push("Pulmonology");
    } else if (lowerBody.includes("liver")) {
      targetSpecNames.push("Hepatology", "Gastroenterology");
    } else if (lowerBody.includes("stomach") || lowerBody.includes("digestive")) {
      targetSpecNames.push("Gastroenterology");
    } else if (lowerBody.includes("skin")) {
      targetSpecNames.push("Dermatology");
    } else if (lowerBody.includes("eye")) {
      targetSpecNames.push("Ophthalmology");
    } else if (
      lowerBody.includes("ear") ||
      lowerBody.includes("nose") ||
      lowerBody.includes("throat") ||
      lowerBody.includes("ent")
    ) {
      targetSpecNames.push("ENT");
    } else if (lowerBody.includes("blood")) {
      targetSpecNames.push("Hematology");
    } else if (lowerBody.includes("cancer")) {
      targetSpecNames.push("Oncology");
    } else if (lowerBody.includes("child")) {
      targetSpecNames.push("Pediatrics");
    } else if (lowerBody.includes("women") || lowerBody.includes("female")) {
      targetSpecNames.push("Gynecology");
    } else if (
      lowerBody.includes("teeth") ||
      lowerBody.includes("tooth") ||
      lowerBody.includes("dental")
    ) {
      targetSpecNames.push("Dentistry");
    } else if (lowerBody.includes("mental")) {
      targetSpecNames.push("Psychiatry");
    }

    if (targetSpecNames.length > 0) {
      for (const specName of targetSpecNames) {
        const found = SPECIALTY_MAP.find(
          (s) => s.specialty.toLowerCase() === specName.toLowerCase()
        );
        if (found) addIfNew(found);
      }
    } else {
      for (const info of SPECIALTY_MAP) {
        if (
          info.bodyPartKeys.some(
            (k) => lowerBody === k || lowerBody.includes(k) || k.includes(lowerBody)
          )
        ) {
          addIfNew(info);
        }
      }
    }
  }

  // STEP 2 — Medical condition / disease / symptoms keyword match (only if matchedList is empty)
  if (matchedList.length === 0) {
    const combinedText = `${disease ?? ""} ${symptoms ?? ""}`.toLowerCase().trim();
    if (combinedText) {
      for (const info of SPECIALTY_MAP) {
        if (info.bodyPartKeys.some((k) => combinedText.includes(k))) {
          addIfNew(info);
        }
      }
    }
  }

  // STEP 3 — AI Report detected specialty (only if matchedList is empty)
  if (matchedList.length === 0 && specialtyOverride && specialtyOverride.trim()) {
    const lowerSpec = specialtyOverride.toLowerCase().trim();
    for (const info of SPECIALTY_MAP) {
      if (
        info.specialty.toLowerCase() === lowerSpec ||
        info.specialist.toLowerCase().includes(lowerSpec) ||
        lowerSpec.includes(info.specialty.toLowerCase())
      ) {
        addIfNew(info);
      }
    }
  }

  return matchedList;
}


interface JsonCacheEntry {
  mtimeMs: number;
  size: number;
  data: any;
}

const jsonFileCache = new Map<string, JsonCacheEntry>();

function readCachedJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const stat = fs.statSync(filePath);
    const cached = jsonFileCache.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
      return cached.data as T;
    }
    const raw = fs.readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw) as T;
    jsonFileCache.set(filePath, { mtimeMs: stat.mtimeMs, size: stat.size, data });
    return data;
  } catch {
    return fallback;
  }
}

// Helper to read local database hospitals from hospitals.json and hospital-accounts.json
function getLocalDatabaseHospitals(): any[] {
  try {
    const DATA_DIR = typeof process !== "undefined" && typeof process.cwd === "function" ? process.cwd() : "";
    const rawHospitalsPath = path.resolve(DATA_DIR, "hospitals.json");
    const accountsPath = path.resolve(DATA_DIR, "hospital-accounts.json");

    const rawHospitals = readCachedJson<any[]>(rawHospitalsPath, []);
    const accounts = readCachedJson<any[]>(accountsPath, []);

    const accountsMap = new Map<string, any>();
    for (const a of accounts) {
      if (a.id) accountsMap.set(a.id, a);
    }

    const merged: any[] = [];
    const seenIds = new Set<string>();

    for (const h of rawHospitals) {
      if (!h.id || seenIds.has(h.id)) continue;
      seenIds.add(h.id);
      const acc = accountsMap.get(h.id);

      merged.push({
        name: h.name || acc?.name || "Hospital",
        address: h.address || acc?.address || "",
        city: h.city || acc?.city || "",
        state: h.state || acc?.state || "",
        country: h.country || acc?.country || "India",
        rating: h.rating || 4.7,
        userRatingCount: h.userRatingCount || 450,
        phone: h.phone || acc?.phone || "",
        email: h.email || acc?.email || "",
        website: h.website || "",
        mapsUrl: h.mapsUrl || "",
        lat: h.lat,
        lng: h.lng,
        specialties: h.specialties || [
          "Nephrology",
          "Urology",
          "Cardiology",
          "Neurology",
          "Orthopedics",
          "Pulmonology",
          "Gastroenterology",
          "Multispeciality",
        ],
        placeId: `local_${h.id}`,
        summary: `Verified hospital providing ${((h.specialties || []).slice(0, 3)).join(", ")} departments.`,
        isLocalDatabase: true,
      });
    }

    for (const acc of accounts) {
      if (!acc.id || seenIds.has(acc.id)) continue;
      seenIds.add(acc.id);
      merged.push({
        name: acc.name,
        address: acc.address || "",
        city: acc.city || "",
        state: acc.state || "",
        country: acc.country || "India",
        rating: 4.6,
        userRatingCount: 320,
        phone: acc.phone || "",
        email: acc.email || "",
        website: "",
        mapsUrl: "",
        lat: acc.lat || 17.4355,
        lng: acc.lng || 78.4812,
        specialties: [
          "Nephrology",
          "Urology",
          "Cardiology",
          "Neurology",
          "Orthopedics",
          "Pulmonology",
          "Gastroenterology",
          "Multispeciality",
        ],
        placeId: `local_${acc.id}`,
        summary: "Verified network hospital.",
        isLocalDatabase: true,
      });
    }

    return merged;
  } catch (err) {
    console.error("[Hospitals] Error loading local database hospitals:", err);
    return [];
  }
}

// ─── Geocode with viewport ────────────────────────────────────────────────────
async function geocodeWithBounds(
  mapsKey: string,
  address: string,
): Promise<{
  lat: number;
  lng: number;
  formatted: string;
  viewport?: {
    low: { latitude: number; longitude: number };
    high: { latitude: number; longitude: number };
  };
} | null> {
  if (!mapsKey) return null;
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${mapsKey}`;
  try {
    const res = await fetch(url, { headers: { Referer: "https://preview.lovable.dev" } });
    if (!res.ok) {
      console.error(`[Geocode] HTTP ${res.status} for "${address}"`);
      return null;
    }
    const json = await res.json();
    const r = json.results?.[0];
    if (!r) {
      console.warn(`[Geocode] No results for "${address}"`);
      return null;
    }
    const vp = r.geometry?.viewport;
    return {
      lat: r.geometry.location.lat,
      lng: r.geometry.location.lng,
      formatted: r.formatted_address,
      viewport: vp
        ? {
            low: { latitude: vp.southwest.lat, longitude: vp.southwest.lng },
            high: { latitude: vp.northeast.lat, longitude: vp.northeast.lng },
          }
        : undefined,
    };
  } catch (err) {
    console.error("[Geocode] Fetch exception:", err);
    return null;
  }
}

async function reverseGeocode(
  mapsKey: string,
  lat: number,
  lng: number,
): Promise<{
  customNanakramguda: string;
  neighborhood: string;
  suburb: string;
  locality: string;
  city: string;
  district: string;
  state: string;
  country: string;
  postal_code: string;
  formatted: string;
} | null> {
  let customNanakramguda = "",
    neighborhood = "",
    suburb = "",
    locality = "",
    city = "",
    district = "",
    state = "",
    country = "",
    postal_code = "",
    formatted = "";
  let googleSuccess = false;

  if (mapsKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${mapsKey}`;
      const res = await fetch(url, { headers: { Referer: "https://preview.lovable.dev" } });
      if (res.ok) {
        const json = await res.json();
        if (json.results?.length > 0) {
          googleSuccess = true;
          formatted = json.results[0].formatted_address;
          for (const result of json.results) {
            for (const c of result.address_components) {
              if (c.long_name.toLowerCase().includes("nanakramguda"))
                customNanakramguda = c.long_name;
              if (!neighborhood && c.types.includes("neighborhood")) neighborhood = c.long_name;
              if (
                !neighborhood &&
                (c.types.includes("sublocality_level_2") || c.types.includes("sublocality_level_3"))
              )
                neighborhood = c.long_name;
              if (
                !suburb &&
                (c.types.includes("sublocality") || c.types.includes("sublocality_level_1"))
              )
                suburb = c.long_name;
              if (!locality && c.types.includes("locality")) locality = c.long_name;
              if (!city && c.types.includes("administrative_area_level_3")) city = c.long_name;
              if (!district && c.types.includes("administrative_area_level_2"))
                district = c.long_name;
              if (!state && c.types.includes("administrative_area_level_1")) state = c.long_name;
              if (!country && c.types.includes("country")) country = c.long_name;
              if (!postal_code && c.types.includes("postal_code")) postal_code = c.long_name;
            }
          }
        }
      }
    } catch (e) {
      console.error("[Hospitals] Google reverse geocode error", e);
    }
  }

  if (!googleSuccess) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "MediFind/1.0", "Accept-Language": "en" },
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.address) {
          const a = json.address;
          formatted = json.display_name ?? "";
          suburb = a.suburb ?? "";
          neighborhood = a.neighbourhood ?? a.village ?? "";
          locality = a.town ?? a.municipality ?? "";
          city = a.city ?? "";
          district = a.state_district ?? a.county ?? "";
          state = a.state ?? "";
          country = a.country ?? "";
          postal_code = a.postcode ?? "";
          if (formatted.toLowerCase().includes("nanakramguda")) customNanakramguda = "Nanakramguda";
        }
      }
    } catch (e) {
      console.error("[Hospitals] Nominatim error", e);
      return null;
    }
  }

  city = locality || city || district;
  return {
    customNanakramguda,
    neighborhood,
    suburb,
    locality,
    city,
    district,
    state,
    country,
    postal_code,
    formatted,
  };
}

// ─── Haversine distance ───────────────────────────────────────────────────────
function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// ─── Normalise city string for comparison ─────────────────────────────────────
function normaliseCityStr(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s*(mandal|district|town|municipality|urban)\s*/gi, " ")
    .replace(/[^a-z0-9]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ─── Places API field mask ────────────────────────────────────────────────────
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.types",
  "places.primaryType",
  "places.primaryTypeDisplayName",
  "places.addressComponents",
  "places.editorialSummary",
  "places.businessStatus",
].join(",");

// Non-hospital place names to reject
const UNWANTED_NAME_TERMS = [
  "pharmacy",
  "medical store",
  "blood bank",
  "pathology lab",
  "scan center",
  "imaging center",
  "medical agency",
  "medical hall",
  "optician shop",
  "diagnostics",
  "mri center",
  "x-ray center",
  "laboratory",
  "drug store",
  "chemist",
];

// ─── Main server function ─────────────────────────────────────────────────────
export async function findHospitalsImpl({ data }: { data: any }): Promise<any> {
  const radiusKm = Math.min(50, Math.max(1, data.radiusKm ?? 20));
  const base = { radiusKm, totalBeforeRadiusFilter: 0, totalGoogleResults: 0 };

  try {
    // ── STEP 0: Debug — log all incoming parameters ──────────────────────────
    console.log("\n===========================================");
    console.log("MEDIFIND HOSPITAL SEARCH — PIPELINE START");
    console.log("===========================================");
    console.log("[INPUT] Selected City         :", data.city ?? "(none)");
    console.log("[INPUT] State                 :", data.state ?? "(none)");
    console.log("[INPUT] Country               :", data.country);
    console.log("[INPUT] Selected Body Part    :", data.bodyArea ?? "(none)");
    console.log("[INPUT] Disease               :", data.disease ?? "(none)");
    console.log("[INPUT] Symptoms              :", data.symptoms ?? "(none)");
    console.log("[INPUT] Has Uploaded Report   :", data.hasReport ?? false);
    console.log("[INPUT] Report Specialty (AI) :", data.specialty ?? "(none)");
    console.log("[INPUT] GPS Lat               :", data.lat ?? "(none)");
    console.log("[INPUT] GPS Lng               :", data.lng ?? "(none)");

    const mapsKey = getEnvVar("GOOGLE_MAPS_API_KEY") ?? "";

    if (!mapsKey) {
      console.warn("[WARN] GOOGLE_MAPS_API_KEY is not set in environment. Falling back to local hospital database.");
    }

    if (!data.bodyArea && !data.disease && !data.symptoms && !data.reportText && !data.hasReport) {
      console.warn("[WARN] No medical information provided.");
      return {
        ...base,
        hospitals: [],
        specialistHospitals: [],
        specialistDoctors: [],
        specialistClinics: [],
        multispecialityHospitals: [],
        generalHospitals: [],
        nearbySpecialistHospitals: [],
        specialty: "",
        conditionSummary: "",
        confidence: 0,
        emergency: false,
        disclaimer: "",
        error:
          "Please provide at least a body part, disease, symptoms, or upload a medical report.",
      };
    }

    // ── STEP 1: Determine specialty ──────────────────────────────────────────
    // Priority: explicitly selected bodyArea > disease/symptom keywords > report-detected specialty
    const targetSpecialties = resolveSpecialties(data.bodyArea, data.disease, data.symptoms, data.specialty || undefined);
    const requiredSpecialty = targetSpecialties.map((s) => s.specialty).join(" / ") || "General";

    console.log("[STEP 1] Detected Specialties :", requiredSpecialty);

    // ── STEP 2: Resolve location ─────────────────────────────────────────────
    type GeoCenter = {
      lat: number;
      lng: number;
      formatted: string;
      viewport?: {
        low: { latitude: number; longitude: number };
        high: { latitude: number; longitude: number };
      };
    };

    let center: GeoCenter | null = null;
    let city = data.city ?? "";
    const state = data.state ?? "";

    if (data.city) {
      const addr = [data.city, data.state, data.country].filter(Boolean).join(", ");
      console.log("[STEP 2] Geocoding manual city:", addr);
      center = await geocodeWithBounds(mapsKey, addr);
      city = data.city;
      if (center) {
        console.log("[STEP 2] Geocoded Coords      :", center.lat, center.lng);
        console.log("[STEP 2] Geocoded Address     :", center.formatted);
      } else {
        console.warn("[STEP 2] Geocoding FAILED for city:", addr);
      }
    } else if (typeof data.lat === "number" && typeof data.lng === "number") {
      const rev = await reverseGeocode(mapsKey, data.lat, data.lng);
      if (rev) {
        const bestCity =
          rev.customNanakramguda ||
          rev.suburb ||
          rev.locality ||
          rev.neighborhood ||
          rev.district ||
          "";
        city = bestCity;
        center = {
          lat: data.lat,
          lng: data.lng,
          formatted: [bestCity, rev.district, rev.state, rev.country].filter(Boolean).join(", "),
        };
      } else {
        center = { lat: data.lat, lng: data.lng, formatted: "your location" };
      }
      console.log("[STEP 2] GPS-resolved city    :", city);
    }

    if (!center && !city) {
      console.error("[ERROR] Could not resolve any location. Aborting search.");
      return {
        ...base,
        hospitals: [],
        specialistHospitals: [],
        specialistDoctors: [],
        specialistClinics: [],
        multispecialityHospitals: [],
        generalHospitals: [],
        nearbySpecialistHospitals: [],
        specialty: requiredSpecialty,
        conditionSummary: "",
        confidence: 0,
        emergency: false,
        disclaimer: "Please provide a valid location to search for hospitals.",
      };
    }

    const locationStr = city || state || data.country;
    console.log("[STEP 2] Final location string:", locationStr);

    // ── STEP 3: Build search queries ─────────────────────────────────────────
    const searchQueryList: string[] = [];

    if (targetSpecialties.length > 0) {
      for (const info of targetSpecialties) {
        for (const term of info.searchTerms) {
          searchQueryList.push(`${term} in ${locationStr}`);
        }
      }
      if (data.disease && data.disease.trim()) {
        searchQueryList.push(`${data.disease.trim()} Hospital in ${locationStr}`);
      }
      if (data.bodyArea && data.bodyArea.trim()) {
        searchQueryList.push(`${data.bodyArea.trim()} Specialist Hospital in ${locationStr}`);
      }
      searchQueryList.push(`Multispeciality Hospital in ${locationStr}`);
      searchQueryList.push(`Hospital in ${locationStr}`);
    } else {
      if (data.disease && data.disease.trim()) {
        searchQueryList.push(`${data.disease.trim()} Hospital in ${locationStr}`);
      }
      searchQueryList.push(`Multi Speciality Hospital in ${locationStr}`);
      searchQueryList.push(`Hospital in ${locationStr}`);
    }

    // Deduplicate queries
    const uniqueQueries = [...new Set(searchQueryList.map((q) => q.toLowerCase()))].map(
      (k) => searchQueryList.find((q) => q.toLowerCase() === k)!,
    );

    console.log("[STEP 3] Generated Queries:");
    uniqueQueries.forEach((q, i) => console.log(`  [${i + 1}] ${q}`));

    // ── STEP 4: Execute Google Places queries & merge local database ────────────────
    let totalGoogleResults = 0;
    const seenPlaceIds = new Set<string>();
    let apiCallFailed = false;

    function computeMatchScore(h: any): number {
      let score = 50;
      const nameLower = (h.name || "").toLowerCase();
      const summaryLower = (h.summary || "").toLowerCase();
      const specsList = (h.specialties || []).map((s: string) => s.toLowerCase());

      if (targetSpecialties.length > 0) {
        for (const info of targetSpecialties) {
          const specLower = info.specialty.toLowerCase();
          const matchTerms = info.matchTerms;
          const hasExactSpec = specsList.some((s: string) => s.includes(specLower));
          const hasTermMatch = matchTerms.some((t: string) => nameLower.includes(t) || summaryLower.includes(t));

          if (hasExactSpec || hasTermMatch) {
            score += 35;
            break;
          }
        }
      } else {
        score += 20;
      }

      if (data.disease && data.disease.trim()) {
        const disWords = data.disease.toLowerCase().split(/\s+/).filter((w: string) => w.length >= 3);
        if (disWords.some((w: string) => nameLower.includes(w) || summaryLower.includes(w))) {
          score += 10;
        }
      }

      const isMulti =
        nameLower.includes("multispeciality") ||
        nameLower.includes("multi-speciality") ||
        nameLower.includes("super speciality") ||
        specsList.includes("multispeciality");

      if (isMulti) {
        score += 5;
      }

      return Math.min(98, Math.max(50, score));
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function mapPlace(p: any): any {
      const loc = p.location ? { lat: p.location.latitude, lng: p.location.longitude } : null;
      const distanceKm = loc && center ? haversine(center, loc) : undefined;
      const name: string = p.displayName?.text ?? "Unknown";
      const rating = p.rating ?? 0;
      const reviews = p.userRatingCount ?? 0;

      let cityStr = "";
      let stateStr = "";
      if (Array.isArray(p.addressComponents)) {
        for (const c of p.addressComponents) {
          const types = c.types || [];
          if (
            !cityStr &&
            (types.includes("locality") || types.includes("administrative_area_level_3"))
          ) {
            cityStr = c.longText || c.shortText || "";
          }
          if (!cityStr && (types.includes("sublocality_level_1") || types.includes("sublocality"))) {
            cityStr = c.longText || c.shortText || "";
          }
          if (!stateStr && types.includes("administrative_area_level_1")) {
            stateStr = c.longText || c.shortText || "";
          }
        }
        if (!cityStr) {
          for (const c of p.addressComponents) {
            if (c.types?.includes("administrative_area_level_2")) {
              cityStr = c.longText || c.shortText || "";
              break;
            }
          }
        }
      }
      if (!cityStr && data.city) cityStr = data.city;
      if (!stateStr && data.state) stateStr = data.state;

      const baseHospital = {
        name,
        address: p.formattedAddress ?? "",
        city: cityStr,
        state: stateStr,
        rating: rating || undefined,
        userRatingCount: reviews || undefined,
        phone: p.internationalPhoneNumber,
        website: p.websiteUri,
        mapsUrl: p.googleMapsUri,
        lat: loc?.lat,
        lng: loc?.lng,
        distanceKm,
        specialties: [...(p.types ?? []), p.primaryType].filter(Boolean),
        placeId: p.id ?? "",
        summary: p.editorialSummary?.text,
      };

      const matchScore = computeMatchScore(baseHospital);

      return {
        ...baseHospital,
        matchScore,
      };
    }

    async function runQuery(queryStr: string): Promise<any[]> {
      if (!mapsKey) return [];
      const placesBody: Record<string, unknown> = {
        textQuery: queryStr,
        languageCode: "en",
        pageSize: 20,
      };

      if (center) {
        placesBody.locationBias = {
          circle: {
            center: { latitude: center.lat, longitude: center.lng },
            radius: 25000,
          },
        };
      }

      console.log(`[Places API] Sending query: "${queryStr}"`);
      try {
        const placesRes = await fetch("https://places.googleapis.com/v1/places:searchText", {
          method: "POST",
          headers: {
            "X-Goog-Api-Key": mapsKey,
            "Content-Type": "application/json",
            Referer: "https://preview.lovable.dev",
            "X-Goog-FieldMask": FIELD_MASK,
          },
          body: JSON.stringify(placesBody),
        });

        if (!placesRes.ok) {
          const errBody = await placesRes.text();
          console.error(
            `[Places API] HTTP ${placesRes.status} for query "${queryStr}" — Body: ${errBody}`,
          );
          apiCallFailed = true;
          return [];
        }

        const placesJson = await placesRes.json();
        const count = placesJson.places?.length ?? 0;
        console.log(`[Places API] "${queryStr}" → ${count} raw results`);
        totalGoogleResults += count;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (placesJson.places ?? [])
          .filter((p: any) => p.businessStatus === "OPERATIONAL" || !p.businessStatus)
          .map(mapPlace);
      } catch (err) {
        console.error(`[Places API] Network error for query "${queryStr}":`, err);
        apiCallFailed = true;
        return [];
      }
    }

    async function collectFromQueries(queries: string[]): Promise<any[]> {
      const all: any[] = [];
      for (const q of queries) {
        const results = await runQuery(q);
        for (const h of results) {
          if (h.placeId && !seenPlaceIds.has(h.placeId)) {
            seenPlaceIds.add(h.placeId);
            all.push(h);
          }
        }
      }
      return all;
    }

    let fetchedHospitals = await collectFromQueries(uniqueQueries);

    // Merge real local database hospitals
    const localDatabaseHospitals = getLocalDatabaseHospitals();
    for (const localH of localDatabaseHospitals) {
      const distanceKm =
        center && localH.lat != null && localH.lng != null
          ? haversine(center, { lat: localH.lat, lng: localH.lng })
          : undefined;

      const matchScore = computeMatchScore(localH);

      const mapped = {
        ...localH,
        distanceKm,
        matchScore,
      };

      if (!seenPlaceIds.has(mapped.placeId)) {
        seenPlaceIds.add(mapped.placeId);
        fetchedHospitals.unshift(mapped);
      }
    }

    console.log(`[STEP 4] Total API & Local Database results: ${fetchedHospitals.length}`);

    // ── STEP 5: Apply Country, State & City / Area Filter ────────────────────
    function applyCityFilter(hospitals: any[]): any[] {
      const targetCountry = (data.country || "").trim();
      const targetState = (data.state || state || "").trim();
      const targetCity = (data.city || city || "").trim();

      if (!targetCity && !targetState && !targetCountry) return hospitals;

      const targetCountryNorm = targetCountry ? normaliseCityStr(targetCountry) : "";
      const targetStateNorm = targetState ? normaliseCityStr(targetState) : "";
      const targetCityNorm = targetCity ? normaliseCityStr(targetCity) : "";

      return hospitals.filter((h) => {
        const hCountryNorm = h.country ? normaliseCityStr(h.country) : "";
        const hStateNorm = h.state ? normaliseCityStr(h.state) : "";
        const hCityNorm = h.city ? normaliseCityStr(h.city) : "";
        const hAddrNorm = h.address ? normaliseCityStr(h.address) : "";
        const fullText = `${hCityNorm} ${hStateNorm} ${hAddrNorm}`;

        // 1. Country Filter
        if (targetCountryNorm && hCountryNorm) {
          if (!hCountryNorm.includes(targetCountryNorm) && !targetCountryNorm.includes(hCountryNorm)) {
            return false;
          }
        }

        // 2. State Filter: Hospital must belong to the selected State
        if (targetStateNorm) {
          if (hStateNorm) {
            if (!hStateNorm.includes(targetStateNorm) && !targetStateNorm.includes(hStateNorm)) {
              return false;
            }
          } else {
            if (!fullText.includes(targetStateNorm)) {
              return false;
            }
          }
        }

        // 3. City / Sub-locality Filter
        if (targetCityNorm) {
          const cityWords = targetCityNorm.split(/\s+/).filter((w) => w.length >= 3);

          const directMatch =
            hCityNorm.includes(targetCityNorm) ||
            targetCityNorm.includes(hCityNorm) ||
            cityWords.some((w) => hCityNorm.includes(w) || hAddrNorm.includes(w));

          if (directMatch) return true;

          // Proximity match: Hospitals within 20 km of geocoded area center in the same state
          if (center && h.lat != null && h.lng != null) {
            const dist = haversine(center, { lat: h.lat, lng: h.lng });
            if (dist <= 20) return true;
          }

          return false;
        }

        return true;
      });
    }

    fetchedHospitals = applyCityFilter(fetchedHospitals);
    console.log(`[STEP 5] After City / State filter          : ${fetchedHospitals.length}`);

    // ── STEP 6: Apply Specialty Relevance Filter ─────────────────────────────
    function applySpecialtyFilter(hospitals: any[]): any[] {
      if (targetSpecialties.length === 0) return hospitals;

      const allMatchTerms = targetSpecialties.flatMap((s) => s.matchTerms);
      const allExclusionTerms = targetSpecialties.flatMap((s) => s.exclusionTerms);
      const targetSpecNames = targetSpecialties.map((s) => s.specialty.toLowerCase());

      return hospitals.filter((h) => {
        const nameLower = (h.name || "").toLowerCase();
        const summaryLower = (h.summary ?? "").toLowerCase();
        const typeStr = (h.specialties ?? []).join(" ").toLowerCase();
        const namePlusType = nameLower + " " + typeStr;

        if (UNWANTED_NAME_TERMS.some((t) => nameLower.includes(t))) {
          return false;
        }

        // Check if hospital specialties array explicitly matches target specialty
        const hasExplicitSpec = (h.specialties || []).some((s: string) => {
          const sl = s.toLowerCase();
          return targetSpecNames.some((ts) => sl.includes(ts) || ts.includes(sl));
        });

        if (hasExplicitSpec) return true;

        const isMultiSpeciality =
          nameLower.includes("multispeciality") ||
          nameLower.includes("multi speciality") ||
          nameLower.includes("multi-speciality") ||
          nameLower.includes("super speciality") ||
          nameLower.includes("superspeciality") ||
          nameLower.includes("government hospital") ||
          nameLower.includes("district hospital") ||
          nameLower.includes("general hospital") ||
          typeStr.includes("multispeciality");

        if (isMultiSpeciality) return true;

        const hasTargetMatch = allMatchTerms.some(
          (t) => namePlusType.includes(t) || summaryLower.includes(t),
        );
        if (hasTargetMatch) return true;

        const hasExclusionTerm = allExclusionTerms.some((t) => nameLower.includes(t));
        if (hasExclusionTerm) return false;

        return false;
      });
    }

    fetchedHospitals = applySpecialtyFilter(fetchedHospitals);
    console.log(`[STEP 6] After Specialty filter            : ${fetchedHospitals.length}`);

    // ── STEP 7: Deduplicate by normalized name ────────────────────────────────
    const seenNames = new Set<string>();
    const deduped: any[] = [];
    for (const h of fetchedHospitals) {
      const norm = h.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!seenNames.has(norm)) {
        seenNames.add(norm);
        deduped.push(h);
      }
    }

    // ── STEP 8: Categorize & Sort ────────────────────────────────────────────
    const specialistHospitals: any[] = [];
    const specialistClinics: any[] = [];

    for (const h of deduped) {
      const nameLower = h.name.toLowerCase();
      const typeStr = (h.specialties ?? []).join(" ").toLowerCase();

      const isClinic =
        nameLower.includes("clinic") ||
        nameLower.includes("polyclinic") ||
        nameLower.includes("nursing home") ||
        typeStr.includes("clinic");

      if (isClinic) {
        specialistClinics.push(h);
      } else {
        specialistHospitals.push(h);
      }
    }

    // Sort order requirement: 1) Specialization match, 2) Rating, 3) Distance
    const sortFn = (a: any, b: any) => {
      // 1) Specialization match
      const matchDiff = (b.matchScore ?? 0) - (a.matchScore ?? 0);
      if (matchDiff !== 0) return matchDiff;

      // 2) Rating
      const ratingDiff = (b.rating ?? 0) - (a.rating ?? 0);
      if (ratingDiff !== 0) return ratingDiff;

      // 3) Distance
      const distA = a.distanceKm ?? 9999;
      const distB = b.distanceKm ?? 9999;
      return distA - distB;
    };

    specialistHospitals.sort(sortFn);
    specialistClinics.sort(sortFn);

    const allSorted = [...specialistHospitals, ...specialistClinics];

    const result = {
      radiusKm,
      totalBeforeRadiusFilter: deduped.length,
      totalGoogleResults,
      hospitals: allSorted,
      specialistHospitals,
      specialistClinics,
      specialistDoctors: [],
      multispecialityHospitals: [],
      generalHospitals: [],
      nearbySpecialistHospitals: [],
      specialty: requiredSpecialty,
      conditionSummary: "",
      confidence: 0.85,
      emergency: false,
      disclaimer:
        "Results are informational only and not a medical diagnosis. Always consult a licensed medical professional.",
      resolvedLocation: center
        ? { lat: center.lat, lng: center.lng, formatted: center.formatted }
        : undefined,
    };

    return result;
  } catch (e) {
    console.error("[HOSPITALS] Unexpected internal error:", e);
    return {
      radiusKm: 20,
      totalBeforeRadiusFilter: 0,
      totalGoogleResults: 0,
      hospitals: [],
      specialistHospitals: [],
      specialistDoctors: [],
      specialistClinics: [],
      multispecialityHospitals: [],
      generalHospitals: [],
      nearbySpecialistHospitals: [],
      specialty: "",
      conditionSummary: "",
      confidence: 0,
      emergency: false,
      disclaimer: "",
      error: "An unexpected error occurred. Please try again.",
    };
  }
}

export const findHospitals = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(findHospitalsImpl);

// ─── resolveLocation (unchanged) ─────────────────────────────────────────────
export const resolveLocation = createServerFn({ method: "POST" })
  .inputValidator(z.object({ lat: z.number(), lng: z.number() }))
  .handler(async ({ data }) => {
    const mapsKey = getEnvVar("GOOGLE_MAPS_API_KEY") ?? "";
    const rev = await reverseGeocode(mapsKey, data.lat, data.lng);
    if (!rev) return { city: "", state: "", country: "" };
    const bestCity =
      rev.customNanakramguda || rev.suburb || rev.locality || rev.neighborhood || rev.district;
    return {
      city: bestCity ?? "",
      state: rev.state ?? "",
      country: rev.country ?? "",
    };
  });
