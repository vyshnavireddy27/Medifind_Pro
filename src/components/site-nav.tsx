import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  Stethoscope,
  Mail,
  PhoneCall,
  Bot,
  Droplet,
  ShieldCheck,
  FileText,
  HelpCircle,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Chatbot } from "@/components/chatbot";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export function SiteNav() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-bold text-[18px]">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Stethoscope className="h-4 w-4" />
          </span>
          MediFind
        </Link>
        <nav className="flex items-center gap-2 text-[16px] font-semibold">
          <Button asChild variant="ghost" size="sm" className="text-[16px] font-semibold">
            <Link
              to="/"
              activeProps={{ className: "bg-primary/10 text-primary font-semibold text-[16px]" }}
              activeOptions={{ exact: true }}
            >
              Home
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="text-[16px] font-semibold">
            <Link to="/find-hospitals" activeProps={{ className: "bg-primary/10 text-primary font-semibold text-[16px]" }}>
              Find Hospitals
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="text-[16px] font-semibold">
            <Link
              to="/blood-bank"
              activeProps={{
                className: "bg-primary/10 text-primary font-semibold text-[16px]",
              }}
            >
              🩸 Blood Bank
            </Link>
          </Button>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

export interface SiteFooterProps {
  className?: string;
  style?: React.CSSProperties;
  variant?: "home" | "blood-bank";
}

export function BloodBankFooter({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const [legalModal, setLegalModal] = useState<"privacy" | "terms" | "disclaimer" | null>(null);

  return (
    <footer
      className={`w-full bg-[#0F75BC] text-white border-t border-blue-400/20 transition-colors ${className || ""}`}
      style={style}
    >
      {/* Main 4-column container */}
      <div className="mx-auto max-w-7xl px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          
          {/* Column 1: MediFind */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 font-bold text-xl text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F75BC] to-[#18B6C8] text-white shadow-md ring-1 ring-white/30">
                <Stethoscope className="h-5 w-5" />
              </span>
              <span>MediFind</span>
            </Link>

            <div className="inline-block">
              <span className="text-xs font-bold text-cyan-200 bg-white/10 border border-white/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                MediFind Blood Bank
              </span>
            </div>

            <p className="text-sm text-blue-100/90 leading-relaxed max-w-sm">
              Connecting donors, hospitals, and blood requests through one intelligent healthcare network.
            </p>

            {/* Operational Status Indicator */}
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                </span>
                MediFind Network Operational
              </div>
            </div>
          </div>

          {/* Column 2: Navigation */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Navigation
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="text-blue-100/80 hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/find-hospitals" className="text-blue-100/80 hover:text-white transition-colors">
                  Find Hospitals
                </Link>
              </li>
              <li>
                <Link to="/blood-bank" className="text-blue-100/80 hover:text-white transition-colors">
                  Blood Bank
                </Link>
              </li>
              <li>
                <Link
                  to="/blood-bank"
                  search={{ role: "donor", view: "auth" }}
                  className="text-blue-100/80 hover:text-white transition-colors"
                >
                  Donor Portal
                </Link>
              </li>
              <li>
                <Link
                  to="/blood-bank"
                  search={{ role: "hospital", view: "auth" }}
                  className="text-blue-100/80 hover:text-white transition-colors"
                >
                  Hospital Portal
                </Link>
              </li>
              <li>
                <a
                  href="#emergency-contacts"
                  className="text-blue-100/80 hover:text-white transition-colors"
                >
                  Contact
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Support & Legal */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Support & Legal
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  onClick={() => setLegalModal("privacy")}
                  className="text-blue-100/80 hover:text-white transition-colors text-left cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  onClick={() => setLegalModal("terms")}
                  className="text-blue-100/80 hover:text-white transition-colors text-left cursor-pointer"
                >
                  Terms & Conditions
                </button>
              </li>
              <li>
                <button
                  onClick={() => setLegalModal("disclaimer")}
                  className="text-blue-100/80 hover:text-white transition-colors text-left cursor-pointer"
                >
                  Disclaimer
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Connect */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Connect
            </h4>
            <ul className="space-y-3 text-sm">
              <li>
                <a
                  href="mailto:support@medifind.com"
                  className="text-blue-100/80 hover:text-white transition-colors flex items-center gap-2.5 group"
                >
                  <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white group-hover:text-[#0F75BC] group-hover:bg-white transition-all">
                    <Mail className="w-3.5 h-3.5" />
                  </span>
                  Email Support
                </a>
              </li>
              <li>
                <a
                  href="tel:18006334346"
                  className="text-blue-100/80 hover:text-white transition-colors flex items-center gap-2.5 group"
                >
                  <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white group-hover:text-[#0F75BC] group-hover:bg-white transition-all">
                    <PhoneCall className="w-3.5 h-3.5" />
                  </span>
                  Contact Support (1-800-MEDIFIND)
                </a>
              </li>
              <li>
                <div className="text-blue-100/80 flex items-center gap-2.5 group">
                  <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white group-hover:text-[#18B6C8] group-hover:bg-white transition-all">
                    <Bot className="w-3.5 h-3.5" />
                  </span>
                  <span>AI Assistant</span>
                </div>
              </li>
              <li>
                <Link
                  to="/blood-bank"
                  search={{ role: "hospital", view: "auth" }}
                  className="text-blue-100/80 hover:text-white transition-colors flex items-center gap-2.5 group"
                >
                  <span className="w-7 h-7 rounded-lg bg-red-500/20 border border-red-400/30 flex items-center justify-center text-red-300 group-hover:bg-red-500 group-hover:text-white transition-all">
                    <Droplet className="w-3.5 h-3.5 fill-current" />
                  </span>
                  Emergency Blood Support
                </Link>
              </li>
            </ul>
          </div>

        </div>
      </div>

      {/* Bottom Bar */}
      <div
        className="w-full bg-[#0F75BC] border-t border-white/20 transition-colors"
      >
        <div className="mx-auto max-w-7xl px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white">
          <p>© 2026 MediFind. All rights reserved.</p>

          <div className="flex items-center gap-3">
            <span>AI-powered healthcare & blood coordination platform</span>
            <div className="border-l border-white/30 pl-3">
              <Chatbot />
            </div>
          </div>
        </div>
      </div>

      {/* ─── Support & Legal Modals ────────────────────────────────────────── */}
      <Dialog open={!!legalModal} onOpenChange={(open) => !open && setLegalModal(null)}>
        <DialogContent className="max-w-lg bg-white dark:bg-card rounded-[22px] border border-slate-200 dark:border-border shadow-2xl p-6 sm:p-8">
          {legalModal === "privacy" && (
            <>
              <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#0F75BC]" />
                  MediFind Privacy Policy
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground font-medium">
                  Last updated: 2026 • Healthcare & Donor Data Standards
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p>
                  MediFind is dedicated to safeguarding the privacy and security of patient and donor health information. All donor records, ABO/Rh typing, and hospital communication logs are strictly encrypted in transit (TLS 1.3) and at rest.
                </p>
                <p className="font-semibold text-slate-900 dark:text-white">Data Usage & Protection:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Donor contact numbers are only shared with authorized hospitals upon mutual emergency request acceptance.</li>
                  <li>Medical reports uploaded for AI analysis are processed transiently in-memory and never sold or shared with commercial entities.</li>
                  <li>Users may request complete account anonymization or deletion at any time via support@medifind.com.</li>
                </ul>
              </div>
            </>
          )}

          {legalModal === "terms" && (
            <>
              <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#0F75BC]" />
                  Terms & Conditions
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground font-medium">
                  MediFind Healthcare Coordination Terms
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p>
                  By accessing the MediFind Blood Bank platform, participating as a blood donor, or registering hospital facilities, you agree to comply with all standard healthcare protocols and verified reporting requirements.
                </p>
                <p className="font-semibold text-slate-900 dark:text-white">Platform Guidelines:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Donors must provide accurate eligibility disclosures and confirm donation intervals before responding to requests.</li>
                  <li>Hospitals must maintain valid licensing and perform certified testing before blood transfusion or dispatch.</li>
                  <li>MediFind coordinates logistical connectivity between entities and does not charge transaction fees for emergency matches.</li>
                </ul>
              </div>
            </>
          )}

          {legalModal === "disclaimer" && (
            <>
              <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  Medical Disclaimer
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground font-medium">
                  Informational & Emergency Coordination Notice
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  MediFind is an intelligent healthcare logistics and blood coordination platform. It is not an emergency medical dispatcher or a licensed physician.
                </p>
                <p>
                  Information, recommendations, and chatbot outputs provided across MediFind are intended for coordination and educational reference only. They do not constitute formal medical diagnosis or treatment plans.
                </p>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 font-semibold">
                  ⚠️ If you are experiencing a life-threatening medical emergency, please immediately dial 911 or proceed to the nearest hospital emergency room.
                </div>
              </div>
            </>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-border flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLegalModal(null)}
              className="rounded-xl text-xs border-slate-200 dark:border-border text-slate-700 dark:text-slate-200"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </footer>
  );
}

export function HomeFooter({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const [activeModal, setActiveModal] = useState<"help" | "guide" | "privacy" | "terms" | "disclaimer" | null>(null);

  return (
    <footer
      className={`w-full bg-[#0F75BC] text-white border-t border-blue-400/20 transition-colors ${className || ""}`}
      style={style}
    >
      {/* Main 4-column container */}
      <div className="mx-auto max-w-7xl px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          
          {/* Column 1: MediFind Hospital Finder */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 font-bold text-xl text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F75BC] to-[#18B6C8] text-white shadow-md ring-1 ring-white/30">
                <Stethoscope className="h-5 w-5" />
              </span>
              <span>MediFind</span>
            </Link>

            <div className="inline-block">
              <span className="text-xs font-bold text-cyan-200 bg-white/10 border border-white/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                MEDIFIND HOSPITAL FINDER
              </span>
            </div>

            <p className="text-sm text-blue-100/90 leading-relaxed max-w-sm">
              Find the right hospital and specialist care based on your symptoms, condition, medical reports, affected body part, and location.
            </p>

            {/* Operational Status Indicator */}
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                </span>
                MediFind Healthcare Network
              </div>
            </div>
          </div>

          {/* Column 2: Navigation */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Navigation
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="text-blue-100/80 hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/find-hospitals" className="text-blue-100/80 hover:text-white transition-colors">
                  Find Hospitals
                </Link>
              </li>
              <li>
                <a
                  href="#specializations"
                  className="text-blue-100/80 hover:text-white transition-colors"
                >
                  Specializations
                </a>
              </li>
              <li>
                <a
                  href="#about"
                  className="text-blue-100/80 hover:text-white transition-colors"
                >
                  About Us
                </a>
              </li>
              <li>
                <a
                  href="#contact"
                  className="text-blue-100/80 hover:text-white transition-colors"
                >
                  Contact
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Support & Information */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Support & Information
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  onClick={() => setActiveModal("help")}
                  className="text-blue-100/80 hover:text-white transition-colors text-left cursor-pointer"
                >
                  Help & Support
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveModal("guide")}
                  className="text-blue-100/80 hover:text-white transition-colors text-left cursor-pointer"
                >
                  Hospital Search Guide
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveModal("privacy")}
                  className="text-blue-100/80 hover:text-white transition-colors text-left cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveModal("terms")}
                  className="text-blue-100/80 hover:text-white transition-colors text-left cursor-pointer"
                >
                  Terms & Conditions
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveModal("disclaimer")}
                  className="text-blue-100/80 hover:text-white transition-colors text-left cursor-pointer"
                >
                  Disclaimer
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Connect */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Connect
            </h4>
            <ul className="space-y-3 text-sm">
              <li>
                <a
                  href="mailto:support@medifind.com"
                  className="text-blue-100/80 hover:text-white transition-colors flex items-center gap-2.5 group"
                >
                  <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white group-hover:text-[#0F75BC] group-hover:bg-white transition-all">
                    <Mail className="w-3.5 h-3.5" />
                  </span>
                  Email Support
                </a>
              </li>
              <li>
                <a
                  href="tel:18006334346"
                  className="text-blue-100/80 hover:text-white transition-colors flex items-center gap-2.5 group"
                >
                  <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white group-hover:text-[#0F75BC] group-hover:bg-white transition-all">
                    <PhoneCall className="w-3.5 h-3.5" />
                  </span>
                  Contact Us
                </a>
              </li>
              <li>
                <div className="text-blue-100/80 flex items-center gap-2.5 group cursor-default">
                  <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white group-hover:text-[#18B6C8] group-hover:bg-white transition-all">
                    <Bot className="w-3.5 h-3.5" />
                  </span>
                  <span>AI Assistant</span>
                </div>
              </li>
              <li>
                <a
                  href="#contact"
                  className="text-blue-100/80 hover:text-white transition-colors flex items-center gap-2.5 group"
                >
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                    <Stethoscope className="w-3.5 h-3.5" />
                  </span>
                  Healthcare Support
                </a>
              </li>
            </ul>
          </div>

        </div>
      </div>

      {/* Bottom Bar */}
      <div
        className="w-full bg-[#0F75BC] border-t border-white/20 transition-colors"
      >
        <div className="mx-auto max-w-7xl px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white">
          <p>© 2026 MediFind. All rights reserved.</p>

          <div className="flex items-center gap-3">
            <span>AI-powered hospital discovery & specialist healthcare platform</span>
            <div className="border-l border-white/30 pl-3">
              <Chatbot />
            </div>
          </div>
        </div>
      </div>

      {/* ─── Support & Information Modals ─────────────────────────────────── */}
      <Dialog open={!!activeModal} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="max-w-lg bg-white dark:bg-card rounded-[22px] border border-slate-200 dark:border-border shadow-2xl p-6 sm:p-8">
          {activeModal === "help" && (
            <>
              <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-[#0F75BC]" />
                  Help & Support
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground font-medium">
                  MediFind Hospital Finder Assistance & Guidance
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p>
                  MediFind makes it simple to discover top specialist hospitals and healthcare facilities based on your specific health requirements.
                </p>
                <p className="font-semibold text-slate-900 dark:text-white">How We Can Help:</p>
                <ul className="list-disc pl-4 space-y-1.5">
                  <li><strong>Hospital Search:</strong> Enter your medical symptoms, condition, or affected body part to view ranked, location-aware hospitals.</li>
                  <li><strong>Report Analysis:</strong> Upload lab or medical reports to automatically detect clinical conditions and matched specialties.</li>
                  <li><strong>AI Assistant:</strong> Chat with our intelligent health assistant for instant medical specialty guidance.</li>
                  <li><strong>Direct Route Navigation:</strong> Get real-time directions from your current location to the chosen hospital.</li>
                </ul>
                <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-primary text-xs">
                  Need personalized assistance? Contact us at <strong>support@medifind.com</strong> or call <strong>1-800-MEDIFIND</strong>.
                </div>
              </div>
            </>
          )}

          {activeModal === "guide" && (
            <>
              <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#18B6C8]" />
                  Hospital Search Guide
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground font-medium">
                  Step-by-step guide to finding specialist healthcare
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p>
                  Follow these simple steps to find the most suitable medical care for you or your family:
                </p>
                <div className="space-y-2.5">
                  <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-2.5">
                    <p className="font-semibold text-slate-900 dark:text-white">1. Choose Search Method</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">Select your condition/disease, search by symptoms, or pick an affected body area (e.g., Heart, Kidney, Brain, Bones).</p>
                  </div>
                  <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-2.5">
                    <p className="font-semibold text-slate-900 dark:text-white">2. Upload Medical Reports</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">Upload doctor prescriptions or test reports (PDF/images) for instant AI extraction of relevant hospital specialties.</p>
                  </div>
                  <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-2.5">
                    <p className="font-semibold text-slate-900 dark:text-white">3. Review Ranked Hospitals</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">Explore hospitals ordered by specialization fit, accreditation, distance from your location, and user ratings.</p>
                  </div>
                  <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-2.5">
                    <p className="font-semibold text-slate-900 dark:text-white">4. Get Directions & Connect</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">View detailed hospital contacts, emergency desks, and turn-by-turn map directions.</p>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeModal === "privacy" && (
            <>
              <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#0F75BC]" />
                  MediFind Privacy Policy
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground font-medium">
                  Last updated: 2026 • Patient & Health Data Standards
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p>
                  MediFind is dedicated to safeguarding the privacy and security of patient health information. All data transmissions are strictly protected using industry-standard TLS 1.3 encryption.
                </p>
                <p className="font-semibold text-slate-900 dark:text-white">Data Usage & Protection:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Medical reports uploaded for AI analysis are processed transiently in-memory and are never sold or shared with commercial entities.</li>
                  <li>Location information is utilized strictly to compute travel distances to nearby hospitals and healthcare facilities.</li>
                  <li>Search queries and AI assistant interactions remain confidential and protected.</li>
                  <li>Users may request complete account data deletion or anonymization at any time via support@medifind.com.</li>
                </ul>
              </div>
            </>
          )}

          {activeModal === "terms" && (
            <>
              <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#0F75BC]" />
                  Terms & Conditions
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground font-medium">
                  MediFind Healthcare Discovery Platform Terms
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p>
                  By accessing the MediFind Hospital Finder platform, searching healthcare providers, or utilizing AI recommendations, you agree to comply with standard platform usage terms.
                </p>
                <p className="font-semibold text-slate-900 dark:text-white">Platform Guidelines:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Hospital directories, ratings, and specializations are curated for informational assistance and discovery.</li>
                  <li>Users are encouraged to verify immediate facility availability and specialist schedules directly with the respective hospital.</li>
                  <li>MediFind provides intelligent discovery tools without charging user fees for hospital search and navigation.</li>
                </ul>
              </div>
            </>
          )}

          {activeModal === "disclaimer" && (
            <>
              <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
                <DialogTitle className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  Medical Disclaimer
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground font-medium">
                  Informational & Hospital Discovery Notice
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  MediFind is an intelligent healthcare discovery and hospital recommendation platform. It is not an emergency medical dispatcher or a licensed physician.
                </p>
                <p>
                  Information, recommendations, and AI assistant outputs provided across MediFind are intended for educational reference and navigational guidance only. They do not constitute formal medical diagnosis or treatment plans.
                </p>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 font-semibold">
                  ⚠️ If you are experiencing a life-threatening medical emergency, please immediately dial 911 or proceed to the nearest hospital emergency room.
                </div>
              </div>
            </>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-border flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveModal(null)}
              className="rounded-xl text-xs border-slate-200 dark:border-border text-slate-700 dark:text-slate-200"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </footer>
  );
}

export function SiteFooter({ className, style, variant }: SiteFooterProps = {}) {
  const location = useLocation();
  const isBloodBank =
    variant === "blood-bank" ||
    (variant === undefined && location?.pathname?.startsWith("/blood-bank"));

  if (isBloodBank) {
    return <BloodBankFooter className={className} style={style} />;
  }

  return <HomeFooter className={className} style={style} />;
}



