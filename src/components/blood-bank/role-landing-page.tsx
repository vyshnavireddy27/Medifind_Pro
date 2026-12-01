import { useState, useEffect } from "react";
import {
  Shield,
  User,
  Building2,
  Heart,
  ArrowRight,
  Sparkles,
  Droplet,
  Activity,
  CheckCircle2,
  Lock,
  Plus,
  Minus,
  Smile,
  Zap,
  CheckCheck,
  ChevronDown,
  Hospital,
  Info,
  UserPlus,
  Brain,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getBloodBankLandingStats } from "@/lib/blood-bank.functions";

type RoleLandingPageProps = {
  onSelectRole: (role: "admin" | "donor" | "hospital") => void;
};

// ─── AnimatedCounter Sub-component ───────────────────────────────────────────
function AnimatedCounter({ value }: { value: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = value;
    if (end === 0) {
      setCount(0);
      return;
    }
    const duration = 1200;
    const increment = Math.ceil(end / (duration / 25));
    
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(start);
      }
    }, 25);

    return () => clearInterval(timer);
  }, [value]);

  return <>{count.toLocaleString()}</>;
}

// ─── FAQItem Sub-component ───────────────────────────────────────────────────
function FAQItem({ question, answer }: { question: string; answer: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-border py-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between text-left font-bold text-lg text-foreground hover:text-primary transition-colors py-2 focus:outline-none"
      >
        <span>{question}</span>
        {isOpen ? (
          <Minus className="h-5 w-5 text-primary shrink-0 ml-4" />
        ) : (
          <Plus className="h-5 w-5 text-muted-foreground shrink-0 ml-4" />
        )}
      </button>
      <div
        className={`transition-all duration-300 ease-in-out overflow-hidden ${
          isOpen ? "max-h-48 opacity-100 mt-2" : "max-h-0 opacity-0"
        }`}
      >
        <p className="text-base text-muted-foreground leading-relaxed pb-2">
          {answer}
        </p>
      </div>
    </div>
  );
}

export function RoleLandingPage({ onSelectRole }: RoleLandingPageProps) {
  const [stats, setStats] = useState({
    registeredDonors: 0,
    registeredHospitals: 0,
    bloodUnitsAvailable: 0,
    emergencyRequestsCompleted: 0,
  });

  // Load stats from JSON database
  useEffect(() => {
    async function loadStats() {
      try {
        const data = await getBloodBankLandingStats();
        setStats(data);
      } catch (e) {
        console.error("Failed to load blood bank landing statistics:", e);
      }
    }
    loadStats();
  }, []);

  const COMPATIBILITY_DATA = [
    { group: "A+", donates: ["A+", "AB+"], receives: ["A+", "A-", "O+", "O-"] },
    { group: "A-", donates: ["A+", "A-", "AB+", "AB-"], receives: ["A-", "O-"] },
    { group: "B+", donates: ["B+", "AB+"], receives: ["B+", "B-", "O+", "O-"] },
    { group: "B-", donates: ["B+", "B-", "AB+", "AB-"], receives: ["B-", "O-"] },
    { group: "AB+", donates: ["AB+"], receives: ["All Groups"] },
    { group: "AB-", donates: ["AB+", "AB-"], receives: ["A-", "B-", "AB-", "O-"] },
    { group: "O+", donates: ["A+", "B+", "AB+", "O+"], receives: ["O+", "O-"] },
    { group: "O-", donates: ["All Groups"], receives: ["O-"] },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      
      {/* ─── Hero Section ───────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden py-16 lg:py-24 flex flex-col justify-center"
        style={{ background: "var(--gradient-hero)" }}
      >
        {/* Subtle Decorative Outlines & Plus Icons */}
        <div className="absolute inset-0 z-0 pointer-events-none opacity-20">
          <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
            {/* Heartbeat / ECG line near the bottom */}
            <path
              d="M 0,360 L 250,360 L 260,340 L 265,380 L 270,360 L 350,360 L 360,340 L 365,380 L 370,360 L 600,360 L 610,340 L 615,380 L 620,360 L 1000,360"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="2"
            />
            {/* Minimal blood drop outlines */}
            <path
              d="M 150,120 C 150,120 158,132 158,140 A 8,8 0 0 1 142,140 C 142,132 150,120 150,120 Z"
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1.5"
            />
            <path
              d="M 880,180 C 880,180 888,192 888,200 A 8,8 0 0 1 872,200 C 872,192 880,180 880,180 Z"
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1.5"
            />
          </svg>
          {/* Faint circular radial gradients */}
          <div className="absolute top-[10%] left-[5%] w-64 h-64 rounded-full bg-white/5 blur-2xl" />
          <div className="absolute bottom-[10%] right-[10%] w-80 h-80 rounded-full bg-teal-400/5 blur-3xl" />
          {/* Soft plus (+) outlines */}
          <span className="absolute top-[15%] left-[8%] text-white/5 text-3xl font-light select-none">+</span>
          <span className="absolute top-[60%] left-[45%] text-white/5 text-4xl font-light select-none">+</span>
          <span className="absolute top-[30%] right-[40%] text-white/5 text-3xl font-light select-none">+</span>
        </div>

        <div className="mx-auto max-w-6xl px-6 grid gap-12 lg:grid-cols-12 items-center relative z-10 w-full">
          {/* Left Column - Content */}
          <div className="lg:col-span-7 flex flex-col items-start text-left text-white">
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl leading-tight">
              MediFind Blood Bank Network
            </h1>

            <p className="mt-4 text-xl sm:text-2xl text-white/90 font-semibold leading-snug">
              Connecting blood donors, hospitals, and emergency requests through one intelligent platform.
            </p>

            <p className="mt-4 max-w-2xl text-sm sm:text-base text-white/80 leading-relaxed font-medium">
              Help patients receive blood faster through AI-powered donor matching, verified hospitals, and real-time emergency coordination.
            </p>

            {/* Buttons */}
            <div className="mt-8 flex flex-wrap gap-4 w-full sm:w-auto">
              <Button
                size="lg"
                className="font-bold px-8 py-6 text-lg rounded-full shadow-lg hover:shadow-xl transition-all cursor-pointer bg-white text-[#0F75BC] border border-[#0F75BC]/10 hover:bg-cyan-50/95 hover:text-[#0F75BC] hover:border-[#18B6C8]/30 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(24,182,200,0.25)] flex-1 sm:flex-initial inline-flex items-center gap-2"
                onClick={() => onSelectRole("donor")}
              >
                <Heart className="h-5 w-5 fill-rose-500 text-rose-500 shrink-0" /> Become a Donor
              </Button>
              <Button
                size="lg"
                className="font-bold px-8 py-6 text-lg rounded-full shadow-lg hover:shadow-xl transition-all duration-300 bg-white text-[#0F75BC] border-[1.5px] border-[#0F75BC] hover:bg-[#0F75BC] hover:text-white hover:-translate-y-0.5 cursor-pointer flex-1 sm:flex-initial inline-flex items-center gap-2"
                onClick={() => onSelectRole("hospital")}
              >
                <Droplet className="h-5 w-5 fill-current shrink-0" /> Request Blood
              </Button>
            </div>

          </div>

          {/* Right Column - Premium Clean Healthcare Image Container */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative rounded-[28px] overflow-hidden shadow-2xl border border-white/10 w-full max-w-[460px] aspect-[4/3] sm:aspect-square bg-white/5">
              <img
                src="/blood-bank-hero.png"
                alt="Healthcare professionals coordinating blood coordination lab logistics"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div 
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 cursor-pointer opacity-70 hover:opacity-100 transition-opacity"
          onClick={() => document.getElementById("role-selection")?.scrollIntoView({ behavior: "smooth" })}
        >
          <span className="text-[10px] font-bold tracking-widest uppercase text-white/60">Scroll to Explore</span>
          <ChevronDown className="h-4 w-4 text-white/70 animate-bounce" />
        </div>
      </section>

      {/* ─── Role Selection Grid (Select Your Role UI Maintained Exactly) ───── */}
      <section id="role-selection" className="mx-auto max-w-6xl px-6 py-20 w-full scroll-mt-10">
        <div className="text-center mb-16 flex flex-col items-center">
          <span className="text-xs font-bold uppercase tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full">Portal Entry</span>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-foreground mt-3">Select Your Role</h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl">
            Choose how you want to interact with the MediFind intelligent blood coordination network.
          </p>
          <div className="mt-6 h-1.5 w-16 bg-primary rounded-full"></div>
        </div>

        <div className="grid gap-8 md:grid-cols-3 items-stretch">
          {[
            {
              id: "admin" as const,
              title: "Admin",
              badge: "System Control",
              description:
                "Manage hospital approvals, audit requests, register notifications, and control overall configurations.",
              icon: Shield,
              color: "text-blue-500",
              bgColor: "bg-blue-500/10",
              btnText: "Continue",
              glow: "hover:shadow-[0_0_30px_rgba(59,130,246,0.15)]",
            },
            {
              id: "donor" as const,
              title: "Donor",
              badge: "Save Lives",
              description:
                "Register donor profiles, update blood stock availability, review histories, and save local patients.",
              icon: User,
              color: "text-emerald-500",
              bgColor: "bg-emerald-500/10",
              btnText: "Continue",
              glow: "hover:shadow-[0_0_30px_rgba(16,185,129,0.15)]",
            },
            {
              id: "hospital" as const,
              title: "Hospital",
              badge: "Emergency Support",
              description:
                "Submit urgent requests, track inventory mappings, and communicate seamlessly across active nodes.",
              icon: Building2,
              color: "text-teal-500",
              bgColor: "bg-teal-500/10",
              btnText: "Continue",
              glow: "hover:shadow-[0_0_30px_rgba(20,184,166,0.15)]",
            },
          ].map((r) => {
            const IconComponent = r.icon;
            return (
              <Card
                key={r.id}
                className={`rounded-[22px] border border-border bg-card overflow-hidden shadow-sm transition-all duration-300 transform hover:-translate-y-2.5 flex flex-col h-full group ${r.glow}`}
              >
                <CardContent className="p-8 flex flex-col h-full justify-between">
                  <div className="space-y-6">
                    <div className="flex items-start justify-between">
                      <div
                        className={`flex h-14 w-14 items-center justify-center rounded-2xl ${r.bgColor} ${r.color} transition-transform duration-300 group-hover:scale-110`}
                      >
                        <IconComponent className="h-7 w-7" />
                      </div>
                      <span className={`text-[11px] font-bold px-3 py-1 rounded-full ${r.bgColor} ${r.color} uppercase tracking-wider`}>
                        {r.badge}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-extrabold text-2xl leading-tight text-foreground transition-colors group-hover:text-primary">
                        {r.title}
                      </h3>
                      <div className="h-0.5 w-10 bg-border group-hover:bg-primary transition-all duration-300 group-hover:w-16" />
                    </div>

                    <p className="text-base text-muted-foreground leading-relaxed min-h-[72px]">
                      {r.description}
                    </p>
                  </div>

                  <Button
                    size="lg"
                    className="w-full font-bold h-12 shadow-md rounded-xl mt-8 cursor-pointer transition-all duration-300 hover:shadow-lg bg-primary hover:bg-primary/90 text-white"
                    onClick={() => onSelectRole(r.id)}
                  >
                    {r.btnText}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ─── How MediFind Works Section ───────────────────────────────────── */}
      <section className="relative w-full py-28 overflow-hidden bg-slate-50/50">
        {/* Healthcare-inspired subtle background */}
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          {/* Light blue gradient */}
          <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-[#0F75BC]/[0.02] to-[#18B6C8]/[0.03]" />
          {/* Faint medical cross pattern */}
          <div className="absolute inset-0 opacity-[0.015]" style={{ backgroundImage: "radial-gradient(circle at center, #0F75BC 2px, transparent 2px)", backgroundSize: "40px 40px" }} />
          {/* Soft floating circles */}
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#0F75BC]/5 blur-3xl animate-pulse" style={{ animationDuration: '8s' }} />
          <div className="absolute top-1/2 -left-32 w-80 h-80 rounded-full bg-[#18B6C8]/5 blur-3xl animate-pulse" style={{ animationDuration: '10s' }} />
        </div>

        <div className="relative mx-auto max-w-7xl px-6">
          {/* Section Header */}
          <div className="text-center mb-24 flex flex-col items-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-slate-900 mb-6 relative">
              How MediFind Works
              <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-12 h-1 bg-gradient-to-r from-[#0F75BC] to-[#18B6C8] rounded-full" />
            </h2>
            <p className="text-lg sm:text-[22px] text-slate-500 max-w-3xl leading-relaxed font-medium">
              AI-powered blood coordination that connects hospitals, donors, and emergency requests in just a few intelligent steps.
            </p>
          </div>

          {/* Timeline Process Flow */}
          <div className="relative">
            {/* Curved Connection Line (Desktop) */}
            <div className="hidden lg:block absolute top-1/2 left-0 w-full h-[120px] -translate-y-1/2 pointer-events-none z-0">
              <svg width="100%" height="100%" viewBox="0 0 1000 120" preserveAspectRatio="none" className="overflow-visible">
                {/* Background Track */}
                <path 
                  d="M 50,60 C 200,60 250,10 350,10 C 450,10 550,110 650,110 C 750,110 800,60 950,60" 
                  fill="none" 
                  stroke="#e2e8f0" 
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {/* Animated Glowing Line */}
                <path 
                  d="M 50,60 C 200,60 250,10 350,10 C 450,10 550,110 650,110 C 750,110 800,60 950,60" 
                  fill="none" 
                  stroke="url(#gradient-line)" 
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="animate-dash"
                  strokeDasharray="20 40"
                />
                <defs>
                  <linearGradient id="gradient-line" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#0F75BC" />
                    <stop offset="100%" stopColor="#18B6C8" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            {/* Step Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12 relative z-10">
              {[
                {
                  step: "01",
                  title: "Register",
                  desc: "Create donor or hospital account.",
                  badge: "Secure Access",
                  icon: User,
                  badgeColor: "text-[#0F75BC] bg-[#0F75BC]/10 border-[#0F75BC]/20",
                  offset: "lg:translate-y-0",
                },
                {
                  step: "02",
                  title: "Donate / Request",
                  desc: "Submit donation or blood request.",
                  badge: "Real-time",
                  icon: Droplet,
                  badgeColor: "text-red-600 bg-red-50 border-red-100",
                  offset: "lg:-translate-y-12",
                },
                {
                  step: "03",
                  title: "AI Matching",
                  desc: "AI finds the nearest compatible donor.",
                  badge: "AI Powered",
                  icon: Brain,
                  badgeColor: "text-[#18B6C8] bg-[#18B6C8]/10 border-[#18B6C8]/20",
                  offset: "lg:translate-y-12",
                },
                {
                  step: "04",
                  title: "Blood Delivered",
                  desc: "Hospital confirms successful delivery.",
                  badge: "Completed",
                  icon: Heart,
                  badgeColor: "text-emerald-600 bg-emerald-50 border-emerald-100",
                  offset: "lg:translate-y-0",
                },
              ].map((item, idx) => {
                const IconComponent = item.icon;
                return (
                  <div key={idx} className={`relative flex flex-col w-full group ${item.offset} transition-all duration-500`}>
                    
                    {/* Mobile vertical line */}
                    {idx < 3 && (
                      <div className="lg:hidden absolute left-1/2 -bottom-8 w-[2px] h-8 bg-gradient-to-b from-[#0F75BC] to-[#18B6C8]/20 -translate-x-1/2" />
                    )}

                    <div className="bg-white/70 backdrop-blur-md rounded-2xl p-6 md:p-8 border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgb(15,117,188,0.1)] hover:-translate-y-2 hover:border-[#0F75BC]/30 transition-all duration-300 ease-out flex flex-col h-full relative overflow-hidden group-hover:bg-white">
                      
                      {/* Top highlight bar */}
                      <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-[#0F75BC] to-[#18B6C8] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      
                      {/* Step Number Circle */}
                      <div className="absolute top-6 right-6 w-8 h-8 rounded-full bg-[#0F75BC]/10 flex items-center justify-center text-[#0F75BC] font-bold text-xs border border-[#0F75BC]/20">
                        {item.step}
                      </div>

                      {/* Icon */}
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0F75BC]/10 to-[#18B6C8]/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500 ease-out border border-[#0F75BC]/10">
                        <IconComponent className="w-8 h-8 text-[#0F75BC]" strokeWidth={1.5} />
                      </div>

                      {/* Content */}
                      <div className="flex-1">
                        <h3 className="text-xl font-bold text-slate-900 mb-3 tracking-tight group-hover:text-[#0F75BC] transition-colors">
                          {item.title}
                        </h3>
                        <p className="text-slate-500 text-sm leading-relaxed mb-6 font-medium">
                          {item.desc}
                        </p>
                      </div>

                      {/* Status Chip */}
                      <div className="mt-auto">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${item.badgeColor}`}>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {item.badge}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        
        {/* Custom style for dash animation */}
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes dashMove {
            to { stroke-dashoffset: -60; }
          }
          .animate-dash {
            animation: dashMove 2s linear infinite;
          }
        `}} />
      </section>

      {/* ─── Blood Compatibility Section ────────────────────────────────── */}
      <section className="relative w-full py-24 bg-white border-t border-slate-100 overflow-hidden">
        <div className="mx-auto max-w-[1400px] px-6">
          
          {/* Section Header */}
          <div className="text-center mb-12 flex flex-col items-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-slate-900 mb-6 relative">
              Blood Compatibility Guide
              <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-12 h-1 bg-gradient-to-r from-[#0F75BC] to-[#18B6C8] rounded-full" />
            </h2>
            <p className="text-base sm:text-[20px] text-slate-500 max-w-3xl leading-relaxed font-medium">
              Quickly identify safe blood donation and receiving compatibility.
            </p>
          </div>

          <div className="flex flex-col gap-[36px] w-full items-center justify-center">
            
            {/* Top: Uploaded Blood Donation Image */}
            <div className="w-full max-w-[450px] relative h-[280px] sm:h-[320px] flex-shrink-0">
              <div 
                className="w-full h-full rounded-[20px] overflow-hidden group relative shadow-[0_12px_35px_rgba(0,0,0,0.12)]"
              >
                {/* Image */}
                <img 
                  src="/blood-donation-uploaded.png" 
                  alt="Blood Donation Process" 
                  className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105" 
                />
              </div>
            </div>

            {/* Bottom: Interactive Panels Grid */}
            <div className="w-full flex flex-col justify-center">
              
              {/* Cards Grid */}
              {/* Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[24px] justify-center items-start mx-auto w-fit">
                {COMPATIBILITY_DATA.map((c) => {
                  return (
                    <div 
                      key={c.group}
                      className="w-[280px] min-h-[230px] flex flex-col bg-white border border-slate-200 rounded-[16px] overflow-hidden transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_10px_25px_rgba(15,117,188,0.15)] hover:border-[#0F75BC]/40"
                    >
                      {/* Card Header */}
                      <div className="p-4 flex items-center gap-3">
                        <div className="w-10 h-10 flex items-center justify-center rounded-full bg-[#0F75BC]/10 text-[#0F75BC]">
                          <Droplet className="w-5 h-5 fill-current" />
                        </div>
                        <span className="text-[26px] font-bold text-slate-900 tracking-tight leading-none">
                          {c.group}
                        </span>
                      </div>

                      <div className="w-full h-[1px] bg-slate-100" />

                      {/* Body */}
                      <div className="p-4 space-y-3">
                        
                        {/* Donate To */}
                        <div>
                          <h4 className="text-[13px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-2">
                            Can Donate To
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {c.donates.map((g) => (
                              <span 
                                key={g} 
                                className="h-[26px] px-[10px] rounded-[16px] bg-white border border-[#0F75BC] text-[#0F75BC] text-[12px] font-medium flex items-center justify-center transition-colors duration-300 hover:bg-[#0F75BC] hover:text-white cursor-default"
                              >
                                {g}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="w-full h-[1px] bg-slate-100" />

                        {/* Receive From */}
                        <div>
                          <h4 className="text-[13px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-2">
                            Can Receive From
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {c.receives.map((g) => (
                              <span 
                                key={g} 
                                className="h-[26px] px-[10px] rounded-[16px] bg-white border border-[#0F75BC] text-[#0F75BC] text-[12px] font-medium flex items-center justify-center transition-colors duration-300 hover:bg-[#0F75BC] hover:text-white cursor-default"
                              >
                                {g}
                              </span>
                            ))}
                          </div>
                        </div>

                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
