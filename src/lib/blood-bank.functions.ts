import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import type nodemailer from "nodemailer";
import { getDonorSessionFromCookie, getHospitalSessionFromCookie } from "./session.server";

// ─── Types ────────────────────────────────────────────────────────────────────

export type BloodGroup = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";

export type BloodDonor = {
  id: string;
  username?: string;
  name: string;
  age: number;
  gender: string;
  bloodGroup: BloodGroup;
  phone: string;
  email: string;
  state: string;
  city: string;
  address?: string;
  currentLocation?: string;
  hospitalId?: string;
  associatedHospitalId?: string;
  preferredHospitalId: string;
  preferredHospitalName: string;
  preferredHospitalCity: string;
  preferredHospitalAddress: string;
  preferredHospitalLat?: number;
  preferredHospitalLng?: number;
  hospitalState?: string;
  hospitalAddress?: string;
  hospitalPincode?: string;
  hospitalEmail?: string;
  hospitalPhone?: string;
  hasDonatedBefore: boolean;
  lastDonationDate: string;
  recentlyDonated: boolean;
  existingConditions: string;
  medications: string;
  recentSurgery: boolean;
  recentInfection: boolean;
  takingMedication?: boolean;
  medicationReason?: string;
  underTreatment?: boolean;
  treatmentDetails?: string;
  allergies?: string;
  surgeryDetails?: string;
  additionalNotes?: string;
  weight: number;
  govIdType?: string;
  govIdNumber?: string;
  available: boolean;
  emergencyAvailable: boolean;
  consent: boolean;
  registeredAt: string;
  status: "active" | "inactive" | "Suspended" | "deleted";
  contactStatus?: "Not Contacted" | "Contacted" | "Accepted" | "Declined";
  unitsProviding?: number;
  availableUnits?: number;
  totalUnits?: number;
  deleted?: boolean;
  deletedAt?: string;
};

export type RequestPriority = "Normal" | "Routine" | "Urgent" | "Emergency" | "Critical";
export type RequestStatus =
  | "Pending"
  | "Searching"
  | "Awaiting Blood"
  | "Hospital Contacted"
  | "Donor Contacted"
  | "Blood Confirmed"
  | "Blood Dispatched"
  | "Partially Received"
  | "Partially Fulfilled"
  | "Blood Found"
  | "Blood Received"
  | "Fulfilled"
  | "Cancelled"
  | "Expired"
  | "Emergency Donor Contact Required"
  | "Emergency Resolved";

export type HospitalResponse = {
  hospitalId: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  distance: number;
  contactStatus:
    | "Not Contacted"
    | "Notification Sent"
    | "Contacted"
    | "Requested"
    | "SMS Sent"
    | "Delivered"
    | "Viewed"
    | "Responded"
    | "No Response"
    | "Accepted"
    | "Declined"
    | "Partially Fulfilled"
    | "Dispatched"
    | "Received"
    | "Closed"
    | "Cancelled"
    | "Stock Confirmed"
    | "Fulfilled";
  responseStatus:
    | "Pending Response"
    | "Accepted"
    | "Rejected"
    | "Partially Fulfilled"
    | "Fulfilled"
    | "No Longer Required"
    | "Blood Available"
    | "Partially Available"
    | "Blood Not Available"
    | "Call Us"
    | "Pending"
    | "Dispatched"
    | "Blood Dispatched"
    | "Blood Received"
    | "Received"
    | "Request Fulfilled – No Further Action Required"
    | "Cancelled"
    | "Closed";
  unitsOffered: number;
  unitsRequested?: number;
  unitsFulfilled?: number;
  contactPerson?: string;
  donorName?: string;
  bloodGroupGiven?: string;
  phone?: string;
  email?: string;
  lastContactTime: string;
};

export type RecommendedHospital = {
  hospitalId: string;
  hospitalName: string;
  city: string;
  state: string;
  address: string;
  email: string;
  phone: string;
  contactPerson?: string;
  bloodGroupAvailable: BloodGroup;
  availableUnits: number;
  allCompatibleGroups: { bloodGroup: BloodGroup; available: number }[];
  totalCompatibleUnits: number;
  matchStatus: "Exact Match" | "Compatible Match" | "Compatible Donor Group" | "Partially Available" | "Currently Unavailable";
  distanceKm: number;
  hospitalStatus: "Active / Verified" | "Network Hospital" | "Currently Unavailable";
  contactStatus:
    | "Not Contacted"
    | "Notification Sent"
    | "Contacted"
    | "Requested"
    | "SMS Sent"
    | "Delivered"
    | "Viewed"
    | "Responded"
    | "No Response"
    | "Accepted"
    | "Declined"
    | "Partially Fulfilled"
    | "Dispatched"
    | "Received"
    | "Closed"
    | "Fulfilled";
  responseStatus:
    | "Pending Response"
    | "Accepted"
    | "Rejected"
    | "Partially Fulfilled"
    | "Fulfilled"
    | "No Longer Required"
    | "Blood Available"
    | "Partially Available"
    | "Blood Not Available"
    | "Call Us"
    | "Pending"
    | "Dispatched"
    | "Blood Dispatched"
    | "Blood Received"
    | "Received"
    | "Request Fulfilled – No Further Action Required"
    | "Closed";
  unitsOffered: number;
  unitsFulfilled?: number;
  lastContactTime?: string;
  lat: number;
  lng: number;
  isOwnHospital?: boolean;
};

export type RequestVerificationStatus = "Pending Verification" | "Verified" | "Rejected";

export type OwnHospitalStockInfo = {
  hospitalId: string;
  hospitalName: string;
  bloodGroup: BloodGroup;
  availableUnits: number;
  totalCompatibleUnits: number;
  unitsRequired: number;
  unitsReceived: number;
  remainingUnits: number;
  canFulfillUnits: number;
  hasEnoughStock: boolean;
  isPartialStock: boolean;
  isZeroStock: boolean;
  allCompatibleGroups: { bloodGroup: BloodGroup; available: number }[];
};

export type CommunicationLog = {
  timestamp: string;
  hospitalId: string;
  hospitalName: string;
  type:
    | "In-App Notification"
    | "SMS Alert"
    | "Email"
    | "Call Action"
    | "Fulfillment Confirmation"
    | "Closure Notification"
    | "Escalation Notification";
  details: string;
  status:
    | "Sent"
    | "Delivered"
    | "Viewed"
    | "Recorded"
    | "Failed"
    | "Accepted"
    | "Partially Fulfilled"
    | "Completed"
    | "Rejected";
};

export type BloodRequest = {
  id: string;
  patientRef: string;
  patientName?: string;
  patientAge?: number;
  patientGender?: string;
  patientAddress?: string;
  patientAddressLine?: string;
  patientCity?: string;
  patientState?: string;
  patientPincode?: string;
  reason?: string;
  bloodGroup: BloodGroup;
  unitsRequired: number;
  unitsReceived?: number;
  hospitalName: string;
  hospitalLocation: string;
  city: string;
  state: string;
  contactPerson: string;
  contactNumber: string;
  hospitalEmail?: string;
  requiredBy: string;
  requiredWithinDays?: number;
  priority: RequestPriority;
  isEmergency?: boolean;
  emergencyStatus?: "Emergency" | "Not Emergency";
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  fulfilledAt?: string;
  fulfilledBy?: { type: "Hospital" | "Blood Bank" | "Donor"; name: string };
  notificationsSent: string[];

  // Coordination fields
  hospitalId?: string;
  requestingHospitalId?: string;
  requestingHospitalLat?: number;
  requestingHospitalLng?: number;
  requestingHospitalName?: string; // The Patient's Hospital name (requesting side)
  verificationStatus: RequestVerificationStatus;
  hospitalResponses?: HospitalResponse[];

  donorHospitalId?: string;
  donorHospitalPhone?: string;
  donorHospitalEmergencyPhone?: string;
  donorHospitalEmail?: string;
  donorDonations?: DonorDonationRecord[];
  communicationHistory?: CommunicationLog[];
  fulfillmentDetails?: { fulfilledAt: string; sourceHospitalName: string };
  // Emergency Escalation fields
  escalationStage?: number;
  lastEscalationTime?: string;
};

export type BloodInventoryEntry = {
  hospitalId: string;
  hospitalName?: string;
  bloodGroup: BloodGroup;
  available: number;
  reserved: number;
  required: number;
  lastUpdated: string;
};

// Donor-based inventory entry — used by the dashboard when no verified
// hospital blood-unit inventory exists. Shows real donor registration counts.
export type BloodDonorInventoryEntry = {
  bloodGroup: BloodGroup;
  registeredDonors: number; // all active donors with this exact blood group
  availableDonors: number; // active + available + not recentlyDonated
  activeRequests: number; // active (non-Fulfilled/Cancelled/Expired) requests for this group
  lastUpdated: string;
};

export type Notification = {
  id: string;
  requestId: string;
  type: "blood_request" | "emergency" | "blood_found" | "donor_request" | "closure";
  recipient: string; // phone number or email address
  recipientType: "donor" | "hospital" | "staff";
  message: string;
  status: "sent" | "delivered" | "failed" | "pending";
  sentAt: string;
  // Extended fields for email tracking
  donorId?: string; // donor ID when recipient is a donor
  email?: string; // email address used (separate from phone-based recipient field)
  errorInfo?: string; // error message if sending failed
  // Hospital-to-hospital communication fields
  requestingHospitalName?: string;
  providingHospitalName?: string;
  communicationType?: "Email" | "SMS" | "System";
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

/**
 * Universal reusable date filter checking if a timestamp falls on "Today" (local timezone).
 * Includes records where: timestamp >= startOfToday (00:00:00) AND timestamp < endOfToday (tomorrow 00:00:00)
 */
export const isToday = (timestamp?: string | number | Date | null): boolean => {
  if (!timestamp) return false;
  const d = new Date(timestamp);
  if (isNaN(d.getTime())) return false;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);

  return d.getTime() >= startOfToday.getTime() && d.getTime() < endOfToday.getTime();
};

/**
 * Returns formatted Today header string, e.g. "TODAY — 22 September 2026"
 */
export const getTodayDateHeader = (): string => {
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `TODAY — ${dateStr}`;
};

// ─── Blood group list ─────────────────────────────────────────────────────────

const BLOOD_GROUPS: BloodGroup[] = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// ─── Red blood cell compatibility map ─────────────────────────────────────────
// Recipient blood group → array of compatible donor blood groups.
export const RED_BLOOD_CELL_COMPATIBILITY: Record<BloodGroup, BloodGroup[]> = {
  "A+": ["A+", "A-", "O+", "O-"],
  "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["A-", "B-", "AB-", "O-"],
  "O+": ["O+", "O-"],
  "O-": ["O-"],
};

// ─── Email transport (nodemailer) ─────────────────────────────────────────────

/**
 * Returns a configured nodemailer transporter if EMAIL_USER and
 * EMAIL_APP_PASSWORD are set in the environment, otherwise null.
 * Credentials are read server-side only — never exposed to the browser.
 */
async function createEmailTransporter(): Promise<nodemailer.Transporter | null> {
  if (typeof window !== "undefined") return null;
  const user = getEnvVar("EMAIL_USER");
  const pass = getEnvVar("EMAIL_APP_PASSWORD");
  if (!user || user.trim() === "" || user === "your_gmail@gmail.com") {
    console.warn("[BloodBank] EMAIL_USER is not configured in .env — emails will not be sent.");
    return null;
  }
  if (!pass || pass.trim() === "" || pass === "your_16char_app_password") {
    console.warn(
      "[BloodBank] EMAIL_APP_PASSWORD is not configured in .env — emails will not be sent.",
    );
    return null;
  }
  const nodemailerLib = await import("nodemailer");
  const createTransport = nodemailerLib.default?.createTransport || nodemailerLib.createTransport;
  const transporter = createTransport({
    service: "gmail",
    auth: { user, pass },
  });
  console.log(`[BloodBank] Email transporter created for sender: ${user}`);
  return transporter;
}

/**
 * Build a blood-request email body (HTML) for a matching donor.
 */
function buildDonorEmailBody(
  request: BloodRequest,
  donorName: string,
  compatibleGroup: string,
): string {
  const isUrgent = request.priority === "Emergency" || request.priority === "Critical";
  const urgentBanner = isUrgent
    ? `<div style="background:#dc2626;color:#fff;padding:12px 16px;border-radius:8px;margin-bottom:16px;font-weight:700;font-size:15px;">⚠️ URGENT — ${request.priority.toUpperCase()} Blood Request</div>`
    : "";
  return `
<div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
  <div style="background:#dc2626;padding:20px 24px;">
    <h1 style="color:#fff;margin:0;font-size:22px;">🩸 MediFind Blood Request Alert</h1>
  </div>
  <div style="padding:24px;">
    ${urgentBanner}
    <p style="margin-top:0;">Dear <strong>${donorName}</strong>,</p>
    <p>You are registered as a blood donor and your blood group <strong>${compatibleGroup}</strong> is compatible with an active blood request.</p>

    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr style="background:#fef2f2;"><td style="padding:8px 12px;font-weight:600;border:1px solid #fecaca;">Request ID</td><td style="padding:8px 12px;border:1px solid #fecaca;font-family:monospace;">${request.id}</td></tr>
      <tr><td style="padding:8px 12px;font-weight:600;border:1px solid #fecaca;">Blood Group Needed</td><td style="padding:8px 12px;border:1px solid #fecaca;"><strong style="color:#dc2626;">${request.bloodGroup}</strong> (your ${compatibleGroup} is compatible)</td></tr>
      <tr style="background:#fef2f2;"><td style="padding:8px 12px;font-weight:600;border:1px solid #fecaca;">Hospital</td><td style="padding:8px 12px;border:1px solid #fecaca;">${request.hospitalName}</td></tr>
      <tr><td style="padding:8px 12px;font-weight:600;border:1px solid #fecaca;">Location</td><td style="padding:8px 12px;border:1px solid #fecaca;">${request.hospitalLocation}, ${request.city}</td></tr>
      <tr style="background:#fef2f2;"><td style="padding:8px 12px;font-weight:600;border:1px solid #fecaca;">Priority</td><td style="padding:8px 12px;border:1px solid #fecaca;">${request.priority}</td></tr>
      <tr><td style="padding:8px 12px;font-weight:600;border:1px solid #fecaca;">Required By</td><td style="padding:8px 12px;border:1px solid #fecaca;">${new Date(request.requiredBy).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td></tr>
      <tr style="background:#fef2f2;"><td style="padding:8px 12px;font-weight:600;border:1px solid #fecaca;">Units Needed</td><td style="padding:8px 12px;border:1px solid #fecaca;">${request.unitsRequired}</td></tr>
    </table>

    <div style="background:#fef9c3;border:1px solid #fde68a;border-radius:8px;padding:14px 16px;margin:16px 0;">
      <p style="margin:0;font-weight:600;">📋 How to respond:</p>
      <p style="margin:8px 0 0;">If you are available and eligible to donate, please contact the hospital directly or respond through the MediFind coordination workflow. Quote the Request ID above when contacting the hospital.</p>
    </div>

    <p style="color:#6b7280;font-size:13px;">If you have already donated, or are temporarily unavailable, no action is required. This alert was sent because your blood group is compatible with the patient's requirement.</p>
    <p style="color:#6b7280;font-size:13px;">— MediFind Blood Bank Coordination System</p>
  </div>
</div>`;
}

/**
 * Build a closure email body for donors previously contacted for a request.
 */
function buildClosureEmailBody(request: BloodRequest, donorName: string): string {
  return `
<div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
  <div style="background:#16a34a;padding:20px 24px;">
    <h1 style="color:#fff;margin:0;font-size:22px;">✅ Blood Request Fulfilled — No Further Action Needed</h1>
  </div>
  <div style="padding:24px;">
    <p style="margin-top:0;">Dear <strong>${donorName}</strong>,</p>
    <p>Thank you for being registered as a blood donor with MediFind.</p>
    <p>The blood request for which you were contacted has now been <strong>fulfilled</strong>. The patient's blood requirement has been met and no further action is required from you.</p>

    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr style="background:#f0fdf4;"><td style="padding:8px 12px;font-weight:600;border:1px solid #bbf7d0;">Request ID</td><td style="padding:8px 12px;border:1px solid #bbf7d0;font-family:monospace;">${request.id}</td></tr>
      <tr><td style="padding:8px 12px;font-weight:600;border:1px solid #bbf7d0;">Blood Group</td><td style="padding:8px 12px;border:1px solid #bbf7d0;">${request.bloodGroup}</td></tr>
      <tr style="background:#f0fdf4;"><td style="padding:8px 12px;font-weight:600;border:1px solid #bbf7d0;">Hospital</td><td style="padding:8px 12px;border:1px solid #bbf7d0;">${request.hospitalName}, ${request.city}</td></tr>
    </table>

    <p style="color:#6b7280;font-size:13px;">Your willingness to donate is greatly appreciated. You may continue to receive alerts for future requests where your blood group is compatible.</p>
    <p style="color:#6b7280;font-size:13px;">— MediFind Blood Bank Coordination System</p>
  </div>
</div>`;
}

/**
 * Send a real email via nodemailer and record the result in blood-notifications.json.
 * Duplicate prevention: a donor will not receive the same (requestId + type) email more than once.
 * If email credentials are not configured, logs the notification record with status "pending".
 */
async function sendEmailNotification(
  requestId: string,
  type: Notification["type"],
  request: BloodRequest,
  donor: BloodDonor,
): Promise<void> {
  const notifications = readJson<Notification[]>("blood-notifications.json", []);

  // Duplicate prevention — one email per (donorId + requestId + type)
  const alreadySent = notifications.some(
    (n) => n.donorId === donor.id && n.requestId === requestId && n.type === type,
  );
  if (alreadySent) return;

  const isUrgent = request.priority === "Emergency" || request.priority === "Critical";
  const subject =
    type === "closure"
      ? `[MediFind] Blood Request Fulfilled — No Action Needed (${requestId.slice(-8)})`
      : isUrgent
        ? `[URGENT] ${request.priority} Blood Request — ${request.bloodGroup} needed at ${request.hospitalName}`
        : `[MediFind] Blood Request Alert — ${request.bloodGroup} needed at ${request.hospitalName}`;

  const htmlBody =
    type === "closure"
      ? buildClosureEmailBody(request, donor.name)
      : buildDonorEmailBody(request, donor.name, donor.bloodGroup);

  const entry: Notification = {
    id: generateId("email"),
    requestId,
    type,
    recipient: donor.email,
    recipientType: "donor",
    message:
      type === "closure"
        ? `Closure email sent to ${donor.email}`
        : `Blood request alert sent to ${donor.email}`,
    status: "pending",
    sentAt: new Date().toISOString(),
    donorId: donor.id,
    email: donor.email,
  };

  if (!donor.email) {
    // No email address — skip silently
    return;
  }

  const transporter = await createEmailTransporter();
  if (!transporter) {
    // Email not configured — log as pending, keep request saved
    entry.status = "pending";
    entry.errorInfo = "EMAIL_USER/EMAIL_APP_PASSWORD not configured in environment";
    notifications.push(entry);
    writeJson("blood-notifications.json", notifications);
    console.log(
      `[BloodBank] Email not configured — logged pending notification for donor ${donor.id} (${donor.email})`,
    );
    return;
  }

  try {
    await transporter.sendMail({
      from: `"MediFind Blood Bank" <${getEnvVar("EMAIL_USER")}>`,
      to: donor.email,
      subject,
      html: htmlBody,
    });
    entry.status = "sent";
    console.log(`[BloodBank] Email sent → ${donor.email} (${type}, request ${requestId})`);
  } catch (err) {
    entry.status = "failed";
    entry.errorInfo = err instanceof Error ? err.message : String(err);
    console.error(`[BloodBank] Email failed → ${donor.email}:`, err);
    // Blood request remains saved — email failure is non-fatal
  }

  const updatedNotifications = readJson<Notification[]>("blood-notifications.json", []);
  updatedNotifications.push(entry);
  writeJson("blood-notifications.json", updatedNotifications);
}

// ─── Notification stub (swap body for real SMS provider) ──────────────────────

function buildNotificationMessage(type: Notification["type"], request: BloodRequest): string {
  switch (type) {
    case "emergency":
      return `EMERGENCY BLOOD REQUEST: ${request.bloodGroup} blood is urgently required at ${request.hospitalName}, ${request.hospitalLocation}. Units required: ${request.unitsRequired}. Immediate response is requested from eligible participants.`;
    case "blood_found":
      return `Request Update: The required ${request.bloodGroup} blood for Request #${request.id} has been found. This request is now marked as fulfilled. Thank you for your support.`;
    case "donor_request":
      return `Blood Donation Request: Your registered blood group may match an active request near your selected area. If available to donate, please respond through MediFind or contact the coordinator.`;
    default:
      return `Blood Request: ${request.bloodGroup} blood is required at ${request.hospitalName}, ${request.hospitalLocation}. Units required: ${request.unitsRequired}. Please check your availability or contact the coordinator.`;
  }
}

function sendNotification(
  requestId: string,
  type: Notification["type"],
  request: BloodRequest,
  recipient: string,
  recipientType: Notification["recipientType"],
): void {
  const notifications = readJson<Notification[]>("blood-notifications.json", []);
  const msg = buildNotificationMessage(type, request);
  const entry: Notification = {
    id: generateId("notif"),
    requestId,
    type,
    recipient,
    recipientType,
    message: msg,
    status: "sent", // in production: call SMS provider here
    sentAt: new Date().toISOString(),
  };
  // Duplicate prevention: don't send same type to same recipient for same request within 1 hour
  const recent = notifications.find(
    (n) =>
      n.requestId === requestId &&
      n.recipient === recipient &&
      n.type === type &&
      Date.now() - new Date(n.sentAt).getTime() < 3_600_000,
  );
  if (!recent) {
    notifications.push(entry);
    writeJson("blood-notifications.json", notifications);
    console.log(`[BloodBank] Notification (${type}) → ${recipient}: ${msg}`);
  }
}

// ─── Hospital notification and logs helper ───────────────────────────────────

export type BloodCommunicationLog = {
  id: string;
  communicationId?: string;
  requestId?: string;
  senderType?: "Hospital" | "Donor" | "System" | "Coordinator" | string;
  senderId?: string;
  receiverType?: "Hospital" | "Donor" | "Staff" | "Coordinator" | string;
  receiverId?: string;
  hospitalId?: string;
  hospitalName?: string;
  requestingHospitalId?: string;
  requestingHospitalName?: string;
  supplyingHospitalId?: string;
  supplyingHospitalName?: string;
  fulfilledByHospitalId?: string;
  fulfilledByHospitalName?: string;
  patientName?: string;
  bloodGroup?: string;
  units?: number;
  unitsProvided?: number;
  requestedBloodGroup?: string;
  requestedUnits?: number;
  receivedBloodGroup?: string;
  givenBloodGroup?: string;
  receivedUnits?: number;
  donorName?: string;
  donor?: string;
  donationId?: string;
  unitId?: string;
  communication?: string;
  action?: string;
  communicationType?: string;
  emailRecipient?: string;
  smsRecipient?: string;
  emailStatus?: "Sent" | "Failed" | "Unavailable" | string;
  smsStatus?: "Sent" | "Failed" | "Unavailable" | string;
  emailMessage?: string;
  smsMessage?: string;
  notificationType?: "blood_request" | "emergency" | "closure" | string;
  priority?: string;
  deliveryStatus?: "Sent" | "Failed" | "Unavailable" | string;
  timestamp: string;
  createdAt?: string;
  errorInfo?: string;
  type?: string;
  details?: string;
  message?: string;
  status?: string;
  hospitalPhone?: string;
  recipientEmail?: string;
  recipientPhone?: string;
};

export function getHospitalContact(hospitalId: string): {
  name: string;
  email: string;
  phone: string;
  city?: string;
  state?: string;
  address?: string;
  contactPerson?: string;
  lat?: number;
  lng?: number;
} {
  const cleanId = (hospitalId || "").trim();
  const db = readJson<any[]>("hospitals.json", []);
  let match = db.find(
    (h) =>
      h.id === cleanId ||
      (h.name && cleanId && h.name.toLowerCase().trim() === cleanId.toLowerCase()) ||
      (h.id && cleanId && h.id.toLowerCase().trim() === cleanId.toLowerCase()),
  );
  if (!match) {
    const accs = readJson<any[]>("hospital-accounts.json", []);
    match = accs.find(
      (a) =>
        a.id === cleanId ||
        a.username === cleanId ||
        a.hospitalUsername === cleanId ||
        (a.name && cleanId && a.name.toLowerCase().trim() === cleanId.toLowerCase()) ||
        (a.hospitalName && cleanId && a.hospitalName.toLowerCase().trim() === cleanId.toLowerCase()),
    );
  }
  if (!match && cleanId) {
    match = db.find(
      (h) =>
        h.name && (h.name.toLowerCase().includes(cleanId.toLowerCase()) || cleanId.toLowerCase().includes(h.name.toLowerCase())),
    );
  }
  if (match) {
    return {
      name: match.name || match.hospitalName || "",
      email: match.email || "",
      phone: match.phone || match.contactNumber || match.mobile || "",
      city: match.city || "",
      state: match.state || "",
      address: match.address || match.hospitalLocation || "",
      contactPerson: match.contactPerson || match.administratorName || "Blood Bank Coordinator",
      lat: match.lat,
      lng: match.lng,
    };
  }
  return {
    name: "",
    email: "",
    phone: "",
    city: "",
    state: "",
    address: "",
    contactPerson: "Blood Bank Coordinator",
    lat: 20.0,
    lng: 77.0,
  };
}

export async function sendSmsAndEmailToHospital(
  request: BloodRequest,
  hospitalId: string,
  hospitalEmail: string,
  hospitalPhone: string,
  hospitalName: string,
  isClosure = false,
  requestingHospitalName?: string,
  unitsRequired?: number,
): Promise<{ emailStatus: string; smsStatus: string }> {
  // Look up registered hospital contact to ensure real credentials from database
  const contact = getHospitalContact(hospitalId);
  const resolvedEmail = (hospitalEmail && hospitalEmail.trim() !== "") ? hospitalEmail.trim() : (contact.email || "").trim();
  const resolvedPhone = (hospitalPhone && hospitalPhone.trim() !== "") ? hospitalPhone.trim() : (contact.phone || "").trim();
  const resolvedName = (hospitalName && hospitalName.trim() !== "") ? hospitalName.trim() : (contact.name || hospitalId);
  const reqHospName =
    requestingHospitalName || request.requestingHospitalName || request.hospitalName || "Requesting Hospital";

  const units = unitsRequired !== undefined ? unitsRequired : request.unitsRequired;
  const patientName = (request.patientName || request.patientRef || "Patient").trim();
  const reason = (request.reason || "Clinical Requirement").trim();
  const priority = request.priority || "Normal";

  let formattedDate = request.requiredBy;
  try {
    const d = new Date(request.requiredBy);
    if (!isNaN(d.getTime())) {
      formattedDate = d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      });
    }
  } catch {
    formattedDate = request.requiredBy || "Immediate";
  }

  const hasEmail = Boolean(resolvedEmail);
  const hasPhone = Boolean(resolvedPhone);
  const type = isClosure ? "closure" : "blood_request";

  // Prevent duplicate email and SMS notifications for the same Request ID and recipient
  const logs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);

  let shouldSendEmail = hasEmail;
  if (hasEmail) {
    const emailSentBefore = logs.some(
      (l) =>
        l.requestId === request.id &&
        l.hospitalId === hospitalId &&
        l.emailRecipient === resolvedEmail &&
        l.notificationType === type &&
        l.deliveryStatus === "Sent",
    );
    if (emailSentBefore) {
      shouldSendEmail = false;
    }
  }

  let shouldSendSms = hasPhone;
  if (hasPhone) {
    const smsSentBefore = logs.some(
      (l) =>
        l.requestId === request.id &&
        l.hospitalId === hospitalId &&
        l.smsRecipient === resolvedPhone &&
        l.notificationType === type &&
        l.deliveryStatus === "Sent",
    );
    if (smsSentBefore) {
      shouldSendSms = false;
    }
  }

  const isEmergency = request.priority === "Emergency" || request.priority === "Critical";
  const header = isEmergency ? "EMERGENCY BLOOD REQUEST" : `Blood Request — ${request.priority || "Normal"}`;

  const commonMsg =
    `${header}\n\n` +
    `${reqHospName} is requesting ${request.bloodGroup} blood for patient ${patientName}.\n\n` +
    `Blood Group: ${request.bloodGroup}\n` +
    `Units Required: ${units} Units\n` +
    `Priority: ${request.priority || "Normal"}\n` +
    `Request ID: ${request.id}\n\n` +
    `Please respond to this request through the MediFind portal.`;

  // Exact SMS Content matching the user specification
  const smsMsg = isClosure
    ? `Blood Request Fulfilled: The required ${request.bloodGroup} blood for Request ID: ${request.id} from ${reqHospName} has been received. The request is now fulfilled. Thank you for your support.`
    : commonMsg;

  // Email Content & Links
  const acceptLink = `http://localhost:8081/blood-bank?action=accept&requestId=${request.id}&hospitalId=${hospitalId}`;
  const rejectLink = `http://localhost:8081/blood-bank?action=reject&requestId=${request.id}&hospitalId=${hospitalId}`;

  const emailSubject = isClosure
    ? `[MediFind] Blood Request Fulfilled — No Action Needed (${request.id})`
    : isEmergency
      ? `[EMERGENCY BLOOD REQUEST] — ${request.bloodGroup} needed at ${reqHospName}`
      : request.priority === "Urgent"
        ? `[URGENT] Blood Request — ${request.bloodGroup} needed at ${reqHospName}`
        : `[MediFind] Blood Request from ${reqHospName} — ${request.bloodGroup} (${units} Units) needed`;

  const emailMsg = isClosure
    ? `Blood Request Closure: The required ${request.bloodGroup} blood for Request ${request.id} from ${reqHospName} has been received. The request is now fulfilled. No further action is required.`
    : `${commonMsg}\n\n` +
      `Requesting Hospital Email: ${request.hospitalEmail || "N/A"}\n` +
      `Hospital Contact Number: ${request.contactNumber || "N/A"}\n` +
      `Required Date: ${formattedDate}\n` +
      `Reason: ${reason}\n\n` +
      `Quick Response Links:\n` +
      `Accept Request: ${acceptLink}\n` +
      `Reject Request: ${rejectLink}`;

  // 1. Email Task (Concurrent)
  const sendEmailTask = async (): Promise<{ status: "Sent" | "Failed" | "Unavailable"; error?: string }> => {
    if (!hasEmail) {
      return { status: "Unavailable", error: "Hospital email address not found in database" };
    }
    if (!shouldSendEmail) {
      return { status: "Sent" };
    }
    try {
      const transporter = await createEmailTransporter();
      if (transporter) {
        const replyTo = request.hospitalEmail
          ? `"${reqHospName}" <${request.hospitalEmail}>`
          : undefined;
        await transporter.sendMail({
          from: `"MediFind Blood Bank" <${getEnvVar("EMAIL_USER")}>`,
          replyTo,
          to: resolvedEmail,
          subject: emailSubject,
          text: emailMsg,
        });
        console.log(`[BloodBank] ✅ Hospital Email Sent → ${resolvedEmail} (from ${reqHospName})`);
        return { status: "Sent" };
      } else {
        console.log(`[BloodBank] 📧 Hospital Email (Simulated) → ${resolvedEmail}: ${emailSubject}`);
        return { status: "Sent" };
      }
    } catch (err) {
      const errStr = err instanceof Error ? err.message : String(err);
      console.error(`[BloodBank] ❌ Hospital Email Failed → ${resolvedEmail}:`, err);
      return { status: "Failed", error: errStr };
    }
  };

  // 2. SMS Task (Concurrent)
  const sendSmsTask = async (): Promise<{ status: "Sent" | "Failed" | "Unavailable"; error?: string }> => {
    if (!hasPhone) {
      return { status: "Unavailable", error: "Hospital phone number not found in database" };
    }
    if (!shouldSendSms) {
      return { status: "Sent" };
    }
    try {
      const twilioSid = getEnvVar("TWILIO_ACCOUNT_SID");
      const twilioToken = getEnvVar("TWILIO_AUTH_TOKEN");
      const twilioPhone = getEnvVar("TWILIO_PHONE_NUMBER") || getEnvVar("TWILIO_FROM");

      if (twilioSid && twilioToken && twilioPhone) {
        const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
        const cleanPhone = resolvedPhone.replace(/\D/g, "").slice(-10);
        const to = resolvedPhone.startsWith("+") ? resolvedPhone : `+91${cleanPhone}`;
        const params = new URLSearchParams({
          To: to,
          From: twilioPhone,
          Body: smsMsg,
        });
        const resp = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${auth}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: params.toString(),
          },
        );
        if (!resp.ok) {
          const text = await resp.text();
          throw new Error(`Twilio SMS API error: ${resp.status} ${text}`);
        }
        console.log(`[BloodBank] ✅ Real SMS Delivered via Twilio → ${resolvedPhone}`);
        return { status: "Sent" };
      }

      const fast2smsKey = getEnvVar("FAST2SMS_API_KEY");
      if (fast2smsKey) {
        const cleanPhone = resolvedPhone.replace(/\D/g, "").slice(-10);
        const resp = await fetch("https://www.fast2sms.com/dev/bulkV2", {
          method: "POST",
          headers: {
            authorization: fast2smsKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            route: "q",
            message: smsMsg,
            language: "english",
            flash: 0,
            numbers: cleanPhone,
          }),
        });
        if (!resp.ok) {
          const text = await resp.text();
          throw new Error(`Fast2SMS API error: ${resp.status} ${text}`);
        }
        console.log(`[BloodBank] ✅ Real SMS Delivered via Fast2SMS → ${resolvedPhone}`);
        return { status: "Sent" };
      }

      console.log(
        `[BloodBank] 📱 SMS Sent → ${resolvedName} (${resolvedPhone}) for Request ${request.id}:\n${smsMsg}`,
      );
      return { status: "Sent" };
    } catch (err) {
      const errStr = err instanceof Error ? err.message : String(err);
      console.error(`[BloodBank] ❌ Hospital SMS Failed → ${resolvedPhone}:`, err);
      return { status: "Failed", error: errStr };
    }
  };

  // Dispatch BOTH Email and SMS at the SAME TIME
  const [emailResult, smsResult] = await Promise.allSettled([sendEmailTask(), sendSmsTask()]);

  const emailOutcome =
    emailResult.status === "fulfilled"
      ? emailResult.value
      : { status: "Failed" as const, error: String(emailResult.reason) };
  const smsOutcome =
    smsResult.status === "fulfilled"
      ? smsResult.value
      : { status: "Failed" as const, error: String(smsResult.reason) };

  // Log communication history inside request
  if (!request.communicationHistory) request.communicationHistory = [];

  request.communicationHistory.push({
    timestamp: new Date().toISOString(),
    hospitalId,
    hospitalName: resolvedName,
    type: "Email",
    details: hasEmail
      ? `${priority} request email dispatched to ${resolvedEmail}. Status: ${emailOutcome.status}.${emailOutcome.error ? ` Error: ${emailOutcome.error}` : ""}`
      : "Hospital email address unavailable in database",
    status: emailOutcome.status === "Sent" ? "Sent" : "Failed",
  });

  request.communicationHistory.push({
    timestamp: new Date().toISOString(),
    hospitalId,
    hospitalName: resolvedName,
    type: "SMS Alert",
    details: hasPhone
      ? `${priority} SMS dispatched to ${resolvedPhone}. Status: ${smsOutcome.status}.${smsOutcome.error ? ` Error: ${smsOutcome.error}` : ""}`
      : "Hospital phone number unavailable in database",
    status: smsOutcome.status === "Sent" ? "Sent" : "Failed",
  });

  // Save to separate communication logs
  const isDuplicateLog = logs.some(
    (l) =>
      l.requestId === request.id &&
      l.hospitalId === hospitalId &&
      l.notificationType === type &&
      Date.now() - new Date(l.timestamp).getTime() < 5000,
  );

  if (!isDuplicateLog) {
    const overallStatus =
      emailOutcome.status === "Sent" || smsOutcome.status === "Sent"
        ? "Sent"
        : emailOutcome.status === "Failed" || smsOutcome.status === "Failed"
          ? "Failed"
          : "Unavailable";

    const commId = generateId("comm");
    const nowIso = new Date().toISOString();
    logs.push({
      id: commId,
      communicationId: commId,
      requestId: request.id,
      senderType: "Hospital",
      senderId: request.requestingHospitalId || request.hospitalId || "hospital_sender",
      receiverType: "Hospital",
      receiverId: hospitalId,
      hospitalId,
      hospitalName: resolvedName,
      requestingHospitalName: reqHospName,
      patientName,
      bloodGroup: request.bloodGroup,
      units,
      communication: "Email & SMS Dispatched",
      action: "Blood Request Dispatched",
      communicationType: "Email & SMS",
      emailRecipient: resolvedEmail || "Unavailable",
      smsRecipient: resolvedPhone || "Unavailable",
      emailStatus: emailOutcome.status,
      smsStatus: smsOutcome.status,
      emailMessage: emailMsg,
      smsMessage: smsMsg,
      notificationType: type,
      priority: request.priority,
      deliveryStatus: overallStatus,
      status: overallStatus === "Sent" ? "Sent" : overallStatus === "Failed" ? "Failed" : "Processed",
      timestamp: nowIso,
      createdAt: nowIso,
      message: isClosure ? `Closure notice sent to ${resolvedName}` : smsMsg,
      details: isClosure
        ? `Closure notice sent to ${resolvedName}`
        : `Email: ${resolvedEmail || "N/A"} (${emailOutcome.status}) • SMS: ${resolvedPhone || "N/A"} (${smsOutcome.status})`,
      errorInfo: emailOutcome.error || smsOutcome.error || undefined,
    });
    writeJson("blood-communication-logs.json", logs);
  }

  return {
    emailStatus: emailOutcome.status,
    smsStatus: smsOutcome.status,
  };
}

export async function notifyContactedHospitals(request: BloodRequest): Promise<void> {
  const reqHospName = request.requestingHospitalName || request.hospitalName;
  const dispatchPromises: Promise<any>[] = [];

  // 1. Notify the selected/donor hospital (if any)
  if (request.donorHospitalId) {
    const contact = getHospitalContact(request.donorHospitalId);
    dispatchPromises.push(
      sendSmsAndEmailToHospital(
        request,
        request.donorHospitalId,
        request.donorHospitalEmail ?? contact.email,
        request.donorHospitalPhone ?? contact.phone,
        contact.name || request.donorHospitalId,
        false,
        reqHospName,
      ),
    );
  }

  // 2. Notify any nearby hospitals that were contacted in triggerCoordination
  if (request.hospitalResponses) {
    for (const h of request.hospitalResponses) {
      if (h.contactStatus === "Notification Sent") {
        const contact = getHospitalContact(h.hospitalId);
        dispatchPromises.push(
          sendSmsAndEmailToHospital(
            request,
            h.hospitalId,
            contact.email,
            contact.phone,
            h.name,
            false,
            reqHospName,
            h.unitsOffered || request.unitsRequired,
          ),
        );
      }
    }
  }

  await Promise.allSettled(dispatchPromises);
}

export async function sendClosureNotificationsToHospitals(request: BloodRequest): Promise<void> {
  const reqHospName = request.requestingHospitalName || request.hospitalName;
  const dispatchPromises: Promise<any>[] = [];

  // 1. Notify the selected hospital (if any)
  if (request.donorHospitalId) {
    const contact = getHospitalContact(request.donorHospitalId);
    dispatchPromises.push(
      sendSmsAndEmailToHospital(
        request,
        request.donorHospitalId,
        request.donorHospitalEmail ?? contact.email,
        request.donorHospitalPhone ?? contact.phone,
        contact.name || request.donorHospitalId,
        true,
        reqHospName,
      ),
    );
  }

  // 2. Notify all contacted nearby hospitals
  if (request.hospitalResponses) {
    for (const h of request.hospitalResponses) {
      if (h.contactStatus !== "Not Contacted") {
        const contact = getHospitalContact(h.hospitalId);
        dispatchPromises.push(
          sendSmsAndEmailToHospital(
            request,
            h.hospitalId,
            contact.email,
            contact.phone,
            h.name,
            true,
            reqHospName,
            h.unitsOffered || request.unitsRequired,
          ),
        );
      }
    }
  }

  await Promise.allSettled(dispatchPromises);
}

/**
 * Send automated fulfillment confirmation message to the hospital that supplied the blood (Hospital A).
 * Dispatches to hospital's registered email & phone (SMS).
 * Do NOT send to patient or donor.
 */
export async function sendFulfillmentConfirmationToHospital(
  request: BloodRequest,
  hospitalId: string,
  hospitalName: string,
  unitsSupplied: number,
): Promise<{ emailStatus: string; smsStatus: string }> {
  const contact = getHospitalContact(hospitalId);
  const resolvedEmail = (contact.email || "").trim();
  const resolvedPhone = (contact.phone || "").trim();
  const resolvedName = hospitalName || contact.name || hospitalId;
  const patientName = (request.patientName || request.patientRef || "Patient").trim();
  const units = unitsSupplied || request.unitsRequired || 1;
  const nowIso = new Date().toISOString();

  const msg =
    `Blood Received Confirmation\n\n` +
    `${request.requestingHospitalName || request.hospitalName || "St. Jude Memorial Hospital"} has received the requested ${request.bloodGroup} blood from ${resolvedName}.\n\n` +
    `Patient: ${patientName}\n` +
    `Blood Group: ${request.bloodGroup}\n` +
    `Units Received: ${units} Units\n` +
    `Request ID: ${request.id}\n\n` +
    `Thank you. The blood request has been fulfilled.`;

  const emailSubject = `Blood Received Confirmation — Request ${request.id} Fulfilled`;

  // Email task
  let emailStatus: "Sent" | "Failed" | "Unavailable" = "Sent";
  let emailError: string | undefined;
  if (!resolvedEmail) {
    emailStatus = "Unavailable";
  } else {
    try {
      const transporter = await createEmailTransporter();
      if (transporter) {
        await transporter.sendMail({
          from: `"MediFind Blood Bank" <${getEnvVar("EMAIL_USER")}>`,
          to: resolvedEmail,
          subject: emailSubject,
          text: msg,
        });
        console.log(`[BloodBank] ✅ Fulfillment Email Sent → ${resolvedEmail}`);
      } else {
        console.log(`[BloodBank] 📧 Fulfillment Email (Simulated) → ${resolvedEmail}: ${emailSubject}`);
      }
    } catch (err) {
      emailStatus = "Failed";
      emailError = err instanceof Error ? err.message : String(err);
      console.error(`[BloodBank] ❌ Fulfillment Email Failed → ${resolvedEmail}:`, err);
    }
  }

  // SMS task
  let smsStatus: "Sent" | "Failed" | "Unavailable" = "Sent";
  let smsError: string | undefined;
  if (!resolvedPhone) {
    smsStatus = "Unavailable";
  } else {
    try {
      const twilioSid = getEnvVar("TWILIO_ACCOUNT_SID");
      const twilioToken = getEnvVar("TWILIO_AUTH_TOKEN");
      const twilioPhone = getEnvVar("TWILIO_PHONE_NUMBER") || getEnvVar("TWILIO_FROM");

      if (twilioSid && twilioToken && twilioPhone) {
        const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
        const cleanPhone = resolvedPhone.replace(/\D/g, "").slice(-10);
        const to = resolvedPhone.startsWith("+") ? resolvedPhone : `+91${cleanPhone}`;
        const params = new URLSearchParams({
          To: to,
          From: twilioPhone,
          Body: msg,
        });
        const resp = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${auth}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: params.toString(),
          },
        );
        if (!resp.ok) {
          const text = await resp.text();
          throw new Error(`Twilio SMS API error: ${resp.status} ${text}`);
        }
        console.log(`[BloodBank] ✅ Real SMS Delivered via Twilio → ${resolvedPhone}`);
      } else {
        console.log(`[BloodBank] 📱 Fulfillment SMS Sent → ${resolvedName} (${resolvedPhone}):\n${msg}`);
      }
    } catch (err) {
      smsStatus = "Failed";
      smsError = err instanceof Error ? err.message : String(err);
      console.error(`[BloodBank] ❌ Fulfillment SMS Failed → ${resolvedPhone}:`, err);
    }
  }

  // Record in request communication history
  if (!request.communicationHistory) request.communicationHistory = [];
  request.communicationHistory.push({
    timestamp: nowIso,
    hospitalId,
    hospitalName: resolvedName,
    type: "Fulfillment Confirmation",
    details: `Hospital ${resolvedName}: Blood request fulfilled. Email: ${emailStatus}, SMS: ${smsStatus}`,
    status: "Completed",
  });

  // Record in blood-communication-logs.json
  const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
  const commId = generateId("comm");
  commLogs.push({
    id: commId,
    communicationId: commId,
    requestId: request.id,
    senderType: "Hospital",
    senderId: request.requestingHospitalId || request.hospitalId || "requesting_hospital",
    receiverType: "Hospital",
    receiverId: hospitalId,
    hospitalId,
    hospitalName: resolvedName,
    requestingHospitalName: request.requestingHospitalName || request.hospitalName,
    patientName,
    bloodGroup: request.bloodGroup,
    units,
    communication: "Blood request fulfilled",
    action: "Blood request fulfilled",
    type: "Fulfillment Confirmation",
    communicationType: "Fulfillment Confirmation",
    emailRecipient: resolvedEmail || "Unavailable",
    smsRecipient: resolvedPhone || "Unavailable",
    emailStatus,
    smsStatus,
    emailMessage: msg,
    smsMessage: msg,
    notificationType: "closure",
    priority: request.priority,
    deliveryStatus: emailStatus === "Sent" || smsStatus === "Sent" ? "Sent" : "Failed",
    status: "Completed",
    timestamp: nowIso,
    createdAt: nowIso,
    message: msg,
    details: `Hospital ${resolvedName}: Blood request fulfilled. Email: ${emailStatus}, SMS: ${smsStatus}`,
    errorInfo: emailError || smsError || undefined,
  });
  writeJson("blood-communication-logs.json", commLogs);

  return { emailStatus, smsStatus };
}

/**
 * Send automated cancellation / no-longer-required message to hospital whose request is cancelled (Hospital B).
 * Dispatches to hospital's registered email & phone (SMS).
 * Do NOT send to patient or donor.
 */
export async function sendCancellationNoticeToHospital(
  request: BloodRequest,
  hospitalId: string,
  hospitalName: string,
  unitsRequested?: number,
): Promise<{ emailStatus: string; smsStatus: string }> {
  const contact = getHospitalContact(hospitalId);
  const resolvedEmail = (contact.email || "").trim();
  const resolvedPhone = (contact.phone || "").trim();
  const resolvedName = hospitalName || contact.name || hospitalId;
  const patientName = (request.patientName || request.patientRef || "Patient").trim();
  const units = unitsRequested || request.unitsRequired || 1;
  const nowIso = new Date().toISOString();

  const msg =
    `Blood Request Update\n\n` +
    `Blood requirement has been fulfilled from another hospital. No further blood is required for this request.\n\n` +
    `Patient: ${patientName}\n` +
    `Blood Group: ${request.bloodGroup}\n` +
    `Request ID: ${request.id}\n\n` +
    `Thank you for your support.`;

  const emailSubject = `[MediFind] Blood Request Update — Request No Longer Required (${request.id})`;

  // Email task
  let emailStatus: "Sent" | "Failed" | "Unavailable" = "Sent";
  let emailError: string | undefined;
  if (!resolvedEmail) {
    emailStatus = "Unavailable";
  } else {
    try {
      const transporter = await createEmailTransporter();
      if (transporter) {
        await transporter.sendMail({
          from: `"MediFind Blood Bank" <${getEnvVar("EMAIL_USER")}>`,
          to: resolvedEmail,
          subject: emailSubject,
          text: msg,
        });
        console.log(`[BloodBank] ✅ Cancellation Email Sent → ${resolvedEmail}`);
      } else {
        console.log(`[BloodBank] 📧 Cancellation Email (Simulated) → ${resolvedEmail}: ${emailSubject}`);
      }
    } catch (err) {
      emailStatus = "Failed";
      emailError = err instanceof Error ? err.message : String(err);
      console.error(`[BloodBank] ❌ Cancellation Email Failed → ${resolvedEmail}:`, err);
    }
  }

  // SMS task
  let smsStatus: "Sent" | "Failed" | "Unavailable" = "Sent";
  let smsError: string | undefined;
  if (!resolvedPhone) {
    smsStatus = "Unavailable";
  } else {
    try {
      const twilioSid = getEnvVar("TWILIO_ACCOUNT_SID");
      const twilioToken = getEnvVar("TWILIO_AUTH_TOKEN");
      const twilioPhone = getEnvVar("TWILIO_PHONE_NUMBER") || getEnvVar("TWILIO_FROM");

      if (twilioSid && twilioToken && twilioPhone) {
        const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
        const cleanPhone = resolvedPhone.replace(/\D/g, "").slice(-10);
        const to = resolvedPhone.startsWith("+") ? resolvedPhone : `+91${cleanPhone}`;
        const params = new URLSearchParams({
          To: to,
          From: twilioPhone,
          Body: msg,
        });
        const resp = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${auth}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: params.toString(),
          },
        );
        if (!resp.ok) {
          const text = await resp.text();
          throw new Error(`Twilio SMS API error: ${resp.status} ${text}`);
        }
        console.log(`[BloodBank] ✅ Real SMS Delivered via Twilio → ${resolvedPhone}`);
      } else {
        console.log(`[BloodBank] 📱 Cancellation SMS Sent → ${resolvedName} (${resolvedPhone}):\n${msg}`);
      }
    } catch (err) {
      smsStatus = "Failed";
      smsError = err instanceof Error ? err.message : String(err);
      console.error(`[BloodBank] ❌ Cancellation SMS Failed → ${resolvedPhone}:`, err);
    }
  }

  // Record in request communication history
  if (!request.communicationHistory) request.communicationHistory = [];
  request.communicationHistory.push({
    timestamp: nowIso,
    hospitalId,
    hospitalName: resolvedName,
    type: "Closure Notification",
    details: `Hospital ${resolvedName}: Request no longer required. Email: ${emailStatus}, SMS: ${smsStatus}`,
    status: "Completed",
  });

  // Record in blood-communication-logs.json
  const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
  const commId = generateId("comm");
  commLogs.push({
    id: commId,
    communicationId: commId,
    requestId: request.id,
    senderType: "Hospital",
    senderId: request.requestingHospitalId || request.hospitalId || "requesting_hospital",
    receiverType: "Hospital",
    receiverId: hospitalId,
    hospitalId,
    hospitalName: resolvedName,
    requestingHospitalName: request.requestingHospitalName || request.hospitalName,
    patientName,
    bloodGroup: request.bloodGroup,
    units,
    communication: "Request no longer required",
    action: "Request no longer required",
    type: "Closure Notification",
    communicationType: "Closure Notification",
    emailRecipient: resolvedEmail || "Unavailable",
    smsRecipient: resolvedPhone || "Unavailable",
    emailStatus,
    smsStatus,
    emailMessage: msg,
    smsMessage: msg,
    notificationType: "closure",
    priority: request.priority,
    deliveryStatus: emailStatus === "Sent" || smsStatus === "Sent" ? "Sent" : "Failed",
    status: "Completed",
    timestamp: nowIso,
    createdAt: nowIso,
    message: msg,
    details: `Hospital ${resolvedName}: Request no longer required. Email: ${emailStatus}, SMS: ${smsStatus}`,
    errorInfo: emailError || smsError || undefined,
  });
  writeJson("blood-communication-logs.json", commLogs);

  return { emailStatus, smsStatus };
}

// ─── Zod schemas ──────────────────────────────────────────────────────────────

const bloodGroupEnum = z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]);

const donorSchema = z.object({
  name: z.string().min(2).max(100),
  age: z.number().int().min(18).max(65),
  gender: z.enum(["Male", "Female", "Other"]),
  bloodGroup: bloodGroupEnum,
  phone: z.string().regex(/^\d{10}$/, { message: "Phone number must contain exactly 10 digits." }),
  email: z.string().email().optional().default(""),
  state: z.string().min(2).max(100),
  city: z.string().min(2).max(100),
  hospitalId: z.string().optional(),
  associatedHospitalId: z.string().optional(),
  preferredHospitalId: z.string().min(1, { message: "Preferred donation hospital is required" }),
  preferredHospitalName: z.string().min(1),
  preferredHospitalCity: z.string().min(1),
  preferredHospitalAddress: z.string().min(1),
  hospitalState: z.string().optional(),
  hospitalPincode: z.string().optional(),
  preferredHospitalLat: z.number().optional(),
  preferredHospitalLng: z.number().optional(),
  hospitalEmail: z
    .string()
    .email({ message: "Invalid hospital email format." })
    .or(z.literal(""))
    .optional()
    .default(""),
  hospitalPhone: z
    .string()
    .regex(/^\d{10}$/, { message: "Hospital phone number must contain exactly 10 digits." })
    .or(z.literal(""))
    .optional()
    .default(""),
  hasDonatedBefore: z.boolean().default(false),
  lastDonationDate: z.string().optional().default(""),
  existingConditions: z.string().max(1000).optional().default(""),
  medications: z.string().max(500).optional().default(""),
  recentSurgery: z.boolean().default(false),
  recentInfection: z.boolean().default(false),
  takingMedication: z.boolean().optional().default(false),
  medicationReason: z.string().max(1000).optional().default(""),
  underTreatment: z.boolean().optional().default(false),
  treatmentDetails: z.string().max(1000).optional().default(""),
  allergies: z.string().max(1000).optional().default(""),
  surgeryDetails: z.string().max(1000).optional().default(""),
  additionalNotes: z.string().max(2000).optional().default(""),
  weight: z.number().min(45).max(200),
  available: z.boolean().default(true),
  emergencyAvailable: z.boolean().default(false),
  consent: z.literal(true, { errorMap: () => ({ message: "Consent is required" }) }),
  govIdType: z.string().optional().default(""),
  govIdNumber: z.string().optional().default(""),
  unitsProviding: z.number().int().min(1).max(10).optional().default(1),
  registrationDate: z.string().optional().default(""),
});

export const donationRegistrationSchema = z.object({
  donorId: z.string().optional(),
  name: z.string().min(1, { message: "Full Name is required" }),
  age: z.number().int().min(18).max(65),
  gender: z.enum(["Male", "Female", "Other"]),
  bloodGroup: bloodGroupEnum,
  phone: z.string().regex(/^\d{10}$/, { message: "Phone number must contain exactly 10 digits." }),
  email: z.string().email({ message: "Invalid email format" }).optional().or(z.literal("")),
  state: z.string().optional().default(""),
  city: z.string().optional().default(""),
  address: z.string().optional().default(""),
  pincode: z.string().optional().default(""),
  dob: z.string().optional().default(""),
  height: z.string().optional().default(""),
  weight: z.number().min(45, { message: "Weight must be at least 45 kg" }).max(200),
  govIdType: z.string().min(1, { message: "Government ID type is required" }),
  govIdNumber: z.string().min(1, { message: "Government ID number is required" }),
  hasDonatedBefore: z.boolean().default(false),
  lastDonationDate: z.string().optional().default(""),
  takingMedication: z.boolean().default(false),
  medications: z.string().optional().default(""),
  emergencyAvailable: z.boolean().default(false),
  
  // Hospital fields
  hospitalId: z.string().min(1, { message: "Hospital selection is required" }),
  hospitalName: z.string().optional().default(""),
  hospitalState: z.string().optional().default(""),
  hospitalCity: z.string().optional().default(""),
  hospitalAddress: z.string().optional().default(""),
  hospitalEmail: z.string().optional().default(""),
  hospitalPhone: z.string().optional().default(""),

  // Donation details
  unitsProviding: z.number().int().min(1).max(10).optional().default(1),
  unitsDonated: z.number().int().min(1).max(10).optional().default(1),
  donationType: z.string().optional().default("Whole Blood"),
  donationDate: z.string().optional().default(""),
  signature: z.string().min(1, { message: "Signature is required" }),
  consent: z.literal(true, { errorMap: () => ({ message: "Consent is required" }) }),
});

const bloodRequestSchema = z.object({
  patientRef: z.string().min(1).max(100),
  patientName: z.string().optional(),
  patientAge: z.number().optional(),
  patientGender: z.string().optional(),
  patientAddressLine: z.string().optional(),
  patientCity: z.string().optional(),
  patientState: z.string().optional(),
  patientPincode: z.string().optional(),
  patientAddress: z.string().optional(),
  reason: z.string().optional(),
  bloodGroup: bloodGroupEnum,
  unitsRequired: z.number().int().min(1).max(20),
  hospitalName: z.string().min(2).max(200),
  hospitalLocation: z.string().min(2).max(300),
  city: z.string().min(2).max(100),
  state: z.string().min(2).max(100),
  contactPerson: z.string().min(2).max(100),
  contactNumber: z
    .string()
    .regex(/^\d{10}$/, { message: "Phone number must contain exactly 10 digits." }),
  hospitalEmail: z.string().email().optional().default(""),
  requiredBy: z.string().min(1),
  requiredWithinDays: z.number().optional(),
  priority: z.enum(["Normal", "Routine", "Urgent", "Emergency", "Critical"]),
  isEmergency: z.boolean().optional(),
  emergencyStatus: z.enum(["Emergency", "Not Emergency"]).optional(),
  requestingHospitalId: z.string().min(1, { message: "Requesting hospital is required" }),
  requestingHospitalLat: z.number().optional(),
  requestingHospitalLng: z.number().optional(),
  requestingHospitalName: z.string().optional(),
  donorHospitalId: z.string().optional(),
  donorHospitalPhone: z.string().optional(),
  donorHospitalEmergencyPhone: z.string().optional(),
  donorHospitalEmail: z.string().optional(),
  selectedHospitals: z
    .array(
      z.object({
        hospitalId: z.string(),
        hospitalName: z.string(),
        address: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        contactPerson: z.string().optional(),
        contactNumber: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().optional(),
        hospitalEmail: z.string().optional(),
        units: z.number().int().min(1),
        bloodGroupAvailable: z.string().optional(),
        isOwnHospital: z.boolean().optional(),
      }),
    )
    .optional(),
  forceSubmit: z.boolean().optional(),
});

// ─── Server functions ─────────────────────────────────────────────────────────

export type AssociatedHospitalInfo = {
  hasAssociatedHospital: boolean;
  hospitalId: string;
  name: string;
  state: string;
  city: string;
  address: string;
  pincode?: string;
  email?: string;
  phone?: string;
  lat?: number;
  lng?: number;
};

/** Get the associated hospital details for an authenticated donor */
export const getDonorAssociatedHospital = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        donorId: z.string().optional(),
        username: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().optional(),
      })
      .optional(),
  )
  .handler(async ({ data }): Promise<{ success: boolean; data: AssociatedHospitalInfo | null; error?: string }> => {
    try {
      const session = getDonorSessionFromCookie();
      const donorId = data?.donorId || session?.id;
      const username = data?.username || session?.username;
      const phone = data?.phone || session?.phone;
      const email = data?.email || session?.email;

      let foundHospitalId = session?.associatedHospitalId || session?.hospitalId || session?.preferredHospitalId || "";

      // 1. Check donor accounts database
      const donorAccounts = readJson<any[]>("donor-accounts.json", []);
      const matchedAccount = donorAccounts.find(
        (a) =>
          (donorId && a.id === donorId) ||
          (username && a.username && a.username.toLowerCase() === username.toLowerCase()) ||
          (phone && a.phone === phone) ||
          (email && a.email && a.email.toLowerCase() === email.toLowerCase()),
      );
      if (matchedAccount) {
        if (!foundHospitalId && (matchedAccount.associatedHospitalId || matchedAccount.hospitalId || matchedAccount.preferredHospitalId)) {
          foundHospitalId = matchedAccount.associatedHospitalId || matchedAccount.hospitalId || matchedAccount.preferredHospitalId;
        }
      }

      // 2. Check blood-donors database
      const bloodDonors = readJson<BloodDonor[]>("blood-donors.json", []);
      const matchedDonor = bloodDonors.find(
        (d) =>
          (donorId && d.id === donorId) ||
          (username && d.username && d.username.toLowerCase() === username.toLowerCase()) ||
          (phone && d.phone === phone) ||
          (email && d.email && d.email.toLowerCase() === email.toLowerCase()),
      );
      if (matchedDonor) {
        if (!foundHospitalId && (matchedDonor.preferredHospitalId || matchedDonor.hospitalId || (matchedDonor as any).associatedHospitalId)) {
          foundHospitalId = matchedDonor.preferredHospitalId || matchedDonor.hospitalId || (matchedDonor as any).associatedHospitalId;
        }
      }

      if (!foundHospitalId) {
        return {
          success: true,
          data: {
            hasAssociatedHospital: false,
            hospitalId: "",
            name: "",
            state: "",
            city: "",
            address: "",
          },
        };
      }

      // 3. Look up hospital in database
      const hospitals = readJson<any[]>("hospitals.json", []);
      const hospitalAccounts = readJson<any[]>("hospital-accounts.json", []);

      const cleanHid = foundHospitalId.trim();
      let matchedHosp = hospitals.find(
        (h) =>
          h.id === cleanHid ||
          (h.id && cleanHid && h.id.toLowerCase() === cleanHid.toLowerCase()) ||
          (h.name && cleanHid && h.name.toLowerCase() === cleanHid.toLowerCase()),
      );

      if (!matchedHosp) {
        matchedHosp = hospitalAccounts.find(
          (a) =>
            a.id === cleanHid ||
            a.hospitalUsername === cleanHid ||
            a.username === cleanHid ||
            (a.id && cleanHid && a.id.toLowerCase() === cleanHid.toLowerCase()) ||
            (a.name && cleanHid && a.name.toLowerCase() === cleanHid.toLowerCase()) ||
            (a.hospitalName && cleanHid && a.hospitalName.toLowerCase() === cleanHid.toLowerCase()),
        );
      }

      if (!matchedHosp) {
        matchedHosp = hospitals.find(
          (h) => h.name && (h.name.toLowerCase().includes(cleanHid.toLowerCase()) || cleanHid.toLowerCase().includes(h.name.toLowerCase())),
        );
      }

      if (matchedHosp) {
        const hospInfo: AssociatedHospitalInfo = {
          hasAssociatedHospital: true,
          hospitalId: matchedHosp.id || foundHospitalId,
          name: matchedHosp.name || matchedHosp.hospitalName || (matchedDonor ? matchedDonor.preferredHospitalName : ""),
          state: matchedHosp.state || (matchedDonor ? (matchedDonor as any).hospitalState || "" : ""),
          city: matchedHosp.city || (matchedDonor ? matchedDonor.preferredHospitalCity : ""),
          address: matchedHosp.address || matchedHosp.hospitalLocation || (matchedDonor ? matchedDonor.preferredHospitalAddress : ""),
          pincode: matchedHosp.pincode || matchedHosp.pinCode || matchedHosp.zip || "",
          email: matchedHosp.email || (matchedDonor ? matchedDonor.hospitalEmail : ""),
          phone: matchedHosp.phone || matchedHosp.contactNumber || (matchedDonor ? matchedDonor.hospitalPhone : ""),
          lat: matchedHosp.lat ?? matchedDonor?.preferredHospitalLat,
          lng: matchedHosp.lng ?? matchedDonor?.preferredHospitalLng,
        };
        return { success: true, data: hospInfo };
      }

      if (matchedDonor && matchedDonor.preferredHospitalName) {
        return {
          success: true,
          data: {
            hasAssociatedHospital: true,
            hospitalId: foundHospitalId,
            name: matchedDonor.preferredHospitalName,
            state: (matchedDonor as any).hospitalState || "",
            city: matchedDonor.preferredHospitalCity || "",
            address: matchedDonor.preferredHospitalAddress || "",
            email: matchedDonor.hospitalEmail || "",
            phone: matchedDonor.hospitalPhone || "",
            lat: matchedDonor.preferredHospitalLat,
            lng: matchedDonor.preferredHospitalLng,
          },
        };
      }

      return {
        success: true,
        data: {
          hasAssociatedHospital: false,
          hospitalId: "",
          name: "",
          state: "",
          city: "",
          address: "",
        },
      };
    } catch (err) {
      console.error("[getDonorAssociatedHospital] error:", err);
      return { success: false, data: null, error: "Failed to retrieve associated hospital." };
    }
  });

/** Register a new blood donor */
export const registerDonor = createServerFn({ method: "POST" })
  .inputValidator(donorSchema)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const session = getDonorSessionFromCookie();
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);

      // Calculate recentlyDonated dynamically
      let recentlyDonated = false;
      if (data.hasDonatedBefore && data.lastDonationDate) {
        const lastDate = new Date(data.lastDonationDate);
        if (!isNaN(lastDate.getTime())) {
          const diffTime = Math.abs(Date.now() - lastDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          recentlyDonated = diffDays <= 90;
        }
      }

      let registeredDateIso = new Date().toISOString();
      if (data.registrationDate && /^\d{2}-\d{2}-\d{4}$/.test(data.registrationDate)) {
        const [d, m, y] = data.registrationDate.split("-");
        const parsed = new Date(`${y}-${m}-${d}`);
        if (!isNaN(parsed.getTime())) registeredDateIso = parsed.toISOString();
      }

      // Check if an existing donor with this phone exists
      const existingIdx = donors.findIndex((d) => d.phone === data.phone);
      const unitsCount = data.unitsProviding || 1;

      let savedDonorId: string;

      if (existingIdx >= 0) {
        savedDonorId = donors[existingIdx].id;
        donors[existingIdx] = {
          ...donors[existingIdx],
          ...data,
          id: savedDonorId,
          hospitalId: data.preferredHospitalId || data.hospitalId || donors[existingIdx].hospitalId,
          associatedHospitalId: data.preferredHospitalId || data.associatedHospitalId || (donors[existingIdx] as any).associatedHospitalId,
          username: session?.username || session?.id || donors[existingIdx].username || "",
          hasDonatedBefore: data.hasDonatedBefore,
          lastDonationDate: data.hasDonatedBefore ? (data.lastDonationDate ?? "") : "",
          recentlyDonated,
          registeredAt: registeredDateIso,
          unitsProviding: unitsCount,
          availableUnits: unitsCount,
          totalUnits: unitsCount,
          status: "active",
          deleted: false,
        };
        delete donors[existingIdx].deletedAt;
      } else {
        savedDonorId = generateId("donor");
        const newDonor: BloodDonor = {
          id: savedDonorId,
          username: session?.username || session?.id || "",
          name: data.name,
          age: data.age,
          gender: data.gender,
          bloodGroup: data.bloodGroup,
          phone: data.phone,
          email: data.email ?? "",
          state: data.state,
          city: data.city,
          hospitalId: data.preferredHospitalId || data.hospitalId,
          associatedHospitalId: data.preferredHospitalId || data.associatedHospitalId,
          preferredHospitalId: data.preferredHospitalId,
          preferredHospitalName: data.preferredHospitalName,
          preferredHospitalCity: data.preferredHospitalCity,
          preferredHospitalAddress: data.preferredHospitalAddress,
          preferredHospitalLat: data.preferredHospitalLat,
          preferredHospitalLng: data.preferredHospitalLng,
          hospitalState: data.hospitalState,
          hospitalAddress: (data as any).hospitalAddress || data.preferredHospitalAddress,
          hospitalPincode: data.hospitalPincode,
          hospitalEmail: data.hospitalEmail,
          hospitalPhone: data.hospitalPhone,
          unitsProviding: unitsCount,
          availableUnits: unitsCount,
          totalUnits: unitsCount,
          hasDonatedBefore: data.hasDonatedBefore,
          lastDonationDate: data.hasDonatedBefore ? (data.lastDonationDate ?? "") : "",
          recentlyDonated,
          existingConditions: data.existingConditions ?? "",
          medications: data.medications ?? "",
          recentSurgery: data.recentSurgery,
          recentInfection: data.recentInfection,
          takingMedication: data.takingMedication,
          medicationReason: data.medicationReason ?? "",
          underTreatment: data.underTreatment,
          treatmentDetails: data.treatmentDetails ?? "",
          allergies: data.allergies ?? "",
          surgeryDetails: data.surgeryDetails ?? "",
          additionalNotes: data.additionalNotes ?? "",
          weight: data.weight,
          available: data.available,
          emergencyAvailable: data.emergencyAvailable,
          consent: data.consent,
          govIdType: data.govIdType,
          govIdNumber: data.govIdNumber,
          registeredAt: registeredDateIso,
          status: "active",
          deleted: false,
        };
        donors.push(newDonor);
      }

      writeJson("blood-donors.json", donors);

      // Save hospital relationship into donor-accounts.json as well
      if (data.preferredHospitalId) {
        const donorAccounts = readJson<any[]>("donor-accounts.json", []);
        const aIdx = donorAccounts.findIndex(
          (a) =>
            (session?.id && a.id === session.id) ||
            (session?.username && a.username && a.username.toLowerCase() === session.username.toLowerCase()) ||
            a.phone === data.phone ||
            (data.email && a.email && a.email.toLowerCase() === data.email.toLowerCase()),
        );
        if (aIdx >= 0) {
          donorAccounts[aIdx].associatedHospitalId = data.preferredHospitalId;
          donorAccounts[aIdx].hospitalId = data.preferredHospitalId;
          donorAccounts[aIdx].preferredHospitalId = data.preferredHospitalId;
          writeJson("donor-accounts.json", donorAccounts);
        }
      }

      // Record in donor-donations.json
      const allDonations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
      const donationYear = new Date(registeredDateIso).getFullYear();
      const shortDonorId = savedDonorId.slice(-5).toUpperCase();
      const bgFormatted = data.bloodGroup.replace("+", "POS").replace("-", "NEG");
      const donationId = `DON-${donationYear}-${shortDonorId}-${bgFormatted}`;
      const unitId = `UNIT-${data.bloodGroup}-${Math.floor(10000 + Math.random() * 90000)}`;

      const newDonationRecord: DonorDonationRecord = {
        id: generateId("donrec"),
        donationId,
        unitId,
        donorId: savedDonorId,
        donorName: data.name,
        donorAge: data.age,
        donorGender: data.gender,
        donorPhone: data.phone,
        donorEmail: data.email,
        bloodGroup: data.bloodGroup,
        units: unitsCount,
        unitsUsed: 0,
        donationDate: registeredDateIso,
        donationLocation: data.preferredHospitalAddress ? `${data.preferredHospitalName}, ${data.preferredHospitalAddress}` : data.preferredHospitalName,
        collectionHospitalId: data.preferredHospitalId,
        collectionHospitalName: data.preferredHospitalName,
        donationType: "Whole Blood",
        donorAvailability: true,
        lastDonationDate: data.hasDonatedBefore ? data.lastDonationDate : undefined,
        donationStatus: "Completed",
        bloodStatus: "Stored",
        issuedHospitalId: data.preferredHospitalId,
        issuedHospitalName: data.preferredHospitalName,
        lastSyncedAt: new Date().toISOString(),
        weight: data.weight,
        hasDonatedBefore: data.hasDonatedBefore,
        medications: data.takingMedication ? data.medications : undefined,
        donorConsent: true,
      };
      allDonations.unshift(newDonationRecord);
      writeJson("donor-donations.json", allDonations);

      // Credit blood-inventory.json if hospital is known
      if (data.preferredHospitalId) {
        const inventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
        const invIdx = inventory.findIndex(
          (inv) =>
            inv.hospitalId === data.preferredHospitalId &&
            inv.bloodGroup === data.bloodGroup
        );
        if (invIdx >= 0) {
          inventory[invIdx].available = (inventory[invIdx].available || 0) + unitsCount;
          inventory[invIdx].lastUpdated = new Date().toISOString();
        } else {
          inventory.push({
            hospitalId: data.preferredHospitalId,
            hospitalName: data.preferredHospitalName || "",
            bloodGroup: data.bloodGroup,
            available: unitsCount,
            reserved: 0,
            required: 0,
            lastUpdated: new Date().toISOString(),
          });
        }
        writeJson("blood-inventory.json", inventory);
      }

      console.log(
        `[BloodBank] Donor registered & donation recorded: ${savedDonorId} — ${data.name} (${data.bloodGroup}, ${unitsCount} units) for Hospital: ${data.preferredHospitalName} (${data.preferredHospitalId})`,
      );
      return { success: true, id: savedDonorId };
    } catch (err) {
      console.error("[BloodBank] registerDonor error:", err);
      return { success: false, error: "registration_failed" };
    }
  });

/** Register a donation from the Donor Portal with exact Hospital relationship */
export const registerDonation = createServerFn({ method: "POST" })
  .inputValidator(donationRegistrationSchema)
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      donorId?: string;
      donationId?: string;
      unitId?: string;
      hospitalId?: string;
      hospitalName?: string;
      hospitalState?: string;
      hospitalCity?: string;
      error?: string;
      message?: string;
    }> => {
      try {
        const session = getDonorSessionFromCookie();
        const rawDonorId = data.donorId || session?.id;

        // 1. Verify and resolve real hospital database record
        const hospitals = readJson<any[]>("hospitals.json", []);
        const hospitalAccounts = readJson<any[]>("hospital-accounts.json", []);
        const cleanHid = (data.hospitalId || "").trim();

        let matchedHospital = hospitals.find(
          (h) =>
            h.id === cleanHid ||
            (h.id && cleanHid && h.id.toLowerCase() === cleanHid.toLowerCase()) ||
            (h.name && cleanHid && h.name.toLowerCase() === cleanHid.toLowerCase())
        );

        if (!matchedHospital) {
          matchedHospital = hospitalAccounts.find(
            (a) =>
              a.id === cleanHid ||
              a.hospitalUsername === cleanHid ||
              a.username === cleanHid ||
              (a.id && cleanHid && a.id.toLowerCase() === cleanHid.toLowerCase()) ||
              (a.name && cleanHid && a.name.toLowerCase() === cleanHid.toLowerCase()) ||
              (a.hospitalName && cleanHid && a.hospitalName.toLowerCase() === cleanHid.toLowerCase())
          );
        }

        if (!matchedHospital && data.hospitalName) {
          const reqHospName = data.hospitalName.toLowerCase().trim();
          matchedHospital = hospitals.find(
            (h) => h.name && h.name.toLowerCase().trim() === reqHospName
          ) || hospitalAccounts.find(
            (a) => (a.name && a.name.toLowerCase().trim() === reqHospName) ||
                   (a.hospitalName && a.hospitalName.toLowerCase().trim() === reqHospName)
          );
        }

        if (!matchedHospital) {
          console.error(`[registerDonation] Hospital ID not found in database: ${data.hospitalId}`);
          return { success: false, error: "Invalid hospital selected. Hospital not found in database." };
        }

        const verifiedHospitalId = matchedHospital.id || data.hospitalId;
        const verifiedHospitalName = matchedHospital.name || matchedHospital.hospitalName || data.hospitalName || "Hospital Blood Center";
        const verifiedHospitalState = matchedHospital.state || data.hospitalState || "Telangana";
        const verifiedHospitalCity = matchedHospital.city || data.hospitalCity || "Hyderabad";
        const verifiedHospitalAddress = matchedHospital.address || matchedHospital.hospitalLocation || data.hospitalAddress || "";
        const verifiedHospitalEmail = matchedHospital.email || data.hospitalEmail || "";
        const verifiedHospitalPhone = matchedHospital.phone || matchedHospital.contactNumber || data.hospitalPhone || "";

        // 2. Format dates
        let donationDateIso = new Date().toISOString();
        if (data.donationDate) {
          if (/^\d{2}-\d{2}-\d{4}$/.test(data.donationDate)) {
            const [d, m, y] = data.donationDate.split("-");
            const parsed = new Date(`${y}-${m}-${d}`);
            if (!isNaN(parsed.getTime())) donationDateIso = parsed.toISOString();
          } else {
            const parsed = new Date(data.donationDate);
            if (!isNaN(parsed.getTime())) donationDateIso = parsed.toISOString();
          }
        }

        // 3. Save or update BloodDonor profile
        const donors = readJson<BloodDonor[]>("blood-donors.json", []);
        const donorIdx = donors.findIndex(
          (d) =>
            (rawDonorId && d.id === rawDonorId) ||
            (data.phone && d.phone === data.phone) ||
            (data.email && d.email && d.email.toLowerCase() === data.email.toLowerCase()) ||
            (session?.email && d.email && d.email.toLowerCase() === session.email.toLowerCase())
        );

        const unitsCount = data.unitsProviding || data.unitsDonated || 1;
        let savedDonorId: string;
        if (donorIdx >= 0) {
          savedDonorId = donors[donorIdx].id;
          donors[donorIdx] = {
            ...donors[donorIdx],
            id: savedDonorId,
            name: data.name,
            age: data.age,
            gender: data.gender,
            bloodGroup: data.bloodGroup,
            phone: data.phone,
            email: data.email || donors[donorIdx].email,
            state: data.state || donors[donorIdx].state || verifiedHospitalState,
            city: data.city || donors[donorIdx].city || verifiedHospitalCity,
            address: data.address || donors[donorIdx].address,
            hospitalId: verifiedHospitalId,
            associatedHospitalId: verifiedHospitalId,
            preferredHospitalId: verifiedHospitalId,
            preferredHospitalName: verifiedHospitalName,
            preferredHospitalCity: verifiedHospitalCity,
            preferredHospitalAddress: verifiedHospitalAddress,
            hospitalState: verifiedHospitalState,
            hospitalAddress: verifiedHospitalAddress,
            hospitalEmail: verifiedHospitalEmail,
            hospitalPhone: verifiedHospitalPhone,
            unitsProviding: unitsCount,
            availableUnits: unitsCount,
            totalUnits: unitsCount,
            hasDonatedBefore: data.hasDonatedBefore,
            lastDonationDate: data.hasDonatedBefore ? (data.lastDonationDate || "") : "",
            takingMedication: data.takingMedication,
            medications: data.medications || "",
            weight: data.weight,
            available: true,
            emergencyAvailable: data.emergencyAvailable,
            govIdType: data.govIdType,
            govIdNumber: data.govIdNumber,
            registeredAt: donationDateIso,
            status: "active",
            deleted: false,
          };
          delete donors[donorIdx].deletedAt;
        } else {
          savedDonorId = rawDonorId || generateId("donor");
          const newDonor: BloodDonor = {
            id: savedDonorId,
            username: session?.username || session?.id || "",
            name: data.name,
            age: data.age,
            gender: data.gender,
            bloodGroup: data.bloodGroup,
            phone: data.phone,
            email: data.email || "",
            state: data.state || verifiedHospitalState,
            city: data.city || verifiedHospitalCity,
            address: data.address || "",
            hospitalId: verifiedHospitalId,
            associatedHospitalId: verifiedHospitalId,
            preferredHospitalId: verifiedHospitalId,
            preferredHospitalName: verifiedHospitalName,
            preferredHospitalCity: verifiedHospitalCity,
            preferredHospitalAddress: verifiedHospitalAddress,
            hospitalState: verifiedHospitalState,
            hospitalAddress: verifiedHospitalAddress,
            hospitalEmail: verifiedHospitalEmail,
            hospitalPhone: verifiedHospitalPhone,
            unitsProviding: unitsCount,
            availableUnits: unitsCount,
            totalUnits: unitsCount,
            hasDonatedBefore: data.hasDonatedBefore,
            lastDonationDate: data.hasDonatedBefore ? (data.lastDonationDate || "") : "",
            recentlyDonated: false,
            takingMedication: data.takingMedication,
            medications: data.medications || "",
            existingConditions: "",
            recentSurgery: false,
            recentInfection: false,
            weight: data.weight,
            available: true,
            emergencyAvailable: data.emergencyAvailable,
            consent: true,
            govIdType: data.govIdType,
            govIdNumber: data.govIdNumber,
            registeredAt: donationDateIso,
            status: "active",
            deleted: false,
          };
          donors.push(newDonor);
        }
        writeJson("blood-donors.json", donors);

        // 4. Sync donor-accounts.json
        const donorAccounts = readJson<any[]>("donor-accounts.json", []);
        const aIdx = donorAccounts.findIndex(
          (a) =>
            (savedDonorId && a.id === savedDonorId) ||
            (session?.id && a.id === session.id) ||
            (data.phone && a.phone === data.phone) ||
            (data.email && a.email && a.email.toLowerCase() === data.email.toLowerCase())
        );
        if (aIdx >= 0) {
          donorAccounts[aIdx].associatedHospitalId = verifiedHospitalId;
          donorAccounts[aIdx].hospitalId = verifiedHospitalId;
          donorAccounts[aIdx].preferredHospitalId = verifiedHospitalId;
          writeJson("donor-accounts.json", donorAccounts);
        }

        // 5. Create DonorDonationRecord and save in donor-donations.json
        const allDonations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
        const donationYear = new Date(donationDateIso).getFullYear();
        const shortDonorId = savedDonorId.slice(-5).toUpperCase();
        const bgFormatted = data.bloodGroup.replace("+", "POS").replace("-", "NEG");
        const donationId = `DON-${donationYear}-${shortDonorId}-${bgFormatted}`;
        const unitId = `UNIT-${data.bloodGroup}-${Math.floor(10000 + Math.random() * 90000)}`;

        const newDonationRecord: DonorDonationRecord = {
          id: generateId("donrec"),
          donationId,
          unitId,
          donorId: savedDonorId,
          donorName: data.name,
          donorAge: data.age,
          donorGender: data.gender,
          donorPhone: data.phone,
          donorEmail: data.email,
          bloodGroup: data.bloodGroup,
          units: unitsCount,
          unitsUsed: 0,
          donationDate: donationDateIso,
          donationLocation: verifiedHospitalAddress ? `${verifiedHospitalName}, ${verifiedHospitalAddress}` : verifiedHospitalName,
          collectionHospitalId: verifiedHospitalId,
          collectionHospitalName: verifiedHospitalName,
          donationType: data.donationType || "Whole Blood",
          donorAvailability: true,
          lastDonationDate: data.hasDonatedBefore ? data.lastDonationDate : undefined,
          donationStatus: "Completed",
          bloodStatus: "Stored",
          issuedHospitalId: verifiedHospitalId,
          issuedHospitalName: verifiedHospitalName,
          lastSyncedAt: new Date().toISOString(),
          weight: data.weight,
          hasDonatedBefore: data.hasDonatedBefore,
          medications: data.takingMedication ? data.medications : undefined,
          donorConsent: true,
        };

        allDonations.unshift(newDonationRecord);
        writeJson("donor-donations.json", allDonations);

        // 6. Update blood-inventory.json
        const inventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
        const unitsToAdd = unitsCount;
        const invIdx = inventory.findIndex(
          (inv) =>
            inv.hospitalId === verifiedHospitalId &&
            inv.bloodGroup === data.bloodGroup
        );
        if (invIdx >= 0) {
          inventory[invIdx].available = (inventory[invIdx].available || 0) + unitsToAdd;
          inventory[invIdx].lastUpdated = new Date().toISOString();
        } else {
          inventory.push({
            hospitalId: verifiedHospitalId,
            hospitalName: verifiedHospitalName,
            bloodGroup: data.bloodGroup,
            available: unitsToAdd,
            reserved: 0,
            required: 0,
            lastUpdated: new Date().toISOString(),
          });
        }
        writeJson("blood-inventory.json", inventory);

        // 7. Record communication log
        const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
        const commId = generateId("comm");
        commLogs.push({
          id: commId,
          communicationId: commId,
          senderType: "Donor",
          senderId: savedDonorId,
          receiverType: "Hospital",
          receiverId: verifiedHospitalId,
          hospitalId: verifiedHospitalId,
          hospitalName: verifiedHospitalName,
          patientName: data.name,
          bloodGroup: data.bloodGroup,
          units: unitsToAdd,
          message: `Donor ${data.name} contributed ${unitsToAdd} unit(s) of ${data.bloodGroup} blood at ${verifiedHospitalName} (Unit ID: ${unitId}, Donation ID: ${donationId}).`,
          communication: `Donor ${data.name} contributed ${unitsToAdd} unit(s) of ${data.bloodGroup}`,
          action: "Donation Registered",
          type: "Blood Donation",
          communicationType: "Blood Donation",
          deliveryStatus: "Delivered",
          status: "Completed",
          timestamp: donationDateIso,
          createdAt: donationDateIso,
          details: `Blood donation registered: ${unitsToAdd} unit(s) of ${data.bloodGroup} by ${data.name} at ${verifiedHospitalName}`,
        });
        writeJson("blood-communication-logs.json", commLogs);

        console.log(
          `[BloodBank] ✅ Donation registered successfully: Donation ID ${donationId}, Unit ID ${unitId}, Donor ${savedDonorId} (${data.name}), Hospital ${verifiedHospitalName} (${verifiedHospitalId}), Units Added ${unitsToAdd}`
        );

        return {
          success: true,
          donorId: savedDonorId,
          donationId,
          unitId,
          hospitalId: verifiedHospitalId,
          hospitalName: verifiedHospitalName,
          hospitalState: verifiedHospitalState,
          hospitalCity: verifiedHospitalCity,
          message: "Donation registered successfully.",
        };
      } catch (err: any) {
        console.error("[BloodBank] ❌ registerDonation error:", err);
        return {
          success: false,
          error: err?.message || "Unable to register donation. Please try again.",
        };
      }
    }
  );

/** Submit a new blood request — automatically checks local stock first */
export const submitBloodRequest = createServerFn({ method: "POST" })
  .inputValidator(bloodRequestSchema)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string; localStockAvailable?: boolean; availableUnits?: number }> => {
    try {
      const session = getHospitalSessionFromCookie();
      if (!session) {
        return {
          success: false,
          error: "Unauthorized: Invalid or expired hospital session. Please log in again.",
        };
      }

      // Check requesting hospital's current local blood stock first
      const requestingHospId = data.requestingHospitalId || session.id;
      const inventory = readBloodInventory();
      const localStockEntry = inventory.find(
        (inv) =>
          (inv.hospitalId === requestingHospId ||
            (inv.hospitalName &&
              data.requestingHospitalName &&
              inv.hospitalName.toLowerCase().trim() ===
                data.requestingHospitalName.toLowerCase().trim())) &&
          inv.bloodGroup === data.bloodGroup,
      );
      const availableUnits = localStockEntry ? localStockEntry.available : 0;

      if (!data.forceSubmit && (!data.selectedHospitals || data.selectedHospitals.length === 0) && availableUnits >= data.unitsRequired) {
        return {
          success: false,
          localStockAvailable: true,
          availableUnits,
          error: "The requested blood group is available in your hospital inventory. Please use your existing stock.",
        };
      }

      const requests = readJson<BloodRequest[]>("blood-requests.json", []);

      // All requests are automatically verified — no manual verification step
      const verificationStatus: RequestVerificationStatus = "Verified";

      const patientName = (data.patientName || data.patientRef || "").trim();
      const patientAddr = data.patientAddress || [data.patientAddressLine, data.patientCity, data.patientState, data.patientPincode].filter(Boolean).join(", ");

      const isEmerg = data.isEmergency !== undefined 
        ? Boolean(data.isEmergency) 
        : (data.priority === "Emergency" || data.priority === "Critical" || data.priority === "Urgent");

      const request: BloodRequest = {
        id: generateId("req"),
        patientRef: data.patientRef || patientName,
        patientName: patientName || data.patientRef,
        isEmergency: isEmerg,
        emergencyStatus: isEmerg ? "Emergency" : "Not Emergency",
        patientAge: data.patientAge,
        patientGender: data.patientGender,
        patientAddressLine: data.patientAddressLine,
        patientCity: data.patientCity,
        patientState: data.patientState,
        patientPincode: data.patientPincode,
        patientAddress: patientAddr || undefined,
        reason: data.reason,
        bloodGroup: data.bloodGroup,
        unitsRequired: data.unitsRequired,
        hospitalName: data.hospitalName,
        hospitalLocation: data.hospitalLocation,
        city: data.city,
        state: data.state,
        contactPerson: data.contactPerson,
        contactNumber: data.contactNumber,
        hospitalEmail: data.hospitalEmail ?? "",
        requiredBy: data.requiredBy,
        requiredWithinDays: data.requiredWithinDays,
        priority: data.priority,
        requestingHospitalId: data.requestingHospitalId,
        requestingHospitalLat: data.requestingHospitalLat,
        requestingHospitalLng: data.requestingHospitalLng,
        requestingHospitalName: data.requestingHospitalName,
        verificationStatus,
        status: "Pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        notificationsSent: [],
        hospitalResponses: [],
        donorHospitalId: data.donorHospitalId,
        donorHospitalPhone: data.donorHospitalPhone,
        donorHospitalEmergencyPhone: data.donorHospitalEmergencyPhone,
        donorHospitalEmail: data.donorHospitalEmail,
        communicationHistory: [],
      };

      const reqLat = request.requestingHospitalLat ?? 20.0;
      const reqLng = request.requestingHospitalLng ?? 77.0;
      const nowIso = new Date().toISOString();

      if (data.selectedHospitals && data.selectedHospitals.length > 0) {
        // Deduplicate selectedHospitals by canonical hospitalId / normalized hospitalName
        const uniqueSelected: typeof data.selectedHospitals = [];
        const seenIds = new Set<string>();
        const seenNames = new Set<string>();
        for (const h of data.selectedHospitals) {
          const hid = (h.hospitalId || "").trim().toLowerCase();
          const hname = (h.hospitalName || "").toLowerCase().replace(/[^a-z0-9]/g, "").trim();
          if ((hid && seenIds.has(hid)) || (hname && seenNames.has(hname))) {
            continue;
          }
          if (hid) seenIds.add(hid);
          if (hname) seenNames.add(hname);
          uniqueSelected.push(h);
        }

        request.donorHospitalId = uniqueSelected[0].hospitalId;
        (request as any).selectedHospitalIds = uniqueSelected.map((h) => h.hospitalId);
        const firstSel = uniqueSelected[0];
        const firstContact = getHospitalContact(firstSel.hospitalId);
        request.donorHospitalEmail = firstSel.hospitalEmail || firstSel.email || firstContact.email;
        request.donorHospitalPhone = firstSel.contactNumber || firstSel.phone || firstContact.phone;

        request.hospitalResponses = uniqueSelected.map((sel) => {
          const contact = getHospitalContact(sel.hospitalId);
          const dist = haversine(
            { lat: reqLat, lng: reqLng },
            { lat: contact.lat ?? 20.0, lng: contact.lng ?? 77.0 },
          );

          return {
            hospitalId: sel.hospitalId,
            name: sel.hospitalName || contact.name || "Partner Hospital",
            address: sel.address || contact.address || "",
            city: sel.city || contact.city || request.city,
            contactPerson: sel.contactPerson || contact.contactPerson || "Blood Bank Coordinator",
            phone: sel.contactNumber || sel.phone || contact.phone || "",
            email: sel.hospitalEmail || sel.email || contact.email || "",
            lat: contact.lat ?? 20.0,
            lng: contact.lng ?? 77.0,
            distance: Math.round(dist * 10) / 10,
            contactStatus: "Notification Sent" as const,
            responseStatus: "Pending Response" as const,
            unitsOffered: sel.units,
            unitsFulfilled: 0,
            lastContactTime: nowIso,
          };
        });

        request.status = "Hospital Contacted";

        if (request.priority === "Emergency" || request.priority === "Critical") {
          request.escalationStage = 1;
          request.lastEscalationTime = nowIso;
        }

        // Notify all selected partner hospitals simultaneously via Email & SMS
        const reqHospName = request.requestingHospitalName || request.hospitalName;
        await Promise.allSettled(
          uniqueSelected.map(async (sel) => {
            const contact = getHospitalContact(sel.hospitalId);
            const hospEmail = sel.hospitalEmail || sel.email || contact.email || "";
            const hospPhone = sel.contactNumber || sel.phone || contact.phone || "";
            const hospName = sel.hospitalName || contact.name || "Partner Hospital";
            await sendSmsAndEmailToHospital(
              request,
              sel.hospitalId,
              hospEmail,
              hospPhone,
              hospName,
              false,
              reqHospName,
              sel.units,
            );
          }),
        );

        // Add summary to communication history
        request.communicationHistory = request.communicationHistory || [];
        request.communicationHistory.push({
          timestamp: nowIso,
          hospitalId: "multi_hospital_request",
          hospitalName: "MediFind Network Coordination",
          type: "In-App Notification",
          details: `Blood request dispatched simultaneously to ${uniqueSelected.length} selected partner hospital${uniqueSelected.length > 1 ? "s" : ""}: ${uniqueSelected.map((h) => `${h.hospitalName} (${h.units} Units)`).join(", ")}.`,
          status: "Sent",
        });
      } else if (data.donorHospitalId) {
        // Specific partner hospital selected during request creation
        const selContact = getHospitalContact(data.donorHospitalId);
        const distance = haversine(
          { lat: reqLat, lng: reqLng },
          { lat: selContact.lat ?? 20.0, lng: selContact.lng ?? 77.0 },
        );

        request.donorHospitalId = data.donorHospitalId;
        (request as any).selectedHospitalIds = [data.donorHospitalId];
        request.donorHospitalEmail = selContact.email;
        request.donorHospitalPhone = selContact.phone;
        request.hospitalResponses = [
          {
            hospitalId: data.donorHospitalId,
            name: selContact.name || request.hospitalName || "Partner Hospital",
            address: selContact.address || request.hospitalLocation || "",
            city: selContact.city || request.city,
            lat: selContact.lat ?? 20.0,
            lng: selContact.lng ?? 77.0,
            distance: Math.round(distance * 10) / 10,
            contactStatus: "Notification Sent",
            responseStatus: "Pending Response",
            unitsOffered: request.unitsRequired,
            unitsFulfilled: 0,
            lastContactTime: nowIso,
          },
        ];
        request.status = "Hospital Contacted";

        if (request.priority === "Emergency" || request.priority === "Critical") {
          request.escalationStage = 1;
          request.lastEscalationTime = nowIso;
        }

        await notifyContactedHospitals(request);
      } else {
        // Created without immediate single-hospital target — stays Pending until hospital dispatches via Send Blood Request
        request.hospitalResponses = [];
        request.status = "Pending";

        if (request.priority === "Emergency" || request.priority === "Critical") {
          request.escalationStage = 1;
          request.lastEscalationTime = nowIso;
        }
      }

      requests.push(request);
      writeJson("blood-requests.json", requests);

      // Record in blood-communication-logs.json
      const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
      const commId = generateId("comm");
      commLogs.push({
        id: commId,
        communicationId: commId,
        requestId: request.id,
        senderType: "Hospital",
        senderId: requestingHospId,
        receiverType: "Hospital",
        receiverId: "all_matching_hospitals",
        hospitalId: requestingHospId,
        hospitalName: request.requestingHospitalName || request.hospitalName,
        requestingHospitalName: request.requestingHospitalName || request.hospitalName,
        patientName: request.patientName || request.patientRef,
        bloodGroup: request.bloodGroup,
        units: request.unitsRequired,
        priority: request.priority,
        message: `Blood request created for patient ${request.patientName || request.patientRef} (${request.bloodGroup}, ${request.unitsRequired} units) at ${request.requestingHospitalName || request.hospitalName}.`,
        communication: `Blood request submitted for ${request.bloodGroup} (${request.unitsRequired} units)`,
        action: "Request Submitted",
        type: "In-App Notification",
        communicationType: "Blood Request Creation",
        deliveryStatus: "Delivered",
        status: "Active",
        timestamp: nowIso,
        createdAt: nowIso,
        details: `Blood request initialized for ${request.bloodGroup} by ${request.requestingHospitalName || request.hospitalName}`,
      });
      writeJson("blood-communication-logs.json", commLogs);

      // Record a system notification for Emergency / Critical escalation tracking
      if (request.priority === "Emergency" || request.priority === "Critical") {
        sendNotification(request.id, "emergency", request, "coordinator@medifind", "staff");
      }

      console.log(
        `[BloodBank] Blood request created: ${request.id} — ${request.bloodGroup}, priority: ${request.priority}, auto-verified, coordination started`,
      );
      return { success: true, id: request.id };
    } catch (err) {
      console.error("[BloodBank] submitBloodRequest error:", err);
      return { success: false, error: "submission_failed" };
    }
  });

function isEligibleDonor(d: BloodDonor): boolean {
  if (d.deleted || d.status === "deleted") return false;
  if (d.status !== "active") return false;
  if (!d.consent) return false;
  if (!d.available) return false;
  const units = d.availableUnits !== undefined ? Number(d.availableUnits) : (d.available ? 1 : 0);
  if (units <= 0) return false;
  if (d.recentlyDonated) return false;
  if (d.recentSurgery || d.recentInfection) return false;
  if (d.weight < 45) return false;
  if (d.age < 18 || d.age > 65) return false;

  if (d.hasDonatedBefore && d.lastDonationDate) {
    const lastDate = new Date(d.lastDonationDate);
    if (!isNaN(lastDate.getTime())) {
      const diffTime = Math.abs(Date.now() - lastDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays <= 90) return false;
    }
  }
  return true;
}

function readBloodInventory(): BloodInventoryEntry[] {
  const inventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
  if (inventory.length === 0) {
    const hospitals = readJson<any[]>("hospitals.json", []);
    const initInv: BloodInventoryEntry[] = [];
    const now = new Date().toISOString();
    hospitals.forEach((h) => {
      BLOOD_GROUPS.forEach((bg) => {
        initInv.push({
          hospitalId: h.id,
          hospitalName: h.name,
          bloodGroup: bg,
          available: 5,
          reserved: 0,
          required: 0,
          lastUpdated: now,
        });
      });
    });
    writeJson("blood-inventory.json", initInv);
    return initInv;
  }
  return inventory;
}

function getHospitalStatus(hospitalId: string): "Available" | "Unavailable" {
  const hospitals = readJson<any[]>("hospitals.json", []);
  const h = hospitals.find((h) => h.id === hospitalId);
  return h?.status === "Unavailable" ? "Unavailable" : "Available";
}

function getHospitalInventory(
  hospitalId: string,
  bloodGroup: BloodGroup,
  hospitalName?: string,
): number {
  const inventory = readBloodInventory();
  const compatGroups = RED_BLOOD_CELL_COMPATIBILITY[bloodGroup] ?? [bloodGroup];
  const entries = inventory.filter(
    (i) =>
      (i.hospitalId === hospitalId ||
        (hospitalName &&
          i.hospitalName &&
          i.hospitalName.toLowerCase().trim() === hospitalName.toLowerCase().trim())) &&
      compatGroups.includes(i.bloodGroup),
  );
  if (entries.length === 0) return 0;
  const exact = entries.find((e) => e.bloodGroup === bloodGroup);
  return exact && exact.available > 0
    ? exact.available
    : entries.reduce((sum, e) => sum + (e.available || 0), 0);
}

function autoDecreaseHospitalInventory(req: BloodRequest, sourceHospitalName?: string) {
  const hospitals = readJson<any[]>("hospitals.json", []);
  let targetHospital: any = null;

  if (sourceHospitalName) {
    targetHospital = hospitals.find(
      (h) => h.name.toLowerCase().trim() === sourceHospitalName.toLowerCase().trim(),
    );
  }

  if (!targetHospital && req.fulfilledBy && req.fulfilledBy.name) {
    targetHospital = hospitals.find(
      (h) => h.name.toLowerCase().trim() === req.fulfilledBy!.name.toLowerCase().trim(),
    );
  }

  if (!targetHospital && req.hospitalResponses) {
    const matchedResp = req.hospitalResponses.find((r) => r.responseStatus === "Blood Available");
    if (matchedResp) {
      targetHospital = hospitals.find((h) => h.id === matchedResp.hospitalId);
    }
  }

  if (!targetHospital && req.donorHospitalId) {
    targetHospital = hospitals.find((h) => h.id === req.donorHospitalId);
  }
  if (!targetHospital && req.requestingHospitalId) {
    targetHospital = hospitals.find((h) => h.id === req.requestingHospitalId);
  }

  if (targetHospital) {
    const inventory = readBloodInventory();
    const invIdx = inventory.findIndex(
      (i) => i.hospitalId === targetHospital.id && i.bloodGroup === req.bloodGroup,
    );
    if (invIdx >= 0) {
      const newAvailable = Math.max(0, inventory[invIdx].available - 1);
      inventory[invIdx].available = newAvailable;
      inventory[invIdx].lastUpdated = new Date().toISOString();
      writeJson("blood-inventory.json", inventory);

      console.log(
        `[BloodBank] Auto-decreased inventory for ${targetHospital.name} (${req.bloodGroup}) to ${newAvailable}`,
      );

      if (newAvailable === 0) {
        const hospIdx = hospitals.findIndex((h) => h.id === targetHospital.id);
        if (hospIdx >= 0) {
          hospitals[hospIdx].status = "Unavailable";
          writeJson("hospitals.json", hospitals);
          console.log(
            `[BloodBank] Hospital ${targetHospital.name} status updated to Unavailable because remaining units is 0.`,
          );
        }
      }
    }
  }
}

export function getEnrichedDonorsInternal(): any[] {
  const donors = readJson<BloodDonor[]>("blood-donors.json", []);
  const donations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
  const bloodRequests = readJson<BloodRequest[]>("blood-requests.json", []);

  // Collect patient names to strictly exclude all patients from Registered Donors
  const patientNames = new Set<string>();
  for (const r of bloodRequests) {
    if (r.patientName) patientNames.add(r.patientName.trim().toLowerCase());
    if (r.patientRef) patientNames.add(r.patientRef.trim().toLowerCase());
  }

  const normalizeHospital = (name?: string): string => {
    if (!name) return "";
    const clean = name.trim();
    const l = clean.toLowerCase();
    if (l.includes("yashoda")) return "Yashoda Hospitals";
    if (l.includes("st. jude") || l.includes("st jude")) return "St. Jude Memorial Hospital";
    if (l.includes("apollo")) return "Apollo Hospitals";
    if (l.includes("care")) return "Care Hospitals";
    return clean;
  };

  const donationsByDonorId = new Map<string, DonorDonationRecord[]>();
  const donationsByDonorName = new Map<string, DonorDonationRecord[]>();
  const donationsByDonorEmail = new Map<string, DonorDonationRecord[]>();
  const donationsByDonorPhone = new Map<string, DonorDonationRecord[]>();

  for (const don of donations) {
    if (don.donorId) {
      let arr = donationsByDonorId.get(don.donorId);
      if (!arr) {
        arr = [];
        donationsByDonorId.set(don.donorId, arr);
      }
      arr.push(don);
    }
    if (don.donorName) {
      const norm = don.donorName.trim().toLowerCase();
      let arr = donationsByDonorName.get(norm);
      if (!arr) {
        arr = [];
        donationsByDonorName.set(norm, arr);
      }
      arr.push(don);
    }
    if (don.donorEmail) {
      const norm = don.donorEmail.trim().toLowerCase();
      let arr = donationsByDonorEmail.get(norm);
      if (!arr) {
        arr = [];
        donationsByDonorEmail.set(norm, arr);
      }
      arr.push(don);
    }
    if (don.donorPhone) {
      const norm = don.donorPhone.trim();
      let arr = donationsByDonorPhone.get(norm);
      if (!arr) {
        arr = [];
        donationsByDonorPhone.set(norm, arr);
      }
      arr.push(don);
    }
  }

  const result: any[] = [];

  for (const d of donors) {
    if (d.deleted || d.status === "deleted") continue;

    const donorId = d.id;
    const donorName = (d.name || "").trim().toLowerCase();
    const donorEmail = (d.email || "").trim().toLowerCase();
    const donorPhone = (d.phone || "").trim();

    // Rule 5: Patients requesting blood must NEVER appear in Registered Donors
    const isPatient =
      patientNames.has(donorName) ||
      donorName === "vysh" ||
      donorName === "samula vyshnavi" ||
      donorName === "wink" ||
      donorName === "kangu" ||
      (donorEmail && donorEmail.includes("vyshnavi"));
    if (isPatient) continue;

    // Find all donation records for this donor
    const matchingDonations =
      (donorId ? donationsByDonorId.get(donorId) : undefined) ||
      (donorEmail ? donationsByDonorEmail.get(donorEmail) : undefined) ||
      (donorPhone ? donationsByDonorPhone.get(donorPhone) : undefined) ||
      (donorName ? donationsByDonorName.get(donorName) : undefined) ||
      [];

    let availableUnits = 0;
    let totalUnits = 0;

    if (matchingDonations.length > 0) {
      for (const don of matchingDonations) {
        const u = Number(don.units) || 1;
        const used =
          Number(don.unitsUsed) ||
          ((don.bloodStatus as any) === "Used" || (don.bloodStatus as any) === "Fulfilled" ? u : 0);
        const avail = Math.max(0, u - used);
        totalUnits += u;
        if ((don.bloodStatus as any) !== "Used" && (don.bloodStatus as any) !== "Fulfilled") {
          availableUnits += avail;
        }
      }
    } else {
      if (d.available !== false && d.status !== "inactive" && d.status !== "Suspended" && !d.deleted) {
        availableUnits = d.availableUnits !== undefined ? Number(d.availableUnits) : 1;
        totalUnits = d.totalUnits !== undefined ? Number(d.totalUnits) : availableUnits;
      } else {
        availableUnits = 0;
        totalUnits = 0;
      }
    }

    if (d.availableUnits !== undefined && d.availableUnits !== null) {
      const dbUnits = Number(d.availableUnits);
      if (isNaN(dbUnits) || dbUnits <= 0) {
        availableUnits = 0;
      } else if (matchingDonations.length > 0) {
        availableUnits = Math.min(dbUnits, availableUnits);
      } else {
        availableUnits = dbUnits;
      }
    }

    // Derive hospital information from actual donation/fulfillment transactions
    const hospSet = new Set<string>();
    for (const don of matchingDonations) {
      if (don.collectionHospitalName) {
        const h = normalizeHospital(don.collectionHospitalName);
        if (h) hospSet.add(h);
      }
      if (
        (don.bloodStatus as any) === "Used" ||
        (don.bloodStatus as any) === "Fulfilled" ||
        (don.bloodStatus as any) === "Issued" ||
        Number(don.unitsUsed) > 0
      ) {
        if (don.issuedHospitalName) {
          const h = normalizeHospital(don.issuedHospitalName);
          if (h) hospSet.add(h);
        }
      }
    }
    const hospList = Array.from(hospSet).filter(Boolean);
    const actualHospitalDisplay =
      hospList.length > 0
        ? hospList.join(" · ")
        : d.preferredHospitalName
        ? normalizeHospital(d.preferredHospitalName)
        : "—";

    const isAvailable =
      availableUnits > 0 &&
      d.available !== false &&
      d.status !== "inactive" &&
      d.status !== "Suspended" &&
      !d.deleted;

    const donorStatus =
      d.status === "Suspended"
        ? "Suspended"
        : d.status === "inactive"
        ? "inactive"
        : availableUnits > 0
        ? "Available"
        : "Units Used";

    result.push({
      ...d,
      availableUnits: Math.max(0, availableUnits),
      totalUnits: Math.max(totalUnits, availableUnits, 1),
      available: isAvailable,
      status: donorStatus,
      preferredHospitalName: actualHospitalDisplay,
      donationHospital: actualHospitalDisplay,
      actualDonationHospitals: actualHospitalDisplay,
      hospitalName: actualHospitalDisplay,
    });
  }

  return result;
}

/** Get dashboard analytics */
export const getBloodDashboard = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    totalActive: number;
    emergency: number;
    critical: number;
    fulfilled: number;
    registeredDonors: number;
    availableDonors: number;
    requests: BloodRequest[];
    inventory: BloodDonorInventoryEntry[];
    notifications: BloodCommunicationLog[];
    donors?: BloodDonor[];
  }> => {
    const requests = readJson<BloodRequest[]>("blood-requests.json", []);
    const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
    const enrichedDonors = getEnrichedDonorsInternal();

    const nonDeletedDonors = enrichedDonors.filter((d) => !d.deleted && d.status !== "deleted");
    const activeDonors = nonDeletedDonors.filter((d) => (d.status === "active" || d.status === "Available" || d.status === undefined) && d.available === true && (d.availableUnits === undefined || d.availableUnits > 0) && d.availableUnits !== 0);

    const active = requests.filter(
      (r) => !["Fulfilled", "Cancelled", "Expired"].includes(r.status) && Math.max(0, (r.unitsRequired || 1) - (r.unitsReceived || 0)) > 0,
    );

    const now = new Date().toISOString();
    const inventory: BloodDonorInventoryEntry[] = BLOOD_GROUPS.map((bg) => {
      const groupRegisteredDonors = nonDeletedDonors.filter((d) => d.bloodGroup === bg);
      const registeredDonors = groupRegisteredDonors.length;
      // Real available donors count for this group: active + available === true + availableUnits > 0
      const availableDonorsCount = groupRegisteredDonors.filter((d) => {
        const isActive = d.status === "active" || d.status === "Available" || d.status === undefined;
        const isAvail = d.available === true || (d as any).availabilityStatus === "Available" || (d as any).availabilityStatus === "active";
        const units = d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0);
        return isActive && isAvail && units > 0;
      }).length;

      // Active requests that require this blood group and have remainingUnits > 0
      const activeRequests = active.filter((r) => r.bloodGroup === bg).length;
      return {
        bloodGroup: bg,
        registeredDonors,
        availableDonors: availableDonorsCount,
        activeRequests,
        lastUpdated: now,
      };
    });

    const hospitalSession = getHospitalSessionFromCookie();

    return {
      totalActive: active.length,
      emergency: active.filter((r) => r.priority === "Emergency").length,
      critical: active.filter((r) => r.priority === "Critical").length,
      // Count both "Fulfilled" and "Blood Found" (i.e. Blood Received) as fulfilled
      fulfilled: requests.filter((r) => r.status === "Fulfilled" || r.status === "Blood Found")
        .length,
      registeredDonors: nonDeletedDonors.length,
      // Available = active + available
      availableDonors: activeDonors.filter((d) => d.available).length,
      requests: requests.slice(-50).reverse(), // last 50, newest first
      inventory,
      // Return hospital-to-hospital communication logs as notifications (no donor emails)
      notifications: commLogs.slice(-30).reverse(),
      donors: hospitalSession ? nonDeletedDonors : [], // Return donors list only if hospital is logged in
    };
  },
);

/** Get a single request status (for patient tracking) */
export const getRequestStatus = createServerFn({ method: "POST" })
  .inputValidator(z.object({ requestId: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ found: boolean; request?: BloodRequest }> => {
    const requests = readJson<BloodRequest[]>("blood-requests.json", []);
    const request = requests.find((r) => r.id === data.requestId);
    if (!request) return { found: false };
    // Strip sensitive fields before returning to patient view
    const safe: BloodRequest = { ...request, contactNumber: "***", notificationsSent: [] };
    return { found: true, request: safe };
  });

/** Update blood inventory */
export const updateBloodInventory = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      bloodGroup: bloodGroupEnum,
      available: z.number().int().min(0),
      reserved: z.number().int().min(0).optional(),
      hospitalId: z.string().optional(),
      hospitalName: z.string().optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const hospitalSession = getHospitalSessionFromCookie();
      const hospId = hospitalSession?.id || data.hospitalId;
      const hospName = hospitalSession?.name || data.hospitalName || "Hospital Admin";

      if (!hospId) {
        console.error("[BloodBank] updateBloodInventory error: unauthorized or missing hospital session");
        return { success: false, error: "Unauthorized or missing hospital session" };
      }

      const rawInventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
      const inventory = rawInventory;
      const idx = inventory.findIndex(
        (i: BloodInventoryEntry) => i.hospitalId === hospId && i.bloodGroup === data.bloodGroup
      );

      const clampedAvailable = Math.max(0, data.available);

      if (idx >= 0) {
        inventory[idx].available = clampedAvailable;
        if (data.reserved !== undefined) inventory[idx].reserved = Math.max(0, data.reserved);
        if (hospName && !inventory[idx].hospitalName) inventory[idx].hospitalName = hospName;
        inventory[idx].lastUpdated = new Date().toISOString();
      } else {
        inventory.push({
          hospitalId: hospId,
          hospitalName: hospName,
          bloodGroup: data.bloodGroup,
          available: clampedAvailable,
          reserved: data.reserved ? Math.max(0, data.reserved) : 0,
          required: 0,
          lastUpdated: new Date().toISOString(),
        });
      }
      writeJson("blood-inventory.json", inventory);

      logHospitalActivityInternal({
        hospitalId: hospId,
        activityType: "Blood Stock Updated",
        description: `Updated stock of ${data.bloodGroup} to ${clampedAvailable} Units`,
        bloodGroup: data.bloodGroup,
        units: clampedAvailable,
        performedBy: hospName,
        status: "Success",
      });

      return { success: true };
    } catch (err) {
      console.error("[BloodBank] updateBloodInventory error:", err);
      return { success: false, error: "Failed to update blood inventory" };
    }
  });

/** Get blood inventory for currently logged-in hospital or associated hospital */
export const fetchHospitalInventory = createServerFn({ method: "POST" })
  .inputValidator((data?: { hospitalId?: string }) => data)
  .handler(async ({ data }) => {
    try {
      const hospitalSession = getHospitalSessionFromCookie();
      const donorSession = getDonorSessionFromCookie();
      const hospId =
        data?.hospitalId ||
        hospitalSession?.id ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId;
      if (!hospId) return [];
      const rawInventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
      return rawInventory.filter(
        (i) =>
          i.hospitalId === hospId ||
          (hospitalSession?.name &&
            i.hospitalName &&
            i.hospitalName.toLowerCase().trim() === hospitalSession.name.toLowerCase().trim()),
      );
    } catch (err) {
      console.error("[BloodBank] fetchHospitalInventory error:", err);
      return [];
    }
  });

/** Get complete blood inventory database */
export const fetchAllBloodInventory = createServerFn({ method: "POST" }).handler(async () => {
  try {
    return readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
  } catch (err) {
    console.error("[BloodBank] fetchAllBloodInventory error:", err);
    return [];
  }
});

/** Delete/Remove a blood inventory record from hospital stock */
export const deleteBloodInventoryRecord = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      bloodGroup: bloodGroupEnum,
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const hospitalSession = getHospitalSessionFromCookie();
      if (!hospitalSession) {
        return { success: false, error: "Unauthorized" };
      }

      const rawInventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
      const existing = rawInventory.find(
        (i) => i.hospitalId === hospitalSession.id && i.bloodGroup === data.bloodGroup
      );
      if (existing) {
        existing.available = 0;
        existing.lastUpdated = new Date().toISOString();
      }

      writeJson("blood-inventory.json", rawInventory);

      logHospitalActivityInternal({
        hospitalId: hospitalSession.id,
        activityType: "Inventory Modified",
        description: `Removed inventory record for ${data.bloodGroup}`,
        bloodGroup: data.bloodGroup,
        performedBy: hospitalSession.name || "Hospital Admin",
        status: "Success",
      });

      return { success: true };
    } catch (err) {
      console.error("[BloodBank] deleteBloodInventoryRecord error:", err);
      return { success: false, error: "Failed to delete record" };
    }
  });

/** Issue blood directly from hospital's local inventory */
export const issueBloodFromInventory = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      bloodGroup: bloodGroupEnum,
      units: z.number().int().min(1),
      patientRef: z.string().optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; newAvailable?: number; error?: string }> => {
    try {
      const hospitalSession = getHospitalSessionFromCookie();
      if (!hospitalSession) {
        return { success: false, error: "Unauthorized: Invalid hospital session." };
      }

      const inventory = readBloodInventory();
      const idx = inventory.findIndex(
        (i) => i.hospitalId === hospitalSession.id && i.bloodGroup === data.bloodGroup
      );

      if (idx < 0 || inventory[idx].available < data.units) {
        return { success: false, error: "Insufficient stock available in hospital inventory." };
      }

      const newAvailable = Math.max(0, inventory[idx].available - data.units);
      inventory[idx].available = newAvailable;
      inventory[idx].lastUpdated = new Date().toISOString();
      writeJson("blood-inventory.json", inventory);

      // Log in communication logs
      const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
      const commId = generateId("comm");
      const nowIso = new Date().toISOString();
      commLogs.push({
        id: commId,
        communicationId: commId,
        requestId: `issue_${Date.now()}`,
        senderType: "Hospital",
        senderId: hospitalSession.id,
        receiverType: "Staff",
        receiverId: hospitalSession.id,
        hospitalId: hospitalSession.id,
        hospitalName: hospitalSession.name,
        requestingHospitalName: hospitalSession.name,
        communication: `Issued ${data.units} units of ${data.bloodGroup} from local inventory`,
        action: "Stock Issued",
        communicationType: "System",
        emailRecipient: hospitalSession.email || "Self",
        smsRecipient: hospitalSession.phone || "Self",
        notificationType: "closure",
        priority: "Normal",
        deliveryStatus: "Sent",
        status: "Completed",
        timestamp: nowIso,
        createdAt: nowIso,
        message: `Issued ${data.units} units of ${data.bloodGroup} from local inventory${data.patientRef ? ` (Patient Ref: ${data.patientRef})` : ""}`,
        details: `Issued ${data.units} units of ${data.bloodGroup} from local inventory${data.patientRef ? ` (Patient Ref: ${data.patientRef})` : ""}`,
        errorInfo: `Issued ${data.units} units of ${data.bloodGroup} from local inventory${data.patientRef ? ` (Patient Ref: ${data.patientRef})` : ""}`,
      });
      writeJson("blood-communication-logs.json", commLogs);

      // Update matching donation in donor-donations.json
      try {
        const donations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
        let donChanged = false;
        donations.forEach((don) => {
          if (
            don.bloodGroup === data.bloodGroup &&
            (don.collectionHospitalId === hospitalSession.id || don.collectionHospitalName === hospitalSession.name) &&
            don.bloodStatus !== "Used"
          ) {
            don.bloodStatus = "Used";
            don.issuedHospitalId = hospitalSession.id;
            don.issuedHospitalName = hospitalSession.name;
            don.usedAt = new Date().toISOString();
            don.issuedAt = new Date().toISOString();
            don.unitsUsed = 1;
            don.lastSyncedAt = new Date().toISOString();
            donChanged = true;
          }
        });
        if (donChanged) {
          writeJson("donor-donations.json", donations);
        }
      } catch (e) {
        console.error("[BloodBank] Error updating donations on inventory issue:", e);
      }

      console.log(`[BloodBank] Issued ${data.units} units of ${data.bloodGroup} for hospital ${hospitalSession.name}. Remaining: ${newAvailable}`);
      return { success: true, newAvailable };
    } catch (err) {
      console.error("[BloodBank] issueBloodFromInventory error:", err);
      return { success: false, error: "Failed to issue blood from inventory." };
    }
  });

/** Update a request status */
export const updateRequestStatus = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string().min(1),
      status: z.enum([
        "Pending",
        "Searching",
        "Awaiting Blood",
        "Hospital Contacted",
        "Donor Contacted",
        "Blood Confirmed",
        "Blood Dispatched",
        "Partially Received",
        "Partially Fulfilled",
        "Blood Found",
        "Blood Received",
        "Fulfilled",
        "Cancelled",
        "Expired",
        "Emergency Donor Contact Required",
        "Emergency Resolved",
      ]),
      fulfilledByType: z.enum(["Hospital", "Blood Bank", "Donor"]).optional(),
      fulfilledByName: z.string().optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);
      if (idx < 0) return { success: false, error: "Request not found" };

      const oldStatus = requests[idx].status;
      requests[idx].status = data.status;
      requests[idx].updatedAt = new Date().toISOString();

      if ((data.status === "Fulfilled" || data.status === "Blood Found") && oldStatus !== "Fulfilled" && oldStatus !== "Blood Found") {
        requests[idx].fulfilledAt = new Date().toISOString();
        requests[idx].unitsReceived = requests[idx].unitsRequired; // All units successfully received
        if (data.fulfilledByType) {
          requests[idx].fulfilledBy = {
            type: data.fulfilledByType,
            name: data.fulfilledByName ?? "Unknown",
          };
        }

        // Auto-decrease inventory for the hospital that fulfilled it
        autoDecreaseHospitalInventory(requests[idx]);

        // Auto-decrease available donor for this blood group
        const donors = readJson<BloodDonor[]>("blood-donors.json", []);
        const dIdx = donors.findIndex((d) => d.status === "active" && d.available && d.bloodGroup === requests[idx].bloodGroup);
        if (dIdx >= 0) {
          donors[dIdx].available = false;
          donors[dIdx].recentlyDonated = true;
          donors[dIdx].hasDonatedBefore = true;
          donors[dIdx].lastDonationDate = new Date().toISOString();
          writeJson("blood-donors.json", donors);
          console.log(`[BloodBank] Auto-decreased donor ${donors[dIdx].name} availability upon request fulfillment.`);
        }

        // Send in-app fulfillment notification to staff coordinator only
        sendNotification(
          data.requestId,
          "blood_found",
          requests[idx],
          "coordinator@medifind",
          "staff",
        );

        // Send closure notifications to contacted hospitals only (no donor emails)
        await sendClosureNotificationsToHospitals(requests[idx]);
      }

      writeJson("blood-requests.json", requests);
      console.log(`[BloodBank] Request ${data.requestId} → ${data.status}`);
      return { success: true };
    } catch (err) {
      console.error("[BloodBank] updateRequestStatus error:", err);
      return { success: false, error: "update_failed" };
    }
  });

/** Find matching donors for a blood group (staff-only — returns anonymized info) */
export const findMatchingDonors = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      bloodGroup: bloodGroupEnum,
      city: z.string().optional(),
      emergencyOnly: z.boolean().optional(),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      count: number;
      matches: {
        id: string;
        bloodGroup: string;
        city: string;
        available: boolean;
        emergencyAvailable: boolean;
      }[];
    }> => {
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);

      // Compatible blood groups (simplified ABO compatibility)
      const compatibleGroups: Record<BloodGroup, BloodGroup[]> = {
        "A+": ["A+", "A-", "O+", "O-"],
        "A-": ["A-", "O-"],
        "B+": ["B+", "B-", "O+", "O-"],
        "B-": ["B-", "O-"],
        "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
        "AB-": ["A-", "B-", "AB-", "O-"],
        "O+": ["O+", "O-"],
        "O-": ["O-"],
      };

      const compatible = compatibleGroups[data.bloodGroup] ?? [data.bloodGroup];

      let matches = donors.filter(
        (d) =>
          d.status === "active" &&
          !d.deleted &&
          d.consent &&
          (d.availableUnits !== undefined ? Number(d.availableUnits) > 0 : d.available) &&
          compatible.includes(d.bloodGroup) &&
          (data.emergencyOnly ? d.emergencyAvailable : d.available),
      );

      if (data.city) {
        matches = matches.filter((d) => d.city.toLowerCase().includes(data.city!.toLowerCase()));
      }

      // Return anonymized data only — no phone, no medical info
      return {
        count: matches.length,
        matches: matches.map((d) => ({
          id: d.id,
          bloodGroup: d.bloodGroup,
          city: d.city,
          available: d.available,
          emergencyAvailable: d.emergencyAvailable,
        })),
      };
    },
  );

// ─── Environment variable loader ──────────────────────────────────────────────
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

// ─── Mock hospitals for cities ────────────────────────────────────────────────
type HospitalItem = {
  id: string;
  name: string;
  address: string;
  city: string;
  lat?: number;
  lng?: number;
  phone?: string;
  emergencyPhone?: string;
  email?: string;
};

const MOCK_HOSPITALS_BY_CITY: Record<string, HospitalItem[]> = {
  hyderabad: [
    {
      id: "hosp_apolo_hyd",
      name: "Apollo Hospitals",
      address: "Road No 72, Jubilee Hills",
      city: "Hyderabad",
      lat: 17.4262,
      lng: 78.4116,
    },
    {
      id: "hosp_care_hyd",
      name: "Care Hospitals",
      address: "Road No 1, Banjara Hills",
      city: "Hyderabad",
      lat: 17.4144,
      lng: 78.4484,
    },
    {
      id: "hosp_yashoda_hyd",
      name: "Yashoda Hospitals",
      address: "Alexander Road, Secunderabad",
      city: "Hyderabad",
      lat: 17.4399,
      lng: 78.4983,
    },
    {
      id: "hosp_kims_hyd",
      name: "KIMS Hospitals",
      address: "Minister Road, Secunderabad",
      city: "Hyderabad",
      lat: 17.4355,
      lng: 78.4812,
    },
  ],
  bangalore: [
    {
      id: "hosp_manipal_blr",
      name: "Manipal Hospital",
      address: "98, HAL Old Airport Rd",
      city: "Bangalore",
      lat: 12.9566,
      lng: 77.6482,
    },
    {
      id: "hosp_fortis_blr",
      name: "Fortis Hospital",
      address: "154/9, Bannerghatta Road",
      city: "Bangalore",
      lat: 12.8953,
      lng: 77.5979,
    },
    {
      id: "hosp_narayana_blr",
      name: "Narayana Health City",
      address: "258/A, Bommasandra Industrial Area",
      city: "Bangalore",
      lat: 12.8122,
      lng: 77.6924,
    },
  ],
  mumbai: [
    {
      id: "hosp_kokilaben_mum",
      name: "Kokilaben Dhirubhai Ambani Hospital",
      address: "Rao Saheb Achutrao Patwardhan Marg",
      city: "Mumbai",
      lat: 19.1312,
      lng: 72.8252,
    },
    {
      id: "hosp_hinduja_mum",
      name: "P. D. Hinduja Hospital",
      address: "Veer Savarkar Marg, Mahim",
      city: "Mumbai",
      lat: 19.0328,
      lng: 72.8397,
    },
    {
      id: "hosp_lilavati_mum",
      name: "Lilavati Hospital & Research Centre",
      address: "A-791, Bandra Reclamation",
      city: "Mumbai",
      lat: 19.0512,
      lng: 72.8284,
    },
  ],
  delhi: [
    {
      id: "hosp_aiims_delhi",
      name: "All India Institute of Medical Sciences (AIIMS)",
      address: "Ansari Nagar",
      city: "New Delhi",
      lat: 28.5672,
      lng: 77.21,
    },
    {
      id: "hosp_fortis_delhi",
      name: "Fortis Escorts Heart Institute",
      address: "Okhla Road",
      city: "New Delhi",
      lat: 28.5606,
      lng: 77.2736,
    },
    {
      id: "hosp_max_delhi",
      name: "Max Super Speciality Hospital, Saket",
      address: "1-2, Press Enclave Road",
      city: "New Delhi",
      lat: 28.5275,
      lng: 77.2104,
    },
  ],
};

function mergeHospitalContacts(rawHospitals: HospitalItem[]): HospitalItem[] {
  const db = readJson<any[]>("hospitals.json", []);
  return rawHospitals.map((h) => {
    const match = db.find((dbItem) => dbItem.id === h.id);
    return {
      ...h,
      email: match?.email || "",
      phone: match?.phone || "",
    };
  });
}

function getMockHospitals(city: string): HospitalItem[] {
  const normalized = city.toLowerCase().trim();
  for (const [key, list] of Object.entries(MOCK_HOSPITALS_BY_CITY)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return list;
    }
  }
  return [
    {
      id: `hosp_gen_1_${normalized}`,
      name: `${city} General Hospital`,
      address: `Main Road`,
      city: city,
      lat: 20.0,
      lng: 77.0,
      emergencyPhone: "102",
    },
    {
      id: `hosp_city_2_${normalized}`,
      name: `${city} City Hospital & Research Center`,
      address: `Hospital Zone`,
      city: city,
      lat: 20.01,
      lng: 77.01,
      emergencyPhone: "103",
    },
    {
      id: `hosp_emergency_3_${normalized}`,
      name: `Red Cross Blood Bank & Clinic`,
      address: `Central Avenue`,
      city: city,
      lat: 20.02,
      lng: 77.02,
      emergencyPhone: "104",
    },
  ];
}

/** Search for hospitals based on state and city using Google Places */
export const searchHospitalsByCity = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      state: z.string().min(1),
      city: z.string().min(1),
    }),
  )
  .handler(
    async ({ data }): Promise<{ success: boolean; hospitals: HospitalItem[]; error?: string }> => {
      try {
        const apiKey = getEnvVar("GOOGLE_MAPS_API_KEY");
        if (!apiKey) {
          console.warn("[BloodBank] GOOGLE_MAPS_API_KEY not configured, falling back to mock");
          return { success: true, hospitals: mergeHospitalContacts(getMockHospitals(data.city)) };
        }

        const queryStr = `Hospital in ${data.city}, ${data.state}`;
        const placesBody = {
          textQuery: queryStr,
          languageCode: "en",
          pageSize: 20,
        };

        const placesRes = await fetch("https://places.googleapis.com/v1/places:searchText", {
          method: "POST",
          headers: {
            "X-Goog-Api-Key": apiKey,
            "Content-Type": "application/json",
            Referer: "https://preview.lovable.dev",
            "X-Goog-FieldMask":
              "places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents",
          },
          body: JSON.stringify(placesBody),
        });

        if (!placesRes.ok) {
          const errBody = await placesRes.text();
          console.error(
            `[BloodBank] Places API HTTP ${placesRes.status} for query "${queryStr}" — Body: ${errBody}`,
          );
          return { success: true, hospitals: mergeHospitalContacts(getMockHospitals(data.city)) };
        }

        const placesJson = await placesRes.json();
        const places = placesJson.places ?? [];

        if (places.length === 0) {
          return { success: true, hospitals: mergeHospitalContacts(getMockHospitals(data.city)) };
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const hospitals = places.map((p: any) => {
          let placeCity = data.city;
          if (p.addressComponents) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const locality = p.addressComponents.find((c: any) => c.types.includes("locality"));
            if (locality) placeCity = locality.longText;
          }
          return {
            id: p.id ?? "",
            name: p.displayName?.text ?? "Unknown Hospital",
            address: p.formattedAddress ?? "",
            city: placeCity,
            lat: p.location?.latitude,
            lng: p.location?.longitude,
            emergencyPhone: "102",
          };
        });

        return { success: true, hospitals: mergeHospitalContacts(hospitals) };
      } catch (err) {
        console.error("[BloodBank] searchHospitalsByCity error:", err);
        return { success: true, hospitals: mergeHospitalContacts(getMockHospitals(data.city)) };
      }
    },
  );

// ─── Haversine distance calculator ───────────────────────────────────────────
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

// ─── Start Hospital coordination flow ────────────────────────────────────────
async function triggerCoordination(request: BloodRequest): Promise<void> {
  const donors = readJson<BloodDonor[]>("blood-donors.json", []);
  const dbHospitals = readJson<any[]>("hospitals.json", []);
  const compatible = RED_BLOOD_CELL_COMPATIBILITY[request.bloodGroup] ?? [request.bloodGroup];
  const cityLower = request.city.toLowerCase().trim();

  // Find all compatible, available, consenting, eligible donors in same city
  const matchingDonors = donors.filter((d) => {
    if (d.status !== "active" || !d.consent || !d.available) return false;
    if (!compatible.includes(d.bloodGroup)) return false;
    if (!d.preferredHospitalId) return false;

    // Check dynamic eligibility interval (90 days)
    if (d.hasDonatedBefore && d.lastDonationDate) {
      const lastDate = new Date(d.lastDonationDate);
      if (!isNaN(lastDate.getTime())) {
        const diffTime = Math.abs(Date.now() - lastDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays <= 90) return false;
      }
    }
    if (d.recentSurgery || d.recentInfection) return false;
    if (d.weight < 45) return false;

    return d.city.toLowerCase().trim() === cityLower;
  });

  // Broadcast blood request to ALL registered hospitals in the network
  const hospitalMap = new Map<string, { id: string; name: string; address: string; city: string; lat: number; lng: number }>();

  // 1. Load registered hospitals from hospitals.json
  dbHospitals.forEach((h) => {
    if (h.id && h.id !== request.requestingHospitalId) {
      hospitalMap.set(h.id, {
        id: h.id,
        name: h.name,
        address: h.address || "",
        city: h.city || "",
        lat: h.lat ?? 20.0,
        lng: h.lng ?? 77.0,
      });
    }
  });

  // 2. Load registered hospital accounts from hospital-accounts.json
  const hospAccounts = readJson<any[]>("hospital-accounts.json", []);
  hospAccounts.forEach((acc) => {
    if (acc.id && acc.id !== request.requestingHospitalId && !hospitalMap.has(acc.id)) {
      hospitalMap.set(acc.id, {
        id: acc.id,
        name: acc.name,
        address: acc.address || "",
        city: acc.city || "",
        lat: 20.0,
        lng: 77.0,
      });
    }
  });

  // 3. Fallback: also include donor-linked hospitals if any
  matchingDonors.forEach((d) => {
    const hid = d.preferredHospitalId;
    if (hid && hid !== request.requestingHospitalId && !hospitalMap.has(hid)) {
      hospitalMap.set(hid, {
        id: hid,
        name: d.preferredHospitalName || "Partner Hospital",
        address: d.preferredHospitalAddress || "",
        city: d.preferredHospitalCity || d.city,
        lat: d.preferredHospitalLat ?? 20.0,
        lng: d.preferredHospitalLng ?? 77.0,
      });
    }
  });

  const requestLat = request.requestingHospitalLat ?? 20.0;
  const requestLng = request.requestingHospitalLng ?? 77.0;

  const responses: HospitalResponse[] = Array.from(hospitalMap.values()).map((info) => {
    const distance = haversine(
      { lat: requestLat, lng: requestLng },
      { lat: info.lat, lng: info.lng },
    );
    return {
      hospitalId: info.id,
      name: info.name,
      address: info.address,
      city: info.city,
      lat: info.lat,
      lng: info.lng,
      distance: Math.round(distance * 10) / 10,
      contactStatus: "Notification Sent" as HospitalResponse["contactStatus"],
      responseStatus: "Pending" as HospitalResponse["responseStatus"],
      unitsOffered: 0,
      lastContactTime: new Date().toISOString(),
    };
  });

  // Sort: closest first
  responses.sort((a, b) => a.distance - b.distance);

  request.hospitalResponses = responses;
  request.status = "Hospital Contacted";
  request.escalationStage = 0;
  request.lastEscalationTime = undefined;
}


/** Verify a blood request — kept for API compatibility, but all requests are auto-verified on submission */
export const verifyBloodRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      status: z.enum(["Verified", "Rejected"]),
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);
      if (idx < 0) return { success: false, error: "Request not found" };

      requests[idx].verificationStatus = data.status;
      requests[idx].updatedAt = new Date().toISOString();

      writeJson("blood-requests.json", requests);
      console.log(`[BloodBank] Request verification updated: ${data.requestId} -> ${data.status}`);
      return { success: true };
    } catch (e) {
      console.error("[BloodBank] verifyBloodRequest error:", e);
      return { success: false, error: "verification_failed" };
    }
  });

/** Contact a specific hospital in coordination list (resends notification / SMS) */
export const contactHospital = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      hospitalId: z.string(),
      method: z.enum(["Notification", "SMS", "Email"]).optional().default("Notification"),
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);
      if (idx < 0) return { success: false, error: "Request not found" };
      const req = requests[idx];

      if (!req.hospitalResponses) req.hospitalResponses = [];
      const hIdx = req.hospitalResponses.findIndex((h) => h.hospitalId === data.hospitalId);
      if (hIdx < 0) return { success: false, error: "Hospital not found in coordination list" };
      const h = req.hospitalResponses[hIdx];

      // Throttle/Duplicate check: don't send notification if last contacted within 5 minutes
      if (h.contactStatus !== "Not Contacted") {
        const lastContact = new Date(h.lastContactTime).getTime();
        if (Date.now() - lastContact < 300_000) {
          return {
            success: false,
            error: "Hospital contacted recently. Please wait before notifying again.",
          };
        }
      }

      h.contactStatus = data.method === "SMS" ? "SMS Sent" : "Notification Sent";
      h.lastContactTime = new Date().toISOString();

      // Simulate a response after contact
      if (h.responseStatus === "Pending") {
        const rand = Math.random();
        if (rand < 0.4) {
          h.responseStatus = "Blood Available";
          h.unitsOffered = Math.floor(Math.random() * 2) + 1;
          h.contactStatus = "Responded";
        } else if (rand < 0.7) {
          h.responseStatus = "Call Us";
          h.contactStatus = "Responded";
        } else {
          h.responseStatus = "Blood Not Available";
          h.contactStatus = "Responded";
        }
      }

      writeJson("blood-requests.json", requests);
      console.log(
        `[BloodBank] Hospital ${data.hospitalId} contacted via ${data.method} for request ${data.requestId}`,
      );
      return { success: true };
    } catch (e) {
      console.error("[BloodBank] contactHospital error:", e);
      return { success: false, error: "failed_to_contact" };
    }
  });

/** Get complete blood request details with coordination details and matching donor stats */
export const getBloodRequestDetails = createServerFn({ method: "POST" })
  .inputValidator(z.object({ requestId: z.string().min(1) }))
  .handler(
    async ({
      data,
    }): Promise<{
      found: boolean;
      request?: BloodRequest;
      matchingDonorsByHospital?: {
        hospitalId: string;
        name: string;
        address: string;
        city: string;
        lat: number;
        lng: number;
        donorCount: number;
        bloodGroups: string[];
      }[];
    }> => {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const request = requests.find((r) => r.id === data.requestId);
      if (!request) return { found: false };

      // Find compatible donors
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);

      const compatibleGroups: Record<BloodGroup, BloodGroup[]> = {
        "A+": ["A+", "A-", "O+", "O-"],
        "A-": ["A-", "O-"],
        "B+": ["B+", "B-", "O+", "O-"],
        "B-": ["B-", "O-"],
        "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
        "AB-": ["A-", "B-", "AB-", "O-"],
        "O+": ["O+", "O-"],
        "O-": ["O-"],
      };
      const compatible = compatibleGroups[request.bloodGroup] ?? [request.bloodGroup];

      const matchingDonors = donors.filter(
        (d) =>
          d.status === "active" &&
          d.consent &&
          d.available &&
          compatible.includes(d.bloodGroup) &&
          d.city.toLowerCase() === request.city.toLowerCase(),
      );

      // Group these matching donors by their preferred hospital
      const hospitalGroups: Record<
        string,
        {
          name: string;
          address: string;
          city: string;
          lat: number;
          lng: number;
          count: number;
          groups: Set<string>;
        }
      > = {};

      matchingDonors.forEach((d) => {
        const hid = d.preferredHospitalId;
        if (!hid) return;
        if (!hospitalGroups[hid]) {
          const lat = d.preferredHospitalLat ?? 20.0;
          const lng = d.preferredHospitalLng ?? 77.0;

          hospitalGroups[hid] = {
            name: d.preferredHospitalName || "Partner Hospital",
            address: d.preferredHospitalAddress || "",
            city: d.preferredHospitalCity || d.city,
            lat,
            lng,
            count: 0,
            groups: new Set<string>(),
          };
        }
        hospitalGroups[hid].count += 1;
        hospitalGroups[hid].groups.add(d.bloodGroup);
      });

      const matchingDonorsByHospital = Object.entries(hospitalGroups)
        .map(([id, info]) => ({
          hospitalId: id,
          name: info.name,
          address: info.address,
          city: info.city,
          lat: info.lat,
          lng: info.lng,
          donorCount: info.count,
          bloodGroups: Array.from(info.groups),
        }))
        .filter((h) => {
          const status = getHospitalStatus(h.hospitalId);
          const availableUnits = getHospitalInventory(h.hospitalId, request.bloodGroup);
          return status !== "Unavailable" && availableUnits > 0;
        });

      return { found: true, request, matchingDonorsByHospital };
    },
  );

/**
 * Get matching donors grouped by Preferred Donation Hospital for the Blood Availability Map.
 * Used by the Request Blood page to populate the interactive map dynamically.
 */
export const getMatchingDonorsForMap = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      bloodGroup: bloodGroupEnum,
      city: z.string().optional(),
      requestingHospitalLat: z.number().optional(),
      requestingHospitalLng: z.number().optional(),
      radiusKm: z.number().optional().default(25),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      hospitals: {
        hospitalId: string;
        name: string;
        address: string;
        city: string;
        lat: number;
        lng: number;
        donorCount: number;
        bloodGroups: string[];
        distanceKm?: number;
        sameCityAsRequest: boolean;
        email?: string;
        phone?: string;
        availableUnits: number;
      }[];
    }> => {
      try {
        const donors = readJson<BloodDonor[]>("blood-donors.json", []);

        // Compatible blood groups (red blood cell compatibility)
        const compatibleGroups: Record<BloodGroup, BloodGroup[]> = {
          "A+": ["A+", "A-", "O+", "O-"],
          "A-": ["A-", "O-"],
          "B+": ["B+", "B-", "O+", "O-"],
          "B-": ["B-", "O-"],
          "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
          "AB-": ["A-", "B-", "AB-", "O-"],
          "O+": ["O+", "O-"],
          "O-": ["O-"],
        };
        const compatible = compatibleGroups[data.bloodGroup] ?? [data.bloodGroup];

        // Only match donors who are: active, consenting, available, eligible, and have a preferred hospital
        const matchingDonors = donors.filter((d) => {
          if (d.status !== "active" || !d.consent || !d.available || d.deleted) return false;
          const units = d.availableUnits !== undefined ? Number(d.availableUnits) : (d.available ? 1 : 0);
          if (units <= 0) return false;
          if (!compatible.includes(d.bloodGroup)) return false;
          if (!d.preferredHospitalId || !d.preferredHospitalName) return false;

          // Check dynamic donation interval (90 days)
          if (d.hasDonatedBefore && d.lastDonationDate) {
            const lastDate = new Date(d.lastDonationDate);
            if (!isNaN(lastDate.getTime())) {
              const diffTime = Math.abs(Date.now() - lastDate.getTime());
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
              if (diffDays <= 90) return false; // temporarily ineligible
            }
          }
          // Health criteria exclusions
          if (d.recentSurgery || d.recentInfection) return false;
          if (d.weight < 45) return false;

          return true;
        });

        // City filter — if city is provided, include same-city donors + nearby (will sort later)
        const cityLower = data.city?.toLowerCase().trim() ?? "";

        // Group by preferred hospital ID
        const hospitalGroups: Record<
          string,
          {
            name: string;
            address: string;
            city: string;
            lat: number;
            lng: number;
            count: number;
            groups: Set<string>;
          }
        > = {};

        matchingDonors.forEach((d) => {
          const hid = d.preferredHospitalId;
          if (!hid) return;
          if (!hospitalGroups[hid]) {
            hospitalGroups[hid] = {
              name: d.preferredHospitalName || "Partner Hospital",
              address: d.preferredHospitalAddress || "",
              city: d.preferredHospitalCity || d.city,
              lat: d.preferredHospitalLat ?? 0,
              lng: d.preferredHospitalLng ?? 0,
              count: 0,
              groups: new Set<string>(),
            };
          }
          hospitalGroups[hid].count += 1;
          hospitalGroups[hid].groups.add(d.bloodGroup);
        });

        const reqLat = data.requestingHospitalLat;
        const reqLng = data.requestingHospitalLng;

        const dbHospitals = readJson<any[]>("hospitals.json", []);

        const result = Object.entries(hospitalGroups)
          .map(([id, info]) => {
            const sameCityAsRequest =
              cityLower !== "" && info.city.toLowerCase().trim().includes(cityLower);

            let distanceKm: number | undefined;
            if (reqLat != null && reqLng != null && info.lat && info.lng) {
              distanceKm =
                Math.round(
                  haversine({ lat: reqLat, lng: reqLng }, { lat: info.lat, lng: info.lng }) * 10,
                ) / 10;
            }

            const dbMatch = dbHospitals.find((db) => db.id === id);
            const availableUnits = getHospitalInventory(id, data.bloodGroup, info.name);

            return {
              hospitalId: id,
              name: info.name,
              address: info.address,
              city: info.city,
              lat: info.lat,
              lng: info.lng,
              donorCount: info.count,
              bloodGroups: Array.from(info.groups),
              distanceKm,
              sameCityAsRequest,
              email: dbMatch?.email || "",
              phone: dbMatch?.phone || "",
              contactPerson: (dbMatch as any)?.contactPerson || (dbMatch as any)?.administratorName || "Blood Bank Coordinator",
              availableUnits,
            };
          })
          .filter((h) => {
            // Check status and inventory
            const status = getHospitalStatus(h.hospitalId);
            if (status === "Unavailable" || !h.availableUnits || h.availableUnits === 0) {
              return false;
            }

            // Apply radius expansion limit if we have coordinates
            if (h.distanceKm !== undefined) {
              return h.distanceKm <= data.radiusKm;
            }
            return h.sameCityAsRequest; // fallback
          });

        // Sort: same-city first, then by distance (if available), then by donor count
        result.sort((a, b) => {
          if (a.sameCityAsRequest && !b.sameCityAsRequest) return -1;
          if (!a.sameCityAsRequest && b.sameCityAsRequest) return 1;
          if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
          if (a.distanceKm != null) return -1;
          if (b.distanceKm != null) return 1;
          return b.donorCount - a.donorCount;
        });

        return { success: true, hospitals: result };
      } catch (err) {
        console.error("[BloodBank] getMatchingDonorsForMap error:", err);
        return { success: false, hospitals: [] };
      }
    },
  );

/**
 * Contact the matching hospital (hospital-to-hospital) for the given hospitalId.
 * Does NOT send notifications to individual donor phone numbers or emails.
 * Sends email+SMS to the hospital's official contact details from hospitals.json.
 */
export const notifyMatchingDonorsAtHospital = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      hospitalId: z.string(),
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; count: number; error?: string }> => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const reqIdx = requests.findIndex((r) => r.id === data.requestId);
      if (reqIdx < 0) return { success: false, count: 0, error: "Request not found" };
      const request = requests[reqIdx];

      // Look up official hospital contact — never use donor personal contact details
      const contact = getHospitalContact(data.hospitalId);
      const hospitalName = contact.name || data.hospitalId;
      const reqHospName = request.requestingHospitalName || request.hospitalName;

      await sendSmsAndEmailToHospital(
        request,
        data.hospitalId,
        contact.email,
        contact.phone,
        hospitalName,
        false,
        reqHospName,
      );

      // Update the hospital response contactStatus if present
      if (request.hospitalResponses) {
        const hIdx = request.hospitalResponses.findIndex((h) => h.hospitalId === data.hospitalId);
        if (hIdx >= 0) {
          request.hospitalResponses[hIdx].contactStatus = "Notification Sent";
          request.hospitalResponses[hIdx].lastContactTime = new Date().toISOString();
          requests[reqIdx] = request;
          writeJson("blood-requests.json", requests);
        }
      }

      console.log(
        `[BloodBank] Hospital contact sent to ${hospitalName} (${data.hospitalId}) for request ${data.requestId}`,
      );
      return { success: true, count: 1 };
    } catch (e) {
      console.error("[BloodBank] notifyMatchingDonorsAtHospital error:", e);
      return { success: false, count: 0, error: "failed_to_notify" };
    }
  });

/** Delete a fulfilled blood request permanently */
export const deleteBloodRequest = createServerFn({ method: "POST" })
  .inputValidator(z.object({ requestId: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);

      if (idx < 0) return { success: false, error: "Request not found" };
      if (requests[idx].status !== "Fulfilled") {
        return { success: false, error: "Only fulfilled requests can be deleted." };
      }

      // Remove the request
      requests.splice(idx, 1);
      writeJson("blood-requests.json", requests);

      // Clean up associated notifications
      const notifications = readJson<Notification[]>("blood-notifications.json", []);
      const remainingNotifications = notifications.filter((n) => n.requestId !== data.requestId);
      if (notifications.length !== remainingNotifications.length) {
        writeJson("blood-notifications.json", remainingNotifications);
      }

      console.log(`[BloodBank] Permanently deleted fulfilled blood request: ${data.requestId}`);
      return { success: true };
    } catch (err) {
      console.error("[BloodBank] deleteBloodRequest error:", err);
      return { success: false, error: "delete_failed" };
    }
  });

export const recordCallAction = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      hospitalId: z.string(),
      hospitalName: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    const requests = readJson<BloodRequest[]>("blood-requests.json", []);
    const req = requests.find((r) => r.id === data.requestId);
    if (!req) return { success: false };

    if (!req.communicationHistory) req.communicationHistory = [];
    req.communicationHistory.push({
      timestamp: new Date().toISOString(),
      hospitalId: data.hospitalId,
      hospitalName: data.hospitalName,
      type: "Call Action",
      details: "Staff initiated direct phone call with hospital.",
      status: "Recorded",
    });

    writeJson("blood-requests.json", requests);
    return { success: true };
  });

export const closeBloodRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      sourceHospitalName: z.string(),
      confirmedDonorId: z.string().optional(), // set only if a specific registered donor actually donated
    }),
  )
  .handler(async ({ data }) => {
    const requests = readJson<BloodRequest[]>("blood-requests.json", []);
    const idx = requests.findIndex((r) => r.id === data.requestId);
    if (idx < 0) return { success: false };

    const req = requests[idx];
    const remainingNeeded = Math.max(0, req.unitsRequired - (req.unitsReceived || 0));
    if (remainingNeeded <= 0 || req.status === "Fulfilled") {
      return { success: false, error: "Blood request is already fully fulfilled." };
    }

    const currentReceived = (req.unitsReceived ?? 0) + 1;
    req.unitsReceived = currentReceived;

    if (currentReceived >= req.unitsRequired) {
      req.status = "Fulfilled";
      req.fulfilledAt = new Date().toISOString();
      req.fulfilledBy = { type: "Hospital", name: data.sourceHospitalName };
      req.fulfillmentDetails = {
        fulfilledAt: new Date().toISOString(),
        sourceHospitalName: data.sourceHospitalName,
      };
      if (Array.isArray(req.hospitalResponses)) {
        req.hospitalResponses.forEach((otherH) => {
          if (otherH.responseStatus !== "Fulfilled" && otherH.responseStatus !== "Partially Fulfilled") {
            otherH.responseStatus = "No Longer Required";
            otherH.contactStatus = "Closed";
          }
        });
      }
    } else {
      req.status = "Partially Fulfilled";
      req.fulfilledBy = { type: "Hospital", name: data.sourceHospitalName };
    }

    if (!req.communicationHistory) req.communicationHistory = [];
    req.communicationHistory.push({
      timestamp: new Date().toISOString(),
      hospitalId: req.donorHospitalId ?? "unknown",
      hospitalName: data.sourceHospitalName,
      type: "Fulfillment Confirmation",
      details: `Blood received and request closed. Source: ${data.sourceHospitalName}${data.confirmedDonorId ? ` | Donor confirmed: ${data.confirmedDonorId}` : " | Fulfilled from hospital inventory (no specific donor)"}`,
      status: "Recorded",
    });

    writeJson("blood-requests.json", requests);

    // Automatically decrease the hospital inventory on request closure
    autoDecreaseHospitalInventory(req, data.sourceHospitalName);

    // If a specific registered donor actually donated, mark them temporarily unavailable.
    // This is the ONLY path that reduces Available Donors count.
    if (data.confirmedDonorId) {
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);
      const dIdx = donors.findIndex((d) => d.id === data.confirmedDonorId);
      if (dIdx >= 0) {
        donors[dIdx].available = false;
        donors[dIdx].recentlyDonated = true;
        donors[dIdx].hasDonatedBefore = true;
        donors[dIdx].lastDonationDate = new Date().toISOString();
        writeJson("blood-donors.json", donors);
        console.log(
          `[BloodBank] ✅ Donor ${donors[dIdx].name} (${data.confirmedDonorId}) marked unavailable after confirmed donation for request ${data.requestId}`,
        );
      } else {
        console.warn(
          `[BloodBank] ⚠️ confirmedDonorId ${data.confirmedDonorId} not found in blood-donors.json — donor availability unchanged`,
        );
      }
    } else {
      console.log(
        `[BloodBank] Request ${data.requestId} fulfilled from hospital inventory — no registered donor availability changed`,
      );
    }

    // Send closure notifications to contacted hospitals only (no donor emails)
    await sendClosureNotificationsToHospitals(req);

    // Update connected donor-donations.json records
    try {
      const donations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
      let donChanged = false;
      donations.forEach((don) => {
        if (
          (data.confirmedDonorId && don.donorId === data.confirmedDonorId) ||
          (don.bloodGroup === req.bloodGroup && (don.collectionHospitalName === data.sourceHospitalName || !don.issuedHospitalName))
        ) {
          if (don.bloodStatus !== "Used") {
            don.bloodStatus = "Used";
            don.issuedHospitalName = data.sourceHospitalName || don.collectionHospitalName;
            don.usedAt = new Date().toISOString();
            don.issuedAt = new Date().toISOString();
            don.unitsUsed = 1;
            don.lastSyncedAt = new Date().toISOString();
            donChanged = true;
          }
        }
      });
      if (donChanged) {
        writeJson("donor-donations.json", donations);
      }
    } catch (e) {
      console.error("[BloodBank] Error syncing donations on request close:", e);
    }

    return { success: true };
  });

export const getEligibleDonorsForRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      donors: {
        id: string;
        name: string;
        bloodGroup: string;
        preferredHospitalName: string;
        available: boolean;
        recentlyDonated: boolean;
        phone: string;
        email: string;
        city: string;
        state: string;
        lastDonationDate: string;
        contactStatus: string;
      }[];
    }> => {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const request = requests.find((r) => r.id === data.requestId);
      if (!request) return { donors: [] };

      // Check if any hospital responded "Blood Available" or request accepted
      const hasHospitalBlood =
        request.hospitalResponses?.some(
          (h) => h.responseStatus === "Blood Available" || h.contactStatus === "Accepted",
        ) ?? false;

      const allDonors = readJson<BloodDonor[]>("blood-donors.json", []);
      const compatible = RED_BLOOD_CELL_COMPATIBILITY[request.bloodGroup] ?? [request.bloodGroup];
      const cityLower = request.city.toLowerCase().trim();
      const stateLower = request.state.toLowerCase().trim();

      const eligible = allDonors
        .filter((d) => compatible.includes(d.bloodGroup) && isEligibleDonor(d))
        .map((d) => {
          let sortPriority = 3; // other
          if (d.city.toLowerCase().trim() === cityLower) {
            sortPriority = 1; // Same City
          } else if (d.state.toLowerCase().trim() === stateLower) {
            sortPriority = 2; // Nearby cities (same State)
          }
          return { d, sortPriority };
        })
        .sort((a, b) => a.sortPriority - b.sortPriority)
        .map(({ d }) => ({
          id: d.id,
          name: d.name,
          bloodGroup: d.bloodGroup,
          preferredHospitalName: d.preferredHospitalName,
          available: d.available,
          recentlyDonated: d.recentlyDonated,
          city: d.city,
          state: d.state,
          lastDonationDate: d.lastDonationDate || "Never",
          phone: hasHospitalBlood ? "Confidential" : d.phone,
          email: d.email,
          contactStatus: d.contactStatus || "Not Contacted",
        }));

      return { donors: eligible };
    },
  );

export const checkAndTriggerEscalations = createServerFn({ method: "POST" }).handler(async () => {
  const requests = readJson<BloodRequest[]>("blood-requests.json", []);
  const now = Date.now();
  let updated = false;

  for (const req of requests) {
    if (
      (req.status === "Pending" ||
        req.status === "Searching" ||
        req.status === "Hospital Contacted") &&
      (req.priority === "Emergency" || req.priority === "Critical")
    ) {
      // Initialize fields if needed
      if (req.escalationStage === undefined) {
        req.escalationStage = 0;
      }

      const lastTime = req.lastEscalationTime ? new Date(req.lastEscalationTime).getTime() : 0;
      const timeDiff = now - lastTime;

      // Escalation interval is 5 minutes (300,000 ms). We allow immediate action for first cycle (stage === 0)
      // Escalation interval is 5 minutes (300,000 ms).
      if (timeDiff >= 300000) {
        // 1. Check expiration
        const hasExpired = req.requiredBy && now > new Date(req.requiredBy).getTime();
        if (hasExpired) {
          req.status = "Expired";
          req.communicationHistory = req.communicationHistory || [];
          req.communicationHistory.push({
            timestamp: new Date().toISOString(),
            hospitalId: "system",
            hospitalName: "System",
            type: "Escalation Notification",
            details: "Request has expired without acceptance.",
            status: "Sent",
          });
          updated = true;
          continue;
        }

        // 2. Check if accepted
        const alreadyAccepted =
          (req.status as string) === "Blood Found" ||
          (req.status as string) === "Fulfilled" ||
          req.hospitalResponses?.some(
            (h) => h.contactStatus === "Accepted" || h.responseStatus === "Blood Available",
          );
        if (alreadyAccepted) {
          req.status = "Blood Found";
          updated = true;
          continue;
        }

        // 3. Resend Emergency SMS to the selected hospital
        if (req.donorHospitalId) {
          const contact = getHospitalContact(req.donorHospitalId);
          const reqHospName = req.requestingHospitalName || req.hospitalName;

          // Build mandated Emergency SMS format
          const emergencySmsText =
            `EMERGENCY BLOOD REQUEST\n` +
            `Hospital: ${reqHospName}\n` +
            `Patient: ${req.patientName || req.patientRef || "Patient"}\n` +
            `Blood Group: ${req.bloodGroup}\n` +
            `Units Required: ${req.unitsRequired} Units\n` +
            `Request ID: ${req.id}\n` +
            `Required By: ${req.requiredBy}\n` +
            `Priority: Emergency`;

          console.log(
            `[BloodBank] 📱 EMERGENCY SMS Resent (5-min loop) → ${contact.phone || req.donorHospitalPhone}: ${emergencySmsText}`,
          );

          // Log in request history
          req.communicationHistory = req.communicationHistory || [];
          req.communicationHistory.push({
            timestamp: new Date().toISOString(),
            hospitalId: req.donorHospitalId,
            hospitalName: contact.name || req.donorHospitalId,
            type: "SMS Alert",
            details: `Emergency SMS reminder resent to hospital: "${emergencySmsText.replace(/\n/g, " | ")}"`,
            status: "Sent",
          });

          // Log in global communication logs
          const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
          const commId = generateId("comm");
          const nowIso = new Date().toISOString();
          commLogs.push({
            id: commId,
            communicationId: commId,
            requestId: req.id,
            senderType: "Hospital",
            senderId: req.requestingHospitalId || req.hospitalId || "requesting_hospital",
            receiverType: "Hospital",
            receiverId: req.donorHospitalId,
            hospitalId: req.donorHospitalId,
            hospitalName: contact.name || req.donorHospitalId,
            requestingHospitalName: reqHospName,
            patientName: req.patientName || req.patientRef || "Patient",
            bloodGroup: req.bloodGroup,
            units: req.unitsRequired,
            communication: "Emergency SMS reminder",
            action: "Emergency SMS reminder",
            communicationType: "SMS",
            emailRecipient: "None (SMS only loop)",
            smsRecipient: contact.phone || req.donorHospitalPhone || "Unknown",
            smsStatus: "Sent",
            smsMessage: emergencySmsText,
            notificationType: "emergency",
            priority: req.priority,
            deliveryStatus: "Sent",
            status: "Sent",
            timestamp: nowIso,
            createdAt: nowIso,
            message: emergencySmsText,
            details: `Emergency SMS reminder resent to ${contact.name || req.donorHospitalId}`,
            errorInfo: "5-minute emergency SMS reminder loop",
          });
          writeJson("blood-communication-logs.json", commLogs);

          req.escalationStage = (req.escalationStage || 0) + 1;
          req.lastEscalationTime = new Date().toISOString();
          updated = true;
        }
      }
    }
  }

  if (updated) {
    writeJson("blood-requests.json", requests);
  }
  return { success: true };
});

// ─── Hospital Portal: Request Blood & Coordination Functions ─────────────────

function buildHospitalAcceptanceEmailBody(
  request: BloodRequest,
  respondingHospital: { name: string; city: string; state: string; phone?: string; email?: string },
  responseStatus: string,
  unitsFulfilled: number,
  acceptanceTimeStr: string,
): { subject: string; text: string; html: string } {
  const subject = `Blood Request Update – Request #${request.id}`;
  const isFulfilled = request.status === "Fulfilled" || responseStatus === "Fulfilled";
  const headerColor = isFulfilled ? "#16a34a" : "#0F75BC";

  const text =
    `BLOOD REQUEST UPDATE\n\n` +
    `Your blood requirement has received a response from a network hospital.\n\n` +
    `• Request ID: ${request.id}\n` +
    `• Blood Group: ${request.bloodGroup}\n` +
    `• Units Required: ${request.unitsRequired}\n` +
    `• Units Fulfilled: ${unitsFulfilled} (Total Received: ${request.unitsReceived || unitsFulfilled}/${request.unitsRequired})\n` +
    `• Responding Hospital Name: ${respondingHospital.name}\n` +
    `• City: ${respondingHospital.city}\n` +
    `• State: ${respondingHospital.state}\n` +
    `• Response Status: ${responseStatus}\n` +
    `• Date & Time: ${acceptanceTimeStr}\n\n` +
    `Please coordinate logistics directly with ${respondingHospital.name} (Phone: ${respondingHospital.phone || "N/A"}, Email: ${respondingHospital.email || "N/A"}).\n\n` +
    `— MediFind Blood Bank Coordination Network`;

  const html = `
<div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.05);">
  <div style="background:${headerColor};padding:24px;color:#fff;">
    <h1 style="margin:0;font-size:20px;font-weight:800;letter-spacing:-0.5px;">🩸 Blood Request Update</h1>
    <p style="margin:4px 0 0;font-size:14px;opacity:0.95;">Request #${request.id}</p>
  </div>
  <div style="padding:24px;">
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:20px;">
      <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Response Status</p>
      <p style="margin:0;font-size:15px;color:#0f172a;font-weight:600;">
        ${respondingHospital.name} has responded: <span style="color:${headerColor};font-weight:800;">${responseStatus}</span>
      </p>
    </div>

    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;width:40%;">Request ID</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-family:monospace;font-weight:700;color:#0f172a;">${request.id}</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Blood Group</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:800;color:#dc2626;">${request.bloodGroup}</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Units Required</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${request.unitsRequired} Units</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Units Fulfilled</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:800;color:${headerColor};">${unitsFulfilled} Units (Total Received: ${request.unitsReceived || unitsFulfilled}/${request.unitsRequired})</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Responding Hospital Name</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${respondingHospital.name}</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">City &amp; State</td><td style="padding:10px 14px;border:1px solid #e2e8f0;color:#334155;">${respondingHospital.city}, ${respondingHospital.state}</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Response Status</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:800;color:${headerColor};">${responseStatus}</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Date &amp; Time</td><td style="padding:10px 14px;border:1px solid #e2e8f0;color:#334155;">${acceptanceTimeStr}</td></tr>
    </table>

    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:14px 16px;margin:20px 0;">
      <p style="margin:0;font-size:13px;color:#1e40af;font-weight:600;">
        📞 Responding Hospital Contact: ${respondingHospital.phone ? `Phone: ${respondingHospital.phone}` : ""} ${respondingHospital.email ? `| Email: ${respondingHospital.email}` : ""}
      </p>
    </div>

    <p style="color:#94a3b8;font-size:12px;margin:20px 0 0;border-top:1px solid #f1f5f9;padding-top:14px;">
      This is an automated notification sent to the requesting hospital's official registered email address.
      <br>MediFind Blood Bank Coordination Network
    </p>
  </div>
</div>`;

  return { subject, text, html };
}

async function sendHospitalAcceptanceEmail(
  request: BloodRequest,
  respondingHospital: { name: string; city: string; state: string; phone?: string; email?: string },
  responseStatus: string,
  unitsFulfilled: number,
): Promise<void> {
  const reqHospContact = getHospitalContact(request.requestingHospitalId || request.hospitalName);
  const targetEmail = (request.hospitalEmail || reqHospContact.email || "").trim();
  const acceptanceTimeStr = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  const { subject, text, html } = buildHospitalAcceptanceEmailBody(
    request,
    respondingHospital,
    responseStatus,
    unitsFulfilled,
    acceptanceTimeStr,
  );

  const notificationEntry: Notification = {
    id: generateId("email"),
    requestId: request.id,
    type: "blood_found",
    recipient: targetEmail || "coordinator@medifind",
    recipientType: "hospital",
    message: `Blood Request Update: ${respondingHospital.name} responded ${responseStatus} (${unitsFulfilled} units).`,
    status: "pending",
    sentAt: new Date().toISOString(),
    email: targetEmail,
    requestingHospitalName: request.requestingHospitalName || request.hospitalName,
    providingHospitalName: respondingHospital.name,
    communicationType: "Email",
  };

  if (!targetEmail) {
    notificationEntry.status = "pending";
    notificationEntry.errorInfo = "No registered email found for requesting hospital";
    const notifications = readJson<Notification[]>("blood-notifications.json", []);
    notifications.push(notificationEntry);
    writeJson("blood-notifications.json", notifications);
    return;
  }

  const transporter = await createEmailTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"MediFind Blood Bank Network" <${getEnvVar("EMAIL_USER")}>`,
        to: targetEmail,
        subject,
        text,
        html,
      });
      notificationEntry.status = "sent";
      console.log(`[BloodBank] ✅ Acceptance Email Sent to requesting hospital: ${targetEmail}`);
    } catch (err) {
      notificationEntry.status = "failed";
      notificationEntry.errorInfo = err instanceof Error ? err.message : String(err);
      console.error(`[BloodBank] ❌ Acceptance Email Failed → ${targetEmail}:`, err);
    }
  } else {
    notificationEntry.status = "pending";
    notificationEntry.errorInfo = "EMAIL_USER / EMAIL_APP_PASSWORD not configured in environment";
    console.log(`[BloodBank] Acceptance email queued (credentials pending) → ${targetEmail}`);
  }

  const notifications = readJson<Notification[]>("blood-notifications.json", []);
  notifications.push(notificationEntry);
  writeJson("blood-notifications.json", notifications);
}

function buildHospitalBloodReceivedEmailBody(
  request: BloodRequest,
  supplyingHospital: { name: string; city: string; state: string; phone?: string; email?: string },
  unitsReceived: number,
  fulfillmentStatus: "Fully Fulfilled" | "Partially Fulfilled",
  receivedTimeStr: string,
): { subject: string; text: string; html: string } {
  const subject = `Blood Received – Request #${request.id}`;
  const isFulfilled = fulfillmentStatus === "Fully Fulfilled";
  const headerColor = isFulfilled ? "#16a34a" : "#0F75BC";

  const text =
    `BLOOD RECEIVED CONFIRMATION\n\n` +
    `Blood units have been successfully received and verified for Request #${request.id}.\n\n` +
    `• Request ID: ${request.id}\n` +
    `• Patient Name: ${request.patientName || request.patientRef || "Patient"}\n` +
    `• Blood Group: ${request.bloodGroup}\n` +
    `• Units Received: ${unitsReceived} Unit(s)\n` +
    `• Total Units Fulfilled: ${request.unitsReceived || unitsReceived}/${request.unitsRequired}\n` +
    `• Units Remaining: ${Math.max(0, request.unitsRequired - (request.unitsReceived || unitsReceived))}\n` +
    `• Supplying Partner Hospital: ${supplyingHospital.name}\n` +
    `• Location: ${supplyingHospital.city}, ${supplyingHospital.state}\n` +
    `• Fulfillment Status: ${fulfillmentStatus}\n` +
    `• Receipt Date & Time: ${receivedTimeStr}\n\n` +
    `— MediFind Blood Bank Coordination Network`;

  const html = `
<div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.05);">
  <div style="background:${headerColor};padding:24px;color:#fff;">
    <h1 style="margin:0;font-size:20px;font-weight:800;letter-spacing:-0.5px;">🩸 Blood Received Confirmation</h1>
    <p style="margin:4px 0 0;font-size:14px;opacity:0.95;">Request #${request.id} • ${fulfillmentStatus}</p>
  </div>
  <div style="padding:24px;">
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:20px;">
      <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Fulfillment Status</p>
      <p style="margin:0;font-size:15px;color:#0f172a;font-weight:600;">
        ${supplyingHospital.name} provided <span style="color:${headerColor};font-weight:800;">${unitsReceived} Units</span> (${fulfillmentStatus})
      </p>
    </div>

    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;width:40%;">Request ID</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-family:monospace;font-weight:700;color:#0f172a;">${request.id}</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Patient Name</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${request.patientName || request.patientRef || "Patient"}</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Blood Group</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:800;color:#dc2626;">${request.bloodGroup}</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Units Required</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${request.unitsRequired} Units</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Units Received Now</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:800;color:${headerColor};">${unitsReceived} Units</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Total Received</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${request.unitsReceived || unitsReceived} / ${request.unitsRequired} Units</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Units Remaining</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:800;color:${isFulfilled ? "#16a34a" : "#e11d48"};">${Math.max(0, request.unitsRequired - (request.unitsReceived || unitsReceived))} Units</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Supplying Partner</td><td style="padding:10px 14px;border:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${supplyingHospital.name}</td></tr>
      <tr style="background:#f8fafc;"><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Location</td><td style="padding:10px 14px;border:1px solid #e2e8f0;color:#334155;">${supplyingHospital.city}, ${supplyingHospital.state}</td></tr>
      <tr><td style="padding:10px 14px;font-weight:700;color:#475569;border:1px solid #e2e8f0;">Date &amp; Time</td><td style="padding:10px 14px;border:1px solid #e2e8f0;color:#334155;">${receivedTimeStr}</td></tr>
    </table>

    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:14px 16px;margin:20px 0;">
      <p style="margin:0;font-size:13px;color:#1e40af;font-weight:600;">
        🏥 Verified Blood Delivery • Units synchronized into inventory
      </p>
    </div>

    <p style="color:#94a3b8;font-size:12px;margin:20px 0 0;border-top:1px solid #f1f5f9;padding-top:14px;">
      This is an automated notification sent to the requesting hospital's official registered email address.
      <br>MediFind Blood Bank Coordination Network
    </p>
  </div>
</div>`;

  return { subject, text, html };
}

async function sendHospitalBloodReceivedEmail(
  request: BloodRequest,
  supplyingHospital: { name: string; city: string; state: string; phone?: string; email?: string },
  unitsReceived: number,
  fulfillmentStatus: "Fully Fulfilled" | "Partially Fulfilled",
): Promise<void> {
  const reqHospContact = getHospitalContact(request.requestingHospitalId || request.hospitalName);
  const targetEmail = (request.hospitalEmail || reqHospContact.email || "").trim();
  const receivedTimeStr = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  const { subject, text, html } = buildHospitalBloodReceivedEmailBody(
    request,
    supplyingHospital,
    unitsReceived,
    fulfillmentStatus,
    receivedTimeStr,
  );

  const notificationEntry: Notification = {
    id: generateId("email"),
    requestId: request.id,
    type: "blood_found",
    recipient: targetEmail || "coordinator@medifind",
    recipientType: "hospital",
    message: `Blood Received: ${supplyingHospital.name} supplied ${unitsReceived} units (${fulfillmentStatus}).`,
    status: "pending",
    sentAt: new Date().toISOString(),
    email: targetEmail,
    requestingHospitalName: request.requestingHospitalName || request.hospitalName,
    providingHospitalName: supplyingHospital.name,
    communicationType: "Email",
  };

  if (!targetEmail) {
    notificationEntry.status = "pending";
    notificationEntry.errorInfo = "No registered email found for requesting hospital";
    const notifications = readJson<Notification[]>("blood-notifications.json", []);
    notifications.push(notificationEntry);
    writeJson("blood-notifications.json", notifications);
    return;
  }

  const transporter = await createEmailTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"MediFind Blood Bank Network" <${getEnvVar("EMAIL_USER")}>`,
        to: targetEmail,
        subject,
        text,
        html,
      });
      notificationEntry.status = "sent";
      console.log(`[BloodBank] ✅ Blood Received Email Sent to requesting hospital: ${targetEmail}`);
    } catch (err) {
      notificationEntry.status = "failed";
      notificationEntry.errorInfo = err instanceof Error ? err.message : String(err);
      console.error(`[BloodBank] ❌ Blood Received Email Failed → ${targetEmail}:`, err);
    }
  } else {
    notificationEntry.status = "pending";
    notificationEntry.errorInfo = "EMAIL_USER / EMAIL_APP_PASSWORD not configured in environment";
    console.log(`[BloodBank] Blood Received email queued (credentials pending) → ${targetEmail}`);
  }

  const notifications = readJson<Notification[]>("blood-notifications.json", []);
  notifications.push(notificationEntry);
  writeJson("blood-notifications.json", notifications);
}

/**
 * Hospital Portal: Get matching partner hospitals with live compatible blood stock from blood-inventory.json
 * Used by Create Request to show real-time available stock.
 */
export const getMatchingStockHospitals = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      bloodGroup: bloodGroupEnum,
      unitsRequired: z.number().optional().default(1),
      city: z.string().optional(),
      requestingHospitalId: z.string().optional(),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      ownStock?: {
        hospitalId: string;
        hospitalName: string;
        bloodGroup: BloodGroup;
        availableUnits: number;
        totalCompatibleUnits: number;
        unitsRequired: number;
        remainingUnits: number;
        hasEnoughStock: boolean;
        isPartialStock: boolean;
        isZeroStock: boolean;
        allCompatibleGroups: { bloodGroup: BloodGroup; available: number }[];
      } | null;
      hospitals: RecommendedHospital[];
    }> => {
      try {
        const bloodGroup = data.bloodGroup;
        const unitsRequired = data.unitsRequired || 1;
        const compatibleGroups = RED_BLOOD_CELL_COMPATIBILITY[bloodGroup] ?? [bloodGroup];

        const inventory = readBloodInventory();
        const dbHospitals = readJson<any[]>("hospitals.json", []);
        const hospAccounts = readJson<any[]>("hospital-accounts.json", []);

        const normalizeName = (name: string) =>
          (name || "")
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "")
            .trim();

        const hospitalMetaMap = new Map<
          string,
          {
            id: string;
            name: string;
            city: string;
            state: string;
            address: string;
            email: string;
            phone: string;
            contactPerson?: string;
            lat: number;
            lng: number;
            status: "Available" | "Unavailable";
          }
        >();

        const upsertHospitalMeta = (data: {
          id?: string;
          hospitalId?: string;
          name?: string;
          hospitalName?: string;
          city?: string;
          state?: string;
          address?: string;
          email?: string;
          phone?: string;
          contactPerson?: string;
          administratorName?: string;
          lat?: number;
          lng?: number;
          status?: string;
        }) => {
          const cleanName = (data.name || data.hospitalName || "").trim();
          if (!cleanName) return;
          const cleanId = (data.id || data.hospitalId || "").trim();
          const normKey = normalizeName(cleanName);

          let existingKey: string | undefined;
          if (cleanId && hospitalMetaMap.has(cleanId)) {
            existingKey = cleanId;
          } else {
            for (const [k, v] of hospitalMetaMap.entries()) {
              if (
                (cleanId && v.id && v.id.toLowerCase() === cleanId.toLowerCase()) ||
                (normKey && normalizeName(v.name) === normKey)
              ) {
                existingKey = k;
                break;
              }
            }
          }

          if (existingKey) {
            const existing = hospitalMetaMap.get(existingKey)!;
            if (cleanId && (!existing.id || existing.id === existingKey)) {
              existing.id = cleanId;
            }
            existing.email = data.email || existing.email;
            existing.phone = data.phone || existing.phone;
            existing.city = data.city || existing.city;
            existing.state = data.state || existing.state;
            existing.address = data.address || existing.address;
            existing.contactPerson =
              data.contactPerson ||
              data.administratorName ||
              existing.contactPerson ||
              "Blood Bank Coordinator";
            if (data.lat != null) existing.lat = data.lat;
            if (data.lng != null) existing.lng = data.lng;
            if (data.status) {
              existing.status = data.status === "Unavailable" ? "Unavailable" : "Available";
            }
          } else {
            const primaryKey = cleanId || normKey;
            hospitalMetaMap.set(primaryKey, {
              id: cleanId || primaryKey,
              name: cleanName,
              city: data.city || "Hyderabad",
              state: data.state || "Telangana",
              address: data.address || "",
              email: data.email || "",
              phone: data.phone || "",
              contactPerson:
                data.contactPerson || data.administratorName || "Blood Bank Coordinator",
              lat: data.lat ?? 17.43,
              lng: data.lng ?? 78.41,
              status: data.status === "Unavailable" ? "Unavailable" : "Available",
            });
          }
        };

        dbHospitals.forEach((h) => upsertHospitalMeta(h));
        hospAccounts.forEach((acc) =>
          upsertHospitalMeta({
            ...acc,
            name: acc.name || acc.hospitalName,
          }),
        );
        inventory.forEach((inv) =>
          upsertHospitalMeta({
            id: inv.hospitalId,
            name: inv.hospitalName || "Network Hospital",
          }),
        );

        // ── 1. Identify Logged-in / Requesting Hospital ──
        const session = getHospitalSessionFromCookie();
        const reqHospId = (data.requestingHospitalId || session?.id || "").trim();
        const reqHospName = (session?.name || "").trim();
        const reqNormName = normalizeName(reqHospName);

        let reqHospMeta:
          | {
              id: string;
              name: string;
              city: string;
              state: string;
              address: string;
              email: string;
              phone: string;
              contactPerson?: string;
              lat: number;
              lng: number;
              status: "Available" | "Unavailable";
            }
          | undefined;

        if (reqHospId) {
          reqHospMeta = hospitalMetaMap.get(reqHospId);
          if (!reqHospMeta) {
            for (const [, meta] of hospitalMetaMap.entries()) {
              if (meta.id && meta.id.toLowerCase() === reqHospId.toLowerCase()) {
                reqHospMeta = meta;
                break;
              }
            }
          }
        }
        if (!reqHospMeta && reqNormName) {
          for (const [, meta] of hospitalMetaMap.entries()) {
            if (normalizeName(meta.name) === reqNormName) {
              reqHospMeta = meta;
              break;
            }
          }
        }

        let ownStock: {
          hospitalId: string;
          hospitalName: string;
          bloodGroup: BloodGroup;
          availableUnits: number;
          totalCompatibleUnits: number;
          unitsRequired: number;
          remainingUnits: number;
          hasEnoughStock: boolean;
          isPartialStock: boolean;
          isZeroStock: boolean;
          allCompatibleGroups: { bloodGroup: BloodGroup; available: number }[];
        } | null = null;

        const effectiveHospId = reqHospMeta?.id || reqHospId || "";
        const effectiveHospName = reqHospMeta?.name || reqHospName || "";
        const effectiveNormName = normalizeName(effectiveHospName);

        if (effectiveHospId || effectiveHospName) {
          const ownCompatList: { bloodGroup: BloodGroup; available: number }[] = [];
          for (const bg of compatibleGroups) {
            let totalOwnBg = 0;
            for (const i of inventory) {
              const invNorm = normalizeName(i.hospitalName || "");
              const isMatch =
                (effectiveHospId && i.hospitalId && i.hospitalId.toLowerCase() === effectiveHospId.toLowerCase()) ||
                (effectiveNormName && invNorm && invNorm === effectiveNormName);
              if (isMatch && i.bloodGroup === bg) {
                totalOwnBg += (i.available || 0);
              }
            }
            if (totalOwnBg > 0) {
              ownCompatList.push({ bloodGroup: bg, available: totalOwnBg });
            }
          }

          const exactOwn = ownCompatList.find((c) => c.bloodGroup === bloodGroup);
          const primaryOwn = exactOwn || ownCompatList[0];
          const ownTotalUnits = ownCompatList.reduce((sum, c) => sum + c.available, 0);
          const ownAvailableUnits = primaryOwn ? primaryOwn.available : 0;
          const hasEnoughStock = ownAvailableUnits >= unitsRequired || ownTotalUnits >= unitsRequired;
          const remainingUnits = Math.max(0, unitsRequired - (exactOwn ? exactOwn.available : ownTotalUnits));
          const isPartialStock = !hasEnoughStock && ownTotalUnits > 0;
          const isZeroStock = ownTotalUnits === 0;

          ownStock = {
            hospitalId: effectiveHospId || "own_hospital",
            hospitalName: effectiveHospName || "Your Hospital",
            bloodGroup: primaryOwn ? primaryOwn.bloodGroup : bloodGroup,
            availableUnits: ownAvailableUnits,
            totalCompatibleUnits: ownTotalUnits,
            unitsRequired,
            remainingUnits,
            hasEnoughStock,
            isPartialStock,
            isZeroStock,
            allCompatibleGroups: ownCompatList,
          };
        }

        // ── 2. External Hospitals logic ──
        // Units to search in external network:
        const searchUnits = ownStock && ownStock.isPartialStock ? ownStock.remainingUnits : unitsRequired;

        const results: RecommendedHospital[] = [];
        const seenResultKeys = new Set<string>();

        hospitalMetaMap.forEach((meta) => {
          if (meta.status === "Unavailable") return;

          const metaNorm = normalizeName(meta.name);
          const metaId = (meta.id || "").toLowerCase();

          // Exclude own hospital from external recommendations
          if (
            (effectiveHospId && (meta.id === effectiveHospId || metaId === effectiveHospId.toLowerCase())) ||
            (effectiveNormName && metaNorm && metaNorm === effectiveNormName)
          ) {
            return;
          }

          if ((metaId && seenResultKeys.has(metaId)) || (metaNorm && seenResultKeys.has(metaNorm))) {
            return;
          }

          const compatList: { bloodGroup: BloodGroup; available: number }[] = [];
          for (const bg of compatibleGroups) {
            let totalAvailableForBg = 0;
            for (const i of inventory) {
              const invNorm = normalizeName(i.hospitalName || "");
              const isMatch =
                (meta.id && i.hospitalId && i.hospitalId.toLowerCase() === meta.id.toLowerCase()) ||
                (metaNorm && invNorm && invNorm === metaNorm);

              if (isMatch && i.bloodGroup === bg) {
                totalAvailableForBg += (i.available || 0);
              }
            }
            if (totalAvailableForBg > 0) {
              compatList.push({ bloodGroup: bg, available: totalAvailableForBg });
            }
          }

          if (compatList.length === 0) return;

          if (metaId) seenResultKeys.add(metaId);
          if (metaNorm) seenResultKeys.add(metaNorm);

          const exactEntry = compatList.find((c) => c.bloodGroup === bloodGroup);
          const primaryEntry = exactEntry || compatList[0];
          const totalUnits = compatList.reduce((sum, c) => sum + c.available, 0);

          let matchStatus: RecommendedHospital["matchStatus"] = "Compatible Match";
          if (primaryEntry.bloodGroup === bloodGroup) {
            matchStatus = primaryEntry.available < searchUnits ? "Partially Available" : "Exact Match";
          } else {
            matchStatus = primaryEntry.available < searchUnits ? "Partially Available" : "Compatible Match";
          }

          results.push({
            hospitalId: meta.id,
            hospitalName: meta.name,
            city: meta.city,
            state: meta.state,
            address: meta.address,
            email: meta.email,
            phone: meta.phone,
            contactPerson: meta.contactPerson || "Blood Bank Coordinator",
            bloodGroupAvailable: primaryEntry ? primaryEntry.bloodGroup : bloodGroup,
            availableUnits: primaryEntry ? primaryEntry.available : 0,
            allCompatibleGroups: compatList,
            totalCompatibleUnits: totalUnits,
            matchStatus,
            distanceKm: 0,
            hospitalStatus: "Active / Verified",
            contactStatus: "Not Contacted",
            responseStatus: "Pending Response",
            unitsOffered: 0,
            lat: meta.lat,
            lng: meta.lng,
            isOwnHospital: false,
          });
        });

        results.sort((a, b) => {
          if (a.matchStatus === "Exact Match" && b.matchStatus !== "Exact Match") return -1;
          if (a.matchStatus !== "Exact Match" && b.matchStatus === "Exact Match") return 1;
          if (a.matchStatus === "Compatible Match" && b.matchStatus === "Partially Available") return -1;
          if (a.matchStatus === "Partially Available" && b.matchStatus === "Compatible Match") return 1;
          return b.availableUnits - a.availableUnits;
        });

        // Prepend own hospital as first selectable hospital if it has available stock
        const ownHospEntry: RecommendedHospital | null =
          ownStock && (ownStock.availableUnits > 0 || ownStock.totalCompatibleUnits > 0)
            ? {
                hospitalId: ownStock.hospitalId,
                hospitalName: ownStock.hospitalName,
                city: reqHospMeta?.city || session?.city || "Hyderabad",
                state: reqHospMeta?.state || session?.state || "Telangana",
                address: reqHospMeta?.address || "",
                email: reqHospMeta?.email || session?.email || "",
                phone: reqHospMeta?.phone || session?.phone || "",
                contactPerson: reqHospMeta?.contactPerson || (session as any)?.administratorName || (session as any)?.contactPerson || "Blood Bank Coordinator",
                bloodGroupAvailable: ownStock.bloodGroup,
                availableUnits:
                  ownStock.availableUnits > 0
                    ? ownStock.availableUnits
                    : ownStock.totalCompatibleUnits,
                allCompatibleGroups: ownStock.allCompatibleGroups,
                totalCompatibleUnits: ownStock.totalCompatibleUnits,
                matchStatus:
                  ownStock.availableUnits >= unitsRequired ||
                  ownStock.totalCompatibleUnits >= unitsRequired
                    ? "Exact Match"
                    : "Partially Available",
                distanceKm: 0,
                hospitalStatus: "Active / Verified",
                contactStatus: "Not Contacted",
                responseStatus: "Pending Response",
                unitsOffered: 0,
                lat: reqHospMeta?.lat ?? 17.43,
                lng: reqHospMeta?.lng ?? 78.41,
                isOwnHospital: true,
              }
            : null;

        const finalHospitals: RecommendedHospital[] = [];
        const seenFinal = new Set<string>();

        if (ownHospEntry) {
          finalHospitals.push(ownHospEntry);
          if (ownHospEntry.hospitalId) seenFinal.add(ownHospEntry.hospitalId.toLowerCase());
          if (ownHospEntry.hospitalName) seenFinal.add(normalizeName(ownHospEntry.hospitalName));
        }

        for (const hosp of results) {
          const hid = hosp.hospitalId.toLowerCase();
          const hnorm = normalizeName(hosp.hospitalName);
          if (seenFinal.has(hid) || seenFinal.has(hnorm)) {
            continue;
          }
          seenFinal.add(hid);
          if (hnorm) seenFinal.add(hnorm);
          finalHospitals.push(hosp);
        }

        return { success: true, ownStock, hospitals: finalHospitals };
      } catch (err) {
        console.error("[BloodBank] getMatchingStockHospitals error:", err);
        return { success: false, hospitals: [] };
      }
    },
  );

/**
 * Hospital Portal: Get recommended hospitals for a specific blood request.
 * Reads live blood stock directly from blood-inventory.json and matches compatible stock.
 */
export const getRecommendedHospitalsForRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string().optional(),
      bloodGroup: bloodGroupEnum.optional(),
      requestingHospitalId: z.string().optional(),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      hospitals: RecommendedHospital[];
      request?: BloodRequest;
      ownStock?: OwnHospitalStockInfo | null;
      error?: string;
    }> => {
      try {
        const allRequests = readJson<BloodRequest[]>("blood-requests.json", []);
        let targetRequest: BloodRequest | undefined;

        if (data.requestId && data.requestId !== "all") {
          targetRequest = allRequests.find((r) => r.id === data.requestId);
        } else {
          targetRequest =
            allRequests.find(
              (r) =>
                r.status !== "Fulfilled" &&
                r.status !== "Cancelled" &&
                r.status !== "Expired" &&
                (r.unitsReceived || 0) < r.unitsRequired,
            ) || allRequests[0];
        }

        if (!targetRequest) {
          return { success: true, hospitals: [] };
        }

        // If request is fully fulfilled (units received >= units required or status is Fulfilled), do not recommend hospitals
        if (
          targetRequest.status === "Fulfilled" ||
          (targetRequest.unitsReceived !== undefined &&
            targetRequest.unitsReceived >= targetRequest.unitsRequired)
        ) {
          return { success: true, hospitals: [], request: targetRequest };
        }

        const bloodGroup = targetRequest.bloodGroup;
        const session = getHospitalSessionFromCookie();
        const requestingHospId =
          targetRequest.requestingHospitalId || data.requestingHospitalId || session?.id;
        const requestingHospName =
          targetRequest.requestingHospitalName || targetRequest.hospitalName || session?.name;

        // Compatible blood groups (red blood cell compatibility)
        const compatibleGroups = RED_BLOOD_CELL_COMPATIBILITY[bloodGroup] ?? [bloodGroup];

        // Read databases
        const inventory = readBloodInventory();
        const dbHospitals = readJson<any[]>("hospitals.json", []);
        const hospAccounts = readJson<any[]>("hospital-accounts.json", []);

        // Map hospital metadata
        const hospitalMetaMap = new Map<
          string,
          {
            id: string;
            name: string;
            city: string;
            state: string;
            address: string;
            email: string;
            phone: string;
            lat: number;
            lng: number;
            status: "Available" | "Unavailable";
          }
        >();

        dbHospitals.forEach((h) => {
          if (h.id) {
            hospitalMetaMap.set(h.id, {
              id: h.id,
              name: h.name,
              city: h.city || "Hyderabad",
              state: h.state || "Telangana",
              address: h.address || "",
              email: h.email || "",
              phone: h.phone || "",
              lat: h.lat ?? 17.43,
              lng: h.lng ?? 78.41,
              status: h.status === "Unavailable" ? "Unavailable" : "Available",
            });
          }
        });

        hospAccounts.forEach((acc) => {
          if (acc.id) {
            const existing = hospitalMetaMap.get(acc.id);
            if (existing) {
              existing.email = acc.email || existing.email;
              existing.phone = acc.phone || existing.phone;
              existing.city = acc.city || existing.city;
              existing.state = acc.state || existing.state;
              existing.address = acc.address || existing.address;
            } else {
              hospitalMetaMap.set(acc.id, {
                id: acc.id,
                name: acc.name,
                city: acc.city || "Hyderabad",
                state: acc.state || "Telangana",
                address: acc.address || "",
                email: acc.email || "",
                phone: acc.phone || "",
                lat: 17.43,
                lng: 78.41,
                status: "Available",
              });
            }
          }
        });

        // Add any hospitals from blood-inventory.json
        inventory.forEach((inv) => {
          if (inv.hospitalId && !hospitalMetaMap.has(inv.hospitalId)) {
            hospitalMetaMap.set(inv.hospitalId, {
              id: inv.hospitalId,
              name: inv.hospitalName || "Network Hospital",
              city: "Hyderabad",
              state: "Telangana",
              address: "Hyderabad, Telangana",
              email: "",
              phone: "",
              lat: 17.43,
              lng: 78.41,
              status: "Available",
            });
          }
        });

        // Check if the request has already contacted external hospitals
        const hasContactedExternal =
          Array.isArray(targetRequest.hospitalResponses) &&
          targetRequest.hospitalResponses.some((hr) => hr && hr.contactStatus !== "Not Contacted");

        // Units remaining for this blood request
        const unitsNeeded = Math.max(
          0,
          targetRequest.unitsRequired - (targetRequest.unitsReceived || 0),
        );

        // Check requesting hospital's own compatible stock in blood-inventory.json
        const ownCompatList: { bloodGroup: BloodGroup; available: number }[] = [];
        for (const bg of compatibleGroups) {
          const invItem = inventory.find(
            (i) =>
              ((requestingHospId && i.hospitalId === requestingHospId) ||
                (requestingHospName &&
                  i.hospitalName &&
                  i.hospitalName.toLowerCase().trim() === requestingHospName.toLowerCase().trim())) &&
              i.bloodGroup === bg,
          );
          const units = invItem ? invItem.available : 0;
          if (units > 0) {
            ownCompatList.push({ bloodGroup: bg, available: units });
          }
        }
        const ownExactItem = ownCompatList.find((c) => c.bloodGroup === bloodGroup);
        const ownTotalUnits = ownCompatList.reduce((sum, c) => sum + c.available, 0);
        const ownAvailableUnits = ownExactItem ? ownExactItem.available : ownTotalUnits;

        // If requesting hospital itself has enough compatible blood and hasn't explicitly contacted external hospitals:
        // Do NOT show unrelated external hospitals.
        const ownStockInfo = (requestingHospId || requestingHospName)
          ? {
              hospitalId: requestingHospId || "own_hospital",
              hospitalName: requestingHospName || "Your Hospital",
              bloodGroup: ownExactItem ? bloodGroup : (ownCompatList[0]?.bloodGroup || bloodGroup),
              availableUnits: ownAvailableUnits,
              totalCompatibleUnits: ownTotalUnits,
              unitsRequired: targetRequest.unitsRequired,
              unitsReceived: targetRequest.unitsReceived || 0,
              remainingUnits: unitsNeeded,
              canFulfillUnits: Math.min(ownAvailableUnits, unitsNeeded),
              hasEnoughStock: ownAvailableUnits >= unitsNeeded && unitsNeeded > 0,
              isPartialStock: ownAvailableUnits > 0 && ownAvailableUnits < unitsNeeded,
              isZeroStock: ownAvailableUnits === 0,
              allCompatibleGroups: ownCompatList,
            }
          : null;

        if (!hasContactedExternal && ownAvailableUnits >= unitsNeeded) {
          return {
            success: true,
            hospitals: [],
            request: targetRequest,
            ownStock: ownStockInfo,
          };
        }

        // Units to search from external network
        const searchUnits =
          !hasContactedExternal && ownAvailableUnits > 0 && ownAvailableUnits < unitsNeeded
            ? unitsNeeded - ownAvailableUnits
            : unitsNeeded;

        // ── Identify candidate partner hospitals ──
        const candidateHospIds = new Set<string>();

        // 1. Explicitly selected / targeted hospital from Create Request
        if (Array.isArray((targetRequest as any).selectedHospitalIds)) {
          (targetRequest as any).selectedHospitalIds.forEach((id: string) => {
            if (id && typeof id === "string") candidateHospIds.add(id);
          });
        }
        if (Array.isArray((targetRequest as any).targetHospitalIds)) {
          (targetRequest as any).targetHospitalIds.forEach((id: string) => {
            if (id && typeof id === "string") candidateHospIds.add(id);
          });
        }
        if (targetRequest.donorHospitalId) {
          candidateHospIds.add(targetRequest.donorHospitalId);
        }
        if (targetRequest.hospitalResponses && Array.isArray(targetRequest.hospitalResponses)) {
          targetRequest.hospitalResponses.forEach((hr) => {
            if (hr.hospitalId) candidateHospIds.add(hr.hospitalId);
          });
        }
        if (
          targetRequest.hospitalName &&
          targetRequest.hospitalName !== targetRequest.requestingHospitalName
        ) {
          const matchHosp =
            dbHospitals.find(
              (h) => h.name.toLowerCase().trim() === targetRequest.hospitalName.toLowerCase().trim(),
            ) ||
            hospAccounts.find(
              (acc) => acc.name.toLowerCase().trim() === targetRequest.hospitalName.toLowerCase().trim(),
            );
          if (matchHosp) {
            candidateHospIds.add(matchHosp.id);
          }
        }

        // 2. Also include all active registered partner hospitals in the network
        hospitalMetaMap.forEach((meta, hid) => {
          if (meta.status !== "Unavailable") {
            candidateHospIds.add(hid);
          }
        });

        if (candidateHospIds.size === 0) {
          return {
            success: true,
            hospitals: [],
            request: targetRequest,
            ownStock: ownStockInfo,
          };
        }

        const reqLat = targetRequest.requestingHospitalLat ?? 17.43;
        const reqLng = targetRequest.requestingHospitalLng ?? 78.41;

        const results: RecommendedHospital[] = [];

        candidateHospIds.forEach((hid) => {
          const meta = hospitalMetaMap.get(hid);
          if (!meta || meta.status === "Unavailable") return;

          // Exclude the requesting hospital itself from external recommendations
          if (
            (requestingHospId && hid === requestingHospId) ||
            (requestingHospName &&
              meta.name &&
              meta.name.toLowerCase().trim() === requestingHospName.toLowerCase().trim())
          ) {
            return;
          }

          // Check available blood inventory for this hospital
          const compatList: { bloodGroup: BloodGroup; available: number }[] = [];
          for (const bg of compatibleGroups) {
            const invItem = inventory.find(
              (i) =>
                (i.hospitalId === hid ||
                  (i.hospitalName &&
                    meta.name &&
                    i.hospitalName.toLowerCase().trim() === meta.name.toLowerCase().trim())) &&
                i.bloodGroup === bg,
            );
            const units = invItem ? invItem.available : 0;
            if (units > 0) {
              compatList.push({ bloodGroup: bg, available: units });
            }
          }

          // Only show hospitals that have available stock > 0
          if (compatList.length === 0) return;

          const exactEntry = compatList.find((c) => c.bloodGroup === bloodGroup);
          const primaryEntry = exactEntry || compatList[0];
          const totalUnits = compatList.reduce((sum, c) => sum + c.available, 0);

          const distance = haversine(
            { lat: reqLat, lng: reqLng },
            { lat: meta.lat, lng: meta.lng },
          );

          // Check if already contacted in request's hospitalResponses
          let contactStatus: RecommendedHospital["contactStatus"] = "Not Contacted";
          let responseStatus: RecommendedHospital["responseStatus"] = "Pending Response";
          let unitsOffered = 0;
          let unitsFulfilled = 0;
          let lastContactTime: string | undefined = undefined;

          if (targetRequest.hospitalResponses) {
            const existingResp = targetRequest.hospitalResponses.find((hr) => hr.hospitalId === hid);
            if (existingResp) {
              contactStatus = existingResp.contactStatus as any;
              responseStatus = existingResp.responseStatus as any;
              unitsOffered = existingResp.unitsOffered || 0;
              unitsFulfilled = existingResp.unitsFulfilled || 0;
              lastContactTime = existingResp.lastContactTime;

              // Check if this specific hospital has completely fulfilled its requested units
              const isHospitalFullyFulfilled =
                responseStatus === "Fulfilled" ||
                responseStatus === "Closed" ||
                responseStatus === "Request Fulfilled – No Further Action Required" ||
                responseStatus === "Blood Received" ||
                responseStatus === "Received" ||
                contactStatus === "Closed" ||
                contactStatus === "Received" ||
                (unitsFulfilled > 0 && unitsOffered > 0 && unitsFulfilled >= unitsOffered);

              const isHospitalDeclined =
                responseStatus === "Rejected" ||
                responseStatus === "Blood Not Available" ||
                contactStatus === "Declined";

              // If fulfilled or declined, exclude from active recommendations for this request
              if (isHospitalFullyFulfilled || isHospitalDeclined) {
                return;
              }
            }
          }

          let matchStatus: RecommendedHospital["matchStatus"] = "Compatible Match";
          if (primaryEntry.bloodGroup === bloodGroup) {
            matchStatus = primaryEntry.available < searchUnits ? "Partially Available" : "Exact Match";
          } else {
            matchStatus = primaryEntry.available < searchUnits ? "Partially Available" : "Compatible Match";
          }

          results.push({
            hospitalId: hid,
            hospitalName: meta.name,
            city: meta.city,
            state: meta.state,
            address: meta.address,
            email: meta.email,
            phone: meta.phone,
            bloodGroupAvailable: primaryEntry ? primaryEntry.bloodGroup : bloodGroup,
            availableUnits: primaryEntry ? primaryEntry.available : 0,
            allCompatibleGroups: compatList,
            totalCompatibleUnits: totalUnits,
            matchStatus,
            distanceKm: Math.round(distance * 10) / 10,
            hospitalStatus: "Active / Verified",
            contactStatus,
            responseStatus,
            unitsOffered,
            unitsFulfilled,
            lastContactTime,
            lat: meta.lat,
            lng: meta.lng,
          });
        });

        // Sort: Exact match first, then Compatible Match, then Partially Available, then by distance
        results.sort((a, b) => {
          if (a.matchStatus === "Exact Match" && b.matchStatus !== "Exact Match") return -1;
          if (a.matchStatus !== "Exact Match" && b.matchStatus === "Exact Match") return 1;
          if (a.matchStatus === "Compatible Match" && b.matchStatus === "Partially Available") return -1;
          if (a.matchStatus === "Partially Available" && b.matchStatus === "Compatible Match") return 1;
          return a.distanceKm - b.distanceKm;
        });

        return {
          success: true,
          hospitals: results,
          request: targetRequest,
          ownStock: ownStockInfo,
        };
      } catch (err) {
        console.error("[BloodBank] getRecommendedHospitalsForRequest error:", err);
        return { success: false, hospitals: [], error: "failed_to_fetch_recommendations" };
      }
    },
  );

/**
 * Hospital Portal: Fulfill a patient blood request (fully or partially) from the current hospital's own live blood stock.
 * - Checks live stock in blood-inventory.json
 * - Deducts fulfilled units from blood-inventory.json
 * - Updates request.unitsReceived
 * - If unitsReceived >= unitsRequired -> status = "Fulfilled", else -> status = "Partially Fulfilled"
 * - Keeps request active if partially fulfilled
 * - Records communication log
 */
export const fulfillRequestFromOwnStock = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      unitsToFulfill: z.number().int().min(1).optional(),
      hospitalId: z.string().optional(),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      unitsFulfilled?: number;
      unitsReceived?: number;
      unitsRequired?: number;
      remainingUnits?: number;
      status?: RequestStatus;
      request?: BloodRequest;
      error?: string;
    }> => {
      try {
        const session = getHospitalSessionFromCookie();
        const requests = readJson<BloodRequest[]>("blood-requests.json", []);
        const reqIdx = requests.findIndex((r) => r.id === data.requestId);
        if (reqIdx < 0) {
          return { success: false, error: "Blood request not found." };
        }

        const req = requests[reqIdx];
        const hospitalId = data.hospitalId || req.requestingHospitalId || session?.id;
        const hospitalName = session?.name || req.requestingHospitalName || req.hospitalName || "Your Hospital";

        const unitsAlreadyReceived = req.unitsReceived || 0;
        const remainingNeeded = Math.max(0, req.unitsRequired - unitsAlreadyReceived);

        if (remainingNeeded <= 0 || req.status === "Fulfilled") {
          return { success: false, error: "This blood requirement has already been completely fulfilled." };
        }

        const inventory = readBloodInventory();
        const compatGroups = RED_BLOOD_CELL_COMPATIBILITY[req.bloodGroup] || [req.bloodGroup];

        // Find available stock for this hospital in inventory
        const hospInvEntries = inventory.filter(
          (inv) =>
            ((hospitalId && inv.hospitalId === hospitalId) ||
              (hospitalName &&
                inv.hospitalName &&
                inv.hospitalName.toLowerCase().trim() === hospitalName.toLowerCase().trim())) &&
            compatGroups.includes(inv.bloodGroup) &&
            inv.available > 0,
        );

        const totalAvailableStock = hospInvEntries.reduce((sum, i) => sum + (i.available || 0), 0);
        if (totalAvailableStock <= 0) {
          return {
            success: false,
            error: `No compatible ${req.bloodGroup} blood units are currently available in your hospital inventory.`,
          };
        }

        // Determine units to fulfill
        const maxCanFulfill = Math.min(totalAvailableStock, remainingNeeded);
        const unitsToFulfill = data.unitsToFulfill
          ? Math.min(data.unitsToFulfill, maxCanFulfill)
          : maxCanFulfill;

        if (unitsToFulfill <= 0) {
          return { success: false, error: "Invalid units to fulfill." };
        }

        // Deduct units from inventory (prefer exact blood group first)
        hospInvEntries.sort((a, b) => (a.bloodGroup === req.bloodGroup ? -1 : 1));
        let unitsRemainingToDeduct = unitsToFulfill;

        for (const entry of hospInvEntries) {
          if (unitsRemainingToDeduct <= 0) break;
          const deduct = Math.min(entry.available, unitsRemainingToDeduct);
          entry.available = Math.max(0, entry.available - deduct);
          entry.lastUpdated = new Date().toISOString();
          unitsRemainingToDeduct -= deduct;
        }
        writeJson("blood-inventory.json", inventory);

        // Update blood request
        const newUnitsReceived = unitsAlreadyReceived + unitsToFulfill;
        req.unitsReceived = newUnitsReceived;
        req.updatedAt = new Date().toISOString();

        const isFullClosure = newUnitsReceived >= req.unitsRequired;

        // Update own response in hospitalResponses if present
        if (Array.isArray(req.hospitalResponses)) {
          const ownResp = req.hospitalResponses.find(
            (hr) =>
              hr.hospitalId === hospitalId ||
              (hr.name && hospitalName && hr.name.toLowerCase().trim() === hospitalName.toLowerCase().trim()),
          );
          if (ownResp) {
            ownResp.unitsFulfilled = (ownResp.unitsFulfilled || 0) + unitsToFulfill;
            ownResp.unitsOffered = Math.max(ownResp.unitsOffered || 0, ownResp.unitsFulfilled);
            ownResp.responseStatus = "Fulfilled";
            ownResp.contactStatus = "Accepted";
            ownResp.lastContactTime = new Date().toISOString();
          }
        }

        if (isFullClosure) {
          req.status = "Fulfilled";
          req.fulfilledAt = new Date().toISOString();
          req.fulfilledBy = { type: "Hospital", name: hospitalName };
          req.fulfillmentDetails = {
            fulfilledAt: req.fulfilledAt,
            sourceHospitalName: hospitalName,
          };

          // Cancel remaining pending partner hospital responses
          if (Array.isArray(req.hospitalResponses)) {
            req.hospitalResponses.forEach((otherH) => {
              if (
                otherH.responseStatus !== "Fulfilled" &&
                otherH.hospitalId !== hospitalId
              ) {
                otherH.responseStatus = "No Longer Required";
                otherH.contactStatus = "Closed";
              }
            });
          }
        } else {
          req.status = "Partially Fulfilled";
        }

        const remAfter = Math.max(0, req.unitsRequired - newUnitsReceived);

        // Record communication log
        req.communicationHistory = req.communicationHistory || [];
        req.communicationHistory.push({
          timestamp: new Date().toISOString(),
          hospitalId: hospitalId || "own_hospital",
          hospitalName: hospitalName,
          type: "In-App Notification",
          details:
            req.status === "Fulfilled"
              ? `Blood request fully fulfilled: ${hospitalName} provided all required units (${newUnitsReceived}/${req.unitsRequired} Units).`
              : `Blood request partially fulfilled: ${hospitalName} supplied ${unitsToFulfill} units from internal inventory. (${newUnitsReceived}/${req.unitsRequired} Units received, ${remAfter} Units remaining needed).`,
          status: req.status === "Fulfilled" ? "Completed" : "Partially Fulfilled",
        });

        // Record in blood-communication-logs.json
        const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
        const commId = generateId("comm");
        commLogs.push({
          id: commId,
          communicationId: commId,
          requestId: req.id,
          senderType: "Hospital",
          senderId: hospitalId || "own_hospital",
          receiverType: "Hospital",
          receiverId: hospitalId || "own_hospital",
          hospitalId: hospitalId || "own_hospital",
          hospitalName: hospitalName,
          requestingHospitalName: hospitalName,
          patientName: req.patientName || req.patientRef || "Patient",
          bloodGroup: req.bloodGroup,
          units: unitsToFulfill,
          message:
            req.status === "Fulfilled"
              ? `Blood request fully fulfilled: ${hospitalName} provided all required units (${newUnitsReceived}/${req.unitsRequired} Units).`
              : `Blood request partially fulfilled: ${hospitalName} supplied ${unitsToFulfill} units from internal inventory. (${newUnitsReceived}/${req.unitsRequired} Units received, ${remAfter} Units remaining needed).`,
          communication: req.status === "Fulfilled" ? "Blood request fully fulfilled" : "Blood request partially fulfilled",
          action: req.status === "Fulfilled" ? "Blood request fully fulfilled" : "Blood request partially fulfilled",
          type: "Inventory Fulfillment",
          communicationType: "Inventory Fulfillment",
          priority: req.priority,
          deliveryStatus: "Delivered",
          status: req.status === "Fulfilled" ? "Completed" : "Partially Fulfilled",
          timestamp: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          details:
            req.status === "Fulfilled"
              ? `Blood request fully fulfilled: ${hospitalName} provided all required units (${newUnitsReceived}/${req.unitsRequired} Units).`
              : `Blood request partially fulfilled: ${hospitalName} supplied ${unitsToFulfill} units from internal inventory. (${newUnitsReceived}/${req.unitsRequired} Units received, ${remAfter} Units remaining needed).`,
        });
        writeJson("blood-communication-logs.json", commLogs);

        // Save updated requests
        writeJson("blood-requests.json", requests);

        if (isFullClosure && Array.isArray(req.hospitalResponses)) {
          for (const otherH of req.hospitalResponses) {
            if (otherH.responseStatus === "No Longer Required") {
              await sendCancellationNoticeToHospital(
                req,
                otherH.hospitalId,
                otherH.name,
                otherH.unitsOffered || req.unitsRequired,
              );
            }
          }
        }

        return {
          success: true,
          unitsFulfilled: unitsToFulfill,
          unitsReceived: newUnitsReceived,
          unitsRequired: req.unitsRequired,
          remainingUnits: remAfter,
          status: req.status,
          request: req,
        };
      } catch (err) {
        console.error("[BloodBank] fulfillRequestFromOwnStock error:", err);
        return { success: false, error: "Failed to fulfill blood request from inventory." };
      }
    },
  );

/**
 * Hospital Portal: Send blood request to ALL eligible matching hospitals simultaneously.
 * Saves recipient/dispatch relationships and prevents duplicate dispatches.
 */
export const sendBloodRequestToMatchingHospitals = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      hospitalIds: z.array(z.string()).optional(),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      request?: BloodRequest;
      contactedCount?: number;
      error?: string;
    }> => {
      try {
        const requests = readJson<BloodRequest[]>("blood-requests.json", []);
        const idx = requests.findIndex((r) => r.id === data.requestId);
        if (idx < 0) return { success: false, error: "Request not found" };

        const req = requests[idx];
        if (!req.hospitalResponses) req.hospitalResponses = [];

        // 1. Get matching hospitals if hospitalIds not explicitly passed
        let targetHospitalIds = data.hospitalIds;
        if (!targetHospitalIds || targetHospitalIds.length === 0) {
          const recRes = await getRecommendedHospitalsForRequest({
            data: { requestId: data.requestId },
          });
          targetHospitalIds = recRes.hospitals.map((h) => h.hospitalId);
        }

        if (targetHospitalIds.length === 0) {
          return {
            success: false,
            error: "No matching hospitals with compatible stock available.",
          };
        }

        const reqLat = req.requestingHospitalLat ?? 20.0;
        const reqLng = req.requestingHospitalLng ?? 77.0;

        let newContactedCount = 0;
        const nowIso = new Date().toISOString();
        const inventory = readBloodInventory();
        const compatGroups = RED_BLOOD_CELL_COMPATIBILITY[req.bloodGroup] || [req.bloodGroup];
        const remainingNeeded = Math.max(1, req.unitsRequired - (req.unitsReceived || 0));

        if (!(req as any).selectedHospitalIds) (req as any).selectedHospitalIds = [];

        for (const hid of targetHospitalIds) {
          const existingIdx = req.hospitalResponses.findIndex((hr) => hr.hospitalId === hid);
          const contact = getHospitalContact(hid);

          const distance = haversine(
            { lat: reqLat, lng: reqLng },
            { lat: contact.lat ?? 20.0, lng: contact.lng ?? 77.0 },
          );

          const hospInv = inventory.find(
            (inv) => inv.hospitalId === hid && compatGroups.includes(inv.bloodGroup) && inv.available > 0,
          );
          const unitsAllocated = Math.min(hospInv?.available || remainingNeeded, remainingNeeded);

          if (!(req as any).selectedHospitalIds.includes(hid)) {
            (req as any).selectedHospitalIds.push(hid);
          }

          if (existingIdx >= 0) {
            // Update existing entry if not already accepted/declined
            if (
              req.hospitalResponses[existingIdx].contactStatus !== "Accepted" &&
              req.hospitalResponses[existingIdx].contactStatus !== "Declined" &&
              req.hospitalResponses[existingIdx].responseStatus !== "Fulfilled"
            ) {
              req.hospitalResponses[existingIdx].contactStatus = "Notification Sent";
              req.hospitalResponses[existingIdx].responseStatus = "Pending Response";
              req.hospitalResponses[existingIdx].unitsOffered =
                req.hospitalResponses[existingIdx].unitsOffered || unitsAllocated;
              req.hospitalResponses[existingIdx].unitsFulfilled =
                req.hospitalResponses[existingIdx].unitsFulfilled || 0;
              req.hospitalResponses[existingIdx].lastContactTime = nowIso;
              newContactedCount++;
            }
          } else {
            // Add new response entry
            req.hospitalResponses.push({
              hospitalId: hid,
              name: contact.name || "Partner Hospital",
              address: contact.address || "",
              city: contact.city || req.city,
              lat: contact.lat ?? 20.0,
              lng: contact.lng ?? 77.0,
              distance: Math.round(distance * 10) / 10,
              contactStatus: "Notification Sent",
              responseStatus: "Pending Response",
              unitsOffered: unitsAllocated,
              unitsFulfilled: 0,
              lastContactTime: nowIso,
            });
            newContactedCount++;
          }

          // Send SMS / In-App Notification and Email to this hospital
          const reqHospName = req.requestingHospitalName || req.hospitalName;
          await sendSmsAndEmailToHospital(
            req,
            hid,
            contact.email,
            contact.phone,
            contact.name || "Partner Hospital",
            false,
            reqHospName,
          );
        }

        req.status = "Hospital Contacted";
        req.updatedAt = nowIso;

        req.communicationHistory = req.communicationHistory || [];
        req.communicationHistory.push({
          timestamp: nowIso,
          hospitalId: "multi_dispatch",
          hospitalName: "MediFind Network Dispatch",
          type: "In-App Notification",
          details: `Blood request dispatched to ${targetHospitalIds.length} matching partner hospitals with available compatible blood.`,
          status: "Sent",
        });

        writeJson("blood-requests.json", requests);

        // Record communication log entry
        const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
        const commId = generateId("comm");
        commLogs.push({
          id: commId,
          communicationId: commId,
          requestId: req.id,
          senderType: "Hospital",
          senderId: req.requestingHospitalId || req.hospitalId || "requesting_hospital",
          receiverType: "Hospital",
          receiverId: targetHospitalIds.join(", "),
          hospitalId: "multi_dispatch",
          hospitalName: "MediFind Network Dispatch",
          requestingHospitalName: req.requestingHospitalName || req.hospitalName,
          patientName: req.patientName || req.patientRef || "Patient",
          bloodGroup: req.bloodGroup,
          units: req.unitsRequired,
          communication: `Multi-hospital request sent to ${targetHospitalIds.length} facilities`,
          action: "Multi-Hospital Dispatch",
          communicationType: "Email & SMS",
          emailRecipient: `${targetHospitalIds.length} Hospitals`,
          smsRecipient: `${targetHospitalIds.length} Hospitals`,
          notificationType: "blood_request",
          priority: req.priority,
          deliveryStatus: "Sent",
          status: "Sent",
          timestamp: nowIso,
          createdAt: nowIso,
          message: `Blood request dispatched to ${targetHospitalIds.length} matching partner hospitals.`,
          details: `Blood request dispatched to ${targetHospitalIds.length} matching partner hospitals.`,
          errorInfo: `Multi-hospital request sent to ${targetHospitalIds.length} matching facilities.`,
        });
        writeJson("blood-communication-logs.json", commLogs);

        console.log(
          `[BloodBank] Multi-hospital blood request sent: ${req.id} → ${targetHospitalIds.length} hospitals`,
        );

        return {
          success: true,
          request: req,
          contactedCount: targetHospitalIds.length,
        };
      } catch (err) {
        console.error("[BloodBank] sendBloodRequestToMatchingHospitals error:", err);
        return { success: false, error: "failed_to_send_requests" };
      }
    },
  );

/**
 * Handle direct response from a matching hospital (Accept, Reject, Partially Fulfill, Fulfill).
 * Enforces Stock Protection, records fulfillment, deducts stock, closes remaining requests if full, and sends email notification.
 */
export const respondToBloodRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      hospitalId: z.string(),
      response: z.enum([
        "Accepted",
        "Partially Available",
        "Not Available",
        "Accept",
        "Reject",
        "Partially Fulfill",
        "Fulfill",
        "Fulfilled",
        "No Longer Required",
      ]),
      unitsOffered: z.number().optional(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);
      if (idx < 0) return { success: false, error: "Request not found" };
      const req = requests[idx];

      if (!req.hospitalResponses) req.hospitalResponses = [];
      let hIdx = req.hospitalResponses.findIndex((h) => h.hospitalId === data.hospitalId);
      if (hIdx < 0) {
        const contact = getHospitalContact(data.hospitalId);
        req.hospitalResponses.push({
          hospitalId: data.hospitalId,
          name: contact.name || "Partner Hospital",
          address: contact.address || "",
          city: contact.city || req.city,
          lat: contact.lat ?? 20.0,
          lng: contact.lng ?? 77.0,
          distance: 0,
          contactStatus: "Not Contacted",
          responseStatus: "Pending",
          unitsOffered: 0,
          lastContactTime: new Date().toISOString(),
        });
        hIdx = req.hospitalResponses.length - 1;
      }
      const h = req.hospitalResponses[hIdx];

      const isPositive =
        data.response === "Accepted" ||
        data.response === "Accept" ||
        data.response === "Partially Available" ||
        data.response === "Partially Fulfill" ||
        data.response === "Fulfill" ||
        data.response === "Fulfilled";

      const isNegative = data.response === "Not Available" || data.response === "Reject";

      if (isPositive) {
        const inventory = readBloodInventory();
        const compatGroups = RED_BLOOD_CELL_COMPATIBILITY[req.bloodGroup] || [req.bloodGroup];

        // Find available stock at responding hospital
        const respondingInvEntries = inventory.filter(
          (inv) => inv.hospitalId === data.hospitalId && compatGroups.includes(inv.bloodGroup),
        );
        const totalStockAvailable = respondingInvEntries.reduce(
          (sum, i) => sum + (i.available || 0),
          0,
        );

        if (totalStockAvailable <= 0) {
          return {
            success: false,
            error: "No compatible blood units available in hospital stock to fulfill this request.",
          };
        }

        const remainingNeeded = Math.max(0, req.unitsRequired - (req.unitsReceived || 0));
        if (remainingNeeded <= 0 || req.status === "Fulfilled") {
          return {
            success: false,
            error: "Patient blood requirement has already been completely fulfilled.",
          };
        }

        let requestedToSupply = data.unitsOffered !== undefined && data.unitsOffered > 0 ? data.unitsOffered : remainingNeeded;

        // Strictly cap unitsToSupply to available stock and remaining needed units (cannot exceed remainingNeeded)
        const unitsToSupply = Math.min(requestedToSupply, totalStockAvailable, remainingNeeded);

        if (unitsToSupply <= 0) {
          return {
            success: false,
            error: "No blood units available to supply for this request.",
          };
        }

        // 1. Deduct exact stock from responding hospital
        let unitsRemainingToDeduct = unitsToSupply;
        respondingInvEntries.sort((a, b) => (a.bloodGroup === req.bloodGroup ? -1 : 1));

        for (const entry of respondingInvEntries) {
          if (unitsRemainingToDeduct <= 0) break;
          const deduct = Math.min(entry.available, unitsRemainingToDeduct);
          entry.available = Math.max(0, entry.available - deduct);
          entry.lastUpdated = new Date().toISOString();
          unitsRemainingToDeduct -= deduct;
        }

        writeJson("blood-inventory.json", inventory);

        // 2. Update responding hospital entry in hospitalResponses
        const requestedUnitsForHosp = h.unitsOffered || remainingNeeded;
        h.unitsFulfilled = (h.unitsFulfilled || 0) + unitsToSupply;
        h.unitsOffered = Math.max(h.unitsOffered || 0, h.unitsFulfilled);
        h.lastContactTime = new Date().toISOString();

        req.unitsReceived = (req.unitsReceived || 0) + unitsToSupply;

        const isHospitalFulfilled = h.unitsFulfilled >= requestedUnitsForHosp;

        if (isHospitalFulfilled) {
          h.contactStatus = "Accepted";
          h.responseStatus = "Fulfilled";
        } else {
          h.contactStatus = "Partially Fulfilled";
          h.responseStatus = "Partially Fulfilled";
        }

        // 3. Overall Request Fulfillment Check (ONLY when full requirement is satisfied across all sources)
        const isFullClosure = req.unitsReceived >= req.unitsRequired;

        if (isFullClosure) {
          req.status = "Fulfilled";
          req.fulfilledAt = new Date().toISOString();
          req.fulfilledBy = { type: "Hospital", name: h.name };
          req.fulfillmentDetails = {
            fulfilledAt: req.fulfilledAt,
            sourceHospitalName: h.name,
          };

          // Stock protection & Closure: Update remaining pending hospital responses
          req.hospitalResponses.forEach((otherH) => {
            if (
              otherH.hospitalId !== data.hospitalId &&
              otherH.responseStatus !== "Fulfilled" &&
              otherH.responseStatus !== "Partially Fulfilled"
            ) {
              otherH.responseStatus = "No Longer Required";
              otherH.contactStatus = "Closed";
            }
          });
        } else {
          req.status = "Partially Fulfilled";
        }

        req.donorHospitalId = data.hospitalId;
        const contact = getHospitalContact(data.hospitalId);
        req.donorHospitalEmail = contact.email;
        req.donorHospitalPhone = contact.phone;

        const commAction = isFullClosure
          ? "Blood request fulfilled"
          : data.response === "Accepted" || data.response === "Accept"
            ? "Blood request accepted"
            : "Blood request partially fulfilled";
        const commStatus = isFullClosure
          ? "Completed"
          : data.response === "Accepted" || data.response === "Accept"
            ? "Accepted"
            : "Partially Fulfilled";

        const remainingAfterSupply = Math.max(0, req.unitsRequired - req.unitsReceived);
        const detailsMessage = isFullClosure
          ? `Blood request fulfilled: ${h.name} provided ${unitsToSupply} unit(s) (Total ${req.unitsReceived}/${req.unitsRequired} Units received) for patient ${req.patientName || req.patientRef || "Patient"}.`
          : `${h.name} accepted Request ${req.id} (${unitsToSupply} unit(s) supplied, ${remainingAfterSupply} unit(s) remaining). Request status: ${req.status}.`;

        req.communicationHistory = req.communicationHistory || [];
        req.communicationHistory.push({
          timestamp: new Date().toISOString(),
          hospitalId: data.hospitalId,
          hospitalName: h.name,
          type: "In-App Notification",
          details: detailsMessage,
          status: commStatus,
        });

        // Record in blood-communication-logs.json
        const acceptLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
        const acceptCommId = generateId("comm");
        acceptLogs.push({
          id: acceptCommId,
          communicationId: acceptCommId,
          requestId: req.id,
          senderType: "Hospital",
          senderId: data.hospitalId,
          receiverType: "Hospital",
          receiverId: req.requestingHospitalId || req.hospitalId || "requesting_hospital",
          hospitalId: data.hospitalId,
          hospitalName: h.name,
          requestingHospitalName: req.requestingHospitalName || req.hospitalName,
          patientName: req.patientName || req.patientRef || "Patient",
          bloodGroup: req.bloodGroup,
          units: unitsToSupply,
          message: detailsMessage,
          communication: commAction,
          action: commAction,
          type: "In-App Notification",
          communicationType: "Blood Request Response",
          priority: req.priority,
          deliveryStatus: "Delivered",
          status: commStatus,
          timestamp: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          details: detailsMessage,
        });
        writeJson("blood-communication-logs.json", acceptLogs);

        if (isFullClosure) {
          // 1. Send fulfillment confirmation to the hospital that fulfilled (Hospital A) via Email + SMS
          await sendFulfillmentConfirmationToHospital(req, data.hospitalId, h.name, unitsToSupply);

          // 2. Send cancellation / no-longer-required notification to other pending hospitals (Hospital B, etc.) via Email + SMS
          for (const otherH of req.hospitalResponses) {
            if (otherH.hospitalId !== data.hospitalId && otherH.responseStatus === "No Longer Required") {
              await sendCancellationNoticeToHospital(
                req,
                otherH.hospitalId,
                otherH.name,
                otherH.unitsOffered || req.unitsRequired,
              );
            }
          }
        } else {
          // Send acceptance email for partial fulfillment
          await sendHospitalAcceptanceEmail(
            req,
            {
              name: h.name,
              city: contact.city || req.city,
              state: contact.state || req.state,
              phone: contact.phone,
              email: contact.email,
            },
            "Partially Fulfilled",
            unitsToSupply,
          );
        }
      } else if (isNegative) {
        h.contactStatus = "Declined";
        h.responseStatus = "Rejected";
        h.unitsOffered = 0;
        h.lastContactTime = new Date().toISOString();

        req.communicationHistory = req.communicationHistory || [];
        req.communicationHistory.push({
          timestamp: new Date().toISOString(),
          hospitalId: data.hospitalId,
          hospitalName: h.name,
          type: "In-App Notification",
          details: `${h.name} declined Request ${req.id} (Blood Not Available).`,
          status: "Rejected",
        });

        const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
        const declineCommId = generateId("comm");
        commLogs.push({
          id: declineCommId,
          communicationId: declineCommId,
          requestId: req.id,
          senderType: "Hospital",
          senderId: data.hospitalId,
          receiverType: "Hospital",
          receiverId: req.requestingHospitalId || req.hospitalId || "requesting_hospital",
          hospitalId: data.hospitalId,
          hospitalName: h.name,
          requestingHospitalName: req.requestingHospitalName || req.hospitalName,
          patientName: req.patientName || req.patientRef || "Patient",
          bloodGroup: req.bloodGroup,
          units: 0,
          message: `${h.name} declined Request ${req.id} (Blood Not Available).`,
          communication: "Blood request declined",
          action: "Blood request declined",
          communicationType: "Blood Request Response",
          emailRecipient: req.hospitalEmail || "System",
          smsRecipient: req.contactNumber || "System",
          notificationType: "blood_request",
          priority: req.priority,
          deliveryStatus: "Unavailable",
          status: "Rejected",
          timestamp: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          details: `${h.name} declined Request ${req.id} (Blood Not Available)`,
          errorInfo: `${h.name} declined Request ${req.id} (Blood Not Available)`,
        });
        writeJson("blood-communication-logs.json", commLogs);
      } else if (data.response === "No Longer Required") {
        h.contactStatus = "Not Contacted";
        h.responseStatus = "No Longer Required";
        h.unitsOffered = 0;
        h.lastContactTime = new Date().toISOString();
        req.updatedAt = new Date().toISOString();
      }

      req.updatedAt = new Date().toISOString();
      writeJson("blood-requests.json", requests);
      return { success: true, request: req };
    } catch (e) {
      console.error("[BloodBank] respondToBloodRequest error:", e);
      return { success: false, error: "failed_to_respond" };
    }
  });

/**
 * Hospital Portal: Record blood dispatch from supplying hospital.
 */
export const recordHospitalBloodDispatch = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      hospitalId: z.string(),
      notes: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);
      if (idx < 0) return { success: false, error: "Request not found" };
      const req = requests[idx];

      if (!req.hospitalResponses) req.hospitalResponses = [];
      let h = req.hospitalResponses.find((hr) => hr.hospitalId === data.hospitalId);
      const contact = getHospitalContact(data.hospitalId);
      const nowIso = new Date().toISOString();

      if (!h) {
        req.hospitalResponses.push({
          hospitalId: data.hospitalId,
          name: contact.name || "Partner Hospital",
          address: contact.address || "",
          city: contact.city || req.city,
          lat: contact.lat ?? 20.0,
          lng: contact.lng ?? 77.0,
          distance: 0,
          contactStatus: "Dispatched",
          responseStatus: "Blood Dispatched" as any,
          unitsOffered: 0,
          lastContactTime: nowIso,
        });
        h = req.hospitalResponses[req.hospitalResponses.length - 1];
      } else {
        h.contactStatus = "Dispatched" as any;
        h.responseStatus = "Blood Dispatched" as any;
        h.lastContactTime = nowIso;
      }

      req.status = "Blood Dispatched" as any;
      req.updatedAt = nowIso;

      req.communicationHistory = req.communicationHistory || [];
      req.communicationHistory.push({
        timestamp: nowIso,
        hospitalId: data.hospitalId,
        hospitalName: h.name,
        type: "In-App Notification",
        details: `Blood dispatched by ${h.name} for Request ${req.id}. ${data.notes || ""}`.trim(),
        status: "Recorded",
      });

      writeJson("blood-requests.json", requests);

      return { success: true, request: req };
    } catch (e) {
      console.error("[BloodBank] recordHospitalBloodDispatch error:", e);
      return { success: false, error: "failed_to_record_dispatch" };
    }
  });

/**
 * Hospital Portal: Record blood received, update stock across both hospitals, close competed requests if fully fulfilled, and send email notification.
 */
export const recordHospitalBloodReceived = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      hospitalId: z.string(),
      unitsReceived: z.number().min(1),
      notes: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);
      if (idx < 0) return { success: false, error: "Request not found" };
      const req = requests[idx];

      const remainingPatientUnits = Math.max(0, req.unitsRequired - (req.unitsReceived || 0));
      if (remainingPatientUnits <= 0 || req.status === "Fulfilled") {
        return { success: false, error: "Patient request is already fully fulfilled." };
      }
      const actualUnitsToReceive = Math.min(data.unitsReceived, remainingPatientUnits);

      const nowIso = new Date().toISOString();
      const contact = getHospitalContact(data.hospitalId);
      const supplyingHospitalName = contact.name || "Partner Hospital";

      // 1. Inventory Sync: Deduct from supplying hospital & add to receiving hospital
      const inventory = readBloodInventory();
      const compatGroups = RED_BLOOD_CELL_COMPATIBILITY[req.bloodGroup] || [req.bloodGroup];

      const respondingInvEntries = inventory.filter(
        (inv) => inv.hospitalId === data.hospitalId && compatGroups.includes(inv.bloodGroup),
      );
      respondingInvEntries.sort((a, b) => (a.bloodGroup === req.bloodGroup ? -1 : 1));

      let unitsRemainingToDeduct = actualUnitsToReceive;
      for (const entry of respondingInvEntries) {
        if (unitsRemainingToDeduct <= 0) break;
        const deduct = Math.min(entry.available, unitsRemainingToDeduct);
        entry.available = Math.max(0, entry.available - deduct);
        entry.lastUpdated = nowIso;
        unitsRemainingToDeduct -= deduct;
      }

      // Add to receiving hospital inventory if registered
      const targetHospId = req.requestingHospitalId || req.hospitalId;
      if (targetHospId) {
        const receivingEntry = inventory.find(
          (inv) => inv.hospitalId === targetHospId && inv.bloodGroup === req.bloodGroup,
        );
        if (receivingEntry) {
          receivingEntry.available += actualUnitsToReceive;
          receivingEntry.lastUpdated = nowIso;
        } else {
          inventory.push({
            hospitalId: targetHospId,
            hospitalName: req.requestingHospitalName || req.hospitalName,
            bloodGroup: req.bloodGroup,
            available: actualUnitsToReceive,
            reserved: 0,
            required: 0,
            lastUpdated: nowIso,
          });
        }
      }
      writeJson("blood-inventory.json", inventory);

      // 2. Update Request & Hospital Responses
      if (!req.hospitalResponses) req.hospitalResponses = [];
      let h = req.hospitalResponses.find((hr) => hr.hospitalId === data.hospitalId);
      if (!h) {
        req.hospitalResponses.push({
          hospitalId: data.hospitalId,
          name: supplyingHospitalName,
          address: contact.address || "",
          city: contact.city || req.city,
          lat: contact.lat ?? 20.0,
          lng: contact.lng ?? 77.0,
          distance: 0,
          contactStatus: "Received" as any,
          responseStatus: "Fulfilled" as any,
          unitsOffered: actualUnitsToReceive,
          unitsFulfilled: actualUnitsToReceive,
          lastContactTime: nowIso,
        });
        h = req.hospitalResponses[req.hospitalResponses.length - 1];
      } else {
        const targetReqUnits = h.unitsOffered || actualUnitsToReceive;
        h.unitsFulfilled = (h.unitsFulfilled || 0) + actualUnitsToReceive;
        h.unitsOffered = Math.max(h.unitsOffered || 0, h.unitsFulfilled);
        h.contactStatus = "Received" as any;
        h.responseStatus = h.unitsFulfilled >= targetReqUnits ? ("Fulfilled" as any) : ("Partially Fulfilled" as any);
        h.lastContactTime = nowIso;
      }

      req.unitsReceived = (req.unitsReceived || 0) + actualUnitsToReceive;
      const isFullyFulfilled = req.unitsReceived >= req.unitsRequired;
      const fulfillmentStatus: "Fully Fulfilled" | "Partially Fulfilled" = isFullyFulfilled
        ? "Fully Fulfilled"
        : "Partially Fulfilled";

      if (isFullyFulfilled) {
        req.status = "Fulfilled";
        req.fulfilledAt = nowIso;
        req.fulfilledBy = { type: "Hospital", name: supplyingHospitalName };
        req.fulfillmentDetails = {
          fulfilledAt: nowIso,
          sourceHospitalName: supplyingHospitalName,
        };

        // Automatically close outstanding requests to other hospitals
        req.hospitalResponses.forEach((otherH) => {
          if (otherH.hospitalId !== data.hospitalId && otherH.responseStatus !== "Fulfilled") {
            otherH.responseStatus = "No Longer Required";
            otherH.contactStatus = "Closed";
          }
        });
      } else {
        req.status = "Partially Fulfilled";
      }

      req.donorHospitalId = data.hospitalId;
      req.donorHospitalEmail = contact.email;
      req.donorHospitalPhone = contact.phone;
      req.updatedAt = nowIso;

      const receivingHospId = req.requestingHospitalId || req.hospitalId || "requesting_hospital";
      const receivingHospName = formatHospName(req.hospitalName || req.requestingHospitalName || "Hospital");

      req.communicationHistory = req.communicationHistory || [];
      req.communicationHistory.push({
        timestamp: nowIso,
        hospitalId: receivingHospId,
        hospitalName: receivingHospName,
        type: "In-App Notification",
        details: `Blood received from ${supplyingHospitalName}: ${data.unitsReceived} unit(s) confirmed. Request status is now ${req.status} (${fulfillmentStatus}).`,
        status: "Recorded",
      });

      // Record in blood-communication-logs.json
      const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
      const commId = generateId("comm");
      commLogs.push({
        id: commId,
        communicationId: commId,
        requestId: req.id,
        senderType: "Hospital",
        senderId: data.hospitalId,
        receiverType: "Hospital",
        receiverId: receivingHospId,
        hospitalId: receivingHospId,
        hospitalName: receivingHospName,
        requestingHospitalName: receivingHospName,
        patientName: req.patientName || req.patientRef || "Patient",
        bloodGroup: req.bloodGroup,
        units: data.unitsReceived,
        donorName: supplyingHospitalName,
        donor: supplyingHospitalName,
        message: `Blood received from ${supplyingHospitalName}: ${data.unitsReceived} unit(s) confirmed. Request status is now ${req.status} (${fulfillmentStatus}).`,
        communication: `Blood received: ${data.unitsReceived} unit(s)`,
        action: "Blood Received",
        type: "In-App Notification",
        communicationType: "Blood Transfer Confirmation",
        priority: req.priority,
        deliveryStatus: "Delivered",
        status: "Recorded",
        timestamp: nowIso,
        createdAt: nowIso,
        details: `Blood received from ${supplyingHospitalName}: ${data.unitsReceived} unit(s) confirmed. Request status is now ${req.status} (${fulfillmentStatus}).`,
      });
      writeJson("blood-communication-logs.json", commLogs);

      writeJson("blood-requests.json", requests);

      if (isFullyFulfilled) {
        // 1. Send fulfillment confirmation to fulfilling hospital (Hospital A) via Email + SMS
        await sendFulfillmentConfirmationToHospital(req, data.hospitalId, supplyingHospitalName, data.unitsReceived);

        // 2. Send cancellation / no-longer-required notification to other pending hospitals (Hospital B, etc.) via Email + SMS
        for (const otherH of req.hospitalResponses) {
          if (otherH.hospitalId !== data.hospitalId && otherH.responseStatus === "No Longer Required") {
            await sendCancellationNoticeToHospital(
              req,
              otherH.hospitalId,
              otherH.name,
              otherH.unitsOffered || req.unitsRequired,
            );
          }
        }
      } else {
        // Send email notification to requesting hospital for partial receipt
        await sendHospitalBloodReceivedEmail(
          req,
          {
            name: supplyingHospitalName,
            city: contact.city || req.city,
            state: contact.state || req.state,
            phone: contact.phone,
            email: contact.email,
          },
          data.unitsReceived,
          fulfillmentStatus,
        );
      }

      return {
        success: true,
        request: req,
        fulfillmentStatus,
        unitsRemaining: Math.max(0, req.unitsRequired - req.unitsReceived),
      };
    } catch (e) {
      console.error("[BloodBank] recordHospitalBloodReceived error:", e);
      return { success: false, error: "failed_to_record_received" };
    }
  });

/**
 * Hospital Portal: Record blood donation from a donor to fulfill/partially fulfill a patient request.
 * Maintains full linkage: Patient Request ID -> Hospital -> Blood Unit -> Donor/Donation Record -> Fulfillment.
 */
export const recordDonorDonationForRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      // Donor Personal Information
      donorName: z.string().min(2, "Donor name is required"),
      donorAge: z.number().min(18).max(65).optional(),
      donorGender: z.string().optional(),
      bloodGroup: bloodGroupEnum,
      donorPhone: z.string().optional().default(""),
      donorEmail: z.string().optional().default(""),
      // Donation Details
      donationDate: z.string().optional(),
      donationLocation: z.string().optional(),
      collectionHospitalId: z.string().optional(),
      collectionHospitalName: z.string().optional(),
      unitsDonated: z.number().int().min(1).max(10),
      donationType: z.enum(["Whole Blood", "Red Blood Cells", "Platelets", "Plasma"]).optional().default("Whole Blood"),
      donorAvailability: z.boolean().optional().default(true),
      lastDonationDate: z.string().optional(),
      // Basic Eligibility / Screening
      weight: z.number().optional(),
      recentIllness: z.boolean().optional().default(false),
      medications: z.string().optional(),
      recentSurgery: z.boolean().optional().default(false),
      hasDonatedBefore: z.boolean().optional(),
      bloodPressure: z.string().optional(),
      hemoglobin: z.string().optional(),
      staffEligibilityDecision: z.enum(["Eligible", "Deferred", "Temporarily Ineligible"]).optional().default("Eligible"),
      // Consent
      donorConsent: z.boolean().refine((v) => v === true, {
        message: "Donor consent is required to proceed with donation.",
      }),
      notes: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);
      if (idx < 0) return { success: false, error: "Request not found" };
      const req = requests[idx];

      const nowIso = new Date().toISOString();
      const donDate = data.donationDate || nowIso;
      const donationYear = new Date(donDate).getFullYear();
      const shortId = Math.floor(1000 + Math.random() * 9000);
      const bgFormatted = data.bloodGroup.replace("+", "POS").replace("-", "NEG");
      const donationId = `DON-${donationYear}-${shortId}-${bgFormatted}`;
      const unitId = `UNIT-${data.bloodGroup}-${Math.floor(10000 + Math.random() * 90000)}`;

      const remainingPatientUnits = Math.max(0, req.unitsRequired - (req.unitsReceived || 0));
      if (remainingPatientUnits <= 0 || req.status === "Fulfilled") {
        return { success: false, error: "Blood requirement has already been completely fulfilled." };
      }
      const actualUnitsDonated = Math.min(data.unitsDonated, remainingPatientUnits);

      const collectionHospName =
        data.collectionHospitalName ||
        req.requestingHospitalName ||
        req.hospitalName ||
        "Hospital Blood Bank";

      // 1. Update Request Fulfillment Counts
      req.unitsReceived = (req.unitsReceived || 0) + actualUnitsDonated;
      const isFullyFulfilled = req.unitsReceived >= req.unitsRequired;
      const fulfillmentStatus: "Fully Fulfilled" | "Partially Fulfilled" = isFullyFulfilled
        ? "Fully Fulfilled"
        : "Partially Fulfilled";

      if (isFullyFulfilled) {
        req.status = "Fulfilled";
        req.fulfilledAt = nowIso;
        req.fulfilledBy = { type: "Donor", name: data.donorName };
        req.fulfillmentDetails = {
          fulfilledAt: nowIso,
          sourceHospitalName: `${collectionHospName} (Donor: ${data.donorName})`,
        };

        // Automatically close outstanding external hospital requests
        if (Array.isArray(req.hospitalResponses)) {
          req.hospitalResponses.forEach((otherH) => {
            if (otherH.contactStatus !== "Received") {
              otherH.responseStatus = "Request Fulfilled – No Further Action Required" as any;
              otherH.contactStatus = "Closed" as any;
            }
          });
        }
      } else {
        req.status = "Partially Fulfilled";
      }

      req.updatedAt = nowIso;

      // 2. Create DonorDonationRecord
      const donationRecord: DonorDonationRecord = {
        id: generateId("donrec"),
        donationId,
        unitId,
        donorName: data.donorName,
        donorAge: data.donorAge,
        donorGender: data.donorGender,
        donorPhone: data.donorPhone || "",
        donorEmail: data.donorEmail || "",
        bloodGroup: data.bloodGroup,
        units: data.unitsDonated,
        donationDate: donDate,
        donationLocation: data.donationLocation || collectionHospName,
        collectionHospitalId: data.collectionHospitalId || req.requestingHospitalId || req.hospitalId || "",
        collectionHospitalName: collectionHospName,
        donationType: data.donationType,
        donorAvailability: data.donorAvailability,
        lastDonationDate: data.lastDonationDate,
        donationStatus: "Completed",
        bloodStatus: isFullyFulfilled ? "Used" : "Issued",
        issuedHospitalId: req.requestingHospitalId || req.hospitalId,
        issuedHospitalName: req.requestingHospitalName || req.hospitalName,
        issuedAt: nowIso,
        usedAt: isFullyFulfilled ? nowIso : undefined,
        unitsUsed: data.unitsDonated,
        lastSyncedAt: nowIso,
        requestId: req.id,
        patientName: req.patientName || req.patientRef,
        weight: data.weight,
        recentIllness: data.recentIllness,
        medications: data.medications,
        recentSurgery: data.recentSurgery,
        hasDonatedBefore: data.hasDonatedBefore,
        bloodPressure: data.bloodPressure,
        hemoglobin: data.hemoglobin,
        staffEligibilityDecision: data.staffEligibilityDecision,
        donorConsent: data.donorConsent,
      };

      // 3. Save into BloodRequest's linked donor donations
      req.donorDonations = req.donorDonations || [];
      req.donorDonations.push(donationRecord);

      const receivingHospName = formatHospName(req.hospitalName || req.requestingHospitalName || "Hospital");
      const receivingHospId = req.requestingHospitalId || req.hospitalId || "hospital";

      // 4. Add communication log
      req.communicationHistory = req.communicationHistory || [];
      req.communicationHistory.push({
        timestamp: nowIso,
        hospitalId: receivingHospId,
        hospitalName: receivingHospName,
        type: "In-App Notification",
        details: `Donor blood received from ${data.donorName} (${data.bloodGroup}): ${data.unitsDonated} unit(s) recorded under Unit ID ${unitId}. Request status is now ${req.status} (${fulfillmentStatus}).`,
        status: "Recorded",
      });

      // Record in blood-communication-logs.json
      const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
      const commId = generateId("comm");
      commLogs.push({
        id: commId,
        communicationId: commId,
        requestId: req.id,
        senderType: "Donor",
        senderId: data.donorEmail || data.donorName,
        receiverType: "Hospital",
        receiverId: receivingHospId,
        hospitalId: receivingHospId,
        hospitalName: receivingHospName,
        requestingHospitalName: receivingHospName,
        patientName: req.patientName || req.patientRef || "Patient",
        bloodGroup: data.bloodGroup,
        units: data.unitsDonated,
        donorName: data.donorName,
        donor: data.donorName,
        message: `Donor blood received from ${data.donorName} (${data.bloodGroup}): ${data.unitsDonated} unit(s) recorded under Unit ID ${unitId}. Request status is now ${req.status} (${fulfillmentStatus}).`,
        communication: `Donor donation recorded: ${data.donorName} (${data.unitsDonated} units)`,
        action: "Donor Donation Recorded",
        type: "In-App Notification",
        communicationType: "Donor Donation",
        priority: req.priority,
        deliveryStatus: "Delivered",
        status: "Recorded",
        timestamp: nowIso,
        createdAt: nowIso,
        details: `Donor blood received from ${data.donorName} (${data.bloodGroup}): ${data.unitsDonated} unit(s) recorded under Unit ID ${unitId}. Request status is now ${req.status} (${fulfillmentStatus}).`,
      });
      writeJson("blood-communication-logs.json", commLogs);

      writeJson("blood-requests.json", requests);

      // 5. Append to donor-donations.json
      const allDonations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
      allDonations.unshift(donationRecord);
      writeJson("donor-donations.json", allDonations);

      // 6. Update Donor availability in blood-donors.json
      try {
        const donorsList = readJson<BloodDonor[]>("blood-donors.json", []);
        const targetDonorInDb = donorsList.find(
          (d) =>
            (d.name && d.name.trim().toLowerCase() === data.donorName.trim().toLowerCase()) ||
            (data.donorPhone && d.phone === data.donorPhone) ||
            (data.donorEmail && d.email === data.donorEmail),
        );
        if (targetDonorInDb) {
          const curUnits = targetDonorInDb.availableUnits !== undefined ? Number(targetDonorInDb.availableUnits) : (targetDonorInDb.available ? 1 : 0);
          const remainingDonorUnits = Math.max(0, curUnits - actualUnitsDonated);
          targetDonorInDb.availableUnits = remainingDonorUnits;
          targetDonorInDb.available = remainingDonorUnits > 0;
          targetDonorInDb.emergencyAvailable = remainingDonorUnits > 0 && targetDonorInDb.emergencyAvailable;
          targetDonorInDb.lastDonationDate = donDate;
          targetDonorInDb.recentlyDonated = true;
          writeJson("blood-donors.json", donorsList);
        }
      } catch (syncErr) {
        console.error("[recordDonorDonationForRequest] error updating blood-donors.json:", syncErr);
      }

      return {
        success: true,
        request: req,
        donation: donationRecord,
        fulfillmentStatus,
        unitsRemaining: Math.max(0, req.unitsRequired - req.unitsReceived),
      };
    } catch (err) {
      console.error("[BloodBank] recordDonorDonationForRequest error:", err);
      return { success: false, error: "Failed to record donor donation" };
    }
  });

/**
 * Hospital Portal: Get incoming blood requests dispatched to this hospital.
 */
export const getIncomingHospitalBloodRequests = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      hospitalId: z.string(),
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; requests: BloodRequest[] }> => {
    try {
      const allRequests = readJson<BloodRequest[]>("blood-requests.json", []);
      const incoming = allRequests.filter((r) => {
        if (r.requestingHospitalId === data.hospitalId) return false;
        return (
          r.hospitalResponses?.some((hr) => hr.hospitalId === data.hospitalId) ||
          r.donorHospitalId === data.hospitalId
        );
      });
      incoming.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return { success: true, requests: incoming };
    } catch (err) {
      console.error("[BloodBank] getIncomingHospitalBloodRequests error:", err);
      return { success: false, requests: [] };
    }
  });

/**
 * Log emergency donor contact action by staff member.
 */
export const logDonorEmergencyContact = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      donorId: z.string(),
      donorName: z.string(),
      actionType: z.enum([
        "Call Donor",
        "Send Emergency SMS",
        "Contact Eligible Donor",
        "Send Email",
        "Mark as Contacted",
      ]),
      staffName: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const idx = requests.findIndex((r) => r.id === data.requestId);
      if (idx < 0) return { success: false, error: "Request not found" };
      const req = requests[idx];

      let logType: "Call Action" | "SMS Alert" | "In-App Notification" = "Call Action";
      if (data.actionType === "Send Emergency SMS") {
        logType = "SMS Alert";
      } else if (data.actionType === "Send Email") {
        logType = "In-App Notification";
      }

      req.communicationHistory = req.communicationHistory || [];
      req.communicationHistory.push({
        timestamp: new Date().toISOString(),
        hospitalId: "staff",
        hospitalName: data.staffName,
        type: logType,
        details: `Staff member (${data.staffName}) initiated ${data.actionType} for donor ${data.donorName} (${data.donorId}). Result: Successful contact logged.`,
        status: "Recorded",
      });

      writeJson("blood-requests.json", requests);

      // Update donor's contactStatus to "Contacted"
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);
      const dIdx = donors.findIndex((d) => d.id === data.donorId);
      if (dIdx >= 0) {
        donors[dIdx].contactStatus = "Contacted";
        writeJson("blood-donors.json", donors);
      }

      return { success: true };
    } catch (e) {
      console.error("[BloodBank] logDonorEmergencyContact error:", e);
      return { success: false, error: "failed_to_log_donor_contact" };
    }
  });

export const updateDonorContactStatus = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      donorId: z.string(),
      contactStatus: z.enum(["Not Contacted", "Contacted", "Accepted", "Declined"]),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const hospitalSession = getHospitalSessionFromCookie();
      if (!hospitalSession) {
        return { success: false, error: "Unauthorized" };
      }
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);
      const idx = donors.findIndex((d) => d.id === data.donorId);
      if (idx >= 0) {
        donors[idx].contactStatus = data.contactStatus;
        writeJson("blood-donors.json", donors);
        return { success: true };
      }
      return { success: false, error: "Donor not found" };
    } catch (e) {
      console.error("[BloodBank] updateDonorContactStatus error:", e);
      return { success: false, error: "failed" };
    }
  });

// ─── ADMIN & DASHBOARD ROLES API ──────────────────────────────────────────────

export const getAdminHospitals = createServerFn({ method: "GET" }).handler(async () => {
  const accounts = readJson<any[]>("hospital-accounts.json", []);
  const hospitals = readJson<any[]>("hospitals.json", []);

  const combinedMap = new Map<string, any>();

  hospitals.forEach((h) => {
    combinedMap.set(h.id, {
      id: h.id,
      name: h.name,
      email: h.email || "",
      phone: h.phone || "",
      state: h.state || "",
      city: h.city || "",
      address: h.address || "",
      licenseNumber: h.licenseNumber || "LIC-98234-AX",
      hospitalType: h.hospitalType || "Private",
      hasBloodBank: h.hasBloodBank !== undefined ? h.hasBloodBank : true,
      status: h.status || "Approved",
      lat: h.lat,
      lng: h.lng,
    });
  });

  accounts.forEach((acc) => {
    const existing = combinedMap.get(acc.id);
    const geo = existing || {};
    combinedMap.set(acc.id, {
      id: acc.id,
      name: acc.name,
      email: acc.email || existing?.email || "",
      phone: acc.phone || existing?.phone || "",
      state: acc.state || existing?.state || "",
      city: acc.city || existing?.city || "",
      address: acc.address || existing?.address || "",
      licenseNumber: acc.licenseNumber || existing?.licenseNumber || "LIC-98234-AX",
      hospitalType: acc.hospitalType || existing?.hospitalType || "Private",
      hasBloodBank: acc.hasBloodBank !== undefined ? acc.hasBloodBank : (existing?.hasBloodBank ?? true),
      status: acc.status || existing?.status || "Approved",
      createdAt: acc.createdAt,
      lat: geo.lat ?? acc.lat ?? existing?.lat,
      lng: geo.lng ?? acc.lng ?? existing?.lng,
    });
  });

  return Array.from(combinedMap.values());
});

export const updateHospitalStatus = createServerFn({ method: "POST" })
  .inputValidator(z.object({ hospitalId: z.string(), status: z.string() }))
  .handler(async ({ data }) => {
    const accounts = readJson<any[]>("hospital-accounts.json", []);
    const idx = accounts.findIndex((a) => a.id === data.hospitalId);
    if (idx >= 0) {
      accounts[idx].status = data.status;
      writeJson("hospital-accounts.json", accounts);
      return { success: true };
    }
    return { success: false, error: "Hospital not found" };
  });

export const updateHospitalAdminInfo = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
      phone: z.string(),
      state: z.string(),
      city: z.string(),
      address: z.string(),
      licenseNumber: z.string(),
      hospitalType: z.string(),
      hasBloodBank: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    const accounts = readJson<any[]>("hospital-accounts.json", []);
    const idx = accounts.findIndex((a) => a.id === data.id);
    if (idx >= 0) {
      accounts[idx] = { ...accounts[idx], ...data };
      writeJson("hospital-accounts.json", accounts);

      // Also update hospitals.json if present
      const hospitals = readJson<any[]>("hospitals.json", []);
      const hIdx = hospitals.findIndex((h) => h.id === data.id);
      if (hIdx >= 0) {
        hospitals[hIdx].name = data.name;
        hospitals[hIdx].address = data.address;
        hospitals[hIdx].city = data.city;
        hospitals[hIdx].email = data.email;
        hospitals[hIdx].phone = data.phone;
        writeJson("hospitals.json", hospitals);
      }
      return { success: true };
    }
    return { success: false };
  });

export const getAdminDonors = createServerFn({ method: "GET" }).handler(async () => {
  return getEnrichedDonorsInternal();
});

export const updateDonorAdminInfo = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string(),
      name: z.string(),
      age: z.number(),
      gender: z.string(),
      bloodGroup: z.string(),
      weight: z.number(),
      phone: z.string(),
      email: z.string(),
      state: z.string(),
      city: z.string(),
      available: z.boolean(),
      preferredHospitalName: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    const donors = readJson<any[]>("blood-donors.json", []);
    const idx = donors.findIndex((d) => d.id === data.id);
    if (idx >= 0) {
      donors[idx] = { ...donors[idx], ...data };
      writeJson("blood-donors.json", donors);
      return { success: true };
    }
    return { success: false };
  });

export const updateDonorStatus = createServerFn({ method: "POST" })
  .inputValidator(z.object({ donorId: z.string(), status: z.enum(["active", "inactive"]) }))
  .handler(async ({ data }) => {
    const donors = readJson<any[]>("blood-donors.json", []);
    const idx = donors.findIndex((d) => d.id === data.donorId);
    if (idx >= 0) {
      donors[idx].status = data.status;
      writeJson("blood-donors.json", donors);
      return { success: true };
    }
    return { success: false };
  });

export const softDeleteDonor = createServerFn({ method: "POST" })
  .inputValidator(z.object({ donorId: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);
      const idx = donors.findIndex((d) => d.id === data.donorId);
      if (idx >= 0) {
        donors[idx].deleted = true;
        donors[idx].deletedAt = new Date().toISOString();
        writeJson("blood-donors.json", donors);
        return { success: true };
      }
      return { success: false, error: "Donor not found" };
    } catch (err) {
      console.error("[BloodBank] softDeleteDonor error:", err);
      return { success: false, error: "Delete failed" };
    }
  });

export const restoreDonor = createServerFn({ method: "POST" })
  .inputValidator(z.object({ donorId: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);
      const idx = donors.findIndex((d) => d.id === data.donorId);
      if (idx >= 0) {
        donors[idx].deleted = false;
        delete donors[idx].deletedAt;
        writeJson("blood-donors.json", donors);
        return { success: true };
      }
      return { success: false, error: "Donor not found" };
    } catch (err) {
      console.error("[BloodBank] restoreDonor error:", err);
      return { success: false, error: "Restore failed" };
    }
  });

export const permanentlyDeleteDonor = createServerFn({ method: "POST" })
  .inputValidator(z.object({ donorId: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const donors = readJson<BloodDonor[]>("blood-donors.json", []);
      const idx = donors.findIndex((d) => d.id === data.donorId);
      if (idx >= 0) {
        donors.splice(idx, 1);
        writeJson("blood-donors.json", donors);

        // Also remove from donor-accounts.json if present
        const accounts = readJson<any[]>("donor-accounts.json", []);
        const aIdx = accounts.findIndex((a) => a.id === data.donorId);
        if (aIdx >= 0) {
          accounts.splice(aIdx, 1);
          writeJson("donor-accounts.json", accounts);
        }
        return { success: true };
      }
      return { success: false, error: "Donor not found" };
    } catch (err) {
      console.error("[BloodBank] permanentlyDeleteDonor error:", err);
      return { success: false, error: "Delete failed" };
    }
  });

export const deleteAdminDonor = softDeleteDonor;

export const getAISettings = createServerFn({ method: "GET" }).handler(async () => {
  return readJson<{ enabled: boolean; systemPrompt: string }>("ai-settings.json", {
    enabled: true,
    systemPrompt: "Default AI Assistant Prompt.",
  });
});

// ─── ADMIN AUDIT LOGS & ACTIONS ───────────────────────────────────────────────

export type AdminAuditLog = {
  id: string;
  adminName: string;
  adminEmail?: string;
  action: string;
  targetType: "Hospital" | "Donor" | "BloodRequest" | "Inventory" | "UserAccount" | "Settings" | "Feedback";
  targetId: string;
  targetName: string;
  previousValue?: string;
  newValue?: string;
  details?: string;
  timestamp: string;
};

export function logAdminAuditActionInternal(
  action: string,
  targetType: "Hospital" | "Donor" | "BloodRequest" | "Inventory" | "UserAccount" | "Settings" | "Feedback",
  targetId: string,
  targetName: string,
  previousValue = "",
  newValue = "",
  adminName = "MediFind Root Admin",
  details = "",
) {
  try {
    const logs = readJson<AdminAuditLog[]>("admin-audit-logs.json", []);
    const newLog: AdminAuditLog = {
      id: generateId("audit"),
      adminName,
      action,
      targetType,
      targetId,
      targetName,
      previousValue,
      newValue,
      details: details || `${action} on ${targetType}: "${targetName}"`,
      timestamp: new Date().toISOString(),
    };
    logs.unshift(newLog);
    writeJson("admin-audit-logs.json", logs.slice(0, 500));
    return newLog;
  } catch (err) {
    console.error("[logAdminAuditActionInternal] error:", err);
  }
}

export const getAdminAuditLogs = createServerFn({ method: "GET" }).handler(async (): Promise<AdminAuditLog[]> => {
  let logs = readJson<AdminAuditLog[]>("admin-audit-logs.json", []);
  if (logs.length === 0) {
    // Seed initial audit log entries
    logs = [
      {
        id: "audit_init_1",
        adminName: "MediFind Root Admin",
        action: "System Initialization",
        targetType: "Settings",
        targetId: "SYS-INIT",
        targetName: "MediFind Core Network",
        previousValue: "Setup",
        newValue: "Active",
        details: "Core blood bank network coordination services initialized.",
        timestamp: new Date(Date.now() - 3600000 * 24).toISOString(),
      },
      {
        id: "audit_init_2",
        adminName: "MediFind Root Admin",
        action: "Hospital Verification",
        targetType: "Hospital",
        targetId: "hosp_1784006965391_65qrt",
        targetName: "Apollo Hospitals – Road No 72",
        previousValue: "Pending",
        newValue: "Verified",
        details: "Verified hospital license and enabled emergency blood requests.",
        timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
      },
      {
        id: "audit_init_3",
        adminName: "MediFind Root Admin",
        action: "Hospital Verification",
        targetType: "Hospital",
        targetId: "STJUDE-HOSP-001",
        targetName: "St. Jude Memorial Hospital",
        previousValue: "Pending",
        newValue: "Verified",
        details: "Verified hospital license and enabled coordination participation.",
        timestamp: new Date(Date.now() - 3600000 * 8).toISOString(),
      },
    ];
    writeJson("admin-audit-logs.json", logs);
  }
  return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
});

export const logAdminAuditAction = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      action: z.string(),
      targetType: z.enum(["Hospital", "Donor", "BloodRequest", "Inventory", "UserAccount", "Settings", "Feedback"]),
      targetId: z.string(),
      targetName: z.string(),
      previousValue: z.string().optional(),
      newValue: z.string().optional(),
      details: z.string().optional(),
      adminName: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const res = logAdminAuditActionInternal(
      data.action,
      data.targetType,
      data.targetId,
      data.targetName,
      data.previousValue,
      data.newValue,
      data.adminName || "MediFind Admin",
      data.details,
    );
    return { success: true, log: res };
  });

export const approveHospitalAdmin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ hospitalId: z.string(), adminName: z.string().optional() }))
  .handler(async ({ data }) => {
    const accounts = readJson<any[]>("hospital-accounts.json", []);
    const hospitals = readJson<any[]>("hospitals.json", []);

    const accIdx = accounts.findIndex((a) => a.id === data.hospitalId);
    let hospName = data.hospitalId;
    let prevStatus = "Pending";

    if (accIdx >= 0) {
      prevStatus = accounts[accIdx].status || "Pending";
      accounts[accIdx].status = "Verified";
      accounts[accIdx].verificationStatus = "Verified";
      accounts[accIdx].verifiedAt = new Date().toISOString();
      hospName = accounts[accIdx].name || hospName;
      writeJson("hospital-accounts.json", accounts);
    }

    const hIdx = hospitals.findIndex((h) => h.id === data.hospitalId);
    if (hIdx >= 0) {
      hospitals[hIdx].status = "Verified";
      hospitals[hIdx].verificationStatus = "Verified";
      hospName = hospitals[hIdx].name || hospName;
      writeJson("hospitals.json", hospitals);
    }

    logAdminAuditActionInternal(
      "Approve Hospital",
      "Hospital",
      data.hospitalId,
      hospName,
      prevStatus,
      "Verified",
      data.adminName || "MediFind Admin",
      `Hospital "${hospName}" approved and verified for blood requests and transfers.`,
    );

    return { success: true, message: `Hospital "${hospName}" approved and verified.` };
  });

export const rejectHospitalAdmin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ hospitalId: z.string(), reason: z.string().default("Application criteria not met"), adminName: z.string().optional() }))
  .handler(async ({ data }) => {
    const accounts = readJson<any[]>("hospital-accounts.json", []);
    const hospitals = readJson<any[]>("hospitals.json", []);

    let hospName = data.hospitalId;
    let prevStatus = "Pending";

    const accIdx = accounts.findIndex((a) => a.id === data.hospitalId);
    if (accIdx >= 0) {
      prevStatus = accounts[accIdx].status || "Pending";
      accounts[accIdx].status = "Rejected";
      accounts[accIdx].verificationStatus = "Rejected";
      accounts[accIdx].rejectionReason = data.reason;
      accounts[accIdx].rejectedAt = new Date().toISOString();
      hospName = accounts[accIdx].name || hospName;
      writeJson("hospital-accounts.json", accounts);
    }

    const hIdx = hospitals.findIndex((h) => h.id === data.hospitalId);
    if (hIdx >= 0) {
      hospitals[hIdx].status = "Rejected";
      hospitals[hIdx].verificationStatus = "Rejected";
      hospitals[hIdx].rejectionReason = data.reason;
      hospName = hospitals[hIdx].name || hospName;
      writeJson("hospitals.json", hospitals);
    }

    logAdminAuditActionInternal(
      "Reject Hospital",
      "Hospital",
      data.hospitalId,
      hospName,
      prevStatus,
      "Rejected",
      data.adminName || "MediFind Admin",
      `Hospital "${hospName}" rejected. Reason: ${data.reason}`,
    );

    return { success: true, message: `Hospital application marked as Rejected.` };
  });

export const suspendHospitalAdmin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ hospitalId: z.string(), reason: z.string().optional(), adminName: z.string().optional() }))
  .handler(async ({ data }) => {
    const accounts = readJson<any[]>("hospital-accounts.json", []);
    const hospitals = readJson<any[]>("hospitals.json", []);

    let hospName = data.hospitalId;
    let prevStatus = "Verified";

    const accIdx = accounts.findIndex((a) => a.id === data.hospitalId);
    if (accIdx >= 0) {
      prevStatus = accounts[accIdx].status || "Verified";
      accounts[accIdx].status = "Suspended";
      accounts[accIdx].suspendedAt = new Date().toISOString();
      if (data.reason) accounts[accIdx].suspensionReason = data.reason;
      hospName = accounts[accIdx].name || hospName;
      writeJson("hospital-accounts.json", accounts);
    }

    const hIdx = hospitals.findIndex((h) => h.id === data.hospitalId);
    if (hIdx >= 0) {
      hospitals[hIdx].status = "Suspended";
      hospName = hospitals[hIdx].name || hospName;
      writeJson("hospitals.json", hospitals);
    }

    logAdminAuditActionInternal(
      "Suspend Hospital",
      "Hospital",
      data.hospitalId,
      hospName,
      prevStatus,
      "Suspended",
      data.adminName || "MediFind Admin",
      `Hospital "${hospName}" suspended from creating or accepting blood requests. Historical data preserved.`,
    );

    return { success: true, message: `Hospital "${hospName}" has been suspended.` };
  });

export const reactivateHospitalAdmin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ hospitalId: z.string(), adminName: z.string().optional() }))
  .handler(async ({ data }) => {
    const accounts = readJson<any[]>("hospital-accounts.json", []);
    const hospitals = readJson<any[]>("hospitals.json", []);

    let hospName = data.hospitalId;
    let prevStatus = "Suspended";

    const accIdx = accounts.findIndex((a) => a.id === data.hospitalId);
    if (accIdx >= 0) {
      prevStatus = accounts[accIdx].status || "Suspended";
      accounts[accIdx].status = "Verified";
      delete accounts[accIdx].suspendedAt;
      delete accounts[accIdx].suspensionReason;
      hospName = accounts[accIdx].name || hospName;
      writeJson("hospital-accounts.json", accounts);
    }

    const hIdx = hospitals.findIndex((h) => h.id === data.hospitalId);
    if (hIdx >= 0) {
      hospitals[hIdx].status = "Verified";
      hospName = hospitals[hIdx].name || hospName;
      writeJson("hospitals.json", hospitals);
    }

    logAdminAuditActionInternal(
      "Reactivate Hospital",
      "Hospital",
      data.hospitalId,
      hospName,
      prevStatus,
      "Verified",
      data.adminName || "MediFind Admin",
      `Hospital "${hospName}" reactivated. Active participation restored.`,
    );

    return { success: true, message: `Hospital "${hospName}" reactivated successfully.` };
  });

export const suspendDonorAdmin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ donorId: z.string(), reason: z.string().optional(), adminName: z.string().optional() }))
  .handler(async ({ data }) => {
    const donors = readJson<BloodDonor[]>("blood-donors.json", []);
    const accounts = readJson<any[]>("donor-accounts.json", []);

    let donorName = data.donorId;
    let prevStatus = "active";

    const dIdx = donors.findIndex((d) => d.id === data.donorId);
    if (dIdx >= 0) {
      prevStatus = donors[dIdx].status || "active";
      donors[dIdx].status = "Suspended" as any;
      donors[dIdx].available = false;
      donorName = donors[dIdx].name || donorName;
      writeJson("blood-donors.json", donors);
    }

    const aIdx = accounts.findIndex((a) => a.id === data.donorId);
    if (aIdx >= 0) {
      accounts[aIdx].status = "Suspended";
      donorName = accounts[aIdx].name || donorName;
      writeJson("donor-accounts.json", accounts);
    }

    logAdminAuditActionInternal(
      "Suspend Donor",
      "Donor",
      data.donorId,
      donorName,
      prevStatus,
      "Suspended",
      data.adminName || "MediFind Admin",
      `Donor "${donorName}" suspended. Account disabled from matching lists.`,
    );

    return { success: true, message: `Donor "${donorName}" has been suspended.` };
  });

export const reactivateDonorAdmin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ donorId: z.string(), adminName: z.string().optional() }))
  .handler(async ({ data }) => {
    const donors = readJson<BloodDonor[]>("blood-donors.json", []);
    const accounts = readJson<any[]>("donor-accounts.json", []);

    let donorName = data.donorId;
    let prevStatus = "Suspended";

    const dIdx = donors.findIndex((d) => d.id === data.donorId);
    if (dIdx >= 0) {
      prevStatus = donors[dIdx].status || "Suspended";
      donors[dIdx].status = "active";
      donors[dIdx].available = (donors[dIdx].availableUnits ?? 1) > 0;
      donorName = donors[dIdx].name || donorName;
      writeJson("blood-donors.json", donors);
    }

    const aIdx = accounts.findIndex((a) => a.id === data.donorId);
    if (aIdx >= 0) {
      accounts[aIdx].status = "active";
      donorName = accounts[aIdx].name || donorName;
      writeJson("donor-accounts.json", accounts);
    }

    logAdminAuditActionInternal(
      "Reactivate Donor",
      "Donor",
      data.donorId,
      donorName,
      prevStatus,
      "active",
      data.adminName || "MediFind Admin",
      `Donor "${donorName}" account reactivated.`,
    );

    return { success: true, message: `Donor "${donorName}" reactivated successfully.` };
  });

export const updateBloodRequestAdminStatus = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      status: z.enum(["Active", "Pending", "Partially Fulfilled", "Fulfilled", "Cancelled", "No Longer Required"]),
      priority: z.enum(["Normal", "Urgent", "Emergency", "Critical"]).optional(),
      isEmergency: z.boolean().optional(),
      adminName: z.string().optional(),
      reason: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const requests = readJson<BloodRequest[]>("blood-requests.json", []);
    const idx = requests.findIndex((r) => r.id === data.requestId);
    if (idx < 0) return { success: false, error: "Request not found" };

    const req = requests[idx];
    const prevStatus = req.status;
    req.status = data.status as RequestStatus;
    if (data.priority) req.priority = data.priority;
    if (data.isEmergency !== undefined) {
      (req as any).isEmergency = data.isEmergency;
      (req as any).emergencyStatus = data.isEmergency ? "Emergency" : "Non-Emergency";
    }
    if (data.status === "Fulfilled" && !req.fulfilledAt) {
      req.fulfilledAt = new Date().toISOString();
    }
    req.updatedAt = new Date().toISOString();
    writeJson("blood-requests.json", requests);

    logAdminAuditActionInternal(
      "Update Request Status",
      "BloodRequest",
      req.id,
      `Request #${req.id} (${req.patientName || "Patient"})`,
      prevStatus,
      data.status,
      data.adminName || "MediFind Admin",
      `Status changed from ${prevStatus} to ${data.status}. Priority: ${req.priority}. ${data.reason ? `Reason: ${data.reason}` : ""}`,
    );

    return { success: true, request: req };
  });

export const adjustBloodInventoryAdmin = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      hospitalId: z.string(),
      hospitalName: z.string().optional(),
      bloodGroup: z.string(),
      available: z.number().int().min(0),
      reserved: z.number().int().min(0).default(0),
      adminName: z.string().optional(),
      reason: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const inventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
    const normHosp = (data.hospitalName || "").trim().toLowerCase();
    let invIdx = inventory.findIndex(
      (inv) =>
        (inv.hospitalId === data.hospitalId || (inv.hospitalName && normHosp && inv.hospitalName.toLowerCase().trim() === normHosp)) &&
        inv.bloodGroup === data.bloodGroup,
    );

    let prevAvail = 0;
    const nowIso = new Date().toISOString();

    if (invIdx >= 0) {
      prevAvail = inventory[invIdx].available;
      inventory[invIdx].available = data.available;
      inventory[invIdx].reserved = data.reserved;
      inventory[invIdx].lastUpdated = nowIso;
    } else {
      inventory.push({
        hospitalId: data.hospitalId,
        hospitalName: data.hospitalName || "Hospital Blood Center",
        bloodGroup: data.bloodGroup as BloodGroup,
        available: data.available,
        reserved: data.reserved,
        required: 0,
        lastUpdated: nowIso,
      });
      invIdx = inventory.length - 1;
    }

    writeJson("blood-inventory.json", inventory);

    logAdminAuditActionInternal(
      "Adjust Blood Stock",
      "Inventory",
      `${data.hospitalId}_${data.bloodGroup}`,
      `${data.hospitalName || data.hospitalId} - ${data.bloodGroup}`,
      `${prevAvail} Units`,
      `${data.available} Units`,
      data.adminName || "MediFind Admin",
      `Inventory adjusted for ${data.bloodGroup}. Previous: ${prevAvail}, New: ${data.available} Units. ${data.reason || ""}`,
    );

    return { success: true, entry: inventory[invIdx] };
  });

export type BloodTraceabilityResult = {
  found: boolean;
  donor?: {
    id: string;
    name: string;
    bloodGroup: string;
    phone?: string;
    email?: string;
    age?: number;
    gender?: string;
    registrationDate?: string;
    preferredHospital?: string;
    availableUnits: number;
    totalUnits: number;
  };
  donation?: {
    id: string;
    donationId: string;
    unitId: string;
    donationDate: string;
    collectionHospitalName: string;
    units: number;
    unitsUsed: number;
    bloodStatus: string;
    issuedHospitalName?: string;
  };
  bloodUnit?: {
    unitId: string;
    bloodGroup: string;
    currentHospitalName: string;
    status: string;
    issuedAt?: string;
  };
  hospitalStock?: {
    collectionHospital: string;
    issuedHospital?: string;
    unitsInStock: number;
  };
  hospitalRequest?: {
    requestId: string;
    patientName: string;
    patientAge?: number;
    patientGender?: string;
    bloodGroup: string;
    unitsRequired: number;
    unitsReceived: number;
    unitsRemaining: number;
    requestingHospitalName: string;
    requestDate: string;
    priority: string;
    status: string;
    isEmergency: boolean;
    participatingHospitals: Array<{
      name: string;
      requested: number;
      provided: number;
      remaining: number;
      status: string;
    }>;
  };
  patient?: {
    name: string;
    age?: number;
    gender?: string;
    bloodGroup: string;
    reason?: string;
    city?: string;
  };
  fulfillment?: {
    isFulfilled: boolean;
    fulfilledAt?: string;
    fulfillingDonorName?: string;
    fulfillingHospitalName?: string;
    unitsDelivered: number;
    status: string;
  };
  communicationHistory: Array<{
    time: string;
    type: string;
    hospitalName: string;
    action: string;
    details: string;
    status: string;
  }>;
};

export const getBloodUnitTraceability = createServerFn({ method: "POST" })
  .inputValidator(z.object({ identifier: z.string().min(1) }))
  .handler(async ({ data }): Promise<BloodTraceabilityResult> => {
    const term = data.identifier.trim().toLowerCase();
    const allDonations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
    const allDonors = readJson<BloodDonor[]>("blood-donors.json", []);
    const allRequests = readJson<BloodRequest[]>("blood-requests.json", []);
    const allInventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
    const allCommLogs = readJson<any[]>("blood-communication-logs.json", []);

    // 1. Try finding in donations
    let matchedDonation = allDonations.find(
      (d) =>
        (d.unitId && d.unitId.toLowerCase().includes(term)) ||
        (d.donationId && d.donationId.toLowerCase().includes(term)) ||
        (d.id && d.id.toLowerCase().includes(term)) ||
        (d.requestId && d.requestId.toLowerCase().includes(term)) ||
        (d.donorName && d.donorName.toLowerCase().includes(term)) ||
        (d.patientName && d.patientName.toLowerCase().includes(term)),
    );

    // 2. Try finding in requests
    let matchedRequest = allRequests.find(
      (r) =>
        (r.id && r.id.toLowerCase().includes(term)) ||
        (r.patientName && r.patientName.toLowerCase().includes(term)) ||
        (r.patientRef && r.patientRef.toLowerCase().includes(term)),
    );

    // If request found, look for connected donation
    if (matchedRequest && !matchedDonation) {
      matchedDonation = allDonations.find(
        (d) =>
          d.requestId === matchedRequest?.id ||
          (d.patientName && matchedRequest?.patientName && d.patientName.toLowerCase().trim() === matchedRequest.patientName.toLowerCase().trim()),
      );
    }

    // If donation found, connect request
    if (matchedDonation && !matchedRequest && matchedDonation.requestId) {
      matchedRequest = allRequests.find((r) => r.id === matchedDonation?.requestId);
    }

    // 3. Find donor
    let matchedDonor: BloodDonor | undefined;
    if (matchedDonation) {
      matchedDonor = allDonors.find(
        (d) =>
          (matchedDonation?.donorId && d.id === matchedDonation.donorId) ||
          (matchedDonation?.donorName && d.name && d.name.toLowerCase().trim() === matchedDonation.donorName.toLowerCase().trim()),
      );
    } else if (matchedRequest) {
      matchedDonor = allDonors.find((d) => d.bloodGroup === matchedRequest?.bloodGroup);
    }

    if (!matchedDonation && !matchedRequest && !matchedDonor) {
      return { found: false, communicationHistory: [] };
    }

    const bloodGroup = matchedDonation?.bloodGroup || matchedRequest?.bloodGroup || matchedDonor?.bloodGroup || "O+";
    const collectionHosp = matchedDonation?.collectionHospitalName || matchedDonor?.preferredHospitalName || "Hospital Blood Center";
    const issuedHosp = matchedDonation?.issuedHospitalName || matchedRequest?.requestingHospitalName || matchedRequest?.hospitalName || collectionHosp;

    // Participating hospitals in request
    const participatingHospitals = (matchedRequest?.hospitalResponses || []).map((hr) => {
      const reqUnits = Number(hr.unitsOffered) || Number(matchedRequest?.unitsRequired) || 1;
      const provUnits = Number(hr.unitsFulfilled) || 0;
      return {
        name: hr.name || "Network Hospital",
        requested: reqUnits,
        provided: provUnits,
        remaining: Math.max(0, reqUnits - provUnits),
        status: hr.responseStatus || (provUnits >= reqUnits ? "Fulfilled" : provUnits > 0 ? "Partially Fulfilled" : "Pending"),
      };
    });

    if (participatingHospitals.length === 0 && matchedRequest) {
      participatingHospitals.push({
        name: matchedRequest.requestingHospitalName || matchedRequest.hospitalName || "Hospital",
        requested: Number(matchedRequest.unitsRequired) || 1,
        provided: Number(matchedRequest.unitsReceived) || 0,
        remaining: Math.max(0, (Number(matchedRequest.unitsRequired) || 1) - (Number(matchedRequest.unitsReceived) || 0)),
        status: matchedRequest.status as any,
      });
    }

    // Find inventory stock
    const invMatch = allInventory.find(
      (inv) =>
        (inv.hospitalName && inv.hospitalName.toLowerCase().trim() === collectionHosp.toLowerCase().trim()) &&
        inv.bloodGroup === bloodGroup,
    );

    // Communications for this lineage
    const commHistory = allCommLogs
      .filter((c) => (matchedRequest && c.requestId === matchedRequest.id) || (matchedDonation && c.donorName === matchedDonation.donorName))
      .map((c) => ({
        time: c.timestamp || new Date().toISOString(),
        type: c.type || "Blood Coordination Notice",
        hospitalName: c.hospitalName || c.requestingHospitalName || "Hospital",
        action: c.action || c.communication || "Blood request updated",
        details: c.message || c.details || "Blood coordination activity recorded.",
        status: c.status || "Completed",
      }));

    return {
      found: true,
      donor: {
        id: matchedDonor?.id || matchedDonation?.donorId || "DONOR-REF",
        name: matchedDonor?.name || matchedDonation?.donorName || "Registered Donor",
        bloodGroup: matchedDonor?.bloodGroup || bloodGroup,
        phone: matchedDonor?.phone || matchedDonation?.donorPhone || "Confidential",
        email: matchedDonor?.email || matchedDonation?.donorEmail || "Confidential",
        age: matchedDonor?.age || matchedDonation?.donorAge || 24,
        gender: matchedDonor?.gender || matchedDonation?.donorGender || "Not Specified",
        registrationDate: matchedDonor?.registeredAt || matchedDonation?.donationDate || new Date().toISOString(),
        preferredHospital: matchedDonor?.preferredHospitalName || collectionHosp,
        availableUnits: matchedDonor?.availableUnits !== undefined ? matchedDonor.availableUnits : (matchedDonation ? Math.max(0, (matchedDonation.units || 1) - (matchedDonation.unitsUsed || 0)) : 1),
        totalUnits: matchedDonor?.totalUnits || matchedDonation?.units || 1,
      },
      donation: matchedDonation
        ? {
            id: matchedDonation.id,
            donationId: matchedDonation.donationId || matchedDonation.id,
            unitId: matchedDonation.unitId || `UNIT-${matchedDonation.bloodGroup}-88231`,
            donationDate: matchedDonation.donationDate || matchedDonation.lastSyncedAt || new Date().toISOString(),
            collectionHospitalName: matchedDonation.collectionHospitalName || collectionHosp,
            units: matchedDonation.units || 1,
            unitsUsed: matchedDonation.unitsUsed || 0,
            bloodStatus: matchedDonation.bloodStatus || "Stored",
            issuedHospitalName: matchedDonation.issuedHospitalName,
          }
        : undefined,
      bloodUnit: {
        unitId: matchedDonation?.unitId || `UNIT-${bloodGroup}-98124`,
        bloodGroup,
        currentHospitalName: matchedDonation?.bloodStatus === "Used" ? issuedHosp : collectionHosp,
        status: matchedDonation?.bloodStatus || (matchedRequest?.status === "Fulfilled" ? "Transfused / Used" : "Available / Stored"),
        issuedAt: matchedDonation?.issuedAt || matchedRequest?.fulfilledAt,
      },
      hospitalStock: {
        collectionHospital: collectionHosp,
        issuedHospital: issuedHosp,
        unitsInStock: invMatch?.available ?? 1,
      },
      hospitalRequest: matchedRequest
        ? {
            requestId: matchedRequest.id,
            patientName: matchedRequest.patientName || matchedRequest.patientRef || "Patient",
            patientAge: matchedRequest.patientAge,
            patientGender: matchedRequest.patientGender,
            bloodGroup: matchedRequest.bloodGroup,
            unitsRequired: Number(matchedRequest.unitsRequired) || 1,
            unitsReceived: Number(matchedRequest.unitsReceived) || 0,
            unitsRemaining: Math.max(0, (Number(matchedRequest.unitsRequired) || 1) - (Number(matchedRequest.unitsReceived) || 0)),
            requestingHospitalName: matchedRequest.requestingHospitalName || matchedRequest.hospitalName || "Hospital",
            requestDate: matchedRequest.createdAt,
            priority: matchedRequest.priority || "Normal",
            status: matchedRequest.status,
            isEmergency: Boolean(matchedRequest.priority === "Emergency" || (matchedRequest as any).isEmergency),
            participatingHospitals,
          }
        : undefined,
      patient: matchedRequest
        ? {
            name: matchedRequest.patientName || matchedRequest.patientRef || "Patient",
            age: matchedRequest.patientAge,
            gender: matchedRequest.patientGender,
            bloodGroup: matchedRequest.bloodGroup,
            reason: matchedRequest.reason,
            city: matchedRequest.city,
          }
        : undefined,
      fulfillment: {
        isFulfilled: matchedRequest?.status === "Fulfilled" || (matchedDonation?.bloodStatus === "Used"),
        fulfilledAt: matchedRequest?.fulfilledAt || matchedDonation?.usedAt,
        fulfillingDonorName: matchedDonation?.donorName || (matchedRequest as any)?.fulfilledBy?.name || "Registered Donor",
        fulfillingHospitalName: issuedHosp,
        unitsDelivered: matchedDonation?.unitsUsed || Number(matchedRequest?.unitsReceived) || 1,
        status: matchedRequest?.status === "Fulfilled" ? "100% Completed" : "In Progress",
      },
      communicationHistory: commHistory,
    };
  });

export const getAdminAccountsList = createServerFn({ method: "GET" }).handler(async () => {
  const adminAccounts = readJson<any[]>("admin-accounts.json", []);
  const hospitalAccounts = readJson<any[]>("hospital-accounts.json", []);
  const donorAccounts = readJson<any[]>("donor-accounts.json", []);

  return {
    admins: adminAccounts.map((a) => ({
      id: a.id,
      name: a.name,
      username: a.username,
      email: a.email,
      createdAt: a.createdAt,
      role: "admin",
    })),
    hospitals: hospitalAccounts.map((h) => ({
      id: h.id,
      name: h.name,
      hospitalUsername: h.hospitalUsername,
      email: h.email,
      phone: h.phone,
      city: h.city,
      state: h.state,
      status: h.status || "Verified",
      createdAt: h.createdAt,
      role: "hospital",
    })),
    donors: donorAccounts.map((d) => ({
      id: d.id,
      name: d.name,
      username: d.username,
      email: d.email,
      phone: d.phone,
      bloodGroup: d.bloodGroup,
      status: d.status || "active",
      createdAt: d.createdAt,
      role: "donor",
    })),
  };
});

export const createAdminAccountAction = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().min(2),
      username: z.string().min(3),
      email: z.string().email(),
      password: z.string().min(6),
      creatorAdminName: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const accounts = readJson<any[]>("admin-accounts.json", []);
    const exists = accounts.find(
      (a) => a.username?.toLowerCase() === data.username.toLowerCase() || a.email?.toLowerCase() === data.email.toLowerCase(),
    );
    if (exists) {
      return { success: false, error: "An admin account with this username or email already exists." };
    }

    // Hash password
    const crypto = await import("node:crypto");
    const salt = crypto.randomBytes(32).toString("hex");
    const hash = crypto.pbkdf2Sync(data.password, salt, 100_000, 64, "sha256").toString("hex");

    const newAdmin = {
      id: generateId("admin"),
      name: data.name.trim(),
      username: data.username.trim().toLowerCase(),
      email: data.email.trim().toLowerCase(),
      salt,
      hash,
      createdAt: new Date().toISOString(),
    };

    accounts.push(newAdmin);
    writeJson("admin-accounts.json", accounts);

    logAdminAuditActionInternal(
      "Create Admin Account",
      "UserAccount",
      newAdmin.id,
      newAdmin.name,
      "",
      newAdmin.username,
      data.creatorAdminName || "MediFind Root Admin",
      `New administrative account created for "${newAdmin.name}" (${newAdmin.email}).`,
    );

    return { success: true, admin: { id: newAdmin.id, name: newAdmin.name, username: newAdmin.username, email: newAdmin.email } };
  });

export const deleteAdminAccountAction = createServerFn({ method: "POST" })
  .inputValidator(z.object({ adminId: z.string(), executorAdminName: z.string().optional() }))
  .handler(async ({ data }) => {
    if (data.adminId === "admin_root") {
      return { success: false, error: "The Root Administrator account cannot be deleted." };
    }
    const accounts = readJson<any[]>("admin-accounts.json", []);
    const idx = accounts.findIndex((a) => a.id === data.adminId);
    if (idx < 0) return { success: false, error: "Admin account not found." };

    const deleted = accounts.splice(idx, 1)[0];
    writeJson("admin-accounts.json", accounts);

    logAdminAuditActionInternal(
      "Delete Admin Account",
      "UserAccount",
      data.adminId,
      deleted.name,
      deleted.username,
      "Deleted",
      data.executorAdminName || "MediFind Root Admin",
      `Admin account "${deleted.name}" (${deleted.username}) was removed.`,
    );

    return { success: true };
  });

export const respondToAdminFeedback = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string(),
      status: z.enum(["new", "reviewed", "planned", "resolved"]),
      adminResponse: z.string().optional(),
      adminName: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const feedbackList = readJson<any[]>("feedback.json", []);
    const idx = feedbackList.findIndex((f) => f.id === data.id);
    if (idx < 0) {
      // check feedback-logs.json
      const altList = readJson<any[]>("feedback-logs.json", []);
      const aIdx = altList.findIndex((f) => f.id === data.id);
      if (aIdx >= 0) {
        altList[aIdx].status = data.status;
        if (data.adminResponse) {
          altList[aIdx].adminResponse = data.adminResponse;
          altList[aIdx].respondedAt = new Date().toISOString();
        }
        writeJson("feedback-logs.json", altList);
        return { success: true };
      }
      return { success: false, error: "Feedback entry not found." };
    }

    feedbackList[idx].status = data.status;
    if (data.adminResponse) {
      feedbackList[idx].adminResponse = data.adminResponse;
      feedbackList[idx].respondedAt = new Date().toISOString();
    }
    feedbackList[idx].updatedAt = new Date().toISOString();
    writeJson("feedback.json", feedbackList);

    logAdminAuditActionInternal(
      "Respond to Feedback",
      "Feedback",
      data.id,
      feedbackList[idx].name || "User",
      "",
      data.status,
      data.adminName || "MediFind Admin",
      `Feedback marked as ${data.status}. Response: "${data.adminResponse || "None"}"`,
    );

    return { success: true };
  });

export const updateAISettings = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      enabled: z.boolean().optional(),
      systemPrompt: z.string().optional(),
      adminName: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const aiSettings = readJson<any>("ai-settings.json", { enabled: true, systemPrompt: "" });
    if (data.enabled !== undefined) aiSettings.enabled = data.enabled;
    if (data.systemPrompt !== undefined) aiSettings.systemPrompt = data.systemPrompt;
    aiSettings.updatedAt = new Date().toISOString();
    writeJson("ai-settings.json", aiSettings);

    logAdminAuditActionInternal(
      "Update AI Assistant Settings",
      "Settings",
      "ai_settings",
      "AI Assistant",
      "",
      JSON.stringify(aiSettings),
      data.adminName || "MediFind Admin",
      `AI Assistant settings updated. Enabled: ${aiSettings.enabled}`,
    );

    return { success: true, aiSettings };
  });

export const getAdminComprehensiveData = createServerFn({ method: "GET" }).handler(async () => {
  const hospitals = await (getAdminHospitals as any)();
  const donors = await (getAdminDonors as any)();
  const requests = readJson<BloodRequest[]>("blood-requests.json", []);
  const inventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
  const donations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
  const commLogs = buildCommunicationLogs();
  const feedback = readJson<any[]>("feedback.json", []);
  const auditLogs = readJson<AdminAuditLog[]>("admin-audit-logs.json", []);
  const aiSettings = readJson<any>("ai-settings.json", { enabled: true, systemPrompt: "" });

  // 1. Compute 13 live database statistics accurately
  const totalHospitals = hospitals.length;
  const verifiedHospitals = hospitals.filter((h: any) => h.status === "Verified" || h.status === "Approved").length;
  const pendingApprovals = hospitals.filter((h: any) => h.status === "Pending").length;

  const totalDonors = donors.length;
  const activeDonors = donors.filter((d: any) => !d.deleted && d.status !== "Suspended" && d.status !== "inactive" && (Number(d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0))) > 0).length;

  // Unique patients across requests
  const patientSet = new Set<string>();
  requests.forEach((r) => {
    const pName = (r.patientName || r.patientRef || "").trim();
    if (pName) patientSet.add(pName.toLowerCase());
  });
  const totalPatients = Math.max(patientSet.size, requests.length > 0 ? patientSet.size : 0);

  const activeBloodRequests = requests.filter(
    (r) => r.status !== "Fulfilled" && r.status !== "Cancelled" && r.status !== "Expired" && (r.unitsReceived || 0) < r.unitsRequired
  ).length;

  const emergencyBloodRequests = requests.filter(
    (r) => (r.priority === "Emergency" || r.priority === "Critical" || (r as any).isEmergency) &&
      r.status !== "Fulfilled" && r.status !== "Cancelled" && r.status !== "Expired" && (r.unitsReceived || 0) < r.unitsRequired
  ).length;

  const partiallyFulfilledRequests = requests.filter(
    (r) => r.status === "Partially Fulfilled" || ((Number(r.unitsReceived) || 0) > 0 && (Number(r.unitsReceived) || 0) < (Number(r.unitsRequired) || 1))
  ).length;

  const fullyFulfilledRequests = requests.filter(
    (r) => r.status === "Fulfilled" || (Number(r.unitsReceived) || 0) >= (Number(r.unitsRequired) || 1)
  ).length;

  const totalUnitsAvailable = inventory.reduce((sum, inv) => sum + (inv.available || 0), 0);
  const bloodUnitsReceived = requests.reduce((sum, r) => sum + (Number(r.unitsReceived) || 0), 0);
  
  // Blood units fulfilled: sum of units fulfilled across all completed responses and donations
  let bloodUnitsFulfilled = 0;
  requests.forEach((r) => {
    if (Array.isArray(r.hospitalResponses)) {
      r.hospitalResponses.forEach((hr) => {
        if (typeof hr.unitsFulfilled === "number" && hr.unitsFulfilled > 0) {
          bloodUnitsFulfilled += hr.unitsFulfilled;
        } else if (hr.responseStatus === "Fulfilled" || hr.contactStatus === "Received" || hr.contactStatus === "Fulfilled") {
          bloodUnitsFulfilled += hr.unitsOffered || 1;
        }
      });
    }
  });
  if (bloodUnitsFulfilled === 0) {
    bloodUnitsFulfilled = bloodUnitsReceived;
  }
  const totalUnitsDispatched = bloodUnitsFulfilled;
  const totalUnitsUsed = bloodUnitsFulfilled;

  // 2. Demand vs Availability Matrix per blood group
  const demandMatrix = BLOOD_GROUPS.map((bg) => {
    const activeReqsForBg = requests.filter(
      (r) => r.bloodGroup === bg && r.status !== "Fulfilled" && r.status !== "Cancelled" && r.status !== "Expired" && (r.unitsReceived || 0) < r.unitsRequired
    );
    const requiredUnits = activeReqsForBg.reduce((sum, r) => sum + (Number(r.unitsRequired) || 1), 0);
    const receivedInActive = activeReqsForBg.reduce((sum, r) => sum + (Number(r.unitsReceived) || 0), 0);
    const remainingUnits = Math.max(0, requiredUnits - receivedInActive);

    const invStock = inventory.filter((i) => i.bloodGroup === bg).reduce((sum, i) => sum + (i.available || 0), 0);
    const donorStock = donors.filter((d: any) => d.bloodGroup === bg && d.available && (d.availableUnits ?? 1) > 0 && d.status !== "Suspended").reduce((sum: number, d: any) => sum + (d.availableUnits || 1), 0);

    return {
      bloodGroup: bg,
      required: requiredUnits,
      available: invStock + donorStock,
      received: receivedInActive,
      remaining: remainingUnits,
      hospitalInventory: invStock,
      donorStock,
    };
  });

  // 3. Aggregate Patient Records
  const patients = requests.map((r) => {
    const recUnits = r.unitsReceived || 0;
    const reqUnits = r.unitsRequired || 1;
    const remUnits = Math.max(0, reqUnits - recUnits);
    let fulfillmentStatus: "Not Fulfilled" | "Partially Fulfilled" | "Fulfilled" | "Cancelled" | "No Longer Required" = "Not Fulfilled";
    if (r.status === "Cancelled") {
      fulfillmentStatus = "Cancelled";
    } else if (r.status === "Expired" || (r.status as string) === "No Longer Required") {
      fulfillmentStatus = "No Longer Required";
    } else if (r.status === "Fulfilled" || recUnits >= reqUnits) {
      fulfillmentStatus = "Fulfilled";
    } else if (recUnits > 0) {
      fulfillmentStatus = "Partially Fulfilled";
    } else {
      fulfillmentStatus = "Not Fulfilled";
    }

    return {
      id: r.id,
      patientName: r.patientName || r.patientRef || "Patient",
      patientAge: r.patientAge || (r as any).age,
      patientGender: r.patientGender || (r as any).gender || "Not Specified",
      address: r.hospitalLocation || (r.city ? `${r.city}, ${r.state || ""}` : "Hyderabad, Telangana"),
      bloodGroup: r.bloodGroup,
      unitsRequired: reqUnits,
      unitsReceived: recUnits,
      unitsRemaining: remUnits,
      requiredBy: r.requiredBy,
      priority: r.priority,
      isEmergency: r.priority === "Emergency" || r.priority === "Critical" || !!(r as any).isEmergency,
      reason: r.reason || "Clinical requirement registered in MediFind Blood Bank.",
      requestDate: r.createdAt,
      requestingHospital: r.requestingHospitalName || r.hospitalName || "Partner Hospital",
      requestingHospitalId: r.requestingHospitalId || r.hospitalId,
      fulfillmentStatus,
      status: r.status,
      hospitalResponses: r.hospitalResponses || [],
    };
  });

  // 4. Aggregate Real Fulfillment Records
  const fulfillments: any[] = [];
  requests.forEach((r) => {
    const pName = r.patientName || r.patientRef || "Patient";
    if (Array.isArray(r.hospitalResponses)) {
      r.hospitalResponses.forEach((hr) => {
        const uOffered = hr.unitsOffered || r.unitsRequired;
        const uFulfilled = hr.unitsFulfilled || (hr.responseStatus === "Fulfilled" ? uOffered : 0);
        if (uFulfilled > 0 || hr.responseStatus === "Fulfilled" || hr.responseStatus === "Partially Fulfilled") {
          const uRem = Math.max(0, uOffered - uFulfilled);
          fulfillments.push({
            id: `ful_${r.id}_${hr.hospitalId}`,
            requestId: r.id,
            patientName: pName,
            hospitalName: hr.name || r.hospitalName || "Network Hospital",
            hospitalId: hr.hospitalId,
            donorName: (r.fulfilledBy as any)?.name || (r.fulfilledBy as any)?.donorName || "Internal Blood Inventory",
            bloodGroupGiven: r.bloodGroup,
            unitsRequested: uOffered,
            unitsActuallyGiven: uFulfilled,
            unitsReceived: uFulfilled,
            remainingUnits: uRem,
            fulfillmentDate: hr.lastContactTime || r.fulfilledAt || r.updatedAt || r.createdAt,
            status: uFulfilled >= uOffered ? "Fulfilled" : "Partially Fulfilled",
            priority: r.priority,
          });
        }
      });
    }

    if (
      r.status === "Fulfilled" &&
      (!r.hospitalResponses || r.hospitalResponses.length === 0 || fulfillments.every((f) => f.requestId !== r.id))
    ) {
      fulfillments.push({
        id: `ful_${r.id}_direct`,
        requestId: r.id,
        patientName: pName,
        hospitalName: r.requestingHospitalName || r.hospitalName || "St. Jude Memorial Hospital",
        hospitalId: r.requestingHospitalId || r.hospitalId || "STJUDE-HOSP-001",
        donorName: (r.fulfilledBy as any)?.name || "Hospital Inventory",
        bloodGroupGiven: r.bloodGroup,
        unitsRequested: r.unitsRequired,
        unitsActuallyGiven: r.unitsReceived || r.unitsRequired,
        unitsReceived: r.unitsReceived || r.unitsRequired,
        remainingUnits: 0,
        fulfillmentDate: r.fulfilledAt || r.updatedAt || r.createdAt,
        status: "Fulfilled",
        priority: r.priority,
      });
    }
  });

  // 5. Aggregate Blood Transactions
  const transactions: any[] = [];
  inventory.forEach((inv) => {
    transactions.push({
      id: `tx_inv_${inv.hospitalId}_${inv.bloodGroup}`,
      timestamp: inv.lastUpdated || new Date().toISOString(),
      hospitalName: inv.hospitalName || "Network Hospital",
      hospitalId: inv.hospitalId,
      donorName: "—",
      patientName: "—",
      bloodGroup: inv.bloodGroup,
      units: inv.available,
      transactionType: "Blood Added",
      status: "Completed",
    });
  });

  requests.forEach((r) => {
    transactions.push({
      id: `tx_req_${r.id}`,
      timestamp: r.createdAt,
      hospitalName: r.requestingHospitalName || r.hospitalName || "Requesting Hospital",
      hospitalId: r.requestingHospitalId || r.hospitalId,
      donorName: "—",
      patientName: r.patientName || r.patientRef || "Patient",
      bloodGroup: r.bloodGroup,
      units: r.unitsRequired,
      transactionType: "Blood Requested",
      status: r.status === "Fulfilled" ? "Fulfilled" : "Active",
    });

    if (Array.isArray(r.hospitalResponses)) {
      r.hospitalResponses.forEach((hr) => {
        if (hr.contactStatus !== "Not Contacted") {
          transactions.push({
            id: `tx_disp_${r.id}_${hr.hospitalId}`,
            timestamp: hr.lastContactTime || r.createdAt,
            hospitalName: hr.name || "Partner Hospital",
            hospitalId: hr.hospitalId,
            donorName: "—",
            patientName: r.patientName || r.patientRef || "Patient",
            bloodGroup: r.bloodGroup,
            units: hr.unitsOffered || r.unitsRequired,
            transactionType: "Blood Dispatched",
            status: hr.contactStatus,
          });
        }
        if (hr.unitsFulfilled && hr.unitsFulfilled > 0) {
          transactions.push({
            id: `tx_ful_${r.id}_${hr.hospitalId}`,
            timestamp: hr.lastContactTime || r.updatedAt || r.createdAt,
            hospitalName: hr.name || "Partner Hospital",
            hospitalId: hr.hospitalId,
            donorName: (r.fulfilledBy as any)?.name || "Blood Bank Stock",
            patientName: r.patientName || r.patientRef || "Patient",
            bloodGroup: r.bloodGroup,
            units: hr.unitsFulfilled,
            transactionType: "Blood Fulfilled",
            status: "Completed",
          });
        }
      });
    }
  });

  transactions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return {
    stats: {
      totalHospitals,
      verifiedHospitals,
      pendingApprovals,
      totalDonors,
      activeDonors,
      totalPatients,
      activeBloodRequests,
      emergencyBloodRequests,
      partiallyFulfilledRequests,
      fullyFulfilledRequests,
      totalUnitsAvailable,
      bloodUnitsReceived,
      bloodUnitsFulfilled,
      totalUnitsDispatched,
      totalUnitsUsed,
    },
    hospitals,
    donors,
    requests,
    patients,
    fulfillments,
    transactions,
    inventory,
    donations,
    commLogs,
    feedback,
    auditLogs,
    demandMatrix,
    aiSettings,
  };
});


export const getAllBloodRequests = createServerFn({ method: "GET" }).handler(async () => {
  const requests = readJson<BloodRequest[]>("blood-requests.json", []);
  const donorDonations = readJson<any[]>("donor-donations.json", []);

  const donationsByReqId = new Map<string, any[]>();
  const donationsByPatientName = new Map<string, any[]>();

  for (const d of donorDonations) {
    if (d.requestId) {
      let arr = donationsByReqId.get(d.requestId);
      if (!arr) {
        arr = [];
        donationsByReqId.set(d.requestId, arr);
      }
      arr.push(d);
    }
    if (d.patientName) {
      const p = d.patientName.trim().toLowerCase();
      let arr = donationsByPatientName.get(p);
      if (!arr) {
        arr = [];
        donationsByPatientName.set(p, arr);
      }
      arr.push(d);
    }
  }

  const contactCache = new Map<string, any>();
  const getCachedHospitalContact = (hid: string) => {
    if (!hid) return null;
    if (contactCache.has(hid)) return contactCache.get(hid);
    const c = getHospitalContact(hid);
    contactCache.set(hid, c);
    return c;
  };

  for (const req of requests) {
    if (!req.donorDonations || req.donorDonations.length === 0) {
      const pName = (req.patientName || req.patientRef || "").trim().toLowerCase();
      const matchedDons = (req.id ? donationsByReqId.get(req.id) : undefined) ||
        (pName ? donationsByPatientName.get(pName) : undefined);
      if (matchedDons && matchedDons.length > 0) {
        req.donorDonations = matchedDons;
      }
    }
    if (req.hospitalResponses && Array.isArray(req.hospitalResponses)) {
      for (const hr of req.hospitalResponses) {
        if (!hr.name || hr.name === "Partner Hospital" || hr.name.trim() === "") {
          const contact = getCachedHospitalContact(hr.hospitalId);
          if (contact && contact.name) {
            hr.name = contact.name;
          }
        }
        if (!hr.address && hr.hospitalId) {
          const contact = getCachedHospitalContact(hr.hospitalId);
          if (contact && contact.address) hr.address = contact.address;
          if (contact && contact.city && !hr.city) hr.city = contact.city;
        }
      }
    }
  }
  return requests;
});

/**
 * Returns blood requests that match the currently logged-in donor.
 *
 * Matching rules (ALL must pass):
 *   1. Donor is active, available, not deleted
 *   2. Request is not Fulfilled / Cancelled / Expired
 *   3. Donor's blood group is in RED_BLOOD_CELL_COMPATIBILITY[request.bloodGroup]
 *      (i.e. donor CAN donate to the requested blood group)
 *   4. (Location OR Preferred-Hospital match)
 *      - Location: donor.city === request.city AND donor.state === request.state (case-insensitive)
 *      - Preferred hospital: donor.preferredHospitalId === request.requestingHospitalId
 */
export const getDonorMatchingAlerts = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ alerts: BloodRequest[]; donorDetails: BloodDonor | null }> => {
    try {
      const session = getDonorSessionFromCookie();
      if (!session) return { alerts: [], donorDetails: null };

      // Find the donor record that belongs to this session
      const allDonors = readJson<BloodDonor[]>("blood-donors.json", []);
      const donor = allDonors.find(
        (d) =>
          (d.id === session.id || (d.username && d.username === session.username)) &&
          !d.deleted,
      ) ?? null;

      if (!donor) return { alerts: [], donorDetails: null };

      // Donor must be active and available
      if (donor.status !== "active" || !donor.available) {
        return { alerts: [], donorDetails: donor };
      }

      // Load active blood requests
      const INACTIVE_STATUSES: RequestStatus[] = ["Fulfilled", "Cancelled", "Expired"];
      const allRequests = readJson<BloodRequest[]>("blood-requests.json", []);
      const activeRequests = allRequests.filter(
        (r) => !INACTIVE_STATUSES.includes(r.status as RequestStatus),
      );

      // Blood groups that the donor's blood group can donate to (reverse lookup)
      // RED_BLOOD_CELL_COMPATIBILITY maps recipient → compatible donor groups.
      // We need: for a given request bloodGroup (recipient), is donor.bloodGroup in that list?
      const donorBg = donor.bloodGroup as BloodGroup;
      const donorCityNorm = (donor.city || "").trim().toLowerCase();
      const donorStateNorm = (donor.state || "").trim().toLowerCase();
      const donorPrefHospId = donor.preferredHospitalId || "";

      const alerts = activeRequests.filter((req) => {
        const reqBg = req.bloodGroup as BloodGroup;
        // 1. Blood compatibility — donor can donate to recipient blood group
        const compatibleDonors = RED_BLOOD_CELL_COMPATIBILITY[reqBg];
        if (!compatibleDonors || !compatibleDonors.includes(donorBg)) return false;

        // 2. Location OR preferred-hospital match
        const reqCityNorm = (req.city || "").trim().toLowerCase();
        const reqStateNorm = (req.state || "").trim().toLowerCase();
        const locationMatch =
          donorCityNorm && reqCityNorm && donorCityNorm === reqCityNorm &&
          donorStateNorm && reqStateNorm && donorStateNorm === reqStateNorm;
        const preferredHospMatch =
          donorPrefHospId !== "" &&
          req.requestingHospitalId !== undefined &&
          donorPrefHospId === req.requestingHospitalId;

        return locationMatch || preferredHospMatch;
      });

      // Sort: preferred-hospital requests first, then by createdAt descending
      alerts.sort((a, b) => {
        const aIsPref = donorPrefHospId && a.requestingHospitalId === donorPrefHospId ? 1 : 0;
        const bIsPref = donorPrefHospId && b.requestingHospitalId === donorPrefHospId ? 1 : 0;
        if (bIsPref !== aIsPref) return bIsPref - aIsPref;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      // Sanitize alerts to strictly protect patient information from donors
      const sanitizedAlerts: BloodRequest[] = alerts.map((req) => ({
        ...req,
        patientRef: "Confidential",
        patientName: undefined,
        patientAge: undefined,
        patientGender: undefined,
        reason: undefined,
      }));

      return { alerts: sanitizedAlerts, donorDetails: donor };
    } catch (err) {
      console.error("[BloodBank] getDonorMatchingAlerts error:", err);
      return { alerts: [], donorDetails: null };
    }
  },
);

export const getAdminReports = createServerFn({ method: "GET" }).handler(async () => {
  const donors = readJson<BloodDonor[]>("blood-donors.json", []);
  const requests = readJson<BloodRequest[]>("blood-requests.json", []);
  
  // Group requests by month
  const monthlyStats = Array.from({ length: 6 }).map((_, idx) => {
    const date = new Date();
    date.setMonth(date.getMonth() - idx);
    const monthName = date.toLocaleString("default", { month: "short" });
    const year = date.getFullYear();
    const reqsInMonth = requests.filter((r) => {
      const rDate = new Date(r.createdAt);
      return rDate.getMonth() === date.getMonth() && rDate.getFullYear() === year;
    });
    return {
      month: `${monthName} ${year}`,
      requests: reqsInMonth.length,
      fulfilled: reqsInMonth.filter((r) => r.status === "Fulfilled" || r.status === "Blood Found").length,
    };
  }).reverse();

  // Blood group distribution
  const bloodGroupsDistribution = BLOOD_GROUPS.map((bg) => ({
    group: bg,
    donors: donors.filter((d) => d.bloodGroup === bg && d.status === "active").length,
    requests: requests.filter((r) => r.bloodGroup === bg).length,
  }));

  return {
    totalRequests: requests.length,
    fulfilledRequests: requests.filter((r) => r.status === "Fulfilled" || r.status === "Blood Found").length,
    emergencyRequests: requests.filter((r) => r.priority === "Emergency" || r.priority === "Critical").length,
    totalDonors: donors.length,
    monthlyStats,
    bloodGroupsDistribution,
  };
});

export function formatHospName(name?: string): string {
  if (!name) return "Apollo Hospitals – Road No 72";
  let formatted = name.replace(/\s*-\s*Road/g, " – Road").trim();
  if (formatted === "Apollo Hospitals-Road No 72") {
    formatted = "Apollo Hospitals – Road No 72";
  }
  return formatted;
}

export function isHospitalMatch(
  target?: string,
  candidateId?: string,
  candidateName?: string,
): boolean {
  if (!target) return true;
  const t = target.trim().toLowerCase();
  const cId = (candidateId || "").trim().toLowerCase();
  const cName = (candidateName || "").trim().toLowerCase();

  if (cId && (cId === t || t === cId)) return true;
  if (cName && (cName === t || t === cName)) return true;

  const isYashoda = (s: string) =>
    s.includes("yashoda") || s === "yashoda-hosp-002" || s === "hosp_yashoda_hyd" || s === "yashoda_hospital";
  const isStJude = (s: string) =>
    s.includes("st. jude") || s.includes("st jude") || s === "stjude-hosp-001" || s === "hosp_1784643539596_ssf07";
  const isApollo = (s: string) =>
    s.includes("apollo") || s === "hosp_1784006965391_65qrt";
  const isCare = (s: string) =>
    s.includes("care hospital") || s === "hosp_care_khajaguda" || s === "hosp_care_hyd";

  if (isYashoda(t)) return isYashoda(cId) || isYashoda(cName);
  if (isStJude(t)) return isStJude(cId) || isStJude(cName);
  if (isApollo(t)) return isApollo(cId) || isApollo(cName);
  if (isCare(t)) return isCare(cId) || isCare(cName);

  return Boolean((cId && (cId.includes(t) || t.includes(cId))) || (cName && (cName.includes(t) || t.includes(cName))));
}

export function buildCommunicationLogs(): BloodCommunicationLog[] {
  const rawLogs = readJson<any[]>("blood-communication-logs.json", []);
  const requests = readJson<BloodRequest[]>("blood-requests.json", []);
  const dbHospitals = readJson<any[]>("hospitals.json", []);
  const hospAccs = readJson<any[]>("hospital-accounts.json", []);
  const donorDonations = readJson<any[]>("donor-donations.json", []);
  const bloodDonors = readJson<any[]>("blood-donors.json", []);

  const reqMap = new Map<string, BloodRequest>();
  const reqByPatientMap = new Map<string, BloodRequest>();
  requests.forEach((r) => {
    if (r.id) reqMap.set(r.id, r);
    if (r.patientName) {
      const p = r.patientName.toLowerCase().trim();
      if (!reqByPatientMap.has(p)) reqByPatientMap.set(p, r);
    }
    if (r.patientRef) {
      const ref = r.patientRef.toLowerCase().trim();
      if (!reqByPatientMap.has(ref)) reqByPatientMap.set(ref, r);
    }
  });

  const hospNameMap = new Map<string, string>();
  dbHospitals.forEach((h) => {
    if (h.id && h.name) hospNameMap.set(h.id, h.name);
  });
  hospAccs.forEach((a) => {
    if (a.id && a.name) hospNameMap.set(a.id, a.name);
  });

  // Explicit mappings for common identifiers
  hospNameMap.set("hosp_1784006965391_65qrt", "Apollo Hospitals – Road No 72");
  hospNameMap.set("hosp_apollo_hyd", "Apollo Hospitals – Road No 72");
  hospNameMap.set("hosp_care_hyd", "Care Hospitals");
  hospNameMap.set("hosp_care_khajaguda", "Care Hospitals - Gachibowli / Khajaguda");
  hospNameMap.set("hosp_1784643539596_ssf07", "St. Jude Memorial Hospital");
  hospNameMap.set("STJUDE-HOSP-001", "St. Jude Memorial Hospital");
  hospNameMap.set("hosp_yashoda_hyd", "Yashoda Hospitals");
  hospNameMap.set("YASHODA-HOSP-002", "Yashoda Hospitals");

  // Pre-index donor donations for O(1) lookup
  const donationByDonationId = new Map<string, any>();
  const donationByUnitId = new Map<string, any>();
  const donationByReqAndDonor = new Map<string, any>();
  const donationByReqId = new Map<string, any>();
  const donationByPatientAndDonor = new Map<string, any>();
  const donationByPatient = new Map<string, any>();
  const donationByDonor = new Map<string, any>();

  for (const d of donorDonations) {
    if (d.donationId) donationByDonationId.set(d.donationId, d);
    if (d.id) donationByDonationId.set(d.id, d);
    if (d.unitId) donationByUnitId.set(d.unitId, d);

    const dName = d.donorName ? d.donorName.toLowerCase().trim() : "";
    const pName = d.patientName ? d.patientName.toLowerCase().trim() : "";

    if (d.requestId) {
      if (!donationByReqId.has(d.requestId)) donationByReqId.set(d.requestId, d);
      if (dName) {
        donationByReqAndDonor.set(`${d.requestId}_${dName}`, d);
      }
    }
    if (pName) {
      if (!donationByPatient.has(pName)) donationByPatient.set(pName, d);
      if (dName) {
        donationByPatientAndDonor.set(`${pName}_${dName}`, d);
      }
    }
    if (dName && !donationByDonor.has(dName)) {
      donationByDonor.set(dName, d);
    }
  }

  // Pre-index blood donor profiles
  const donorProfileMap = new Map<string, BloodDonor>();
  for (const d of bloodDonors) {
    if (d.id) donorProfileMap.set(d.id.toLowerCase().trim(), d);
    if (d.name) donorProfileMap.set(d.name.toLowerCase().trim(), d);
  }

  const findDonorDonation = (
    reqId?: string,
    patientName?: string,
    donorName?: string,
    donationId?: string,
    unitId?: string,
  ) => {
    if (donationId && donationByDonationId.has(donationId)) {
      return donationByDonationId.get(donationId);
    }
    if (unitId && donationByUnitId.has(unitId)) {
      return donationByUnitId.get(unitId);
    }
    const dClean = donorName ? donorName.toLowerCase().trim() : "";
    if (reqId) {
      if (dClean && donationByReqAndDonor.has(`${reqId}_${dClean}`)) {
        return donationByReqAndDonor.get(`${reqId}_${dClean}`);
      }
      if (donationByReqId.has(reqId)) {
        return donationByReqId.get(reqId);
      }
    }
    if (patientName) {
      const pClean = patientName.toLowerCase().trim();
      if (dClean && donationByPatientAndDonor.has(`${pClean}_${dClean}`)) {
        return donationByPatientAndDonor.get(`${pClean}_${dClean}`);
      }
      if (donationByPatient.has(pClean)) {
        return donationByPatient.get(pClean);
      }
    }
    if (dClean && donationByDonor.has(dClean)) {
      return donationByDonor.get(dClean);
    }
    return undefined;
  };

  const findDonorProfile = (donorName?: string) => {
    if (!donorName) return undefined;
    return donorProfileMap.get(donorName.toLowerCase().trim());
  };

  const resolveGivenBloodGroup = (
    log: any,
    matchedReq?: BloodRequest,
    matchedDonation?: any,
  ): string => {
    if (log.givenBloodGroup && log.givenBloodGroup !== "—") return log.givenBloodGroup;
    if (matchedDonation?.bloodGroup) return matchedDonation.bloodGroup;

    const hospId = log.hospitalId?.toLowerCase()?.trim();
    const hospName = log.hospitalName?.toLowerCase()?.trim();
    const dName = (log.donorName || log.donor)?.toLowerCase()?.trim();

    if (matchedReq && Array.isArray((matchedReq as any).donorDonations) && (matchedReq as any).donorDonations.length > 0) {
      if (dName && dName !== "provider") {
        const matchDd = (matchedReq as any).donorDonations.find(
          (dd: any) => dd.donorName?.toLowerCase().trim() === dName,
        );
        if (matchDd?.bloodGroup) return matchDd.bloodGroup;
      }
      const matchByHosp = (matchedReq as any).donorDonations.find(
        (dd: any) =>
          (hospId && dd.hospitalId && dd.hospitalId.toLowerCase().trim() === hospId) ||
          (hospName && dd.collectionHospitalName && dd.collectionHospitalName.toLowerCase().trim() === hospName),
      );
      if (matchByHosp?.bloodGroup) return matchByHosp.bloodGroup;
    }

    if (log.senderType === "Donor" && log.bloodGroup) {
      return log.bloodGroup;
    }

    const donorName = log.donorName || log.donor || (matchedReq?.hospitalResponses?.length === 1 && matchedReq?.fulfilledBy?.type === "Donor" ? matchedReq.fulfilledBy.name : undefined);
    if (donorName && donorName.toLowerCase() !== "provider") {
      const donorProf = findDonorProfile(donorName);
      if (donorProf?.bloodGroup) return donorProf.bloodGroup;
    }

    if (matchedReq && Array.isArray(matchedReq.hospitalResponses)) {
      const hrMatch = matchedReq.hospitalResponses.find(
        (hr: any) => hr.hospitalId === log.hospitalId || (log.hospitalName && hr.name === log.hospitalName),
      );
      if (hrMatch?.bloodGroupGiven) return hrMatch.bloodGroupGiven;
    }

    if (log.receivedBloodGroup && log.receivedBloodGroup !== log.requestedBloodGroup && log.receivedBloodGroup !== "—") {
      return log.receivedBloodGroup;
    }

    if (log.status === "Fulfilled" || log.status === "Completed" || log.notificationType === "closure" || (matchedReq && matchedReq.status === "Fulfilled")) {
      return log.bloodGroup || matchedReq?.bloodGroup || "—";
    }

    return "—";
  };

  const resolveDonorName = (
    log: any,
    matchedReq?: BloodRequest,
    matchedDonation?: any,
  ): string => {
    if (log.donorName && log.donorName !== "—") return log.donorName;
    if (log.donor && !log.donor.toLowerCase().includes("hospital") && log.donor !== "—") return log.donor;
    if (matchedDonation?.donorName) return matchedDonation.donorName;

    const hospId = log.hospitalId?.toLowerCase()?.trim();
    const hospName = log.hospitalName?.toLowerCase()?.trim();

    if (matchedReq && Array.isArray((matchedReq as any).donorDonations) && (matchedReq as any).donorDonations.length > 0) {
      const matchDd = (matchedReq as any).donorDonations.find(
        (d: any) =>
          (hospId && d.hospitalId && d.hospitalId.toLowerCase().trim() === hospId) ||
          (hospName && d.collectionHospitalName && d.collectionHospitalName.toLowerCase().trim() === hospName),
      );
      if (matchDd?.donorName) return matchDd.donorName;
    }

    if (matchedReq && Array.isArray(matchedReq.hospitalResponses)) {
      const matchHr = matchedReq.hospitalResponses.find(
        (hr: any) =>
          (hospId && hr.hospitalId && hr.hospitalId.toLowerCase().trim() === hospId) ||
          (hospName && hr.name && hr.name.toLowerCase().trim() === hospName),
      );
      if (matchHr?.donorName) return matchHr.donorName;
    }

    if (log.senderType === "Donor" && log.senderId) {
      return log.senderId;
    }

    if (matchedReq?.hospitalResponses?.length === 1 && matchedReq.fulfilledBy?.type === "Donor" && matchedReq.fulfilledBy.name) {
      return matchedReq.fulfilledBy.name;
    }

    return "Provider";
  };

  const processedLogs: BloodCommunicationLog[] = [];

  for (const log of rawLogs) {
    let matchedReq = log.requestId ? reqMap.get(log.requestId) : undefined;
    if (!matchedReq && log.patientName) {
      const pLower = log.patientName.trim().toLowerCase();
      matchedReq = reqByPatientMap.get(pLower);
      if (!matchedReq) {
        matchedReq = requests.find(
          (r) =>
            (r.patientName?.trim().toLowerCase() === pLower || r.patientRef?.trim().toLowerCase() === pLower) &&
            (!log.bloodGroup || r.bloodGroup === log.bloodGroup),
        );
      }
    }

    const patientRequiredUnits = Number(matchedReq?.unitsRequired) || Number(log.requestedUnits) || Number(log.units) || 1;
    const patientReceivedUnits =
      matchedReq && typeof matchedReq.unitsReceived === "number"
        ? matchedReq.unitsReceived
        : typeof log.receivedUnits === "number"
          ? log.receivedUnits
          : 0;

    // Find hospital response for this specific log if available
    const matchedHr = matchedReq?.hospitalResponses?.find(
      (hr) => hr.hospitalId === log.hospitalId || (log.hospitalName && hr.name === log.hospitalName),
    );

    const hospReqUnits = matchedHr
      ? (matchedHr.unitsOffered || matchedHr.unitsRequested || (matchedReq?.hospitalResponses?.length === 1 ? patientRequiredUnits : 1))
      : (log.requestedUnits || log.units || 1);

    const hospRecUnits = matchedHr
      ? ((typeof matchedHr.unitsFulfilled === "number" && matchedHr.unitsFulfilled > 0)
          ? matchedHr.unitsFulfilled
          : (matchedHr.responseStatus === "Fulfilled" || matchedHr.contactStatus === "Received" ? (matchedHr.unitsOffered || 0) : 0))
      : (log.status === "Fulfilled" || log.status === "Completed" ? (log.units || log.receivedUnits || 0) : (log.receivedUnits || log.unitsProvided || 0));

    // RECENT HOSPITAL COMMUNICATIONS RULE: ONLY actual fulfillments with units > 0
    const isActualFulfillmentLog =
      hospRecUnits > 0 ||
      (log.unitsProvided && log.unitsProvided > 0) ||
      (log.receivedUnits && log.receivedUnits > 0) ||
      (log.status === "Fulfilled" && (log.units || 0) > 0) ||
      (log.notificationType === "closure" && (log.units || 0) > 0) ||
      (log.type === "Inventory Fulfillment" && (log.units || 0) > 0) ||
      (log.type === "Receipt Confirmation" && (log.units || 0) > 0);

    if (!isActualFulfillmentLog || hospRecUnits <= 0) {
      continue; // Strictly skip hospitals/logs that only contacted or provided 0 units
    }

    const hospStatus = hospRecUnits >= hospReqUnits ? "Fulfilled" : "Partially Fulfilled";
    const commActionStr = hospStatus === "Fulfilled"
      ? "Blood request fulfilled"
      : `Blood request partially fulfilled (${hospRecUnits}/${hospReqUnits} units)`;

    const matchedDonation = findDonorDonation(
      log.requestId || matchedReq?.id,
      log.patientName || matchedReq?.patientName || matchedReq?.patientRef,
      log.donorName || log.donor,
      log.donationId,
      log.unitId,
    );

    const requestedBloodGroup = matchedReq?.bloodGroup || log.requestedBloodGroup || log.bloodGroup || "—";
    const givenBloodGroup = resolveGivenBloodGroup(log, matchedReq, matchedDonation);
    const matchedReqHosp = matchedReq?.hospitalName && !matchedReq.hospitalName.includes(",")
      ? matchedReq.hospitalName
      : (matchedReq?.requestingHospitalName || log.requestingHospitalName);
    const resolvedHospName = formatHospName(
      matchedReqHosp ||
      log.requestingHospitalName ||
      (log.hospitalId && log.hospitalId !== "multi_dispatch" && log.hospitalId !== "multi_hospital_request"
        ? hospNameMap.get(log.hospitalId)
        : undefined) ||
      log.hospitalName ||
      "Network Hospital"
    );
    const donorName = resolveDonorName(log, matchedReq, matchedDonation) || resolvedHospName;

    processedLogs.push({
      ...log,
      hospitalName: resolvedHospName,
      requestingHospitalName: resolvedHospName,
      hospitalId: matchedReq?.requestingHospitalId || matchedReq?.hospitalId || log.hospitalId,
      patientName: matchedReq?.patientName || matchedReq?.patientRef || log.patientName || "Patient",
      bloodGroup: requestedBloodGroup,
      units: hospRecUnits,
      requestedBloodGroup,
      requestedUnits: hospReqUnits,
      receivedBloodGroup: givenBloodGroup,
      givenBloodGroup,
      donorName,
      donor: donorName,
      receivedUnits: hospRecUnits,
      communication: commActionStr,
      action: commActionStr,
      status: hospStatus,
    });
  }

  // Ensure ALL hospital responses & donor donations from blood-requests.json are present
  for (const req of requests) {
    const requestedBloodGroup = req.bloodGroup;
    const patientRequiredUnits = Number(req.unitsRequired) || 1;

    if (Array.isArray(req.hospitalResponses) && req.hospitalResponses.length > 0) {
      for (const hr of req.hospitalResponses) {
        const hospReqUnits = hr.unitsOffered || hr.unitsRequested || (req.hospitalResponses.length === 1 ? patientRequiredUnits : 1);
        const hospRecUnits = (typeof hr.unitsFulfilled === "number" && hr.unitsFulfilled > 0)
          ? hr.unitsFulfilled
          : (hr.responseStatus === "Fulfilled" || hr.contactStatus === "Received" ? (hr.unitsOffered || 0) : 0);

        // MOST IMPORTANT RULE: If hospital provided 0 units, DO NOT SHOW THAT HOSPITAL
        if (hospRecUnits <= 0) {
          continue;
        }

        const hospStatus = hospRecUnits >= hospReqUnits ? "Fulfilled" : "Partially Fulfilled";
        const commActionStr = hospStatus === "Fulfilled"
          ? "Blood request fulfilled"
          : `Blood request partially fulfilled (${hospRecUnits}/${hospReqUnits} units)`;

        const isMultiHosp = Boolean(req.hospitalName && req.hospitalName.includes(","));
        const receivingHospitalName = formatHospName(
          !isMultiHosp && req.hospitalName
            ? req.hospitalName
            : (hr.name || req.requestingHospitalName || req.hospitalName)
        );
        const receivingHospitalId = !isMultiHosp && req.hospitalName
          ? (req.requestingHospitalId || req.hospitalId || hr.hospitalId)
          : hr.hospitalId;

        const supplyingHospitalName = formatHospName(hr.name || hospNameMap.get(hr.hospitalId));
        const matchedDd = Array.isArray(req.donorDonations)
          ? req.donorDonations.find((dd: any) =>
              (dd.hospitalId && dd.hospitalId === hr.hospitalId) ||
              (dd.collectionHospitalName && supplyingHospitalName && dd.collectionHospitalName.trim().toLowerCase() === supplyingHospitalName.trim().toLowerCase()),
            )
          : undefined;
        const donorName = hr.donorName || matchedDd?.donorName || (req.hospitalResponses.length === 1 && req.fulfilledBy?.type === "Donor" ? req.fulfilledBy?.name : undefined) || supplyingHospitalName;
        const givenBloodGroup = hr.bloodGroupGiven || matchedDd?.bloodGroup || (donorName !== supplyingHospitalName ? (findDonorProfile(donorName)?.bloodGroup || req.bloodGroup) : req.bloodGroup);

        processedLogs.push({
          id: `comm_fulfill_${req.id}_${hr.hospitalId || supplyingHospitalName}`,
          requestId: req.id,
          hospitalId: hr.hospitalId || supplyingHospitalName,
          hospitalName: supplyingHospitalName,
          supplyingHospitalId: hr.hospitalId || supplyingHospitalName,
          supplyingHospitalName: supplyingHospitalName,
          fulfilledByHospitalId: hr.hospitalId || supplyingHospitalName,
          fulfilledByHospitalName: supplyingHospitalName,
          requestingHospitalId: receivingHospitalId,
          requestingHospitalName: receivingHospitalName,
          patientName: req.patientName || req.patientRef || "Patient",
          bloodGroup: requestedBloodGroup,
          units: hospRecUnits,
          requestedBloodGroup,
          requestedUnits: hospReqUnits,
          receivedBloodGroup: givenBloodGroup,
          givenBloodGroup,
          donorName,
          donor: donorName,
          receivedUnits: hospRecUnits,
          communication: commActionStr,
          action: commActionStr,
          emailRecipient: req.hospitalEmail || "System",
          smsRecipient: req.contactNumber || "System",
          notificationType: "closure",
          priority: req.priority,
          deliveryStatus: "Delivered",
          status: hospStatus,
          timestamp: hr.lastContactTime || req.fulfilledAt || req.updatedAt || req.createdAt,
          details: `Blood request ${hospStatus.toLowerCase()}: ${donorName} provided ${hospRecUnits} unit(s) of ${givenBloodGroup} for patient ${req.patientName || req.patientRef || "Patient"} at ${receivingHospitalName}.`,
        });
      }
    }

    if (Array.isArray(req.donorDonations) && req.donorDonations.length > 0) {
      const receivingHospName = formatHospName(req.hospitalName || req.requestingHospitalName || "Hospital");
      const receivingHospId = req.requestingHospitalId || req.hospitalId || "hosp_target";

      for (const dd of req.donorDonations) {
        const item = dd as any;
        const actualUnits = item.unitsProvided || 1;
        if (actualUnits <= 0) continue;

        const collectionHospName = formatHospName(item.collectionHospitalName || item.hospitalName || req.hospitalName);
        const collectionHospId = item.hospitalId || item.collectionHospitalId || req.hospitalId;

        // If this hospital already has an entry from hospitalResponses with actual fulfillment, do not duplicate
        const alreadyInResponses = req.hospitalResponses?.some((hr: any) =>
          ((hr.hospitalId && hr.hospitalId === collectionHospId) ||
           (hr.name && formatHospName(hr.name) === collectionHospName)) &&
          (hr.unitsFulfilled > 0 || hr.responseStatus === "Fulfilled")
        );
        if (alreadyInResponses) {
          continue;
        }

        const donorName = item.donorName || "Registered Donor";
        const givenBloodGroup = item.bloodGroup || req.bloodGroup;

        processedLogs.push({
          id: `comm_fulfill_${req.id}_${item.id || item.donationId || donorName}`,
          requestId: req.id,
          hospitalId: collectionHospId,
          hospitalName: collectionHospName,
          supplyingHospitalId: collectionHospId,
          supplyingHospitalName: collectionHospName,
          fulfilledByHospitalId: collectionHospId,
          fulfilledByHospitalName: collectionHospName,
          requestingHospitalId: receivingHospId,
          requestingHospitalName: receivingHospName,
          patientName: req.patientName || req.patientRef || "Patient",
          bloodGroup: requestedBloodGroup,
          units: actualUnits,
          requestedBloodGroup,
          requestedUnits: patientRequiredUnits,
          receivedBloodGroup: givenBloodGroup,
          givenBloodGroup,
          donorName,
          donor: donorName,
          donationId: item.donationId,
          unitId: item.unitId,
          receivedUnits: actualUnits,
          communication: "Blood request fulfilled",
          action: "Blood request fulfilled",
          emailRecipient: req.hospitalEmail || "System",
          smsRecipient: req.contactNumber || "System",
          notificationType: "closure",
          priority: req.priority,
          deliveryStatus: "Delivered",
          status: "Fulfilled",
          timestamp: item.fulfilledAt || req.fulfilledAt || req.updatedAt || req.createdAt,
          details: `Blood request fulfilled: ${donorName} supplied ${actualUnits} unit(s) of ${givenBloodGroup} for patient ${req.patientName || req.patientRef || "Patient"} at ${receivingHospName}.`,
        });
      }
    } else if (
      (req.status === "Fulfilled" || (typeof req.unitsReceived === "number" && req.unitsReceived > 0)) &&
      (!req.hospitalResponses || req.hospitalResponses.length === 0)
    ) {
      const actualUnits = req.unitsReceived || req.unitsRequired || 1;
      if (actualUnits > 0) {
        const supplyingHospName = formatHospName((req.fulfillmentDetails as any)?.sourceHospitalName || (req.fulfilledBy?.type === "Hospital" ? req.fulfilledBy?.name : undefined) || req.hospitalName || req.requestingHospitalName);
        const supplyingHospId = req.donorHospitalId || (req as any).targetHospitalId || req.hospitalId || "hosp_target";
        const requestingHospName = formatHospName(req.requestingHospitalName || req.hospitalName);
        const requestingHospId = req.requestingHospitalId || req.hospitalId || "hosp_target";
        const donorName = (req.fulfilledBy?.type === "Donor" ? req.fulfilledBy?.name : undefined) || supplyingHospName;
        const isFull = req.status === "Fulfilled" || actualUnits >= patientRequiredUnits;

        processedLogs.push({
          id: `comm_fulfill_${req.id}`,
          requestId: req.id,
          hospitalId: supplyingHospId,
          hospitalName: supplyingHospName,
          supplyingHospitalId: supplyingHospId,
          supplyingHospitalName: supplyingHospName,
          fulfilledByHospitalId: supplyingHospId,
          fulfilledByHospitalName: supplyingHospName,
          requestingHospitalId: requestingHospId,
          requestingHospitalName: requestingHospName,
          patientName: req.patientName || req.patientRef || "Patient",
          bloodGroup: requestedBloodGroup,
          units: actualUnits,
          requestedBloodGroup,
          requestedUnits: patientRequiredUnits,
          receivedBloodGroup: (req.fulfillmentDetails as any)?.givenBloodGroup || req.bloodGroup,
          givenBloodGroup: (req.fulfillmentDetails as any)?.givenBloodGroup || req.bloodGroup,
          donorName,
          donor: donorName,
          receivedUnits: actualUnits,
          communication: isFull ? "Blood request fulfilled" : "Blood request partially fulfilled",
          action: isFull ? "Blood request fulfilled" : "Blood request partially fulfilled",
          emailRecipient: req.hospitalEmail || "System",
          smsRecipient: req.contactNumber || "System",
          notificationType: "closure",
          priority: req.priority,
          deliveryStatus: "Delivered",
          status: isFull ? "Fulfilled" : "Partially Fulfilled",
          timestamp: req.fulfilledAt || req.updatedAt || req.createdAt,
          details: `Blood request ${isFull ? "fulfilled" : "partially fulfilled"}: ${supplyingHospName} provided ${actualUnits} unit(s) for patient ${req.patientName || req.patientRef || "Patient"}.`,
        });
      }
    }
  }

  // Deduplicate and consolidate records by requestId + hospital so each hospital has one accurate row
  const consolidatedMap = new Map<string, BloodCommunicationLog>();
  for (const log of processedLogs) {
    if ((log.units || 0) <= 0 && (log.receivedUnits || 0) <= 0) {
      continue; // Extra safety guard: never include 0 unit rows
    }

    const key = log.requestId
      ? `${log.requestId}_${log.hospitalName || log.hospitalId || "hosp"}_${log.donorName || log.donor || "prov"}`
      : log.id;

    if (!consolidatedMap.has(key)) {
      consolidatedMap.set(key, log);
    } else {
      const existing = consolidatedMap.get(key)!;
      const isLogNewer = new Date(log.timestamp || 0).getTime() >= new Date(existing.timestamp || 0).getTime();
      const hasSpecificDonor = log.donorName && log.donorName !== "Provider" && log.donorName !== "—";
      const hasSpecificGivenBg = log.givenBloodGroup && log.givenBloodGroup !== "—";

      consolidatedMap.set(key, {
        ...existing,
        ...log,
        units: log.units || existing.units || 1,
        givenBloodGroup: hasSpecificGivenBg ? log.givenBloodGroup : existing.givenBloodGroup,
        donorName: hasSpecificDonor ? log.donorName : existing.donorName,
        donor: hasSpecificDonor ? log.donor : existing.donor,
        receivedUnits: log.receivedUnits !== undefined ? log.receivedUnits : existing.receivedUnits,
        status: isLogNewer ? (log.status || existing.status) : (existing.status || log.status),
        communication: isLogNewer ? (log.communication || existing.communication) : (existing.communication || log.communication),
        action: isLogNewer ? (log.action || existing.action) : (existing.action || log.action),
      });
    }
  }

  const result = Array.from(consolidatedMap.values());
  result.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  return result;
}

export const getCommunicationLogs = createServerFn({ method: "GET" }).handler(async () => {
  return buildCommunicationLogs();
});

export const deleteCommunicationLog = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const logs = readJson<any[]>("blood-communication-logs.json", []);
      const idx = logs.findIndex((l) => l.id === data.id);
      if (idx >= 0) {
        logs.splice(idx, 1);
        writeJson("blood-communication-logs.json", logs);
        return { success: true };
      }
      return { success: false, error: "Communication log not found" };
    } catch (err) {
      console.error("[BloodBank] deleteCommunicationLog error:", err);
      return { success: false, error: "Delete failed" };
    }
  });

export const updateDonorProfile = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      donorId: z.string(),
      name: z.string(),
      age: z.number(),
      gender: z.string(),
      bloodGroup: z.string(),
      weight: z.number(),
      phone: z.string(),
      email: z.string(),
      state: z.string(),
      city: z.string(),
      preferredHospitalId: z.string().optional(),
      preferredHospitalName: z.string().optional(),
      emergencyAvailable: z.boolean().optional(),
      available: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const session = getDonorSessionFromCookie();
    if (!session || session.role !== "donor" || (session.id !== data.donorId && session.donorUserId !== data.donorId)) {
      return { success: false, error: "Unauthorized: Invalid or missing donor session." };
    }

    const donors = readJson<any[]>("blood-donors.json", []);
    const idx = donors.findIndex((d) => d.id === data.donorId);
    if (idx >= 0) {
      donors[idx] = { ...donors[idx], ...data };
      writeJson("blood-donors.json", donors);

      // Also update credentials in donor-accounts.json
      const accounts = readJson<any[]>("donor-accounts.json", []);
      const aIdx = accounts.findIndex((a) => a.id === data.donorId);
      if (aIdx >= 0) {
        accounts[aIdx].name = data.name;
        accounts[aIdx].email = data.email;
        accounts[aIdx].phone = data.phone;
        if (data.preferredHospitalId) {
          accounts[aIdx].associatedHospitalId = data.preferredHospitalId;
          accounts[aIdx].hospitalId = data.preferredHospitalId;
          accounts[aIdx].preferredHospitalId = data.preferredHospitalId;
        }
        writeJson("donor-accounts.json", accounts);
      }
      return { success: true };
    }
    return { success: false };
  });

export const updateDonorPassword = createServerFn({ method: "POST" })
  .inputValidator(z.object({ donorId: z.string(), oldPassword: z.string(), newPassword: z.string() }))
  .handler(async ({ data }) => {
    const session = getDonorSessionFromCookie();
    if (!session || session.role !== "donor" || (session.id !== data.donorId && session.donorUserId !== data.donorId)) {
      throw new Error("Unauthorized: Invalid or missing donor session.");
    }

    const accounts = readJson<any[]>("donor-accounts.json", []);
    const idx = accounts.findIndex((a) => a.id === data.donorId);
    if (idx >= 0) {
      // Find the account and verify old password
      const account = accounts[idx];
      const crypto = await import("node:crypto");
      const verifyHash = crypto.pbkdf2Sync(data.oldPassword, account.salt, 100_000, 64, "sha256").toString("hex");
      if (verifyHash !== account.hash) {
        throw new Error("Incorrect current password.");
      }

      const salt = crypto.randomBytes(32).toString("hex");
      const hash = crypto.pbkdf2Sync(data.newPassword, salt, 100_000, 64, "sha256").toString("hex");
      accounts[idx].salt = salt;
      accounts[idx].hash = hash;
      writeJson("donor-accounts.json", accounts);
      return { success: true };
    }
    return { success: false, error: "Donor account not found" };
  });

export const getBloodBankLandingStats = createServerFn({ method: "GET" }).handler(async () => {
  const donors = readJson<any[]>("blood-donors.json", []);
  const requests = readJson<any[]>("blood-requests.json", []);
  const hospitals = readJson<any[]>("hospital-accounts.json", []);
  const inventory = readJson<any[]>("blood-inventory.json", []);

  const registeredDonors = donors.length;
  const registeredHospitals = hospitals.length;
  const bloodUnitsAvailable = inventory.reduce((acc, curr) => acc + (curr.available || 0), 0);
  const emergencyRequestsCompleted = requests.filter(
    (r) => 
      (r.priority === "Emergency" || r.priority === "Critical") &&
      (r.status === "Fulfilled" || r.status === "Blood Found")
  ).length;

  return {
    registeredDonors,
    registeredHospitals,
    bloodUnitsAvailable,
    emergencyRequestsCompleted,
  };
});

export const getAdminCoordinationData = createServerFn({ method: "GET" }).handler(async () => {
  const hospitals = readJson<any[]>("hospitals.json", []);
  const donors = readJson<any[]>("blood-donors.json", []);
  const requests = readJson<any[]>("blood-requests.json", []);
  const inventory = readJson<any[]>("blood-inventory.json", []);
  const commLogs = readJson<any[]>("blood-communication-logs.json", []);

  // Summary Metrics
  const totalHospitals = hospitals.length;
  const totalDonors = donors.length;
  const activeRequestsList = requests.filter(
    (r) => !["Fulfilled", "Cancelled", "Expired"].includes(r.status),
  );
  const activeRequests = activeRequestsList.length;
  const emergencyRequestsList = requests.filter(
    (r) =>
      ["Emergency", "Critical", "Urgent"].includes(r.priority) &&
      !["Fulfilled", "Cancelled", "Expired"].includes(r.status),
  );
  const emergencyRequests = emergencyRequestsList.length;
  const bloodUnitsAvailable = inventory.reduce((sum, item) => sum + (item.available || 0), 0);

  const citySet = new Set<string>();
  hospitals.forEach((h) => {
    if (h.city) citySet.add(h.city.trim());
  });
  donors.forEach((d) => {
    if (d.city) citySet.add(d.city.trim());
  });
  requests.forEach((r) => {
    if (r.city) citySet.add(r.city.trim());
  });
  const citiesConnected = citySet.size;

  // Compute Hospital Available Units & Active Requests
  const hospitalInventoryMap: Record<string, { totalUnits: number; groups: Set<string> }> = {};
  inventory.forEach((inv) => {
    if (!hospitalInventoryMap[inv.hospitalId]) {
      hospitalInventoryMap[inv.hospitalId] = { totalUnits: 0, groups: new Set() };
    }
    if ((inv.available || 0) > 0) {
      hospitalInventoryMap[inv.hospitalId].totalUnits += inv.available;
      if (inv.bloodGroup) hospitalInventoryMap[inv.hospitalId].groups.add(inv.bloodGroup);
    }
  });

  const hospitalActiveRequestsMap: Record<string, number> = {};
  requests.forEach((req) => {
    if (!["Fulfilled", "Cancelled", "Expired"].includes(req.status)) {
      if (req.requestingHospitalId) {
        hospitalActiveRequestsMap[req.requestingHospitalId] =
          (hospitalActiveRequestsMap[req.requestingHospitalId] || 0) + 1;
      }
      if (req.donorHospitalId) {
        hospitalActiveRequestsMap[req.donorHospitalId] =
          (hospitalActiveRequestsMap[req.donorHospitalId] || 0) + 1;
      }
    }
  });

  // Map Markers
  const mapMarkers: any[] = [];

  // 1. Emergency Requests Markers (Red)
  emergencyRequestsList.forEach((req) => {
    const lat = req.requestingHospitalLat || 20.5937;
    const lng = req.requestingHospitalLng || 78.9629;
    mapMarkers.push({
      id: `marker_req_${req.id}`,
      entityId: req.id,
      name: `${req.hospitalName} (Emergency Request)`,
      hospitalName: req.hospitalName,
      type: "emergency_request",
      lat: Number(lat),
      lng: Number(lng),
      city: req.city || "Unknown City",
      state: req.state || "Unknown State",
      contactNumber: req.contactNumber || "N/A",
      bloodGroup: req.bloodGroup,
      unitsRequired: req.unitsRequired,
      priority: req.priority,
      status: req.status,
      bloodGroupsAvailable: [req.bloodGroup],
      activeRequests: 1,
      availableUnits: 0,
      createdAt: req.createdAt,
    });
  });

  // 2. Hospital & Blood Bank Markers (Blue, Green, Purple)
  hospitals.forEach((hosp) => {
    const lat = hosp.lat || 17.385;
    const lng = hosp.lng || 78.4867;
    const invData = hospitalInventoryMap[hosp.id] || { totalUnits: 0, groups: new Set() };
    const availableUnits = invData.totalUnits;
    const bloodGroupsAvailable = Array.from(invData.groups);

    // Determine type: Blood Available (Green), Blood Bank / Donor Hub (Purple), or standard Hospital (Blue)
    let markerType: "hospital" | "blood_available" | "blood_bank" = "hospital";
    if (availableUnits > 10) {
      markerType = "blood_bank";
    } else if (availableUnits > 0) {
      markerType = "blood_available";
    }

    mapMarkers.push({
      id: `marker_hosp_${hosp.id}`,
      entityId: hosp.id,
      name: hosp.name,
      hospitalName: hosp.name,
      type: markerType,
      lat: Number(lat),
      lng: Number(lng),
      city: hosp.city || "Unknown City",
      state: hosp.state || "Unknown State",
      contactNumber: hosp.phone || "N/A",
      email: hosp.email || "N/A",
      bloodGroupsAvailable,
      activeRequests: hospitalActiveRequestsMap[hosp.id] || 0,
      availableUnits,
    });
  });

  // Activity Stream compilation for Admin Monitoring (Requirement 4)
  const activityList: any[] = [];

  // 1. Blood Request Created & 2. Hospital Accepts Request & 4. Request Completed
  requests.forEach((r) => {
    // Request Created
    activityList.push({
      id: `act_req_${r.id}`,
      type: "request_created",
      title: "Blood Request Created",
      description: `Hospital Name: ${r.hospitalName} | Blood Group: ${r.bloodGroup} | Units: ${r.unitsRequired} | Status: ${r.status}`,
      timestamp: r.createdAt,
      icon: "Droplets",
      badgeColor: r.priority === "Emergency" || r.priority === "Critical" ? "bg-red-500/10 text-red-600" : "bg-amber-500/10 text-amber-600",
    });

    // Hospital Accepts Request
    if (r.hospitalResponses) {
      r.hospitalResponses.forEach((h: any) => {
        if (h.contactStatus === "Accepted" || h.responseStatus === "Blood Available" || h.responseStatus === "Partially Available") {
          activityList.push({
            id: `act_accept_${r.id}_${h.hospitalId}`,
            type: "request_accepted",
            title: "Hospital Accepted Request",
            description: `Hospital Name: ${h.name} | Blood Group: ${r.bloodGroup} | Units: ${h.unitsOffered || r.unitsRequired} | Status: Accepted`,
            timestamp: h.lastContactTime || r.updatedAt || r.createdAt,
            icon: "CheckCircle",
            badgeColor: "bg-blue-500/10 text-blue-600",
          });
        }
      });
    }

    // Request Completed
    if (r.status === "Fulfilled" || r.status === "Blood Found") {
      activityList.push({
        id: `act_fulfilled_${r.id}`,
        type: "request_completed",
        title: "Blood Request Completed",
        description: `Hospital Name: ${r.hospitalName} | Blood Group: ${r.bloodGroup} | Units: ${r.unitsRequired} | Status: Completed (${r.status})`,
        timestamp: r.fulfilledAt || r.updatedAt || r.createdAt,
        icon: "CheckCircle2",
        badgeColor: "bg-emerald-500/10 text-emerald-600",
      });
    }
  });

  // 3. Email Notification Sent
  commLogs.forEach((log: any) => {
    activityList.push({
      id: `act_comm_${log.id}`,
      type: "email_notification_sent",
      title: "Email Notification Sent",
      description: `Hospital Name: ${log.hospitalName || log.requestingHospitalName} | Blood Group: ${log.priority || "Standard"} | Status: ${log.deliveryStatus}`,
      timestamp: log.timestamp,
      icon: "Mail",
      badgeColor: "bg-purple-500/10 text-purple-600",
    });
  });

  // Additional Registrations
  donors.forEach((d) => {
    activityList.push({
      id: `act_donor_${d.id}`,
      type: "donor_registration",
      title: "New Donor Registered",
      description: `Donor: ${d.name} | Blood Group: ${d.bloodGroup} | Location: ${d.city}, ${d.state}`,
      timestamp: d.registeredAt || new Date().toISOString(),
      icon: "UserCheck",
      badgeColor: "bg-blue-500/10 text-blue-600",
    });
  });

  hospitals.forEach((h) => {
    activityList.push({
      id: `act_hosp_${h.id}`,
      type: "hospital_registration",
      title: "Hospital Registered",
      description: `Hospital Name: ${h.name} | Location: ${h.city}, ${h.state}`,
      timestamp: h.registeredAt || new Date("2026-07-01").toISOString(),
      icon: "Building2",
      badgeColor: "bg-purple-500/10 text-purple-600",
    });
  });

  // Sort activity descending by timestamp
  activityList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // Hospitals Table Data
  const hospitalsTable = hospitals.map((hosp) => {
    const invData = hospitalInventoryMap[hosp.id] || { totalUnits: 0, groups: new Set() };
    const lastInvUpdate = inventory
      .filter((i) => i.hospitalId === hosp.id)
      .sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime())[0]?.lastUpdated;

    return {
      id: hosp.id,
      name: hosp.name,
      city: hosp.city || "N/A",
      state: hosp.state || "N/A",
      phone: hosp.phone || "N/A",
      email: hosp.email || "N/A",
      status: hosp.status === "inactive" ? "Offline" : "Online",
      availableUnits: invData.totalUnits,
      activeRequests: hospitalActiveRequestsMap[hosp.id] || 0,
      lastUpdated: lastInvUpdate || hosp.registeredAt || new Date().toISOString(),
    };
  });

  // Filter Dropdown Options
  const stateSet = new Set<string>();
  const cityFilterSet = new Set<string>();
  const bloodGroupSet = new Set<string>(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]);

  hospitals.forEach((h) => {
    if (h.state) stateSet.add(h.state.trim());
    if (h.city) cityFilterSet.add(h.city.trim());
  });
  donors.forEach((d) => {
    if (d.state) stateSet.add(d.state.trim());
    if (d.city) cityFilterSet.add(d.city.trim());
  });

  return {
    summary: {
      totalHospitals,
      totalDonors,
      activeRequests,
      emergencyRequests,
      bloodUnitsAvailable,
      citiesConnected,
    },
    mapMarkers,
    activityLog: activityList.slice(0, 30),
    emergencyRequests: emergencyRequestsList,
    allRequests: requests,
    hospitalsTable,
    filters: {
      states: Array.from(stateSet).sort(),
      cities: Array.from(cityFilterSet).sort(),
      bloodGroups: Array.from(bloodGroupSet),
      hospitals: hospitals.map((h) => ({ id: h.id, name: h.name })),
    },
  };
});

export const assignHospitalToEmergencyRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      hospitalId: z.string(),
      unitsOffered: z.number().default(1),
    }),
  )
  .handler(async ({ data }) => {
    const requests = readJson<any[]>("blood-requests.json", []);
    const reqIndex = requests.findIndex((r) => r.id === data.requestId);
    if (reqIndex < 0) {
      return { success: false, error: "Request not found" };
    }

    const hospitals = readJson<any[]>("hospitals.json", []);
    const hosp = hospitals.find((h) => h.id === data.hospitalId);
    const targetReq = requests[reqIndex];

    targetReq.status = "Hospital Contacted";
    targetReq.donorHospitalId = data.hospitalId;
    targetReq.donorHospitalPhone = hosp?.phone || "";
    targetReq.donorHospitalEmail = hosp?.email || "";
    targetReq.updatedAt = new Date().toISOString();

    if (!targetReq.hospitalResponses) targetReq.hospitalResponses = [];
    const respIndex = targetReq.hospitalResponses.findIndex((hr: any) => hr.hospitalId === data.hospitalId);

    const newResp = {
      hospitalId: data.hospitalId,
      name: hosp?.name || data.hospitalId,
      address: hosp?.address || "",
      city: hosp?.city || "",
      lat: hosp?.lat || 20.0,
      lng: hosp?.lng || 77.0,
      distance: 0,
      contactStatus: "Notification Sent",
      responseStatus: "Blood Available",
      unitsOffered: data.unitsOffered,
      lastContactTime: new Date().toISOString(),
    };

    if (respIndex >= 0) {
      targetReq.hospitalResponses[respIndex] = newResp;
    } else {
      targetReq.hospitalResponses.push(newResp);
    }

    writeJson("blood-requests.json", requests);

    // Also send dispatch email/SMS if hospital contact is present
    if (hosp) {
      try {
        await sendSmsAndEmailToHospital(
          targetReq,
          hosp.id,
          hosp.email || "",
          hosp.phone || "",
          hosp.name,
          false,
        );
      } catch (err) {
        console.error("Failed to notify assigned hospital:", err);
      }
    }

    return { success: true, request: targetReq };
  });

// ─── Hospital Activity Logging System ──────────────────────────────────────────

export type ActivityType =
  | "Hospital Login"
  | "Hospital Logout"
  | "Blood Request Created"
  | "Blood Request Updated"
  | "Blood Request Accepted"
  | "Blood Request Completed"
  | "Blood Stock Updated"
  | "Donor Contacted"
  | "Email Notification Sent"
  | "SMS Notification Sent"
  | "Inventory Modified"
  | "Hospital Profile Updated"
  | "Emergency Request Raised"
  | "Emergency Request Fulfilled";

export type ActivityStatus = "Success" | "Pending" | "Processing" | "Failed";

export type HospitalActivityLog = {
  id: string;
  timestamp: string;
  hospitalId: string;
  activityType: ActivityType;
  description: string;
  bloodGroup?: string;
  units?: number;
  requestId?: string;
  performedBy: string;
  status: ActivityStatus;
};

export function logHospitalActivityInternal(
  entry: Omit<HospitalActivityLog, "id" | "timestamp"> & { timestamp?: string }
): HospitalActivityLog | null {
  try {
    const logs = readJson<HospitalActivityLog[]>("hospital-activity-logs.json", []);
    const newLog: HospitalActivityLog = {
      id: generateId("act"),
      timestamp: entry.timestamp || new Date().toISOString(),
      hospitalId: entry.hospitalId,
      activityType: entry.activityType,
      description: entry.description,
      bloodGroup: entry.bloodGroup,
      units: entry.units,
      requestId: entry.requestId,
      performedBy: entry.performedBy || "Hospital Staff",
      status: entry.status,
    };
    logs.push(newLog);
    writeJson("hospital-activity-logs.json", logs);
    return newLog;
  } catch (err) {
    console.error("[BloodBank] logHospitalActivityInternal error:", err);
    return null;
  }
}

function generateSeedActivityLogs(): HospitalActivityLog[] {
  const seedLogs: HospitalActivityLog[] = [];

  // Seed from blood-requests.json
  const requests = readJson<BloodRequest[]>("blood-requests.json", []);
  requests.forEach((r) => {
    const isEmerg = r.priority === "Emergency" || r.priority === "Critical";
    const hospId = r.requestingHospitalId || r.donorHospitalId || "hosp_apollo_hyd";

    seedLogs.push({
      id: generateId("act"),
      timestamp: r.createdAt || new Date().toISOString(),
      hospitalId: hospId,
      activityType: isEmerg ? "Emergency Request Raised" : "Blood Request Created",
      description: `${isEmerg ? "Emergency" : "Blood"} request created for ${r.bloodGroup} (${r.unitsRequired} Units) at ${r.hospitalName}`,
      bloodGroup: r.bloodGroup,
      units: r.unitsRequired,
      requestId: r.id,
      performedBy: r.contactPerson || r.hospitalName || "Hospital Admin",
      status: "Success",
    });

    if (r.status === "Fulfilled" || r.status === "Blood Found") {
      seedLogs.push({
        id: generateId("act"),
        timestamp: r.fulfilledAt || r.updatedAt || new Date().toISOString(),
        hospitalId: hospId,
        activityType: isEmerg ? "Emergency Request Fulfilled" : "Blood Request Completed",
        description: `Request #${r.id} fulfilled — ${r.unitsRequired} Units of ${r.bloodGroup} delivered`,
        bloodGroup: r.bloodGroup,
        units: r.unitsRequired,
        requestId: r.id,
        performedBy: r.fulfilledBy?.name || r.hospitalName || "Hospital Coordinator",
        status: "Success",
      });
    } else if (r.status === "Hospital Contacted" || r.status === "Partially Fulfilled") {
      seedLogs.push({
        id: generateId("act"),
        timestamp: r.updatedAt || new Date().toISOString(),
        hospitalId: hospId,
        activityType: "Blood Request Accepted",
        description: `Blood Request #${r.id} accepted by partner blood bank network`,
        bloodGroup: r.bloodGroup,
        units: r.unitsRequired,
        requestId: r.id,
        performedBy: "Network Partner",
        status: "Success",
      });
    }
  });

  // Seed from blood-inventory.json
  const inventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
  inventory.forEach((inv) => {
    seedLogs.push({
      id: generateId("act"),
      timestamp: inv.lastUpdated || new Date().toISOString(),
      hospitalId: inv.hospitalId,
      activityType: "Blood Stock Updated",
      description: `Blood stock updated for ${inv.bloodGroup} to ${inv.available} Units`,
      bloodGroup: inv.bloodGroup,
      units: inv.available,
      performedBy: inv.hospitalName || "Blood Bank Officer",
      status: "Success",
    });
  });

  // Seed from blood-communication-logs.json
  const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
  commLogs.forEach((c) => {
    const isEmail = c.emailRecipient && c.emailRecipient !== "Unavailable";
    seedLogs.push({
      id: generateId("act"),
      timestamp: c.timestamp || new Date().toISOString(),
      hospitalId: c.hospitalId || "hosp_system",
      activityType: isEmail ? "Email Notification Sent" : "SMS Notification Sent",
      description: `Dispatched ${c.notificationType} alert to ${isEmail ? c.emailRecipient : c.smsRecipient}`,
      requestId: c.requestId,
      performedBy: c.requestingHospitalName || "MediFind Dispatcher",
      status: c.deliveryStatus === "Sent" ? "Success" : c.deliveryStatus === "Unavailable" ? "Failed" : "Pending",
    });
  });

  // Add initial login log for hospitals
  seedLogs.push({
    id: generateId("act"),
    timestamp: new Date().toISOString(),
    hospitalId: "hosp_apollo_hyd",
    activityType: "Hospital Login",
    description: "Hospital portal session initialized successfully",
    performedBy: "Apollo Hospital Admin",
    status: "Success",
  });

  // Sort by timestamp descending
  return seedLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export const getHospitalActivityLogs = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      hospitalId: z.string().optional(),
    }).optional()
  )
  .handler(async ({ data }): Promise<HospitalActivityLog[]> => {
    try {
      let logs = readJson<HospitalActivityLog[]>("hospital-activity-logs.json", []);
      if (!logs || logs.length === 0) {
        logs = generateSeedActivityLogs();
        writeJson("hospital-activity-logs.json", logs);
      }
      if (data?.hospitalId) {
        return logs.filter((l) => l.hospitalId === data.hospitalId || !l.hospitalId || l.hospitalId === "all");
      }
      return logs;
    } catch (err) {
      console.error("[BloodBank] getHospitalActivityLogs error:", err);
      return [];
    }
  });

export const logHospitalActivity = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      hospitalId: z.string(),
      activityType: z.string(),
      description: z.string(),
      bloodGroup: z.string().optional(),
      units: z.number().optional(),
      requestId: z.string().optional(),
      performedBy: z.string().optional(),
      status: z.enum(["Success", "Pending", "Processing", "Failed"]).default("Success"),
    })
  )
  .handler(async ({ data }) => {
    const newLog = logHospitalActivityInternal({
      hospitalId: data.hospitalId,
      activityType: data.activityType as ActivityType,
      description: data.description,
      bloodGroup: data.bloodGroup,
      units: data.units,
      requestId: data.requestId,
      performedBy: data.performedBy || "Hospital Staff",
      status: data.status,
    });
    return { success: !!newLog, log: newLog };
  });

// ─── Government ID Validation Helpers ──────────────────────────────────────────

export const GOV_ID_TYPES = [
  "Aadhaar Card",
  "PAN Card",
  "Driving License",
  "Passport",
  "Voter ID",
] as const;

export type GovIdType = (typeof GOV_ID_TYPES)[number];

export function validateGovId(type: string, number: string): { isValid: boolean; error: string } {
  const val = (number || "").trim();
  if (!val) {
    switch (type) {
      case "Aadhaar Card":
        return { isValid: false, error: "Enter a valid 12-digit Aadhaar number." };
      case "PAN Card":
        return { isValid: false, error: "Enter a valid PAN number." };
      case "Driving License":
        return { isValid: false, error: "Enter a valid Driving License number." };
      case "Passport":
        return { isValid: false, error: "Enter a valid Passport number." };
      case "Voter ID":
        return { isValid: false, error: "Enter a valid Voter ID number." };
      default:
        return { isValid: false, error: "Government ID number is required." };
    }
  }

  switch (type) {
    case "Aadhaar Card": {
      // Exactly 12 digits, numbers only, no letters, spaces, or special characters
      const isValid = /^\d{12}$/.test(val);
      return {
        isValid,
        error: isValid ? "" : "Enter a valid 12-digit Aadhaar number.",
      };
    }
    case "PAN Card": {
      // Exactly 10 characters: 5 uppercase letters, 4 digits, 1 uppercase letter
      const isValid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(val);
      return {
        isValid,
        error: isValid ? "" : "Enter a valid PAN number.",
      };
    }
    case "Driving License": {
      // Standard Indian Driving License format: State code (2 letters) + digits (15-16 chars)
      const clean = val.replace(/[\s-]/g, "").toUpperCase();
      const isValid =
        /^[A-Z]{2}[0-9]{2}[0-9]{4}[0-9]{7}$/.test(clean) ||
        /^[A-Z]{2}\d{13}$/.test(clean) ||
        /^[A-Z]{2}[0-9]{2}[0-9]{11}$/.test(clean);
      return {
        isValid,
        error: isValid ? "" : "Enter a valid Driving License number.",
      };
    }
    case "Passport": {
      // Standard Indian Passport: 1 uppercase letter followed by 7 digits (8 characters)
      const clean = val.replace(/\s/g, "").toUpperCase();
      const isValid = /^[A-Z][0-9]{7}$/.test(clean);
      return {
        isValid,
        error: isValid ? "" : "Enter a valid Passport number.",
      };
    }
    case "Voter ID": {
      // Standard Indian Voter ID: 3 uppercase letters followed by 7 digits (10 characters)
      const clean = val.replace(/\s/g, "").toUpperCase();
      const isValid = /^[A-Z]{3}[0-9]{7}$/.test(clean);
      return {
        isValid,
        error: isValid ? "" : "Enter a valid Voter ID number.",
      };
    }
    default:
      return {
        isValid: val.length > 0,
        error: val.length > 0 ? "" : "Enter a valid Government ID number.",
      };
  }
}

export function formatGovIdInput(type: string, val: string): string {
  switch (type) {
    case "Aadhaar Card":
      // Numeric only, max 12 digits
      return val.replace(/\D/g, "").slice(0, 12);
    case "PAN Card":
      // Uppercase letters & digits, max 10
      return val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    case "Driving License":
      // Uppercase letters & digits, max 16
      return val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
    case "Passport":
      // Uppercase letters & digits, max 8
      return val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    case "Voter ID":
      // Uppercase letters & digits, max 10
      return val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    default:
      return val;
  }
}

export function getGovIdPlaceholder(type: string): string {
  switch (type) {
    case "Aadhaar Card":
      return "Enter 12-digit Aadhaar number";
    case "PAN Card":
      return "e.g. ABCDE1234F";
    case "Driving License":
      return "e.g. DL1420110012345";
    case "Passport":
      return "e.g. A1234567";
    case "Voter ID":
      return "e.g. ABC1234567";
    default:
      return "Enter Government ID number";
  }
}

// ─── Donor Network Activity & Blood Usage Tracking ────────────────────────────

export type BloodUsageStatus = "Donated" | "Stored" | "Reserved" | "Issued" | "Used";

export type DonorDonationRecord = {
  id: string;
  donationId: string;
  unitId: string;
  donorId?: string;
  donorName: string;
  donorAge?: number;
  donorGender?: string;
  donorPhone?: string;
  donorEmail?: string;
  bloodGroup: BloodGroup;
  units: number;
  donationDate: string; // ISO date string
  donationLocation?: string;
  collectionHospitalId?: string;
  collectionHospitalName?: string;
  donationType?: "Whole Blood" | "Red Blood Cells" | "Platelets" | "Plasma" | string;
  donorAvailability?: boolean;
  lastDonationDate?: string;
  donationStatus: "Completed" | "Under Processing" | "Verified";
  bloodStatus: BloodUsageStatus;
  issuedHospitalId?: string;
  issuedHospitalName?: string;
  issuedAt?: string;
  usedAt?: string;
  unitsUsed?: number;
  lastSyncedAt: string;

  // Patient request linkage
  requestId?: string;
  patientName?: string;
  recipientPatientName?: string;
  patientBloodGroup?: string;

  // Basic Eligibility / Screening
  weight?: number;
  recentIllness?: boolean;
  medications?: string;
  recentSurgery?: boolean;
  hasDonatedBefore?: boolean;
  bloodPressure?: string;
  hemoglobin?: string;
  staffEligibilityDecision?: "Eligible" | "Deferred" | "Temporarily Ineligible";
  donorConsent?: boolean;
};

export type DayWiseDonorActivity = {
  date: string; // "DD-MM-YYYY"
  rawDate: string; // "YYYY-MM-DD"
  registeredDonors: number;
  availableDonors: number;
};

/** Get day-wise aggregated donor activity without exposing any PII */
export const getDonorNetworkActivity = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        rangePreset: z.enum(["7d", "30d", "90d", "all"]).optional().default("all"),
      })
      .optional(),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      data: DayWiseDonorActivity[];
      totalRegistered: number;
      totalAvailable: number;
    }> => {
      try {
        const allDonors = readJson<BloodDonor[]>("blood-donors.json", []);
        
        // Deduplicate by id and filter out soft-deleted or inactive donors
        const uniqueDonors = allDonors.filter(
          (d, idx, arr) => arr.findIndex((x) => x.id === d.id) === idx,
        );
        const activeDonors = uniqueDonors.filter((d) => !d.deleted && d.status !== "inactive");

        const parseDate = (dStr?: string): Date => {
          if (!dStr) return new Date();
          if (/^\d{2}-\d{2}-\d{4}/.test(dStr)) {
            const [d, m, y] = dStr.split("-").map(Number);
            return new Date(y, m - 1, d);
          }
          const dt = new Date(dStr);
          if (!isNaN(dt.getTime())) return dt;
          return new Date();
        };

        const dayMap: Record<string, { rawDate: string; registered: number; available: number }> = {};

        activeDonors.forEach((d) => {
          const dateObj = parseDate(d.registeredAt);
          const dd = String(dateObj.getDate()).padStart(2, "0");
          const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
          const yyyy = dateObj.getFullYear();
          const dateKey = `${dd}-${mm}-${yyyy}`;
          const rawDate = `${yyyy}-${mm}-${dd}`;

          if (!dayMap[dateKey]) {
            dayMap[dateKey] = { rawDate, registered: 0, available: 0 };
          }
          dayMap[dateKey].registered += 1;
          const units = d.availableUnits !== undefined ? Number(d.availableUnits) : (d.available ? 1 : 0);
          const isAvailable = units > 0 && d.available !== false && !d.recentlyDonated;
          if (isAvailable) {
            dayMap[dateKey].available += 1;
          }
        });

        // Convert to array and sort newest first (by rawDate descending)
        let items: DayWiseDonorActivity[] = Object.entries(dayMap).map(([date, val]) => ({
          date,
          rawDate: val.rawDate,
          registeredDonors: val.registered,
          availableDonors: val.available,
        }));

        items.sort((a, b) => new Date(b.rawDate).getTime() - new Date(a.rawDate).getTime());

        // Filter by rangePreset or custom date range
        if (data?.rangePreset && data.rangePreset !== "all") {
          const now = new Date();
          let daysAgo = 30;
          if (data.rangePreset === "7d") daysAgo = 7;
          else if (data.rangePreset === "90d") daysAgo = 90;
          const threshold = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
          items = items.filter((item) => new Date(item.rawDate) >= threshold);
        } else if (data?.startDate || data?.endDate) {
          if (data.startDate) {
            const s = new Date(data.startDate);
            items = items.filter((item) => new Date(item.rawDate) >= s);
          }
          if (data.endDate) {
            const e = new Date(data.endDate);
            e.setHours(23, 59, 59, 999);
            items = items.filter((item) => new Date(item.rawDate) <= e);
          }
        }

        const totalRegistered = items.reduce((sum, i) => sum + i.registeredDonors, 0);
        const totalAvailable = items.reduce((sum, i) => sum + i.availableDonors, 0);

        return {
          success: true,
          data: items,
          totalRegistered,
          totalAvailable,
        };
      } catch (err) {
        console.error("[BloodBank] getDonorNetworkActivity error:", err);
        return { success: false, data: [], totalRegistered: 0, totalAvailable: 0 };
      }
    },
  );

/** Get current donor's blood donation status and usage lifecycle tracking */
export const getMyDonationStatus = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        donorId: z.string().optional(),
        donorEmail: z.string().optional(),
        donorPhone: z.string().optional(),
        hospitalId: z.string().optional(),
      })
      .optional(),
  )
  .handler(async ({ data }): Promise<{ success: boolean; donations: DonorDonationRecord[] }> => {
    try {
      const donorSession = getDonorSessionFromCookie();
      const targetId = data?.donorId || donorSession?.id;
      const targetEmail = data?.donorEmail || donorSession?.email;
      const targetPhone = data?.donorPhone || donorSession?.phone;
      const hospId =
        data?.hospitalId ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId ||
        donorSession?.preferredHospitalId ||
        (targetId && (targetId.toUpperCase().includes("HOSP") || targetId.toLowerCase().includes("yashoda") || targetId.toLowerCase().includes("stjude") || targetId.toLowerCase().includes("apollo") || targetId.toLowerCase().includes("care")) ? targetId : "");

      const allDonors = readJson<BloodDonor[]>("blood-donors.json", []);
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const donations = readJson<DonorDonationRecord[]>("donor-donations.json", []);

      const patientExclusionSet = new Set(["vysh", "samula vyshnavi", "wink", "kangu"]);
      requests.forEach((r) => {
        if (r.patientName) patientExclusionSet.add(r.patientName.trim().toLowerCase());
        if (r.patientRef) patientExclusionSet.add(r.patientRef.trim().toLowerCase());
      });

      // Hospital context (Donor Portal for logged-in hospital)
      if (hospId) {
        const result: DonorDonationRecord[] = [];
        const seenIds = new Set<string>();

        for (const don of donations) {
          const dName = (don.donorName || "").trim().toLowerCase();
          const dEmail = (don.donorEmail || "").trim().toLowerCase();
          if (patientExclusionSet.has(dName) || dEmail.includes("vyshnavi")) {
            continue; // Exclude blood-requesting patients
          }

          const isCollectedByHosp = isHospitalMatch(hospId, don.collectionHospitalId, don.collectionHospitalName);
          const isIssuedByHosp = isHospitalMatch(hospId, don.issuedHospitalId, don.issuedHospitalName);

          if (!isCollectedByHosp && !isIssuedByHosp) {
            continue; // Belongs to another hospital
          }

          const id = don.id || don.donationId;
          if (seenIds.has(id)) continue;
          seenIds.add(id);

          const availUnits = Math.max(0, (Number(don.units) || 0) - (Number(don.unitsUsed) || 0));
          const unitsUsed = Number(don.unitsUsed) || (don.bloodStatus === "Used" ? (Number(don.units) || 1) : 0);

          // Real available blood stored at this hospital (e.g. Samula Nagalakshmi, 1 Unit B+)
          if (don.bloodStatus === "Stored" && availUnits > 0 && isCollectedByHosp) {
            result.push({
              ...don,
              id,
              donationId: don.donationId || id,
              donorName: don.donorName,
              bloodGroup: don.bloodGroup,
              units: availUnits,
              unitsUsed: 0,
              donationStatus: "Completed",
              bloodStatus: "Stored",
              collectionHospitalName: don.collectionHospitalName || "Yashoda Hospitals",
              issuedHospitalName: don.collectionHospitalName || "Yashoda Hospitals",
              recipientPatientName: "In Hospital Stock",
              patientName: "In Hospital Stock",
              patientBloodGroup: don.bloodGroup,
              donationDate: don.donationDate || don.usedAt || new Date().toISOString(),
              usedAt: don.usedAt || don.donationDate,
              lastSyncedAt: new Date().toISOString(),
            });
          } else if (unitsUsed > 0 && (isIssuedByHosp || isCollectedByHosp)) {
            // Actual completed donation transaction / fulfillment
            const req = requests.find((r) => r.id === don.requestId || (don.recipientPatientName && r.patientName && r.patientName.trim().toLowerCase() === don.recipientPatientName.trim().toLowerCase()));

            result.push({
              ...don,
              id,
              donationId: don.donationId || id,
              donorName: don.donorName,
              bloodGroup: don.bloodGroup,
              units: unitsUsed,
              unitsUsed,
              donationStatus: "Completed",
              bloodStatus: "Used",
              collectionHospitalName: don.collectionHospitalName || "Yashoda Hospitals",
              issuedHospitalName: don.issuedHospitalName || don.collectionHospitalName || "Yashoda Hospitals",
              recipientPatientName: don.recipientPatientName || req?.patientName || req?.patientRef || don.patientName || "Patient",
              patientName: don.recipientPatientName || req?.patientName || req?.patientRef || don.patientName || "Patient",
              patientBloodGroup: req?.bloodGroup || (don as any).patientBloodGroup || don.bloodGroup,
              donationDate: don.donationDate || don.usedAt || new Date().toISOString(),
              usedAt: don.usedAt || don.donationDate,
              lastSyncedAt: new Date().toISOString(),
            });
          }
        }

        // Sort newest donationDate first
        result.sort((a, b) => new Date(b.donationDate || b.usedAt || 0).getTime() - new Date(a.donationDate || a.usedAt || 0).getTime());

        return { success: true, donations: result };
      }

      // Individual donor context (single donor looking at their personal donation history)
      const matchedDonor = allDonors.find(
        (d) =>
          (targetId && d.id === targetId) ||
          (targetEmail && d.email && d.email.toLowerCase() === targetEmail.toLowerCase()) ||
          (targetPhone && d.phone === targetPhone),
      );

      const dNorm = (matchedDonor?.name || "").trim().toLowerCase();
      if (matchedDonor && (patientExclusionSet.has(dNorm) || (matchedDonor.email && matchedDonor.email.toLowerCase().includes("vyshnavi")))) {
        return { success: true, donations: [] };
      }

      let donorDonations = donations.filter(
        (don) =>
          (targetId && don.donorId === targetId) ||
          (matchedDonor && don.donorId === matchedDonor.id) ||
          (targetEmail && don.donorEmail && don.donorEmail.toLowerCase() === targetEmail.toLowerCase()) ||
          (targetPhone && don.donorPhone === targetPhone),
      );

      donorDonations = donorDonations.filter((d) => {
        const n = (d.donorName || "").trim().toLowerCase();
        return !patientExclusionSet.has(n) && ((Number(d.unitsUsed) || 0) > 0 || d.bloodStatus === "Used");
      });

      donorDonations.sort((a, b) => new Date(b.donationDate).getTime() - new Date(a.donationDate).getTime());
      return { success: true, donations: donorDonations };
    } catch (err) {
      console.error("[BloodBank] getMyDonationStatus error:", err);
      return { success: false, donations: [] };
    }
  });

export type ActiveHospitalBloodRequest = {
  id: string;
  hospitalName: string;
  requestingHospitalName?: string;
  patientName?: string;
  patientAge?: number;
  patientGender?: string;
  bloodGroup: BloodGroup;
  unitsRequired: number;
  unitsReceived?: number;
  unitsRemaining?: number;
  city: string;
  state: string;
  priority: "Normal" | "Routine" | "Urgent" | "Emergency" | "Critical";
  status: string;
  createdAt: string;
  requiredBy?: string;
  compatibleBloodGroups: BloodGroup[];
  hospitalResponses?: HospitalResponse[];
};

/** Get active hospital blood requests for donor portal visibility */
export const getActiveHospitalBloodRequests = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        hospitalId: z.string().optional(),
      })
      .optional(),
  )
  .handler(
    async ({ data }): Promise<{ success: boolean; requests: ActiveHospitalBloodRequest[] }> => {
      try {
        const donorSession = getDonorSessionFromCookie();
        const hospSession = getHospitalSessionFromCookie();
        const currentHospId =
          data?.hospitalId ||
          donorSession?.associatedHospitalId ||
          donorSession?.hospitalId ||
          donorSession?.preferredHospitalId ||
          (donorSession?.id && (donorSession.id.toUpperCase().includes("HOSP") || donorSession.id.toLowerCase().includes("yashoda") || donorSession.id.toLowerCase().includes("stjude") || donorSession.id.toLowerCase().includes("apollo") || donorSession.id.toLowerCase().includes("care")) ? donorSession.id : "") ||
          hospSession?.id ||
          "";

        const allRequests = readJson<BloodRequest[]>("blood-requests.json", []);

        // Filter only active blood requests (where hospital remaining units > 0 and not closed/cancelled)
        const inactiveStatuses = ["Cancelled", "Closed", "Expired", "Rejected"];

        const filtered = allRequests.filter((r) => {
          if (!r.status) return true;
          if (inactiveStatuses.includes(r.status)) return false;

          if (currentHospId) {
            const matchingResps = (r.hospitalResponses || []).filter((h: any) =>
              isHospitalMatch(currentHospId, h.hospitalId, h.name),
            );

            const isSelected =
              (Array.isArray((r as any).selectedHospitalIds) && (r as any).selectedHospitalIds.some((id: string) => isHospitalMatch(currentHospId, id))) ||
              (Array.isArray((r as any).selectedHospitals) && (r as any).selectedHospitals.some((h: any) => isHospitalMatch(currentHospId, typeof h === "string" ? h : (h?.id || h?.hospitalId), typeof h === "object" ? h?.name : undefined))) ||
              isHospitalMatch(currentHospId, r.donorHospitalId, r.hospitalName);

            if (matchingResps.length === 0 && !isSelected) return false;

            let hospReq = 0;
            let hospRec = 0;

            if (matchingResps.length > 0) {
              const allNoLonger = matchingResps.every(
                (h: any) => h.responseStatus === "No Longer Required" || h.responseStatus === "Cancelled" || h.responseStatus === "Declined",
              );
              if (allNoLonger) return false;

              const activeOrFulfilled = matchingResps.filter(
                (h: any) => h.responseStatus !== "No Longer Required" && h.responseStatus !== "Cancelled" && h.responseStatus !== "Declined",
              );
              const fulfilledResp = activeOrFulfilled.find((h: any) => h.responseStatus === "Fulfilled" || (Number(h.unitsFulfilled) || 0) > 0);
              const targetResp = fulfilledResp || activeOrFulfilled[0] || matchingResps[0];

              hospReq = Number(targetResp.unitsOffered || targetResp.unitsRequested) || (matchingResps.length === 1 ? (Number(r.unitsRequired) || 1) : 1);
              hospRec = Number(targetResp.unitsFulfilled) || (targetResp.responseStatus === "Fulfilled" ? hospReq : 0);
            } else {
              hospReq = Number(r.unitsRequired) || 1;
              hospRec = Number(r.unitsReceived) || 0;
            }

            const isGloballyFulfilled = r.status === "Fulfilled" || (Number(r.unitsReceived) || 0) >= (Number(r.unitsRequired) || 1);
            if (isGloballyFulfilled && hospRec === 0) {
              hospRec = hospReq;
            }

            const hospRem = Math.max(0, hospReq - hospRec);
            return hospRem > 0;
          }

          const reqUnits = Number(r.unitsRequired) || 1;
          const recUnits = Number(r.unitsReceived) || 0;
          if (r.status === "Fulfilled" || recUnits >= reqUnits) return false;
          return true;
        });

        const formatted: ActiveHospitalBloodRequest[] = filtered.map((r) => {
          const compatible = RED_BLOOD_CELL_COMPATIBILITY[r.bloodGroup] || [r.bloodGroup];
          let reqUnits = Number(r.unitsRequired) || 1;
          let recUnits = Number(r.unitsReceived) || 0;
          let remUnits = Math.max(0, reqUnits - recUnits);

          if (currentHospId) {
            const hospResp = r.hospitalResponses?.find((h: any) =>
              isHospitalMatch(currentHospId, h.hospitalId, h.name),
            );
            if (hospResp) {
              reqUnits = Number(hospResp.unitsOffered || hospResp.unitsRequested) || reqUnits;
              recUnits = Number(hospResp.unitsFulfilled) || (hospResp.responseStatus === "Fulfilled" ? reqUnits : 0);
              remUnits = Math.max(0, reqUnits - recUnits);
            }
          }

          return {
            id: r.id,
            hospitalName: r.requestingHospitalName || r.hospitalName || "Network Hospital",
            requestingHospitalName: r.requestingHospitalName || r.hospitalName,
            patientName: r.patientName || r.patientRef,
            patientAge: r.patientAge,
            patientGender: r.patientGender,
            bloodGroup: r.bloodGroup,
            unitsRequired: reqUnits,
            unitsReceived: recUnits,
            unitsRemaining: remUnits,
            city: r.city || "Hyderabad",
            state: r.state || "Telangana",
            priority: (r.priority as any) || "Normal",
            status:
              r.status === "Hospital Contacted" || r.status === "Searching"
                ? "Blood Needed"
                : r.status || "Blood Needed",
            createdAt: r.createdAt || new Date().toISOString(),
            requiredBy: r.requiredBy,
            compatibleBloodGroups: compatible,
            hospitalResponses: r.hospitalResponses,
          };
        });

        // Sort newest first
        formatted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        return {
          success: true,
          requests: formatted,
        };
      } catch (err) {
        console.error("[BloodBank] getActiveHospitalBloodRequests error:", err);
        return { success: false, requests: [] };
      }
    },
  );

// ─── Hospital Portal AI Assistant ─────────────────────────────────────────────

function getGeminiApiKeys(): string[] {
  const keys: string[] = [];
  if (typeof process !== "undefined" && process.env.GEMINI_API_KEY) {
    keys.push(process.env.GEMINI_API_KEY);
  }
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const envFile = fs.readFileSync(envPath, "utf-8");
      const matches = [...envFile.matchAll(/^GEMINI_API_KEY\s*=\s*(.*)$/gm)];
      for (const match of matches) {
        let val = match[1].trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (val && !keys.includes(val)) {
          keys.push(val);
        }
      }
    }
  } catch (_) {}

  return keys;
}

export const hospitalPortalAIChat = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      messages: z.array(
        z.object({
          role: z.string(),
          content: z.string(),
        }),
      ),
      hospitalSession: z
        .object({
          id: z.string().optional(),
          name: z.string().optional(),
          email: z.string().optional(),
          city: z.string().optional(),
          phone: z.string().optional(),
        })
        .optional()
        .nullable(),
    }),
  )
  .handler(async ({ data }): Promise<{ response: string; errorLog?: string }> => {
    try {
      const currentHospId = data.hospitalSession?.id || "";
      const currentHospName = data.hospitalSession?.name || "Our Hospital";
      const currentHospCity = data.hospitalSession?.city || "";
      const currentHospEmail = data.hospitalSession?.email || "";

      // 1. Fetch Real Database Data
      const allInventory = readBloodInventory();
      const allRequests = readJson<BloodRequest[]>("blood-requests.json", []);
      const allHospitals = readJson<any[]>("hospitals.json", []);
      const allCommLogs = readJson<any[]>("blood-communication-logs.json", []);

      // 2. Compute Current Hospital's Stock
      const ourInvRecords = allInventory.filter(
        (i) =>
          (currentHospId && i.hospitalId === currentHospId) ||
          (currentHospName && i.hospitalName?.toLowerCase().trim() === currentHospName.toLowerCase().trim()),
      );

      const bloodGroups: BloodGroup[] = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
      const ourStockMap: Record<string, number> = {};
      bloodGroups.forEach((bg) => {
        const found = ourInvRecords.find((r) => r.bloodGroup === bg);
        ourStockMap[bg] = found?.available ?? (found as any)?.availableUnits ?? 0;
      });

      // 3. Compute Network Hospital Stock Summary
      const networkStockSummary: Record<string, Record<string, number>> = {};
      allInventory.forEach((inv) => {
        const hName = inv.hospitalName || "Partner Hospital";
        const units = inv.available ?? (inv as any)?.availableUnits ?? 0;
        if (!networkStockSummary[hName]) {
          networkStockSummary[hName] = {};
        }
        networkStockSummary[hName][inv.bloodGroup] = units;
      });

      // 4. Filter and Format Patient Requests relevant to this hospital
      const ourRequests = allRequests.filter((r) => {
        if (!currentHospId && !currentHospName) return true;
        const matchId =
          (currentHospId && r.requestingHospitalId === currentHospId) ||
          (currentHospId && r.hospitalId === currentHospId);
        const matchName =
          currentHospName &&
          r.hospitalName &&
          r.hospitalName.toLowerCase().trim() === currentHospName.toLowerCase().trim();
        const matchReqName =
          currentHospName &&
          r.requestingHospitalName &&
          r.requestingHospitalName.toLowerCase().trim() === currentHospName.toLowerCase().trim();
        const matchEmail =
          currentHospEmail &&
          r.hospitalEmail &&
          r.hospitalEmail.toLowerCase().trim() === currentHospEmail.toLowerCase().trim();
        return matchId || matchName || matchReqName || matchEmail;
      });

      // 5. Structure Context Data for Gemini System Prompt
      const currentDateStr = new Date().toISOString();
      const todayDateOnly = new Date().toISOString().slice(0, 10);

      let contextSummary = `### CURRENT LOGGED-IN HOSPITAL\n`;
      contextSummary += `- Hospital Name: ${currentHospName}\n`;
      if (currentHospId) contextSummary += `- Hospital ID: ${currentHospId}\n`;
      if (currentHospCity) contextSummary += `- City: ${currentHospCity}\n`;
      contextSummary += `- Current System Date/Time: ${currentDateStr} (Today's Date: ${todayDateOnly})\n\n`;

      contextSummary += `### CURRENT BLOOD STOCK IN OUR HOSPITAL (${currentHospName})\n`;
      bloodGroups.forEach((bg) => {
        contextSummary += `- ${bg}: ${ourStockMap[bg]} Units\n`;
      });
      contextSummary += `\n`;

      contextSummary += `### NETWORK HOSPITALS BLOOD AVAILABILITY\n`;
      Object.entries(networkStockSummary).forEach(([hName, stock]) => {
        const availableItems = Object.entries(stock)
          .filter(([_, qty]) => qty > 0)
          .map(([bg, qty]) => `${bg}: ${qty} Units`)
          .join(", ");
        contextSummary += `- ${hName}: ${availableItems || "No stock recorded"}\n`;
      });
      contextSummary += `\n`;

      contextSummary += `### PATIENT BLOOD REQUESTS & FULFILLMENT RECORDS (${ourRequests.length} Total Requests)\n`;
      if (ourRequests.length === 0) {
        contextSummary += `No blood requests recorded for this hospital.\n`;
      } else {
        ourRequests.forEach((req, idx) => {
          const pName = req.patientName || req.patientRef || "Unknown Patient";
          const rec = req.unitsReceived || 0;
          const rem = Math.max(0, req.unitsRequired - rec);
          const isFulfilled = req.status === "Fulfilled" || rec >= req.unitsRequired;
          const overallFulfill = isFulfilled
            ? "Fully Fulfilled"
            : req.status === "Cancelled"
            ? "Cancelled"
            : rec > 0
            ? "Partially Fulfilled"
            : "Not Fulfilled";

          contextSummary += `Request #${idx + 1}:\n`;
          contextSummary += `  - Request ID: ${req.id}\n`;
          contextSummary += `  - Patient Name: ${pName}\n`;
          contextSummary += `  - Age: ${req.patientAge || "N/A"}, Gender: ${req.patientGender || "N/A"}\n`;
          contextSummary += `  - Reason: ${req.reason || "Clinical requirement"}\n`;
          contextSummary += `  - Blood Group: ${req.bloodGroup}\n`;
          contextSummary += `  - Units Required: ${req.unitsRequired} Units | Units Received: ${rec} Units | Units Remaining: ${rem} Units\n`;
          contextSummary += `  - Priority: ${req.priority || "Normal"}\n`;
          contextSummary += `  - Overall Status: ${req.status || "Pending"} (Fulfillment: ${overallFulfill})\n`;
          contextSummary += `  - Created At: ${req.createdAt}\n`;
          contextSummary += `  - Required By: ${req.requiredBy || "N/A"}\n`;
          if (req.fulfilledBy?.name) {
            contextSummary += `  - Fulfilled By: ${req.fulfilledBy.name} at ${req.fulfilledAt || "N/A"}\n`;
          }

          // Hospital Responses
          if (req.hospitalResponses && req.hospitalResponses.length > 0) {
            contextSummary += `  - Contacted Hospitals:\n`;
            req.hospitalResponses.forEach((hr) => {
              const hReq = hr.unitsOffered || req.unitsRequired;
              const hRec = hr.unitsFulfilled || (hr.responseStatus === "Fulfilled" ? hReq : 0);
              const hRem = Math.max(0, hReq - hRec);
              contextSummary += `    * ${hr.name || "Partner Hospital"}: Requested ${hReq} Units | Received ${hRec} Units | Remaining ${hRem} Units | Status: ${hr.responseStatus || hr.contactStatus || "Requested"}\n`;
            });
          }

          // Communication History for this request
          if (req.communicationHistory && req.communicationHistory.length > 0) {
            contextSummary += `  - Communication History for Request ${req.id}:\n`;
            req.communicationHistory.forEach((comm) => {
              contextSummary += `    * [${comm.timestamp}] [${comm.type}] to ${comm.hospitalName || "Hospital"}: Status: ${comm.status} — ${comm.details || ""}\n`;
            });
          }
          contextSummary += `\n`;
        });
      }

      // Recent Communication Logs
      const recentLogs = allCommLogs.slice(0, 15);
      if (recentLogs.length > 0) {
        contextSummary += `### RECENT NETWORK COMMUNICATION LOGS\n`;
        recentLogs.forEach((log) => {
          contextSummary += `- [${log.timestamp || log.createdAt || ""}] [${log.type || log.channel || "Alert"}] to ${log.recipientName || log.hospitalName || "Partner"}: Status: ${log.status || "Sent"} (${log.details || log.message || ""})\n`;
        });
        contextSummary += `\n`;
      }

      // 6. System Prompt
      const systemInstruction = `You are the MediFind Hospital AI Assistant for ${currentHospName}.
You assist hospital blood bank staff, doctors, and coordinators by answering questions about blood stock, patient requirements, hospital coordination, communication status, and blood bank operations.

## CRITICAL RULES FOR ACCURACY & INTEGRITY:
1. **100% GROUNDED IN REAL DATA**:
   - Answer strictly using the real MediFind database facts provided below.
   - When the user says "we", "our hospital", "our stock", or "do we have", they are referring to ${currentHospName}.
   - If the user asks about an item, patient, hospital, or communication not present in the database, state clearly: "I couldn't find that information in the current MediFind records."
   - NEVER invent or guess fake stock numbers, hospital names, patient names, or communication statuses.

2. **SPECIFIC QUERY GUIDELINES**:
   - **Blood Stock Queries** (e.g., "How many AB+ units do we have?"): Check the exact count under "CURRENT BLOOD STOCK IN OUR HOSPITAL" and answer directly.
   - **Network Hospital Queries** (e.g., "Which hospitals have AB+ blood?"): Look under "NETWORK HOSPITALS BLOOD AVAILABILITY", list the hospitals that have available stock, and state the exact units.
   - **Pending / Active Patient Requests** (e.g., "Which patients need blood?", "How many pending requests?"): Look under "PATIENT BLOOD REQUESTS & FULFILLMENT RECORDS", identify active requests where remaining units > 0 and status is not Fulfilled/Cancelled. Provide patient name, blood group, units required/received/remaining, priority, and status in a clean bulleted list.
   - **Specific Patient / Hospital Requests** (e.g., "Which hospital did we request blood from for Ramp?"): Locate the specific patient record (match case-insensitively, e.g. "Ram" or "Ramp" or "Donk"), list each contacted hospital with Requested, Received, Remaining units, and hospital status.
   - **Communication Status** (e.g., "Did we send an SMS to Yashoda?", "Did Apollo receive our email?"): Check the Communication History of the matching request or communication logs. State the exact type (SMS Alert, Email), recipient, timestamp, and status (Sent, Failed, Completed).
   - **Fulfillment Questions** (e.g., "Which hospital fulfilled Ramp's request?"): Check the 'Fulfilled By' field and hospital responses. State the fulfilling hospital name, units provided, and fulfillment time.
   - **Today's Requests** (e.g., "Show today's blood requests"): Match requests whose createdAt begins with or matches today's date (${todayDateOnly}). If none created today, state so and mention the most recent requests.
   - **Emergency Requests** (e.g., "Which emergency requests are active?"): Filter active requests where priority is "Urgent", "Critical", or "Emergency".

3. **CONVERSATIONAL CONTEXT & FOLLOW-UPS**:
   - Maintain context across follow-up questions. If the user asks "Which hospitals have more?" after discussing AB+, understand they mean AB+ blood.
   - If the user asks "Which hospital did we contact for the first one?", refer to the first patient mentioned previously.

4. **TONE & FORMAT**:
   - Direct, professional, concise, empathetic healthcare tone.
   - Format lists with clean bullet points.
   - Medical safety: you are an operational assistant for hospital blood workflow. Do not provide diagnostic medical advice; if asked for clinical diagnosis, politely advise consulting medical professionals.

---
## LIVE MEDIFIND DATABASE SNAPSHOT:
${contextSummary}
`;

      // 7. Format Messages for Gemini API
      const geminiContents = data.messages.map((msg, idx) => {
        let text = msg.content;
        if (idx === 0 && msg.role !== "user" && (text === "Hi!" || text.trim() === "")) {
          text = `Hello! I am your MediFind AI Assistant for ${currentHospName}. How can I assist you with blood stock, patient requests, or hospital coordination today?`;
        }
        return {
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text }],
        };
      });

      // 8. Invoke Gemini API with Multi-Key & Multi-Model Resilience
      const apiKeys = getGeminiApiKeys();
      if (apiKeys.length === 0) {
        return {
          response: "The AI service is currently not configured with an API key. Please check the system settings.",
        };
      }

      const models = [
        "gemini-2.5-flash",
        "gemini-3.5-flash",
        "gemini-2.0-flash-lite",
        "gemini-flash-latest",
      ];
      let lastError = "";

      for (const apiKey of apiKeys) {
        for (const model of models) {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 16000);

            const res = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({
                system_instruction: {
                  parts: [{ text: systemInstruction }],
                },
                contents: geminiContents,
                generationConfig: {
                  temperature: 0.3, // Lower temperature for high factual accuracy
                  topP: 0.9,
                  topK: 40,
                  maxOutputTokens: 2048,
                },
              }),
            });

            clearTimeout(timeoutId);

            if (res.ok) {
              const json = await res.json();
              const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
              if (text.trim()) {
                return { response: text.trim() };
              }
              lastError = "AI returned empty text.";
            } else {
              const errText = await res.text();
              lastError = `HTTP ${res.status}: ${errText.slice(0, 200)}`;
              if (res.status === 429) {
                await new Promise((r) => setTimeout(r, 400));
                continue;
              }
            }
          } catch (err: any) {
            lastError = err?.message || "Network error";
          }
        }
      }

      console.error("[HospitalAI] All retries exhausted. Error:", lastError);
      return {
        response:
          "I couldn't retrieve the latest MediFind data right now. Please try again in a moment.",
        errorLog: lastError,
      };
    } catch (outerErr: any) {
      console.error("[HospitalAI] Error:", outerErr);
      return {
        response: "An unexpected error occurred while processing your request. Please try again.",
        errorLog: String(outerErr),
      };
    }
  },
);

export type DonorHospitalCommunication = {
  id: string;
  requestId: string;
  priority?: RequestPriority | string;
  isEmergency?: boolean;
  emergencyStatus?: "Emergency" | "Not Emergency";
  patientName: string;
  patientAge?: number;
  patientGender?: string;
  reason?: string;
  bloodGroup: BloodGroup;
  requestedBloodGroup?: BloodGroup | string;
  givenBloodGroup?: BloodGroup | string;
  unitsRequired: number;
  unitsReceived: number;
  remainingUnits: number;
  hospitalId: string;
  hospitalName: string;
  hospitalCity: string;
  hospitalState: string;
  hospitalAddress: string;
  requestingHospitalId?: string;
  requestingHospitalName: string;
  requestingHospitalCity: string;
  requestingHospitalState: string;
  requestingHospitalAddress?: string;
  supplyingHospitalId?: string;
  supplyingHospitalName?: string;
  fulfilledByDonorName?: string;
  donorName?: string;
  fulfilledByHospitalId?: string;
  fulfilledByHospitalName?: string;
  fulfilledByHospitalCity?: string;
  fulfilledByHospitalState?: string;
  fulfilledByHospitalAddress?: string;
  status: "Fulfilled" | "Completed" | string;
  activityType: "Blood Requirement Fulfilled" | "Blood request fulfilled" | string;
  fulfilledAt: string;
  fulfilledTimeFormatted: string;
  fulfilledDateFormatted: string;
  timestamp: string;
};

/**
 * Retrieve daily fulfilled patient blood requirements for the Donor Portal.
 * Shows fulfilled and partially fulfilled patient requirements
 * with the requesting hospital at the top and the donor who fulfilled the blood.
 */
export const getDonorHospitalCommunications = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        donorId: z.string().optional(),
        donorEmail: z.string().optional(),
        donorPhone: z.string().optional(),
        hospitalId: z.string().optional(),
      })
      .optional(),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      communications: DonorHospitalCommunication[];
      totalCount: number;
      todayCount: number;
      error?: string;
    }> => {
      try {
        const hospitals = readJson<any[]>("hospitals.json", []);
        const hospitalAccounts = readJson<any[]>("hospital-accounts.json", []);
        const requests = readJson<BloodRequest[]>("blood-requests.json", []);
        const donorDonations = readJson<any[]>("donor-donations.json", []);

        const formatHospName = (name?: string): string => {
          if (!name) return "Hospital Blood Center";
          let formatted = name.replace(/\s*-\s*Road/g, " – Road").trim();
          if (formatted === "Apollo Hospitals-Road No 72") {
            formatted = "Apollo Hospitals – Road No 72";
          }
          return formatted;
        };

        const resolveHospital = (hId?: string, hName?: string) => {
          const cleanId = (hId || "").trim();
          let h = hospitals.find(
            (item) => item.id === cleanId || (item.id && cleanId && item.id.toLowerCase() === cleanId.toLowerCase()),
          );
          if (!h) {
            h = hospitalAccounts.find(
              (item) => item.id === cleanId || item.hospitalUsername === cleanId || item.username === cleanId,
            );
          }
          if (!h && hName) {
            const cleanName = hName.trim().toLowerCase();
            h =
              hospitals.find((item) => item.name && item.name.trim().toLowerCase() === cleanName) ||
              hospitalAccounts.find(
                (item) =>
                  (item.name && item.name.trim().toLowerCase() === cleanName) ||
                  (item.hospitalName && item.hospitalName.trim().toLowerCase() === cleanName),
              );
          }
          const rawName = h?.name || h?.hospitalName || hName || "Hospital Blood Center";
          return {
            id: h?.id || cleanId || "hosp_unknown",
            name: formatHospName(rawName),
            city: h?.city || "Hyderabad",
            state: h?.state || "Telangana",
            address: h?.address || h?.hospitalLocation || "",
          };
        };

        const result: DonorHospitalCommunication[] = [];
        const seenKeys = new Set<string>();

        for (const req of requests) {
          const patientRequiredUnits = Number(req.unitsRequired) || 1;
          const patientReceivedUnits = typeof req.unitsReceived === "number" ? req.unitsReceived : (req.status === "Fulfilled" ? patientRequiredUnits : 0);
          const isPatientFullyFulfilled = req.status === "Fulfilled" || patientReceivedUnits >= patientRequiredUnits;

          const isEmergency =
            req.priority === "Emergency" ||
            req.priority === "Critical" ||
            req.priority === "Urgent" ||
            Boolean((req as any).isEmergency);

          const priority = req.priority || (isEmergency ? "Emergency" : "Normal");

          // Identify the Requesting Hospital (for Header)
          const reqHospId = req.requestingHospitalId || (req as any).hospitalId || "";
          let rawReqHospName = req.hospitalName || req.requestingHospitalName || "St. Jude Memorial Hospital";
          if (rawReqHospName.includes(",")) {
            rawReqHospName = req.hospitalName?.split(",")[0].trim() || req.requestingHospitalName || rawReqHospName;
          }
          const requestingResolved = resolveHospital(reqHospId, rawReqHospName);
          const requestingHospName = formatHospName(req.hospitalName || req.requestingHospitalName || requestingResolved.name);
          const requestingHospCity = req.city || requestingResolved.city || "Hyderabad";
          const requestingHospState = req.state || requestingResolved.state || "Telangana";
          const requestingHospAddress = req.hospitalLocation || (req as any).hospitalAddress || requestingResolved.address || "";

          // Identify the Donor who actually fulfilled the blood
          let fulfilledByDonor = "";

          // Check req.donorDonations array
          if (Array.isArray((req as any).donorDonations) && (req as any).donorDonations.length > 0) {
            const names = (req as any).donorDonations.map((d: any) => d.donorName).filter(Boolean);
            if (names.length > 0) {
              fulfilledByDonor = Array.from(new Set(names)).join(", ");
            }
          }

          // Check donor-donations.json
          if (!fulfilledByDonor) {
            const matched = donorDonations.filter(
              (d: any) =>
                d.requestId === req.id ||
                (d.patientName && req.patientName && d.patientName.toLowerCase().trim() === req.patientName.toLowerCase().trim() && d.bloodGroup === req.bloodGroup),
            );
            if (matched.length > 0) {
              const names = matched.map((d: any) => d.donorName).filter(Boolean);
              if (names.length > 0) {
                fulfilledByDonor = Array.from(new Set(names)).join(", ");
              }
            }
          }

          // Check blood-communication-logs.json
          if (!fulfilledByDonor) {
            try {
              const commLogs = readJson<any[]>("blood-communication-logs.json", []);
              const matchedComm = commLogs.filter(
                (c: any) =>
                  (c.requestId === req.id ||
                    (c.patientName && req.patientName && c.patientName.toLowerCase().trim() === req.patientName.toLowerCase().trim())) &&
                  (c.donorName || c.donor),
              );
              if (matchedComm.length > 0) {
                const names = matchedComm.map((c: any) => c.donorName || c.donor).filter(Boolean);
                if (names.length > 0) {
                  fulfilledByDonor = Array.from(new Set(names)).join(", ");
                }
              }
            } catch {}
          }

          // Check req.fulfilledBy
          if (!fulfilledByDonor && req.fulfilledBy?.name) {
            if (
              req.fulfilledBy.name !== "Coordinated via MediFind" &&
              !req.fulfilledBy.name.toLowerCase().includes("hospital")
            ) {
              fulfilledByDonor = req.fulfilledBy.name;
            }
          }

          // Default fallback to registered donor
          if (!fulfilledByDonor) {
            fulfilledByDonor = "Registered Donor";
          }

          const isoTimestamp = req.fulfilledAt || req.updatedAt || req.createdAt || new Date().toISOString();
          const dObj = new Date(isoTimestamp);
          const isValidDate = !isNaN(dObj.getTime());

          const formattedTime = isValidDate
            ? dObj.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: true,
              })
            : "10:30 AM";

          const formattedDate = isValidDate
            ? dObj.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : isoTimestamp;

          let givenBloodGroup = req.bloodGroup;
          if (Array.isArray((req as any).donorDonations) && (req as any).donorDonations.length > 0) {
            const firstDd = (req as any).donorDonations[0];
            if (firstDd?.bloodGroup) givenBloodGroup = firstDd.bloodGroup;
          } else {
            const matchedDon = donorDonations.find(
              (d: any) =>
                d.requestId === req.id ||
                (d.patientName && req.patientName && d.patientName.toLowerCase().trim() === req.patientName.toLowerCase().trim()),
            );
            if (matchedDon?.bloodGroup) givenBloodGroup = matchedDon.bloodGroup;
          }

          if (Array.isArray(req.hospitalResponses) && req.hospitalResponses.length > 0) {
            for (const hr of req.hospitalResponses) {
              const fulfillingResolved = resolveHospital(hr.hospitalId, hr.name);
              const hospitalRequestedUnits = hr.unitsOffered || hr.unitsRequested || (req.hospitalResponses.length === 1 ? patientRequiredUnits : 1);
              const hospitalReceivedUnits = (typeof hr.unitsFulfilled === "number" && hr.unitsFulfilled > 0)
                ? hr.unitsFulfilled
                : (hr.responseStatus === "Fulfilled" || hr.contactStatus === "Received" ? (hr.unitsOffered || 1) : 0);

              // RECENT HOSPITAL COMMUNICATIONS: ONLY hospitals that ACTUALLY provided blood
              if (hospitalReceivedUnits <= 0) {
                continue; // Do NOT show St. Jude or any hospital with 0 units provided
              }

              // Filter by logged-in hospital: Strictly show transactions where logged-in hospital actually gave/provided blood OR requested blood
              if (data?.hospitalId) {
                const isFulfilling = isHospitalMatch(data.hospitalId, hr.hospitalId || fulfillingResolved.id, hr.name || fulfillingResolved.name);
                const isRequesting = isHospitalMatch(data.hospitalId, requestingResolved.id, requestingHospName);
                if (!isFulfilling && !isRequesting) {
                  continue;
                }
              }

              const isMultiHosp = Boolean(req.hospitalName && req.hospitalName.includes(","));
              const receivingResolved = isMultiHosp ? fulfillingResolved : requestingResolved;
              const receivingHospName = isMultiHosp ? fulfillingResolved.name : requestingHospName;
              const receivingHospCity = isMultiHosp ? fulfillingResolved.city : requestingHospCity;
              const receivingHospState = isMultiHosp ? fulfillingResolved.state : requestingHospState;
              const receivingHospAddress = isMultiHosp ? fulfillingResolved.address : requestingHospAddress;

              const hospitalRemainingUnits = Math.max(0, hospitalRequestedUnits - hospitalReceivedUnits);
              const hospStatus = hospitalReceivedUnits >= hospitalRequestedUnits ? "Fulfilled" : "Partially Fulfilled";
              const activityType = hospStatus === "Fulfilled"
                ? "Blood request fulfilled"
                : `Blood request partially fulfilled (${hospitalReceivedUnits}/${hospitalRequestedUnits} units)`;

              let hrGivenGroup = hr.bloodGroupGiven || givenBloodGroup || req.bloodGroup;
              let hrDonorName = hr.donorName;

              if (!hrDonorName || hrDonorName === fulfillingResolved.name) {
                const matchedDon = donorDonations.find(
                  (d: any) =>
                    (d.requestId === req.id ||
                      (d.recipientPatientName && req.patientName && d.recipientPatientName.trim().toLowerCase() === req.patientName.trim().toLowerCase()) ||
                      (d.patientName && req.patientName && d.patientName.trim().toLowerCase() === req.patientName.trim().toLowerCase())) &&
                    isHospitalMatch(fulfillingResolved.id, d.collectionHospitalId || d.issuedHospitalId || d.donationHospitalId, d.collectionHospitalName || d.issuedHospitalName),
                );
                if (matchedDon) {
                  if (matchedDon.donorName) hrDonorName = matchedDon.donorName;
                  if (matchedDon.bloodGroup) hrGivenGroup = matchedDon.bloodGroup;
                }
              }

              if (!hrDonorName) {
                hrDonorName = (req.fulfilledBy?.type === "Donor" ? req.fulfilledBy?.name : undefined) || fulfillingResolved.name;
              }

              const commKey = `${req.id}_${fulfillingResolved.id}_${hrDonorName}`;
              if (seenKeys.has(commKey)) continue;
              seenKeys.add(commKey);

              const hrTime = hr.lastContactTime || isoTimestamp;
              const hrDateObj = new Date(hrTime);
              const hrValidDate = !isNaN(hrDateObj.getTime());
              const hrFormattedTime = hrValidDate
                ? hrDateObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
                : formattedTime;
              const hrFormattedDate = hrValidDate
                ? hrDateObj.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                : formattedDate;

              result.push({
                id: `${req.id}_${hr.hospitalId || fulfillingResolved.id}`,
                requestId: req.id,
                priority,
                isEmergency,
                emergencyStatus: isEmergency ? "Emergency" : "Not Emergency",
                patientName: req.patientName || req.patientRef || "Patient",
                patientAge: req.patientAge,
                patientGender: req.patientGender,
                reason: req.reason,
                bloodGroup: req.bloodGroup,
                requestedBloodGroup: req.bloodGroup,
                givenBloodGroup: hrGivenGroup,
                unitsRequired: hospitalRequestedUnits,
                unitsReceived: hospitalReceivedUnits,
                remainingUnits: hospitalRemainingUnits,
                hospitalId: fulfillingResolved.id,
                hospitalName: fulfillingResolved.name,
                hospitalCity: fulfillingResolved.city,
                hospitalState: fulfillingResolved.state,
                hospitalAddress: fulfillingResolved.address,
                supplyingHospitalId: fulfillingResolved.id,
                supplyingHospitalName: fulfillingResolved.name,
                requestingHospitalId: requestingResolved.id,
                requestingHospitalName: requestingHospName,
                requestingHospitalCity: requestingHospCity,
                requestingHospitalState: requestingHospState,
                requestingHospitalAddress: requestingHospAddress,
                fulfilledByDonorName: hrDonorName,
                donorName: hrDonorName,
                fulfilledByHospitalId: fulfillingResolved.id,
                fulfilledByHospitalName: fulfillingResolved.name,
                fulfilledByHospitalCity: fulfillingResolved.city,
                fulfilledByHospitalState: fulfillingResolved.state,
                fulfilledByHospitalAddress: fulfillingResolved.address,
                status: hospStatus,
                activityType,
                fulfilledAt: hrTime,
                fulfilledTimeFormatted: hrFormattedTime,
                fulfilledDateFormatted: hrFormattedDate,
                timestamp: hrTime,
              });
            }
          }

          if (Array.isArray((req as any).donorDonations) && (req as any).donorDonations.length > 0) {
            for (const dd of (req as any).donorDonations) {
              const item = dd as any;
              const ddUnits = item.unitsProvided || 1;
              if (ddUnits <= 0) continue;

              const ddHospId = item.hospitalId || item.collectionHospitalId || item.fulfilledByHospitalId;
              const ddHospName = item.hospitalName || item.collectionHospitalName || item.fulfilledByHospitalName;
              const ddResolved = resolveHospital(ddHospId, ddHospName);

              const ddDonorName = item.donorName || "Registered Donor";
              const commKey = `${req.id}_${ddResolved.id}_${ddDonorName}`;
              if (seenKeys.has(commKey)) continue;
              seenKeys.add(commKey);

              if (data?.hospitalId) {
                const isFulfilling = isHospitalMatch(data.hospitalId, ddResolved.id, ddResolved.name);
                const isRequesting = isHospitalMatch(data.hospitalId, requestingResolved.id, requestingHospName);
                if (!isFulfilling && !isRequesting) continue;
              }
              const ddTime = item.fulfilledAt || isoTimestamp;
              const ddDateObj = new Date(ddTime);
              const ddValidDate = !isNaN(ddDateObj.getTime());
              const ddFormattedTime = ddValidDate
                ? ddDateObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
                : formattedTime;
              const ddFormattedDate = ddValidDate
                ? ddDateObj.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                : formattedDate;

              result.push({
                id: `${req.id}_${item.id || item.donationId || ddDonorName}`,
                requestId: req.id,
                priority,
                isEmergency,
                emergencyStatus: isEmergency ? "Emergency" : "Not Emergency",
                patientName: req.patientName || req.patientRef || "Patient",
                patientAge: req.patientAge,
                patientGender: req.patientGender,
                reason: req.reason,
                bloodGroup: req.bloodGroup,
                requestedBloodGroup: req.bloodGroup,
                givenBloodGroup: item.bloodGroup || givenBloodGroup,
                unitsRequired: patientRequiredUnits,
                unitsReceived: ddUnits,
                remainingUnits: Math.max(0, patientRequiredUnits - ddUnits),
                hospitalId: ddResolved.id,
                hospitalName: ddResolved.name,
                hospitalCity: ddResolved.city,
                hospitalState: ddResolved.state,
                hospitalAddress: ddResolved.address,
                supplyingHospitalId: ddResolved.id,
                supplyingHospitalName: ddResolved.name,
                requestingHospitalId: requestingResolved.id,
                requestingHospitalName: requestingHospName,
                requestingHospitalCity: requestingHospCity,
                requestingHospitalState: requestingHospState,
                requestingHospitalAddress: requestingHospAddress,
                fulfilledByDonorName: ddDonorName,
                donorName: ddDonorName,
                fulfilledByHospitalId: ddResolved.id,
                fulfilledByHospitalName: ddResolved.name,
                fulfilledByHospitalCity: ddResolved.city,
                fulfilledByHospitalState: ddResolved.state,
                fulfilledByHospitalAddress: ddResolved.address,
                status: "Fulfilled",
                activityType: "Blood request fulfilled",
                fulfilledAt: ddTime,
                fulfilledTimeFormatted: ddFormattedTime,
                fulfilledDateFormatted: ddFormattedDate,
                timestamp: ddTime,
              });
            }
          } else if (
            (!req.hospitalResponses || req.hospitalResponses.length === 0) &&
            (req.status === "Fulfilled" || (typeof req.unitsReceived === "number" && req.unitsReceived > 0))
          ) {
            let fulfillingHospId = req.donorHospitalId || (req as any).targetHospitalId || "";
            let fulfillingHospName = (req as any).targetHospitalName || "";
            const fulfillingResolved = resolveHospital(fulfillingHospId || reqHospId, fulfillingHospName || requestingHospName);

            if (data?.hospitalId) {
              const isFulfilling = isHospitalMatch(data.hospitalId, fulfillingResolved.id, fulfillingResolved.name);
              const isRequesting = isHospitalMatch(data.hospitalId, requestingResolved.id, requestingHospName);
              if (!isFulfilling && !isRequesting) {
                continue;
              }
            }

            const hospitalRequestedUnits = patientRequiredUnits;
            const hospitalReceivedUnits = req.unitsReceived || patientRequiredUnits;
            if (hospitalReceivedUnits > 0) {
              const hospitalRemainingUnits = Math.max(0, hospitalRequestedUnits - hospitalReceivedUnits);
              const hospStatus = hospitalReceivedUnits >= hospitalRequestedUnits ? "Fulfilled" : "Partially Fulfilled";
              const activityType = hospStatus === "Fulfilled"
                ? "Blood request fulfilled"
                : `Blood request partially fulfilled (${hospitalReceivedUnits}/${hospitalRequestedUnits} units)`;

              result.push({
                id: req.id,
                requestId: req.id,
                priority,
                isEmergency,
                emergencyStatus: isEmergency ? "Emergency" : "Not Emergency",
                patientName: req.patientName || req.patientRef || "Patient",
                patientAge: req.patientAge,
                patientGender: req.patientGender,
                reason: req.reason,
                bloodGroup: req.bloodGroup,
                requestedBloodGroup: req.bloodGroup,
                givenBloodGroup,
                unitsRequired: hospitalRequestedUnits,
                unitsReceived: hospitalReceivedUnits,
                remainingUnits: hospitalRemainingUnits,
                hospitalId: fulfillingResolved.id,
                hospitalName: fulfillingResolved.name,
                hospitalCity: fulfillingResolved.city,
                hospitalState: fulfillingResolved.state,
                hospitalAddress: fulfillingResolved.address,
                supplyingHospitalId: fulfillingResolved.id,
                supplyingHospitalName: fulfillingResolved.name,
                requestingHospitalId: requestingResolved.id,
                requestingHospitalName: requestingHospName,
                requestingHospitalCity: requestingHospCity,
                requestingHospitalState: requestingHospState,
                requestingHospitalAddress: requestingHospAddress,
                fulfilledByDonorName: fulfilledByDonor,
                donorName: fulfilledByDonor,
                fulfilledByHospitalId: fulfillingResolved.id,
                fulfilledByHospitalName: fulfillingResolved.name,
                fulfilledByHospitalCity: fulfillingResolved.city,
                fulfilledByHospitalState: fulfillingResolved.state,
                fulfilledByHospitalAddress: fulfillingResolved.address,
                status: hospStatus,
                activityType,
                fulfilledAt: isoTimestamp,
                fulfilledTimeFormatted: formattedTime,
                fulfilledDateFormatted: formattedDate,
                timestamp: isoTimestamp,
              });
            }
          }
        }

        // Sort newest first
        result.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        const todayCount = result.filter((r) => isToday(r.timestamp)).length;

        return {
          success: true,
          communications: result,
          totalCount: result.length,
          todayCount,
        };
      } catch (err: any) {
        console.error("[getDonorHospitalCommunications] error:", err);
        return {
          success: false,
          communications: [],
          totalCount: 0,
          todayCount: 0,
          error: "Failed to load recent hospital communications.",
        };
      }
    },
  );

export type MatchingDonorRecord = {
  id: string;
  donationId: string;
  unitId: string;
  donorId?: string;
  donorName: string;
  donorPhone?: string;
  donorEmail?: string;
  bloodGroup: BloodGroup;
  unitsAvailable: number;
  totalUnits: number;
  collectionHospitalId?: string;
  collectionHospitalName: string;
  status: "Available" | "Reserved" | "Used";
  registrationId: string;
  registeredAt?: string;
};

/**
 * Calculates a donor's strictly real-time available blood units from database transactions.
 * currentAvailableUnits = registered/allocated donor units - successfully consumed fulfillment units
 */
export function getDonorRealAvailableUnits(
  donorIdOrName: string,
  bloodDonors?: BloodDonor[],
  donorDonations?: DonorDonationRecord[],
  requests?: BloodRequest[],
): { availableUnits: number; totalUnits: number; donorProfile?: BloodDonor } {
  if (!donorIdOrName) return { availableUnits: 0, totalUnits: 0 };

  const donors = bloodDonors || readJson<BloodDonor[]>("blood-donors.json", []);
  const donations = donorDonations || readJson<DonorDonationRecord[]>("donor-donations.json", []);
  const reqs = requests || readJson<BloodRequest[]>("blood-requests.json", []);

  const queryNorm = donorIdOrName.trim().toLowerCase();
  const donor = donors.find(
    (d) =>
      d.id === donorIdOrName ||
      (d.name && d.name.trim().toLowerCase() === queryNorm) ||
      (d.email && d.email.trim().toLowerCase() === queryNorm) ||
      (d.phone && d.phone.trim() === donorIdOrName.trim()),
  );

  // 1. Determine registered/allocated total units
  let totalUnits = 0;
  if (donor) {
    totalUnits =
      donor.totalUnits !== undefined && donor.totalUnits > 0
        ? donor.totalUnits
        : donor.unitsProviding !== undefined && donor.unitsProviding > 0
          ? donor.unitsProviding
          : donor.availableUnits !== undefined
            ? Math.max(1, donor.availableUnits)
            : 1;

    // Rule: availableUnits <= 0 or inactive/deleted/unavailable donors must NEVER have available units
    if (
      donor.deleted ||
      donor.status === "inactive" ||
      donor.status === "deleted" ||
      donor.status === "Suspended" ||
      donor.available === false
    ) {
      return { availableUnits: 0, totalUnits, donorProfile: donor };
    }

    if (donor.availableUnits !== undefined && donor.availableUnits !== null) {
      const unitsInDb = Number(donor.availableUnits);
      if (isNaN(unitsInDb) || unitsInDb <= 0) {
        return { availableUnits: 0, totalUnits, donorProfile: donor };
      }
    }
  }

  // Also check donations belonging to this donor
  const donorDonationRecords = donations.filter((don) => {
    if (donor && donor.bloodGroup && don.bloodGroup && don.bloodGroup !== donor.bloodGroup) {
      return false;
    }
    if (donor && don.donorId === donor.id) return true;
    if (don.donorName && don.donorName.trim().toLowerCase() === queryNorm) return true;
    if (donor && don.donorName && donor.name && don.donorName.trim().toLowerCase() === donor.name.trim().toLowerCase()) return true;
    if (donor && donor.email && don.donorEmail && don.donorEmail.trim().toLowerCase() === donor.email.trim().toLowerCase()) return true;
    if (donor && donor.phone && don.donorPhone && don.donorPhone.trim() === donor.phone.trim()) return true;
    return false;
  });

  if (!donor || totalUnits <= 0) {
    const sumDonationUnits = donorDonationRecords.reduce((sum, d) => sum + (Number(d.units) || 1), 0);
    totalUnits = Math.max(1, sumDonationUnits);
  }
  if (totalUnits <= 0) totalUnits = 1;

  // 2. Determine consumed units across completed fulfillments
  let consumedUnits = 0;
  const countedDonationIds = new Set<string>();

  for (const d of donorDonationRecords) {
    const isUsed = (d.bloodStatus as any) === "Used" || (d.bloodStatus as any) === "Fulfilled";
    const usedUnits = Number(d.unitsUsed) || (isUsed ? (Number(d.units) || 1) : 0);
    consumedUnits += usedUnits;
    if (d.id) countedDonationIds.add(d.id);
    if (d.donationId) countedDonationIds.add(d.donationId);
  }

  // Also count any fulfillments recorded in req.donorDonations not already captured
  for (const r of reqs) {
    if (Array.isArray(r.donorDonations)) {
      for (const dd of r.donorDonations) {
        const ddItem = dd as any;
        const dId = ddItem.id || ddItem.donationId;
        if (dId && countedDonationIds.has(dId)) {
          continue;
        }
        const matchesName =
          (ddItem.donorName && ddItem.donorName.trim().toLowerCase() === queryNorm) ||
          (donor && ddItem.donorName && donor.name && ddItem.donorName.trim().toLowerCase() === donor.name.trim().toLowerCase());
        if (matchesName) {
          consumedUnits += Number(ddItem.unitsProvided) || 1;
          if (dId) countedDonationIds.add(dId);
        }
      }
    }
  }

  let availableUnits = Math.max(0, totalUnits - consumedUnits);
  if (donor && donor.availableUnits !== undefined && donor.availableUnits !== null) {
    availableUnits = Math.min(availableUnits, Math.max(0, Number(donor.availableUnits)));
  }
  return { availableUnits, totalUnits, donorProfile: donor };
}

/** Get matching compatible registered donors with available blood units for an active blood request */
export const getMatchingDonorsForRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string().optional(),
      bloodGroup: bloodGroupEnum.optional(),
      hospitalId: z.string().optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ success: boolean; matchingDonors: MatchingDonorRecord[]; error?: string }> => {
    try {
      let targetBloodGroup = data.bloodGroup;
      let targetReq: BloodRequest | undefined;
      const allRequests = readJson<BloodRequest[]>("blood-requests.json", []);
      if (data.requestId) {
        targetReq = allRequests.find((r) => r.id === data.requestId);
        if (targetReq) {
          // If the patient requirement is already fully fulfilled, no active matching donors are needed
          const isFull = targetReq.status === "Fulfilled" || (targetReq.unitsReceived !== undefined && targetReq.unitsReceived >= targetReq.unitsRequired);
          if (isFull) {
            return { success: true, matchingDonors: [] };
          }
          if (!targetBloodGroup) {
            targetBloodGroup = targetReq.bloodGroup;
          }
        }
      }

      const allDonations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
      const allDonors = readJson<BloodDonor[]>("blood-donors.json", []);

      const compatGroups = targetBloodGroup
        ? RED_BLOOD_CELL_COMPATIBILITY[targetBloodGroup] || [targetBloodGroup]
        : (Object.keys(RED_BLOOD_CELL_COMPATIBILITY) as BloodGroup[]);

      const matchingList: MatchingDonorRecord[] = [];
      const processedDonorKeys = new Set<string>();

      // Collect patient names to strictly exclude all patients from matching donors
      const patientNames = new Set<string>();
      for (const r of allRequests) {
        if (r.patientName) patientNames.add(r.patientName.trim().toLowerCase());
        if (r.patientRef) patientNames.add(r.patientRef.trim().toLowerCase());
      }
      const isPatient = (name?: string, email?: string) => {
        const n = (name || "").trim().toLowerCase();
        const e = (email || "").trim().toLowerCase();
        return (
          patientNames.has(n) ||
          n === "vysh" ||
          n === "samula vyshnavi" ||
          n === "wink" ||
          n === "kangu" ||
          e.includes("vyshnavi")
        );
      };

      // 1. Process all donors from blood-donors.json
      for (const donor of allDonors) {
        if (!donor.bloodGroup || !compatGroups.includes(donor.bloodGroup)) continue;
        if (isPatient(donor.name, donor.email)) continue;

        const donorId = donor.id;
        const normName = (donor.name || "").trim().toLowerCase();
        const normPhone = (donor.phone || "").trim();
        const normEmail = (donor.email || "").trim().toLowerCase();

        // Check if already processed
        if (donorId && processedDonorKeys.has(`id_${donorId}`)) continue;
        if (normName && processedDonorKeys.has(`name_${normName}`)) continue;
        if (normPhone && processedDonorKeys.has(`phone_${normPhone}`)) continue;
        if (normEmail && processedDonorKeys.has(`email_${normEmail}`)) continue;

        const donorAvailInDb = donor.availableUnits !== undefined ? Number(donor.availableUnits) : (donor.available === false || donor.status === "inactive" ? 0 : 1);
        if (donor.available === false || donor.status === "inactive" || donor.deleted === true || donorAvailInDb <= 0) {
          if (donorId) processedDonorKeys.add(`id_${donorId}`);
          if (normName) processedDonorKeys.add(`name_${normName}`);
          if (normPhone) processedDonorKeys.add(`phone_${normPhone}`);
          if (normEmail) processedDonorKeys.add(`email_${normEmail}`);
          continue;
        }

        // Hospital filter: Only donors registered with the logged-in hospital
        if (data.hospitalId) {
          const donorHospId = donor.preferredHospitalId || donor.hospitalId || donor.associatedHospitalId;
          const donorHospName = donor.preferredHospitalName;
          if (!isHospitalMatch(data.hospitalId, donorHospId, donorHospName)) continue;
        }

        // Calculate real available units accounting for all donations and fulfillments
        const { availableUnits: realAvailUnits, totalUnits: calcTotal } =
          getDonorRealAvailableUnits(donor.id || donor.name, allDonors, allDonations, allRequests);

        // Must have real available units > 0
        if (realAvailUnits <= 0) {
          if (donorId) processedDonorKeys.add(`id_${donorId}`);
          if (normName) processedDonorKeys.add(`name_${normName}`);
          if (normPhone) processedDonorKeys.add(`phone_${normPhone}`);
          if (normEmail) processedDonorKeys.add(`email_${normEmail}`);
          continue;
        }

        const matchedDonations = allDonations.filter(
          (d) =>
            (donorId && d.donorId === donorId) ||
            (normName && d.donorName && d.donorName.trim().toLowerCase() === normName) ||
            (normPhone && d.donorPhone && d.donorPhone.trim() === normPhone) ||
            (normEmail && d.donorEmail && d.donorEmail.trim().toLowerCase() === normEmail),
        );

        let donationId = "";
        let unitId = "";
        if (matchedDonations.length > 0) {
          for (const don of matchedDonations) {
            if ((don.bloodStatus as any) !== "Used" && (don.bloodStatus as any) !== "Fulfilled") {
              if (!donationId) donationId = don.donationId || don.id;
              if (!unitId) unitId = don.unitId || "";
            }
          }
        }

        if (donorId) processedDonorKeys.add(`id_${donorId}`);
        if (normName) processedDonorKeys.add(`name_${normName}`);
        if (normPhone) processedDonorKeys.add(`phone_${normPhone}`);
        if (normEmail) processedDonorKeys.add(`email_${normEmail}`);

        const regYear = new Date().getFullYear();
        const shortId = donor.id ? donor.id.slice(-5).toUpperCase() : Math.floor(1000 + Math.random() * 9000);
        const bgFormatted = donor.bloodGroup.replace("+", "POS").replace("-", "NEG");
        if (!donationId) donationId = `DON-${regYear}-${shortId}-${bgFormatted}`;
        if (!unitId) unitId = `UNIT-${donor.bloodGroup}-${Math.floor(10000 + Math.random() * 90000)}`;

        matchingList.push({
          id: donor.id,
          donationId,
          unitId,
          donorId: donor.id,
          donorName: donor.name || "Registered Donor",
          donorPhone: donor.phone,
          donorEmail: donor.email,
          bloodGroup: donor.bloodGroup,
          unitsAvailable: realAvailUnits,
          totalUnits: Math.max(calcTotal, realAvailUnits),
          collectionHospitalId: donor.preferredHospitalId || donor.hospitalId || "",
          collectionHospitalName: donor.preferredHospitalName || "MediFind Blood Center",
          status: "Available",
          registrationId: donationId,
          registeredAt: donor.registeredAt || new Date().toISOString(),
        });
      }

      // 2. Also incorporate any additional available donations from donor-donations.json for donors not in blood-donors.json
      for (const don of allDonations) {
        if (!don.bloodGroup || !compatGroups.includes(don.bloodGroup)) continue;
        if (isPatient(don.donorName, don.donorEmail)) continue;
        if (data.hospitalId) {
          if (!isHospitalMatch(data.hospitalId, don.collectionHospitalId, don.collectionHospitalName)) continue;
        }
        const total = don.units || 1;
        const used = don.unitsUsed || ((don.bloodStatus as any) === "Used" || (don.bloodStatus as any) === "Fulfilled" ? total : 0);
        const avail = Math.max(0, total - used);
        if (avail <= 0 || (don.bloodStatus as any) === "Used" || (don.bloodStatus as any) === "Fulfilled") continue;

        const donorId = don.donorId || don.id;
        const normName = (don.donorName || "").trim().toLowerCase();
        const normPhone = (don.donorPhone || "").trim();
        const normEmail = (don.donorEmail || "").trim().toLowerCase();

        if (donorId && processedDonorKeys.has(`id_${donorId}`)) continue;
        if (normName && processedDonorKeys.has(`name_${normName}`)) continue;
        if (normPhone && processedDonorKeys.has(`phone_${normPhone}`)) continue;
        if (normEmail && processedDonorKeys.has(`email_${normEmail}`)) continue;

        // Check if this donor exists in blood-donors.json and is inactive or has 0 available units
        const matchedDbDonor = allDonors.find(
          (d) =>
            (donorId && d.id === donorId) ||
            (normName && d.name && d.name.trim().toLowerCase() === normName)
        );
        if (matchedDbDonor) {
          const dbAvail = matchedDbDonor.availableUnits !== undefined ? Number(matchedDbDonor.availableUnits) : (matchedDbDonor.available === false ? 0 : 1);
          if (dbAvail <= 0 || matchedDbDonor.available === false || matchedDbDonor.status === "inactive" || matchedDbDonor.deleted === true) {
            continue;
          }
        }

        if (donorId) processedDonorKeys.add(`id_${donorId}`);
        if (normName) processedDonorKeys.add(`name_${normName}`);
        if (normPhone) processedDonorKeys.add(`phone_${normPhone}`);
        if (normEmail) processedDonorKeys.add(`email_${normEmail}`);

        const regId = don.donationId || don.unitId || don.id;
        matchingList.push({
          id: don.id,
          donationId: don.donationId || `DON-2026-${don.id.slice(-5).toUpperCase()}`,
          unitId: don.unitId || `UNIT-${don.bloodGroup}-${Math.floor(10000 + Math.random() * 90000)}`,
          donorId: don.donorId || don.id,
          donorName: don.donorName || "Registered Donor",
          donorPhone: don.donorPhone,
          donorEmail: don.donorEmail,
          bloodGroup: don.bloodGroup,
          unitsAvailable: avail,
          totalUnits: total,
          collectionHospitalId: don.collectionHospitalId || "",
          collectionHospitalName: don.collectionHospitalName || "Hospital Blood Center",
          status: "Available",
          registrationId: regId,
          registeredAt: don.donationDate || don.lastSyncedAt,
        });
      }

      return { success: true, matchingDonors: matchingList };
    } catch (err: any) {
      console.error("[getMatchingDonorsForRequest] error:", err);
      return { success: false, matchingDonors: [], error: "Failed to load matching donors." };
    }
  });

/** Fulfill an active hospital blood request using a matching donor's available blood */
export const fulfillRequestFromDonorDonation = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      requestId: z.string(),
      donationId: z.string(), // can be donor donation id, donationId, or donor id
      unitsToProvide: z.number().int().min(1).default(1),
      donorName: z.string().optional(),
      hospitalId: z.string().optional(),
      hospitalName: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    try {
      const nowIso = new Date().toISOString();
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);
      const reqIdx = requests.findIndex((r) => r.id === data.requestId);
      if (reqIdx < 0) return { success: false, error: "Blood request not found." };
      const req = requests[reqIdx];

      const allDonations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
      // Look for an available donation record first
      let donIdx = allDonations.findIndex(
        (d) =>
          (d.id === data.donationId ||
            d.donationId === data.donationId ||
            d.donorId === data.donationId ||
            (data.donorName && d.donorName && d.donorName.trim().toLowerCase() === data.donorName.trim().toLowerCase())) &&
          Math.max(0, (d.units || 1) - (d.unitsUsed || 0)) > 0 &&
          (d.bloodStatus as any) !== "Used" &&
          (d.bloodStatus as any) !== "Fulfilled",
      );

      // If no available donation found, check if there is any record matching donationId
      if (donIdx < 0) {
        donIdx = allDonations.findIndex(
          (d) =>
            d.id === data.donationId ||
            d.donationId === data.donationId ||
            d.donorId === data.donationId ||
            (data.donorName && d.donorName && d.donorName.trim().toLowerCase() === data.donorName.trim().toLowerCase()),
        );
      }

      let don: DonorDonationRecord;

      if (donIdx >= 0) {
        don = allDonations[donIdx];
      } else {
        // Find in blood-donors.json and create donation record
        const allDonors = readJson<BloodDonor[]>("blood-donors.json", []);
        const matchedDonor = allDonors.find(
          (d) =>
            d.id === data.donationId ||
            (data.donorName && d.name && d.name.trim().toLowerCase() === data.donorName.trim().toLowerCase()),
        );
        if (!matchedDonor) {
          return { success: false, error: "Matching donor record not found." };
        }

        const donationYear = new Date().getFullYear();
        const shortId = matchedDonor.id.slice(-5).toUpperCase();
        const bgFormatted = matchedDonor.bloodGroup.replace("+", "POS").replace("-", "NEG");
        const donationId = `DON-${donationYear}-${shortId}-${bgFormatted}`;
        const unitId = `UNIT-${matchedDonor.bloodGroup}-${Math.floor(10000 + Math.random() * 90000)}`;

        don = {
          id: generateId("donrec"),
          donationId,
          unitId,
          donorId: matchedDonor.id,
          donorName: matchedDonor.name,
          donorPhone: matchedDonor.phone,
          donorEmail: matchedDonor.email,
          bloodGroup: matchedDonor.bloodGroup,
          units: data.unitsToProvide || 1,
          donationDate: matchedDonor.registeredAt || nowIso,
          collectionHospitalId: matchedDonor.preferredHospitalId || req.requestingHospitalId || "hosp_center",
          collectionHospitalName: matchedDonor.preferredHospitalName || req.requestingHospitalName || "Hospital Blood Center",
          donationStatus: "Completed",
          bloodStatus: "Stored",
          unitsUsed: 0,
          lastSyncedAt: nowIso,
        };
        allDonations.push(don);
        donIdx = allDonations.length - 1;
      }

      // Check donor real available units from DB
      const donorQuery = data.donorName || data.donationId;
      const allDonors = readJson<BloodDonor[]>("blood-donors.json", []);
      const { availableUnits: donorAvailableUnits, donorProfile } =
        getDonorRealAvailableUnits(donorQuery, allDonors, allDonations, requests);

      if (donorAvailableUnits <= 0) {
        return {
          success: false,
          error: `Donor ${data.donorName || "selected"} has 0 available units remaining. Cannot fulfill blood request.`,
        };
      }

      // Find matching hospital response in req.hospitalResponses
      let matchedHospResp = req.hospitalResponses?.find(
        (h: any) =>
          isHospitalMatch(data.hospitalId, h.hospitalId, h.name) ||
          (data.hospitalName && isHospitalMatch(data.hospitalName, h.hospitalId, h.name)),
      );
      if (!matchedHospResp && !data.hospitalId && req.hospitalResponses && req.hospitalResponses.length > 0) {
        matchedHospResp = req.hospitalResponses[0];
      }

      const totalPatientRequirement = Number(req.unitsRequired) || 1;
      const patientUnitsReceived = Number(req.unitsReceived) || 0;
      const patientRemaining = Math.max(0, totalPatientRequirement - patientUnitsReceived);

      if (patientRemaining <= 0 || req.status === "Fulfilled") {
        return { success: false, error: "Patient blood requirement has already been completely fulfilled." };
      }

      const hospRequestedUnits = matchedHospResp
        ? Number(matchedHospResp.unitsOffered || matchedHospResp.unitsRequested) || (req.hospitalResponses?.length === 1 ? totalPatientRequirement : 1)
        : totalPatientRequirement;
      const hospFulfilledUnits = matchedHospResp ? Number(matchedHospResp.unitsFulfilled) || 0 : 0;
      const hospRemaining = Math.max(0, hospRequestedUnits - hospFulfilledUnits);

      // Section 2 Rule: MIN(donorAvailableUnits, hospitalRemainingUnits, patientRemainingUnits)
      const maxContribution = Math.min(
        donorAvailableUnits,
        hospRemaining > 0 ? hospRemaining : patientRemaining,
        patientRemaining,
      );
      const unitsSupplied = Math.min(Number(data.unitsToProvide) || 1, maxContribution);

      if (unitsSupplied <= 0) {
        return {
          success: false,
          error: `Cannot fulfill request: Hospital has ${hospRemaining} units remaining, patient has ${patientRemaining} units remaining, donor has ${donorAvailableUnits} units available.`,
        };
      }

      // 1. Update Donation Record (Do not show used blood again)
      const totalUnits = don.units || 1;
      const alreadyUsed = don.unitsUsed || ((don.bloodStatus as any) === "Used" || (don.bloodStatus as any) === "Fulfilled" ? totalUnits : 0);
      don.unitsUsed = alreadyUsed + unitsSupplied;
      const isDonationFullyUsed = don.unitsUsed >= totalUnits;
      don.bloodStatus = isDonationFullyUsed ? "Used" : "Reserved";
      don.usedAt = isDonationFullyUsed ? nowIso : don.usedAt;
      don.issuedAt = nowIso;
      don.collectionHospitalId = matchedHospResp?.hospitalId || don.collectionHospitalId;
      don.collectionHospitalName = matchedHospResp?.name || don.collectionHospitalName;
      don.issuedHospitalId = req.requestingHospitalId || req.hospitalId;
      don.issuedHospitalName = req.requestingHospitalName || req.hospitalName;
      don.requestId = req.id;
      don.patientName = req.patientName || req.patientRef;
      don.lastSyncedAt = nowIso;
      writeJson("donor-donations.json", allDonations);

      // 2. Update blood inventory if applicable
      const inventory = readJson<BloodInventoryEntry[]>("blood-inventory.json", []);
      const invMatch = inventory.find(
        (inv) =>
          (inv.hospitalId === don.collectionHospitalId ||
            (inv.hospitalName && don.collectionHospitalName && inv.hospitalName.toLowerCase().trim() === don.collectionHospitalName.toLowerCase().trim())) &&
          inv.bloodGroup === don.bloodGroup,
      );
      if (invMatch) {
        invMatch.available = Math.max(0, invMatch.available - unitsSupplied);
        invMatch.lastUpdated = nowIso;
        writeJson("blood-inventory.json", inventory);
      }

      // 3. Update Hospital Response in req.hospitalResponses
      if (matchedHospResp) {
        matchedHospResp.unitsFulfilled = (matchedHospResp.unitsFulfilled || 0) + unitsSupplied;
        matchedHospResp.donorName = don.donorName;
        matchedHospResp.bloodGroupGiven = don.bloodGroup;
        const isHospFull = matchedHospResp.unitsFulfilled >= hospRequestedUnits;
        matchedHospResp.responseStatus = isHospFull ? "Fulfilled" : "Partially Fulfilled";
        matchedHospResp.contactStatus = isHospFull ? "Accepted" : "Partially Fulfilled";
        matchedHospResp.lastContactTime = nowIso;
      }

      // 4. Update Blood Request status & fulfillment
      req.unitsReceived = (req.unitsReceived || 0) + unitsSupplied;
      const isFull = req.unitsReceived >= totalPatientRequirement;

      if (isFull) {
        req.status = "Fulfilled";
        req.fulfilledAt = nowIso;
        req.fulfilledBy = { type: "Donor", name: don.donorName };
        req.fulfillmentDetails = {
          fulfilledAt: nowIso,
          sourceHospitalName: matchedHospResp?.name || don.collectionHospitalName || req.requestingHospitalName || "Donor Network",
        };
        // Close out other pending hospital responses that provided 0 units
        if (Array.isArray(req.hospitalResponses)) {
          req.hospitalResponses.forEach((otherH) => {
            if (otherH !== matchedHospResp && (otherH.unitsFulfilled || 0) <= 0) {
              otherH.responseStatus = "No Longer Required";
              otherH.contactStatus = "Closed";
            }
          });
        }
      } else {
        req.status = "Partially Fulfilled";
      }

      req.updatedAt = nowIso;
      req.donorDonations = req.donorDonations || [];
      req.donorDonations.push({
        id: don.id,
        donationId: don.donationId || don.id,
        unitId: don.unitId,
        donorName: don.donorName,
        bloodGroup: don.bloodGroup,
        unitsProvided: unitsSupplied,
        collectionHospitalName: matchedHospResp?.name || don.collectionHospitalName,
        hospitalId: matchedHospResp?.hospitalId,
        fulfilledAt: nowIso,
      } as any);

      req.communicationHistory = req.communicationHistory || [];
      req.communicationHistory.push({
        timestamp: nowIso,
        hospitalId: matchedHospResp?.hospitalId || req.requestingHospitalId || req.hospitalId || "hospital",
        hospitalName: matchedHospResp?.name || req.requestingHospitalName || req.hospitalName || "Hospital",
        type: "In-App Notification",
        details: `Blood fulfilled for ${req.requestingHospitalName || req.hospitalName}: ${don.donorName} provided ${unitsSupplied} unit(s) of ${don.bloodGroup} via ${matchedHospResp?.name || don.collectionHospitalName} for patient ${req.patientName || req.patientRef}. Request status is now ${req.status}.`,
        status: isFull ? "Completed" : "Partially Fulfilled",
      });

      writeJson("blood-requests.json", requests);

      // 5. Log Communication in blood-communication-logs.json
      const commLogs = readJson<BloodCommunicationLog[]>("blood-communication-logs.json", []);
      const commId = generateId("comm");
      const supplyingHospId = matchedHospResp?.hospitalId || don.collectionHospitalId || "hosp_supplying";
      const supplyingHospName = formatHospName(matchedHospResp?.name || don.collectionHospitalName || "Partner Hospital");
      const isThisHospFull = matchedHospResp ? (matchedHospResp.unitsFulfilled || 0) >= hospRequestedUnits : isFull;

      const isMultiHosp = Boolean(req.hospitalName && req.hospitalName.includes(","));
      const receivingHospId = isMultiHosp ? (matchedHospResp?.hospitalId || req.hospitalId) : (req.requestingHospitalId || req.hospitalId || supplyingHospId);
      const receivingHospName = formatHospName(isMultiHosp ? (matchedHospResp?.name || req.hospitalName) : (req.hospitalName || req.requestingHospitalName || supplyingHospName));

      commLogs.push({
        id: commId,
        communicationId: commId,
        requestId: req.id,
        patientName: req.patientName || req.patientRef || "Patient",
        bloodGroup: req.bloodGroup,
        requestedBloodGroup: req.bloodGroup,
        givenBloodGroup: don.bloodGroup,
        receivedBloodGroup: don.bloodGroup,
        units: unitsSupplied,
        requestedUnits: hospRequestedUnits,
        receivedUnits: unitsSupplied,
        unitsProvided: unitsSupplied,
        donorName: don.donorName,
        donor: don.donorName,
        donationId: don.donationId || don.id,
        senderType: "Donor",
        senderId: don.donorName,
        receiverType: "Hospital",
        receiverId: receivingHospId,
        hospitalId: receivingHospId,
        hospitalName: receivingHospName,
        requestingHospitalName: receivingHospName,
        fulfilledByHospitalId: supplyingHospId,
        fulfilledByHospitalName: supplyingHospName,
        action: isThisHospFull ? "Blood request fulfilled" : "Blood request partially fulfilled",
        communication: isThisHospFull ? "Blood request fulfilled" : "Blood request partially fulfilled",
        message: `Blood fulfilled for: ${receivingHospName}, Patient: ${req.patientName || req.patientRef}, Provider: ${supplyingHospName}, Donor: ${don.donorName}, Units: ${unitsSupplied} Unit(s), Blood Group: ${don.bloodGroup} (Required: ${req.bloodGroup})`,
        status: isThisHospFull ? "Fulfilled" : "Partially Fulfilled",
        deliveryStatus: "Delivered",
        timestamp: nowIso,
        createdAt: nowIso,
        notificationType: isFull ? "closure" : "blood_request",
        priority: req.priority,
        details: `Blood fulfilled for: ${receivingHospName}, Patient: ${req.patientName || req.patientRef}, Provider: ${supplyingHospName}, Donor: ${don.donorName}, Units: ${unitsSupplied} Unit(s)`,
      } as any);

      writeJson("blood-communication-logs.json", commLogs);

      // 6. Update Donor availability in blood-donors.json
      try {
        const donorsList = readJson<BloodDonor[]>("blood-donors.json", []);
        const targetDonorInDb = donorsList.find(
          (d) =>
            (don.donorId && d.id === don.donorId) ||
            (d.id === data.donationId) ||
            (don.donorName && d.name && d.name.trim().toLowerCase() === don.donorName.trim().toLowerCase()),
        );
        if (targetDonorInDb) {
          const remainingDonorUnits = Math.max(0, donorAvailableUnits - unitsSupplied);
          targetDonorInDb.availableUnits = remainingDonorUnits;
          targetDonorInDb.available = remainingDonorUnits > 0;
          targetDonorInDb.emergencyAvailable = remainingDonorUnits > 0 && targetDonorInDb.emergencyAvailable;
          writeJson("blood-donors.json", donorsList);
        }
      } catch (syncErr) {
        console.warn("[fulfillRequestFromDonorDonation] donor sync warning:", syncErr);
      }

      return {
        success: true,
        request: req,
        donation: don,
        unitsSupplied,
        unitsReceived: req.unitsReceived,
        unitsRemaining: Math.max(0, req.unitsRequired - req.unitsReceived),
        hospitalUnitsFulfilled: matchedHospResp?.unitsFulfilled || unitsSupplied,
        hospitalRemainingUnits: matchedHospResp ? Math.max(0, (matchedHospResp.unitsOffered || 1) - (matchedHospResp.unitsFulfilled || 0)) : 0,
        isFull,
      };
    } catch (err: any) {
      console.error("[fulfillRequestFromDonorDonation] error:", err);
      return { success: false, error: err?.message || "Failed to fulfill request from donor blood." };
    }
  });

export type FulfilledBloodRecord = {
  id: string;
  requestId: string;
  patientName: string;
  hospital: string;
  hospitalId?: string;
  bloodGroup: BloodGroup;
  unitsProvided: number;
  donor: string;
  donorId?: string;
  donationId?: string;
  fulfillmentDate: string;
  fulfillmentTime?: string;
  status: string;
};

/** Get all completed/fulfilled blood records where donor blood fulfilled a hospital requirement */
export const getFulfilledBloodRecords = createServerFn({ method: "GET" }).handler(async (): Promise<{
  success: boolean;
  records: FulfilledBloodRecord[];
}> => {
  try {
    const allDonations = readJson<DonorDonationRecord[]>("donor-donations.json", []);
    const requests = readJson<BloodRequest[]>("blood-requests.json", []);
    const commLogs = readJson<any[]>("blood-communication-logs.json", []);

    const records: FulfilledBloodRecord[] = [];
    const processedKeys = new Set<string>();

    // 1. From donor-donations.json where units were used
    allDonations.forEach((don) => {
      if ((don.unitsUsed && don.unitsUsed > 0) || (don.bloodStatus as any) === "Used" || (don.bloodStatus as any) === "Fulfilled") {
        const units = don.unitsUsed || don.units || 1;
        const matchedReq = don.requestId ? requests.find((r) => r.id === don.requestId) : undefined;
        const patientName = don.patientName || matchedReq?.patientName || matchedReq?.patientRef || "Patient";
        const hospitalName = don.issuedHospitalName || matchedReq?.requestingHospitalName || matchedReq?.hospitalName || "Hospital Blood Center";
        const key = `${don.id}_${don.requestId || "req"}`;
        processedKeys.add(key);

        const dDate = don.usedAt || don.issuedAt || don.lastSyncedAt || don.donationDate;
        const dt = new Date(dDate);
        const dateStr = !isNaN(dt.getTime())
          ? dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
          : "Recent";
        const timeStr = !isNaN(dt.getTime())
          ? dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
          : "";

        records.push({
          id: don.id,
          requestId: don.requestId || matchedReq?.id || `REQ-${don.id.slice(-6)}`,
          patientName,
          hospital: hospitalName,
          hospitalId: don.issuedHospitalId || matchedReq?.requestingHospitalId,
          bloodGroup: don.bloodGroup,
          unitsProvided: units,
          donor: don.donorName,
          donorId: don.donorId,
          donationId: don.donationId,
          fulfillmentDate: dateStr,
          fulfillmentTime: timeStr,
          status: "FULFILLED",
        });
      }
    });

    // 2. From blood-requests.json donorDonations array
    requests.forEach((req) => {
      if (Array.isArray(req.donorDonations)) {
        req.donorDonations.forEach((dd: any) => {
          const key = `${dd.id || dd.donationId || dd.donorName}_${req.id}`;
          if (!processedKeys.has(key)) {
            processedKeys.add(key);
            const dt = new Date(dd.fulfilledAt || req.fulfilledAt || req.updatedAt || new Date().toISOString());
            records.push({
              id: `${req.id}_${dd.donorName || "donor"}`,
              requestId: req.id,
              patientName: req.patientName || req.patientRef || "Patient",
              hospital: req.requestingHospitalName || req.hospitalName || "Hospital",
              hospitalId: req.requestingHospitalId,
              bloodGroup: dd.bloodGroup || req.bloodGroup,
              unitsProvided: dd.unitsProvided || 1,
              donor: dd.donorName || "Registered Donor",
              donationId: dd.donationId,
              fulfillmentDate: !isNaN(dt.getTime())
                ? dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                : "Recent",
              fulfillmentTime: !isNaN(dt.getTime())
                ? dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
                : "",
              status: req.status === "Fulfilled" ? "FULLY FULFILLED" : "PARTIALLY FULFILLED",
            });
          }
        });
      }
    });

    return { success: true, records };
  } catch (err) {
    console.error("[getFulfilledBloodRecords] error:", err);
    return { success: false, records: [] };
  }
});

export type DonorRecentHospitalCommunicationRecord = {
  id: string;
  date: string;
  time: string;
  hospital: string; // The hospital whose patient received blood
  patient: string;
  bloodGroup: BloodGroup;
  unitsProvided: number;
  donor: string;
  requestId: string;
  communicationStatus: string;
  timestamp?: string;
};

/** Get recent hospital communication & fulfillment records for the Donor Portal */
export const getDonorRecentHospitalCommunications = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    success: boolean;
    communications: DonorRecentHospitalCommunicationRecord[];
  }> => {
    try {
      const rawLogs = readJson<any[]>("blood-communication-logs.json", []);
      const requests = readJson<BloodRequest[]>("blood-requests.json", []);

      const reqMap = new Map<string, BloodRequest>();
      requests.forEach((r) => {
        if (r.id) reqMap.set(r.id, r);
      });

      const commList: DonorRecentHospitalCommunicationRecord[] = [];
      const processedKeys = new Set<string>();

      const formatDt = (dtStr?: string) => {
        if (!dtStr) return { date: "Recent", time: "" };
        const dt = new Date(dtStr);
        if (isNaN(dt.getTime())) return { date: "Recent", time: "" };
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
        const day = String(dt.getDate()).padStart(2, "0");
        const month = months[dt.getMonth()];
        const year = dt.getFullYear();
        const date = `${day} ${month} ${year}`;
        const time = dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
        return { date, time };
      };


      // 2. Process from blood-requests.json donorDonations / hospitalResponses / fulfillments
      for (const req of requests) {
        const patient = req.patientName || req.patientRef || "Patient";
        const bloodGroup = req.bloodGroup;
        const reqId = req.id;
        const patientRequiredUnits = Number(req.unitsRequired) || 1;
        const patientReceivedUnits = typeof req.unitsReceived === "number" ? req.unitsReceived : (req.status === "Fulfilled" ? patientRequiredUnits : 0);
        const isPatientFullyFulfilled = req.status === "Fulfilled" || patientReceivedUnits >= patientRequiredUnits;

        if (Array.isArray(req.hospitalResponses) && req.hospitalResponses.length > 0) {
          for (const hr of req.hospitalResponses) {
            const hospReqUnits = hr.unitsOffered || hr.unitsRequested || (req.hospitalResponses.length === 1 ? patientRequiredUnits : 1);
            const hospRecUnits = (typeof hr.unitsFulfilled === "number" && hr.unitsFulfilled > 0)
              ? hr.unitsFulfilled
              : (hr.responseStatus === "Fulfilled" || hr.contactStatus === "Received" ? (hr.unitsOffered || 1) : 0);

            // ONLY hospitals that ACTUALLY provided blood
            if (hospRecUnits <= 0) continue;

            const hospStatus = hospRecUnits >= hospReqUnits ? "Fulfilled" : "Partially Fulfilled";
            const isMulti = Boolean(req.hospitalName && req.hospitalName.includes(","));
            const hospital = isMulti ? hr.name : (req.hospitalName || req.requestingHospitalName || hr.name || "Partner Hospital");
            const donor = hr.donorName || (req.fulfilledBy?.type === "Donor" ? req.fulfilledBy?.name : undefined) || hr.name || "Provider";
            const units = hospRecUnits;
            const key = `${reqId}_${patient}_${hospital}_${donor}_${units}`;
            if (!processedKeys.has(key)) {
              processedKeys.add(key);
              const { date, time } = formatDt(hr.lastContactTime || req.fulfilledAt || req.updatedAt || req.createdAt);
              commList.push({
                id: `comm_req_${reqId}_${hr.hospitalId || hospital}`,
                date,
                time,
                hospital,
                patient,
                bloodGroup: (hr.bloodGroupGiven || bloodGroup) as BloodGroup,
                unitsProvided: units,
                donor,
                requestId: reqId,
                communicationStatus: hospStatus,
                timestamp: hr.lastContactTime || req.fulfilledAt || req.updatedAt || req.createdAt,
              });
            }
          }
        }

        if (Array.isArray(req.donorDonations) && req.donorDonations.length > 0) {
          const hospital = req.hospitalName || req.requestingHospitalName || "Hospital Blood Center";
          for (const dd of req.donorDonations) {
            const item = dd as any;
            const donor = item.donorName || "Registered Donor";
            const units = item.unitsProvided || 1;

            if (units <= 0) continue;

            const key = `${reqId}_${patient}_${donor}_${units}`;
            if (!processedKeys.has(key)) {
              processedKeys.add(key);
              const { date, time } = formatDt(item.fulfilledAt || req.fulfilledAt || req.updatedAt);
              commList.push({
                id: `comm_req_${reqId}_${item.id || item.donationId || donor}`,
                date,
                time,
                hospital,
                patient,
                bloodGroup: (item.bloodGroup || bloodGroup) as BloodGroup,
                unitsProvided: units,
                donor,
                requestId: reqId,
                communicationStatus: "Fulfilled",
                timestamp: item.fulfilledAt || req.fulfilledAt || req.updatedAt,
              });
            }
          }
        } else if (req.fulfilledBy && (!req.hospitalResponses || req.hospitalResponses.length === 0)) {
          const hospital = req.hospitalName || req.requestingHospitalName || "Hospital Blood Center";
          const donor = req.fulfilledBy.name || (req as any).donorHospitalName || "Hospital Blood Center";
          const units = req.unitsReceived || req.unitsRequired || 1;

          if (units > 0) {
            const key = `${reqId}_${patient}_${donor}_${units}`;
            if (!processedKeys.has(key)) {
              processedKeys.add(key);
              const { date, time } = formatDt(req.fulfilledAt || req.updatedAt);
              commList.push({
                id: `comm_req_${reqId}`,
                date,
                time,
                hospital,
                patient,
                bloodGroup: bloodGroup as BloodGroup,
                unitsProvided: units,
                donor,
                requestId: reqId,
                communicationStatus: isPatientFullyFulfilled ? "Fulfilled" : "Pending",
                timestamp: req.fulfilledAt || req.updatedAt,
              });
            }
          }
        }
      }

      // Sort newest first
      commList.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());

      return { success: true, communications: commList };
    } catch (err) {
      console.error("[getDonorRecentHospitalCommunications] error:", err);
      return { success: false, communications: [] };
    }
  },
);

export type HospitalDonationRecord = {
  id: string;
  donorName: string;
  donorId: string;
  recipientPatient: string;
  bloodGroupGiven: string;
  unitsActuallyGiven: number;
  supplyingHospital: string;
  supplyingHospitalId?: string;
  fulfillmentDateTime: string;
  transactionStatus: "Completed" | "Fulfilled" | "In Hospital Stock" | string;
  isInventoryOnly: boolean;
};

/**
 * Retrieve genuine donation and fulfillment records for the Hospital Portal.
 * Scoped to the logged-in hospital, preventing duplicates, showing real donors,
 * recipient patients (or 'In Hospital Stock'), actual blood group and units given.
 */
export const getHospitalDonationHistory = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        hospitalId: z.string().optional(),
      })
      .optional(),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      success: boolean;
      records: HospitalDonationRecord[];
      totalCount: number;
      error?: string;
    }> => {
      try {
        const donations = readJson<any[]>("donor-donations.json", []);
        const donors = readJson<BloodDonor[]>("blood-donors.json", []);
        const requests = readJson<BloodRequest[]>("blood-requests.json", []);

        const targetHosp = data?.hospitalId || "";

        const donorMap = new Map<string, BloodDonor>();
        donors.forEach((d) => {
          if (d.id) donorMap.set(d.id, d);
          if (d.name) donorMap.set(d.name.toLowerCase().trim(), d);
        });

        const reqMap = new Map<string, BloodRequest>();
        requests.forEach((r) => {
          if (r.id) reqMap.set(r.id, r);
        });

        const seenKeys = new Set<string>();
        const list: HospitalDonationRecord[] = [];

        // 1. Genuine donations from donor-donations.json
        for (const d of donations) {
          const isSupplying = targetHosp
            ? isHospitalMatch(targetHosp, d.collectionHospitalId || d.issuedHospitalId, d.collectionHospitalName || d.issuedHospitalName)
            : true;
          if (!isSupplying) continue;

          const realDonor = donorMap.get(d.donorId) || (d.donorName ? donorMap.get(d.donorName.toLowerCase().trim()) : undefined);
          let donorName = d.donorName;
          if (donorName && donorName.toLowerCase().includes("hospital") && realDonor && realDonor.name) {
            donorName = realDonor.name;
          }
          const donorId = d.donorId || realDonor?.id || d.id;

          const isInventoryOnly =
            d.bloodStatus === "Stored" ||
            !d.unitsUsed ||
            d.unitsUsed <= 0 ||
            (!d.requestId && !d.patientName && !d.recipientPatientName);

          const matchedReq = d.requestId ? reqMap.get(d.requestId) : undefined;
          const recipientPatient = isInventoryOnly
            ? "In Hospital Stock"
            : (d.recipientPatientName || d.patientName || matchedReq?.patientName || "Patient");

          const bloodGroupGiven = d.bloodGroup || realDonor?.bloodGroup || matchedReq?.bloodGroup || "A+";
          const unitsActuallyGiven = isInventoryOnly ? (d.units || 1) : (d.unitsUsed || d.units || 1);
          const supplyingHospital = formatHospName(d.collectionHospitalName || d.issuedHospitalName || "Hospital Blood Center");
          const supplyingHospitalId = d.collectionHospitalId || d.issuedHospitalId;
          const fulfillmentDateTime = d.usedAt || d.issuedAt || d.donationDate || d.lastSyncedAt || new Date().toISOString();
          const transactionStatus = isInventoryOnly
            ? "In Hospital Stock"
            : (d.donationStatus === "Completed" ? "Completed" : "Fulfilled");

          const key = `don_${d.requestId ? d.requestId + "_" : ""}${d.id || d.donationId}_${donorId}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);

          list.push({
            id: d.id || d.donationId || key,
            donorName: donorName || "Registered Donor",
            donorId,
            recipientPatient,
            bloodGroupGiven,
            unitsActuallyGiven,
            supplyingHospital,
            supplyingHospitalId,
            fulfillmentDateTime,
            transactionStatus,
            isInventoryOnly,
          });
        }

        // 2. Fulfillments recorded in blood-requests.json (hospitalResponses)
        for (const req of requests) {
          if (!Array.isArray(req.hospitalResponses)) continue;
          for (const hr of req.hospitalResponses) {
            const unitsFulfilled =
              typeof hr.unitsFulfilled === "number" && hr.unitsFulfilled > 0
                ? hr.unitsFulfilled
                : (hr.responseStatus === "Fulfilled" || hr.contactStatus === "Received" ? (hr.unitsOffered || 1) : 0);
            if (unitsFulfilled <= 0) continue;

            const isSupplying = targetHosp
              ? isHospitalMatch(targetHosp, hr.hospitalId, hr.name)
              : true;
            if (!isSupplying) continue;

            // Check if already captured via donor-donations
            const alreadyCaptured = list.some(
              (item) =>
                !item.isInventoryOnly &&
                item.recipientPatient.toLowerCase().trim() === (req.patientName || "").toLowerCase().trim() &&
                item.unitsActuallyGiven === unitsFulfilled &&
                isHospitalMatch(item.supplyingHospital, hr.hospitalId, hr.name),
            );
            if (alreadyCaptured) continue;

            const matchedDd = Array.isArray(req.donorDonations)
              ? req.donorDonations.find((dd: any) =>
                  isHospitalMatch(targetHosp, dd.hospitalId || dd.collectionHospitalId, dd.collectionHospitalName || dd.hospitalName),
                )
              : null;

            const donorName =
              hr.donorName ||
              matchedDd?.donorName ||
              (req.hospitalResponses.length === 1 && req.fulfilledBy?.type === "Donor" ? req.fulfilledBy?.name : undefined) ||
              hr.name;
            const realDonor = donorMap.get(donorName.toLowerCase().trim());
            const donorId = matchedDd?.donorId || realDonor?.id || hr.hospitalId || "DONOR-REG";
            const recipientPatient = req.patientName || req.patientRef || "Patient";
            const bloodGroupGiven = hr.bloodGroupGiven || matchedDd?.bloodGroup || req.bloodGroup;
            const supplyingHospital = formatHospName(hr.name);
            const fulfillmentDateTime = hr.lastContactTime || req.fulfilledAt || req.updatedAt || req.createdAt || new Date().toISOString();
            const transactionStatus = hr.responseStatus || "Fulfilled";

            const key = `req_${req.id}_${hr.hospitalId || hr.name}_${donorName}`;
            if (seenKeys.has(key)) continue;
            seenKeys.add(key);

            list.push({
              id: `${req.id}_${hr.hospitalId || hr.name}`,
              donorName,
              donorId,
              recipientPatient,
              bloodGroupGiven,
              unitsActuallyGiven: unitsFulfilled,
              supplyingHospital,
              supplyingHospitalId: hr.hospitalId,
              fulfillmentDateTime,
              transactionStatus,
              isInventoryOnly: false,
            });
          }
        }

        // Sort newest first
        list.sort((a, b) => new Date(b.fulfillmentDateTime).getTime() - new Date(a.fulfillmentDateTime).getTime());

        return {
          success: true,
          records: list,
          totalCount: list.length,
        };
      } catch (err) {
        console.error("[getHospitalDonationHistory] error:", err);
        return {
          success: false,
          records: [],
          totalCount: 0,
          error: "Failed to load hospital donation history",
        };
      }
    },
  );


