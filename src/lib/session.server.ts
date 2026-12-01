import { setCookie, getCookie, deleteCookie } from "@tanstack/react-start/server";
import crypto from "node:crypto";
import type { DonorSession, HospitalSession, AdminSession } from "./auth.functions";

const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("SESSION_SECRET must be set in production");
}
const SESSION_SIGNING_SECRET = SESSION_SECRET || "medifind-default-super-secret-key-123456789";
const DONOR_COOKIE_NAME = "donor_session_token";
const HOSP_COOKIE_NAME = "hospital_session_token";
const ADMIN_COOKIE_NAME = "admin_session_token";
const SESSION_EXPIRY_DAYS = 30;

type DonorTokenPayload = DonorSession & {
  role: "donor";
  rememberMe: boolean;
  expiresAt: number;
};

type HospitalTokenPayload = HospitalSession & {
  role: "hospital";
  rememberMe: boolean;
  expiresAt: number;
};

type AdminTokenPayload = AdminSession & {
  role: "admin";
  rememberMe: boolean;
  expiresAt: number;
};

function signToken(payload: unknown): string {
  const str = JSON.stringify(payload);
  const base64 = Buffer.from(str).toString("base64url");
  const signature = crypto
    .createHmac("sha256", SESSION_SIGNING_SECRET)
    .update(base64)
    .digest("base64url");
  return `${base64}.${signature}`;
}

function verifyToken<T>(token: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [base64, signature] = parts;
  const expectedSignature = crypto
    .createHmac("sha256", SESSION_SIGNING_SECRET)
    .update(base64)
    .digest("base64url");
  if (signature !== expectedSignature) return null;
  try {
    const str = Buffer.from(base64, "base64url").toString("utf8");
    return JSON.parse(str) as T;
  } catch {
    return null;
  }
}

export function setDonorSessionCookie(session: DonorSession, rememberMe: boolean): void {
  const expiresAt = Date.now() + SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
  const payload: DonorTokenPayload = { ...session, role: "donor", rememberMe, expiresAt };
  const token = signToken(payload);

  const options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge?: number;
  } = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60, // in seconds
  };

  setCookie(DONOR_COOKIE_NAME, token, options);
}

export function setHospitalSessionCookie(session: HospitalSession, rememberMe: boolean): void {
  const expiresAt = Date.now() + SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
  const payload: HospitalTokenPayload = { ...session, role: "hospital", rememberMe, expiresAt };
  const token = signToken(payload);

  const options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge?: number;
  } = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60, // in seconds
  };

  setCookie(HOSP_COOKIE_NAME, token, options);
}

export function setAdminSessionCookie(session: AdminSession, rememberMe: boolean): void {
  const expiresAt = Date.now() + SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
  const payload: AdminTokenPayload = { ...session, role: "admin", rememberMe, expiresAt };
  const token = signToken(payload);

  const options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge?: number;
  } = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60, // in seconds
  };

  setCookie(ADMIN_COOKIE_NAME, token, options);
}

export function getDonorSessionFromCookie(): DonorSession | null {
  const token = getCookie(DONOR_COOKIE_NAME);
  if (!token) return null;

  const payload = verifyToken<DonorTokenPayload>(token);
  if (!payload) {
    deleteCookie(DONOR_COOKIE_NAME, { path: "/" });
    return null;
  }

  // Check expiration (inactivity)
  if (Date.now() > payload.expiresAt) {
    deleteCookie(DONOR_COOKIE_NAME, { path: "/" });
    return null;
  }

  // Slide expiration (inactivity renewal)
  const refreshedSession: DonorSession = {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    username: payload.username,
    bloodGroup: payload.bloodGroup,
    associatedHospitalId: payload.associatedHospitalId,
    hospitalId: payload.hospitalId,
    preferredHospitalId: payload.preferredHospitalId,
    role: "donor",
  };
  setDonorSessionCookie(refreshedSession, payload.rememberMe);
  return refreshedSession;
}

export function getHospitalSessionFromCookie(): HospitalSession | null {
  const token = getCookie(HOSP_COOKIE_NAME);
  if (!token) return null;

  const payload = verifyToken<HospitalTokenPayload>(token);
  if (!payload) {
    deleteCookie(HOSP_COOKIE_NAME, { path: "/" });
    return null;
  }

  // Check expiration (inactivity)
  if (Date.now() > payload.expiresAt) {
    deleteCookie(HOSP_COOKIE_NAME, { path: "/" });
    return null;
  }

  // Slide expiration (inactivity renewal)
  const refreshedSession: HospitalSession = {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    city: payload.city,
    state: payload.state,
    hospitalUsername: payload.hospitalUsername,
    role: "hospital",
  };
  setHospitalSessionCookie(refreshedSession, payload.rememberMe);
  return refreshedSession;
}

export function getAdminSessionFromCookie(): AdminSession | null {
  const token = getCookie(ADMIN_COOKIE_NAME);
  if (!token) return null;

  const payload = verifyToken<AdminTokenPayload>(token);
  if (!payload) {
    deleteCookie(ADMIN_COOKIE_NAME, { path: "/" });
    return null;
  }

  // Check expiration (inactivity)
  if (Date.now() > payload.expiresAt) {
    deleteCookie(ADMIN_COOKIE_NAME, { path: "/" });
    return null;
  }

  // Slide expiration (inactivity renewal)
  const refreshedSession: AdminSession = {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    username: payload.username,
    role: "admin",
  };
  setAdminSessionCookie(refreshedSession, payload.rememberMe);
  return refreshedSession;
}

export function clearDonorSessionCookie(): void {
  deleteCookie(DONOR_COOKIE_NAME, { path: "/" });
}

export function clearHospitalSessionCookie(): void {
  deleteCookie(HOSP_COOKIE_NAME, { path: "/" });
}

export function clearAdminSessionCookie(): void {
  deleteCookie(ADMIN_COOKIE_NAME, { path: "/" });
}
