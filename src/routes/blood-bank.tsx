import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { z } from "zod";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { DonorAuth } from "@/components/blood-bank/donor-auth";
import { HospitalAuth } from "@/components/blood-bank/hospital-auth";
import { RoleLandingPage } from "@/components/blood-bank/role-landing-page";
import { AdminAuth } from "@/components/blood-bank/admin-auth";
import { AdminDashboard } from "@/components/blood-bank/admin-dashboard";
import { DonorDashboard } from "@/components/blood-bank/donor-dashboard";
import { HospitalDashboard } from "@/components/blood-bank/hospital-dashboard";
import type { DonorSession, HospitalSession, AdminSession } from "@/lib/auth.functions";
import {
  getCurrentDonorSession,
  getCurrentHospitalSession,
  getCurrentAdminSession,
  logoutDonor,
  logoutHospital,
  logoutAdmin,
} from "@/lib/auth.functions";
import { respondToBloodRequest } from "@/lib/blood-bank.functions";

const bloodBankSearchSchema = z.object({
  role: z.enum(["admin", "donor", "hospital"]).optional(),
  view: z.enum(["auth", "dashboard"]).optional(),
});

export const Route = createFileRoute("/blood-bank")({
  validateSearch: (search) => bloodBankSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Blood Bank — MediFind Emergency Blood Coordination" },
      {
        name: "description",
        content:
          "Register as a blood donor, request blood for patients, or track blood requests. MediFind coordinates emergency blood needs across hospitals and donors.",
      },
    ],
  }),
  loader: async () => {
    try {
      const results = await Promise.allSettled([
        getCurrentDonorSession(),
        getCurrentHospitalSession(),
        getCurrentAdminSession(),
      ]);
      const donor = results[0].status === "fulfilled" ? results[0].value : null;
      const hosp = results[1].status === "fulfilled" ? results[1].value : null;
      const admin = results[2].status === "fulfilled" ? results[2].value : null;
      return { donor, hosp, admin };
    } catch (e) {
      console.error("Loader failed to fetch sessions:", e);
      return { donor: null, hosp: null, admin: null };
    }
  },
  component: BloodBankPage,
});

function BloodBankPage() {
  const { donor, hosp, admin } = Route.useLoaderData();
  const { role, view } = Route.useSearch();
  const router = useRouter();

  const [donorSession, setDonorSession] = useState<DonorSession | null>(donor);
  const [hospitalSession, setHospitalSession] = useState<HospitalSession | null>(hosp);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(admin);

  // Sync loader data with local session states on loader updates
  useEffect(() => {
    setDonorSession(donor);
    setHospitalSession(hosp);
    setAdminSession(admin);
  }, [donor, hosp, admin]);

  // Auth routing enforcement based on active session status
  useEffect(() => {
    // If a session exists but view is auth, immediately redirect to dashboard
    if (admin && role === "admin" && view === "auth") {
      router.navigate({ to: "/blood-bank", search: { role: "admin", view: "dashboard" } });
    } else if (donor && role === "donor" && view === "auth") {
      router.navigate({ to: "/blood-bank", search: { role: "donor", view: "dashboard" } });
    } else if (hosp && role === "hospital" && view === "auth") {
      router.navigate({ to: "/blood-bank", search: { role: "hospital", view: "dashboard" } });
    }

    // If no session exists but view is dashboard, immediately redirect to auth form
    if (!admin && role === "admin" && view === "dashboard") {
      router.navigate({ to: "/blood-bank", search: { role: "admin", view: "auth" } });
    } else if (!donor && role === "donor" && view === "dashboard") {
      router.navigate({ to: "/blood-bank", search: { role: "donor", view: "auth" } });
    } else if (!hosp && role === "hospital" && view === "dashboard") {
      router.navigate({ to: "/blood-bank", search: { role: "hospital", view: "auth" } });
    }
  }, [admin, donor, hosp, role, view]);

  const logoutAdminFn = useServerFn(logoutAdmin);
  const logoutDonorFn = useServerFn(logoutDonor);
  const logoutHospitalFn = useServerFn(logoutHospital);

  const handleAdminLogout = async () => {
    try {
      await logoutAdminFn();
      setAdminSession(null);
      router.navigate({ to: "/blood-bank", search: {} });
      router.invalidate();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDonorLogout = async () => {
    try {
      await logoutDonorFn();
      setDonorSession(null);
      router.navigate({ to: "/blood-bank", search: {} });
      router.invalidate();
    } catch (err) {
      console.error(err);
    }
  };

  const handleHospitalLogout = async () => {
    try {
      await logoutHospitalFn();
      setHospitalSession(null);
      router.navigate({ to: "/blood-bank", search: {} });
      router.invalidate();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectRole = (selected: "admin" | "donor" | "hospital") => {
    if (selected === "admin" && adminSession) {
      router.navigate({ to: "/blood-bank", search: { role: "admin", view: "dashboard" } });
    } else if (selected === "donor" && donorSession) {
      router.navigate({ to: "/blood-bank", search: { role: "donor", view: "dashboard" } });
    } else if (selected === "hospital" && hospitalSession) {
      router.navigate({ to: "/blood-bank", search: { role: "hospital", view: "dashboard" } });
    } else {
      router.navigate({ to: "/blood-bank", search: { role: selected, view: "auth" } });
    }
  };

  // Handle action parameter from inbound coordination email links
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const action = params.get("action");
      const requestId = params.get("requestId");
      const hospitalId = params.get("hospitalId");

      if (action && requestId && hospitalId) {
        // Clear parameters from the URL history so they don't re-trigger on refresh
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);

        const executeAction = async () => {
          try {
            let responseType: "Accepted" | "Partially Available" | "Not Available" = "Accepted";
            if (action === "reject" || action === "decline") {
              responseType = "Not Available";
            }

            const res = await respondToBloodRequest({
              data: {
                requestId,
                hospitalId,
                response: responseType,
              },
            });
            if (res.success) {
              alert(
                `[MediFind Coordination] Request ${requestId} has been successfully marked as ${action === "accept" ? "ACCEPTED" : "DECLINED"}. Thank you!`,
              );
            } else {
              alert(`[MediFind Coordination] Action failed: ${res.error || "Unknown error"}`);
            }
          } catch (err) {
            console.error("Failed to execute link action:", err);
          }
        };

        executeAction();
      }
    }
  }, []);

  const isDashboardView =
    (role === "admin" && view === "dashboard" && adminSession) ||
    (role === "donor" && view === "dashboard" && donorSession) ||
    (role === "hospital" && view === "dashboard" && hospitalSession);

  return (
    <div className={!isDashboardView ? "min-h-screen flex flex-col justify-between bg-background" : "bg-background"}>
      <div className="w-full">
        {!isDashboardView && <SiteNav />}

        {!role && (
          <RoleLandingPage
            onSelectRole={handleSelectRole}
          />
        )}

        {role === "admin" && (
          view === "dashboard" && adminSession ? (
            <AdminDashboard
              adminSession={adminSession}
              onLogout={handleAdminLogout}
            />
          ) : (
            <AdminAuth
              onSuccess={(session) => {
                setAdminSession(session);
                router.navigate({ to: "/blood-bank", search: { role: "admin", view: "dashboard" } });
                router.invalidate();
              }}
              onBack={() => router.navigate({ to: "/blood-bank", search: {} })}
            />
          )
        )}

        {role === "donor" && (
          view === "dashboard" && donorSession ? (
            <DonorDashboard
              donorSession={donorSession}
              onLogout={handleDonorLogout}
            />
          ) : (
            <DonorAuth
              onSuccess={(sess) => {
                setDonorSession(sess);
                router.navigate({ to: "/blood-bank", search: { role: "donor", view: "dashboard" } });
                router.invalidate();
              }}
              onBack={() => router.navigate({ to: "/blood-bank", search: {} })}
            />
          )
        )}

        {role === "hospital" && (
          view === "dashboard" && hospitalSession ? (
            <HospitalDashboard
              hospitalSession={hospitalSession}
              onLogout={handleHospitalLogout}
            />
          ) : (
            <HospitalAuth
              onSuccess={(sess) => {
                setHospitalSession(sess);
                router.navigate({ to: "/blood-bank", search: { role: "hospital", view: "dashboard" } });
                router.invalidate();
              }}
              onBack={() => router.navigate({ to: "/blood-bank", search: {} })}
            />
          )
        )}
      </div>
      {!isDashboardView && <SiteFooter />}
    </div>
  );
}
