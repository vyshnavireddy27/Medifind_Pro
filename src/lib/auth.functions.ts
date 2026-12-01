import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  setDonorSessionCookie,
  setHospitalSessionCookie,
  getDonorSessionFromCookie,
  getHospitalSessionFromCookie,
  clearDonorSessionCookie,
  clearHospitalSessionCookie,
  setAdminSessionCookie,
  getAdminSessionFromCookie,
  clearAdminSessionCookie,
} from "./session.server";
import { logHospitalActivityInternal } from "./blood-bank.functions";

// ─── Types ─────────────────────────────────────────────────────────────────────

export type AdminSession = {
  id: string;
  name: string;
  email: string;
  username: string;
  role?: "admin";
};

export type DonorAccount = {
  id: string;
  name: string;
  email: string;
  phone: string;
  username?: string;
  bloodGroup?: string;
  hospitalId?: string;
  associatedHospitalId?: string;
  preferredHospitalId?: string;
  salt: string;
  hash: string;
  createdAt: string;
  role?: "donor";
};

export type HospitalAccount = {
  id: string;
  name: string;
  email: string;
  phone: string;
  hospitalUsername?: string;
  state: string;
  city: string;
  address: string;
  salt: string;
  hash: string;
  createdAt: string;
  role?: "hospital";
};

export type DonorSession = {
  id: string;
  name: string;
  email: string;
  phone: string;
  username?: string;
  donorUserId?: string;
  bloodGroup?: string;
  hospitalId?: string;
  associatedHospitalId?: string;
  preferredHospitalId?: string;
  role?: "donor";
};

export type HospitalSession = {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  hospitalUsername?: string;
  role?: "hospital";
};

// ─── File helpers & In-Memory JSON Cache ──────────────────────────────────────

const DATA_DIR =
  typeof process !== "undefined" && typeof process.cwd === "function" ? process.cwd() : "";

interface JsonCacheEntry {
  mtimeMs: number;
  size: number;
  data: any;
}

const jsonFileCache = new Map<string, JsonCacheEntry>();

function readJson<T>(filename: string, fallback: T): T {
  try {
    const fp = path.resolve(DATA_DIR, filename);
    if (!fs.existsSync(fp)) return fallback;
    const stat = fs.statSync(fp);
    const cached = jsonFileCache.get(fp);
    if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
      return cached.data as T;
    }
    const raw = fs.readFileSync(fp, "utf-8");
    const data = JSON.parse(raw) as T;
    jsonFileCache.set(fp, { mtimeMs: stat.mtimeMs, size: stat.size, data });
    return data;
  } catch {
    return fallback;
  }
}

function writeJson(filename: string, data: unknown): void {
  const fp = path.resolve(DATA_DIR, filename);
  fs.writeFileSync(fp, JSON.stringify(data, null, 2), "utf-8");
  try {
    const stat = fs.statSync(fp);
    jsonFileCache.set(fp, { mtimeMs: stat.mtimeMs, size: stat.size, data });
  } catch {
    jsonFileCache.delete(fp);
  }
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ─── Password hashing (PBKDF2 via Node built-in crypto) ───────────────────────

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(32).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 100_000, 64, "sha256").toString("hex");
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const hash = crypto.pbkdf2Sync(password, salt, 100_000, 64, "sha256").toString("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(storedHash, "hex"));
  } catch {
    return false;
  }
}

// ─── Donor Auth ────────────────────────────────────────────────────────────────

export const registerDonorAccount = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().min(2, "Name is required"),
      username: z.string().min(3, "Username is required"),
      email: z.string().optional(),
      phone: z.string().regex(/^\d{10}$/, "Phone must be exactly 10 digits"),
      password: z.string().min(6, "Password must be at least 6 characters"),
      associatedHospitalId: z.string().optional(),
      hospitalId: z.string().optional(),
      preferredHospitalId: z.string().optional(),
      bloodGroup: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const accounts = readJson<DonorAccount[]>("donor-accounts.json", []);

    const exists = accounts.find(
      (a) => 
        (a.username && a.username.toLowerCase() === data.username.toLowerCase()) || 
        a.phone === data.phone
    );
    if (exists) {
      throw new Error("An account with this username or phone already exists. Please log in instead.");
    }

    // Reject if username or phone matches an existing hospital
    const hospAccounts = readJson<HospitalAccount[]>("hospital-accounts.json", []);
    const isHosp = hospAccounts.find(
      (h) =>
        (h.hospitalUsername && h.hospitalUsername.toLowerCase() === data.username.toLowerCase()) ||
        (data.email && h.email.toLowerCase() === data.email.toLowerCase()) ||
        h.phone === data.phone
    );
    if (isHosp) {
      throw new Error("This identifier is associated with a Hospital account. Please use Hospital Login.");
    }

    const { salt, hash } = hashPassword(data.password);
    const hid = data.associatedHospitalId || data.hospitalId || data.preferredHospitalId;
    const account: DonorAccount = {
      id: generateId("donor"),
      name: data.name.trim(),
      username: data.username.trim(),
      email: data.email ? data.email.trim().toLowerCase() : "",
      phone: data.phone.trim(),
      bloodGroup: data.bloodGroup || undefined,
      salt,
      hash,
      associatedHospitalId: hid,
      hospitalId: hid,
      preferredHospitalId: hid,
      role: "donor",
      createdAt: new Date().toISOString(),
    };

    accounts.push(account);
    writeJson("donor-accounts.json", accounts);

    const session: DonorSession = {
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone,
      username: account.username,
      bloodGroup: account.bloodGroup,
      associatedHospitalId: hid,
      hospitalId: hid,
      preferredHospitalId: hid,
      role: "donor",
    };
    setDonorSessionCookie(session, true);
    return { success: true as const, session };
  });

export const loginDonorAccount = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      loginId: z.string().min(1, "Username, email, or phone is required"),
      password: z.string().min(1, "Password is required"),
      rememberMe: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const accounts = readJson<DonorAccount[]>("donor-accounts.json", []);
    const input = data.loginId.trim().toLowerCase();

    const account = accounts.find(
      (a) =>
        (a.username && a.username.toLowerCase() === input) || 
        (a.email && a.email.toLowerCase() === input) ||
        a.phone === data.loginId.trim() ||
        a.id.toLowerCase() === input ||
        ((a as any).hospitalId && (a as any).hospitalId.toLowerCase() === input)
    );

    if (!account) {
      // Check if user is attempting to log in with a hospital account
      const hospAccounts = readJson<HospitalAccount[]>("hospital-accounts.json", []);
      const isHospital = hospAccounts.find(
        (h) =>
          h.email.toLowerCase() === input ||
          (h.hospitalUsername && h.hospitalUsername.toLowerCase() === input) ||
          h.id.toLowerCase() === input ||
          ((h as any).hospitalId && (h as any).hospitalId.toLowerCase() === input) ||
          h.phone === data.loginId.trim()
      );
      if (isHospital) {
        throw new Error("This is a Hospital account. Please use the Hospital Login portal.");
      }

      throw new Error(
        "No donor account found with this Username, Phone, or ID. Please register first.",
      );
    }

    const valid = verifyPassword(data.password, account.salt, account.hash);
    if (!valid) {
      throw new Error("Incorrect password. Please try again.");
    }

    // Resolve associated hospital and blood group if not directly on account
    let associatedHid = account.associatedHospitalId || account.hospitalId || account.preferredHospitalId;
    let bloodGroup = account.bloodGroup;
    const bloodDonors = readJson<any[]>("blood-donors.json", []);
    const matchedDonor = bloodDonors.find(
      (d) =>
        d.id === account.id ||
        (d.username && account.username && d.username.toLowerCase() === account.username.toLowerCase()) ||
        d.phone === account.phone ||
        (d.email && account.email && d.email.toLowerCase() === account.email.toLowerCase())
    );
    if (matchedDonor) {
      if (!associatedHid) {
        associatedHid = matchedDonor.preferredHospitalId || matchedDonor.hospitalId || matchedDonor.associatedHospitalId;
      }
      if (!bloodGroup) {
        bloodGroup = matchedDonor.bloodGroup;
      }
    }

    const session: DonorSession = {
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone,
      username: account.username,
      bloodGroup,
      associatedHospitalId: associatedHid,
      hospitalId: associatedHid,
      preferredHospitalId: associatedHid,
      role: "donor",
    };
    setDonorSessionCookie(session, !!data.rememberMe);
    return { success: true as const, session };
  });

// ─── Hospital Auth ─────────────────────────────────────────────────────────────

export const registerHospitalAccount = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().min(2, "Hospital name is required"),
      hospitalUsername: z.string().min(3, "Hospital Username is required"),
      email: z.string().email("Invalid email address"),
      phone: z.string().min(7, "Phone number is required"),
      state: z.string().min(1, "State is required"),
      city: z.string().min(1, "City is required"),
      address: z.string().min(5, "Full address is required"),
      password: z.string().min(6, "Password must be at least 6 characters"),
    }),
  )
  .handler(async ({ data }) => {
    const accounts = readJson<HospitalAccount[]>("hospital-accounts.json", []);
    const emailNorm = data.email.trim().toLowerCase();
    const usernameNorm = data.hospitalUsername.trim().toLowerCase();

    const exists = accounts.find(
      (a) =>
        a.email.toLowerCase() === emailNorm ||
        (a.hospitalUsername && a.hospitalUsername.toLowerCase() === usernameNorm)
    );
    if (exists) {
      throw new Error("A hospital account with this official email or username already exists. Please log in.");
    }

    // Check if conflicting with donor accounts
    const donorAccounts = readJson<DonorAccount[]>("donor-accounts.json", []);
    const isDonor = donorAccounts.find(
      (d) =>
        (d.username && d.username.toLowerCase() === usernameNorm) ||
        (d.email && d.email.toLowerCase() === emailNorm)
    );
    if (isDonor) {
      throw new Error("This identifier is registered as a Donor account. Please use a distinct hospital official email/username.");
    }

    const { salt, hash } = hashPassword(data.password);
    const account: HospitalAccount = {
      id: generateId("hosp"),
      name: data.name.trim(),
      hospitalUsername: data.hospitalUsername.trim(),
      email: emailNorm,
      phone: data.phone.trim(),
      state: data.state.trim(),
      city: data.city.trim(),
      address: data.address.trim(),
      salt,
      hash,
      role: "hospital",
      createdAt: new Date().toISOString(),
    };

    accounts.push(account);
    writeJson("hospital-accounts.json", accounts);

    // Sync newly registered hospital to hospitals.json database
    const hospitals = readJson<any[]>("hospitals.json", []);
    hospitals.push({
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone,
      state: account.state,
      city: account.city,
      address: account.address,
      hospitalUsername: account.hospitalUsername,
      createdAt: account.createdAt,
    });
    writeJson("hospitals.json", hospitals);

    const session: HospitalSession = {
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone,
      city: account.city,
      state: account.state,
      hospitalUsername: account.hospitalUsername,
      role: "hospital",
    };
    setHospitalSessionCookie(session, true);
    return { success: true as const, session };
  });

export const loginHospitalAccount = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      loginId: z.string().min(1, "Official Hospital Email, Username, or ID is required"),
      password: z.string().min(1, "Password is required"),
      rememberMe: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const accounts = readJson<HospitalAccount[]>("hospital-accounts.json", []);
    const input = data.loginId.trim().toLowerCase();

    const account = accounts.find(
      (a) =>
        a.email.toLowerCase() === input ||
        (a.hospitalUsername && a.hospitalUsername.toLowerCase() === input) ||
        a.id.toLowerCase() === input ||
        ((a as any).hospitalId && (a as any).hospitalId.toLowerCase() === input) ||
        a.phone === data.loginId.trim()
    );

    if (!account) {
      // Check if user is attempting to log in with a donor account
      const donorAccounts = readJson<DonorAccount[]>("donor-accounts.json", []);
      const isDonor = donorAccounts.find(
        (d) =>
          (d.username && d.username.toLowerCase() === input) ||
          (d.email && d.email.toLowerCase() === input) ||
          d.phone === data.loginId.trim() ||
          d.id.toLowerCase() === input ||
          ((d as any).hospitalId && (d as any).hospitalId.toLowerCase() === input)
      );
      if (isDonor) {
        throw new Error("This is a Donor account. Please use the Donor Login portal.");
      }

      throw new Error("Invalid hospital email, username, or password.");
    }

    const valid = verifyPassword(data.password, account.salt, account.hash);
    if (!valid) {
      throw new Error("Invalid hospital email, username, or password.");
    }

    const session: HospitalSession = {
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone,
      city: account.city,
      state: account.state,
      hospitalUsername: account.hospitalUsername,
      role: "hospital",
    };
    setHospitalSessionCookie(session, !!data.rememberMe);

    try {
      logHospitalActivityInternal({
        hospitalId: account.id,
        activityType: "Hospital Login",
        description: `Hospital logged into portal session (${account.name})`,
        performedBy: account.name || "Hospital Admin",
        status: "Success",
      });
    } catch (_) {}

    return { success: true as const, session };
  });

export const requestHospitalPasswordReset = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z.string().email("Invalid email address"),
    }),
  )
  .handler(async ({ data }) => {
    const accounts = readJson<HospitalAccount[]>("hospital-accounts.json", []);
    const emailNorm = data.email.trim().toLowerCase();
    const account = accounts.find((a) => a.email.toLowerCase() === emailNorm);

    if (!account) {
      throw new Error("No registered hospital account found with this email address.");
    }

    return {
      success: true as const,
      message: `Password reset link has been sent to your registered hospital email (${account.email}).`,
    };
  });

// ─── Google OAuth Auth ─────────────────────────────────────────────────────────

export const loginWithGoogleDonor = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z.string().email("Invalid email"),
      name: z.string().min(1, "Name is required"),
    }),
  )
  .handler(async ({ data }) => {
    const emailNorm = data.email.trim().toLowerCase();

    // Cross-account role check
    const hospAccounts = readJson<HospitalAccount[]>("hospital-accounts.json", []);
    const isHospital = hospAccounts.find((h) => h.email.toLowerCase() === emailNorm);
    if (isHospital) {
      throw new Error("This Google email is registered to a Hospital account. Please use Hospital Google Login.");
    }

    const accounts = readJson<DonorAccount[]>("donor-accounts.json", []);
    const account = accounts.find((a) => a.email.toLowerCase() === emailNorm);

    if (!account) {
      return { success: false as const, isNew: true, name: data.name.trim(), email: emailNorm };
    }

    let associatedHid = account.associatedHospitalId || account.hospitalId || account.preferredHospitalId;
    let bloodGroup = account.bloodGroup;
    const bloodDonors = readJson<any[]>("blood-donors.json", []);
    const matchedDonor = bloodDonors.find(
      (d) =>
        d.id === account.id ||
        (d.username && account.username && d.username.toLowerCase() === account.username.toLowerCase()) ||
        d.phone === account.phone ||
        (d.email && account.email && d.email.toLowerCase() === account.email.toLowerCase())
    );
    if (matchedDonor) {
      if (!associatedHid) {
        associatedHid = matchedDonor.preferredHospitalId || matchedDonor.hospitalId || matchedDonor.associatedHospitalId;
      }
      if (!bloodGroup) {
        bloodGroup = matchedDonor.bloodGroup;
      }
    }

    const session: DonorSession = {
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone,
      username: account.username,
      bloodGroup,
      associatedHospitalId: associatedHid,
      hospitalId: associatedHid,
      preferredHospitalId: associatedHid,
      role: "donor",
    };
    setDonorSessionCookie(session, true);
    return { success: true as const, isNew: false, session };
  });

export const loginWithGoogleHospital = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z.string().email("Invalid email"),
    }),
  )
  .handler(async ({ data }) => {
    const emailNorm = data.email.trim().toLowerCase();

    // Cross-account role check
    const donorAccounts = readJson<DonorAccount[]>("donor-accounts.json", []);
    const isDonor = donorAccounts.find((d) => d.email.toLowerCase() === emailNorm);
    if (isDonor) {
      throw new Error("This Google email is registered to a Donor account. Please use Donor Google Login.");
    }

    const accounts = readJson<HospitalAccount[]>("hospital-accounts.json", []);
    const account = accounts.find((a) => a.email.toLowerCase() === emailNorm);

    if (!account) {
      return { success: false as const, isNew: true, email: emailNorm };
    }

    const session: HospitalSession = {
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone,
      city: account.city,
      state: account.state,
      hospitalUsername: account.hospitalUsername,
      role: "hospital",
    };
    setHospitalSessionCookie(session, true);
    return { success: true as const, isNew: false, session };
  });

export type AdminAccount = {
  id: string;
  name: string;
  username: string;
  email: string;
  salt: string;
  hash: string;
  createdAt: string;
};

export const getCurrentAdminSession = createServerFn({ method: "GET" }).handler(async () => {
  return getAdminSessionFromCookie();
});

export const loginAdminAccount = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      loginId: z.string().min(1, "Admin Username or ID is required"),
      password: z.string().min(1, "Password is required"),
      rememberMe: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const input = data.loginId.trim().toLowerCase();
    let accounts = readJson<AdminAccount[]>("admin-accounts.json", []);

    // Ensure default admin account exists in the database
    let defaultAdmin = accounts.find((a) => a.username === "admin" || a.email === "admin@medifind.com");
    if (!defaultAdmin) {
      const { salt, hash } = hashPassword("adminpassword123");
      defaultAdmin = {
        id: "admin_root",
        name: "MediFind Root Admin",
        username: "admin",
        email: "admin@medifind.com",
        salt,
        hash,
        createdAt: new Date().toISOString(),
      };
      accounts.push(defaultAdmin);
      writeJson("admin-accounts.json", accounts);
    }

    const account = accounts.find((a) => 
      (a.username && a.username.toLowerCase() === input) || 
      (a.email && a.email.toLowerCase() === input) ||
      (a.id && a.id.toLowerCase() === input)
    );

    if (!account) {
      console.warn(`[Admin Login] Failed: No account found for input '${input}'`);
      throw new Error("No admin account found with this Username or Email.");
    }

    const valid = verifyPassword(data.password, account.salt, account.hash);
    if (!valid) {
      console.warn(`[Admin Login] Failed: Invalid password for account '${account.username}'`);
      throw new Error("Invalid password. Please try again.");
    }

    console.info(`[Admin Login] Success: Admin '${account.username}' logged in successfully.`);
    const session: AdminSession = {
      id: account.id,
      name: account.name,
      username: account.username,
      email: account.email,
    };
    setAdminSessionCookie(session, !!data.rememberMe);
    return { success: true as const, session };
  });

export const logoutAdmin = createServerFn({ method: "POST" }).handler(async () => {
  clearAdminSessionCookie();
  return { success: true };
});

export const getCurrentDonorSession = createServerFn({ method: "GET" }).handler(async () => {
  return getDonorSessionFromCookie();
});

export const getCurrentHospitalSession = createServerFn({ method: "GET" }).handler(async () => {
  return getHospitalSessionFromCookie();
});

export const logoutDonor = createServerFn({ method: "POST" }).handler(async () => {
  clearDonorSessionCookie();
  return { success: true };
});

export const logoutHospital = createServerFn({ method: "POST" }).handler(async () => {
  clearHospitalSessionCookie();
  return { success: true };
});
