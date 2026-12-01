import { useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Stethoscope, Upload, MapPin, Sparkles, ShieldCheck, Brain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { FeedbackSection } from "@/components/feedback-section";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MediFind — AI Hospital Finder Near You" },
      {
        name: "description",
        content:
          "Find the right specialist hospital for any condition. Upload a report or describe symptoms — get ranked, location-aware results.",
      },
      { property: "og:title", content: "MediFind — AI Hospital Finder" },
      {
        property: "og:description",
        content: "Discover top specialist hospitals near you, powered by AI report analysis.",
      },
    ],
  }),
  component: Landing,
});

const WHY_MEDIFIND = [
  {
    icon: Stethoscope,
    title: "Disease-Based Hospital Recommendations",
    body: "Get hospitals recommended according to your disease, symptoms, affected body part, and medical reports.",
  },
  {
    icon: Brain,
    title: "AI-Powered Health Assistant",
    body: "Receive intelligent health guidance and specialist recommendations through the AI chatbot.",
  },
  {
    icon: Upload,
    title: "Medical Report Analysis",
    body: "Upload medical reports and let AI identify diseases, symptoms, and recommended specialists.",
  },
  {
    icon: Sparkles,
    title: "Specialist Hospital Discovery",
    body: "Discover top-rated specialist hospitals for kidney, heart, liver, neurology, orthopedics, and other conditions.",
  },
  {
    icon: MapPin,
    title: "Smart Hospital Directions",
    body: "Get directions from your location directly to the selected hospital.",
  },
  {
    icon: ShieldCheck,
    title: "Intelligent Hospital Ranking",
    body: "Hospitals are ranked based on disease match, specialization, rating, and relevance.",
  },
];

const TOP_SPECIALIZATIONS = [
  {
    emoji: "❤️",
    title: "Cardiology",
    desc: "Heart diseases, chest pain, blood pressure, cardiac care.",
    bodyArea: "Heart",
    disease: "Cardiology",
  },
  {
    emoji: "🩺",
    title: "Nephrology & Urology",
    desc: "Kidney diseases, kidney stones, dialysis, urinary disorders.",
    bodyArea: "Kidney",
    disease: "Nephrology",
  },
  {
    emoji: "🧠",
    title: "Neurology",
    desc: "Brain disorders, headaches, migraines, stroke care.",
    bodyArea: "Brain",
    disease: "Neurology",
  },
  {
    emoji: "🫁",
    title: "Pulmonology",
    desc: "Lung diseases, asthma, breathing problems.",
    bodyArea: "Lungs",
    disease: "Pulmonology",
  },
  {
    emoji: "🦴",
    title: "Orthopedics",
    desc: "Bone fractures, joint pain, spine disorders.",
    bodyArea: "Bones",
    disease: "Orthopedics",
  },
  {
    emoji: "🏥",
    title: "Gastroenterology",
    desc: "Liver diseases, stomach disorders, digestive issues.",
    bodyArea: "Liver",
    disease: "Gastroenterology",
  },
  {
    emoji: "👁",
    title: "Ophthalmology",
    desc: "Eye diseases, vision problems, eye surgery.",
    bodyArea: "Eyes",
    disease: "Ophthalmology",
  },
  {
    emoji: "🩹",
    title: "Dermatology",
    desc: "Skin diseases, allergies, hair and nail disorders.",
    bodyArea: "Skin",
    disease: "Dermatology",
  },
  {
    emoji: "🎗",
    title: "Oncology",
    desc: "Cancer diagnosis and treatment.",
    bodyArea: "Cancer",
    disease: "Oncology",
  },
  {
    emoji: "👂",
    title: "ENT",
    desc: "Ear, Nose, and Throat disorders.",
    bodyArea: "ENT",
    disease: "ENT",
  },
  {
    emoji: "👩",
    title: "Gynecology",
    desc: "Women's health and reproductive care.",
    bodyArea: "Women",
    disease: "Gynecology",
  },
  {
    emoji: "👶",
    title: "Pediatrics",
    desc: "Children's healthcare and treatment.",
    bodyArea: "Children",
    disease: "Pediatrics",
  },
  {
    emoji: "🩸",
    title: "Hematology",
    desc: "Blood disorders, anemia, leukemia, clotting disorders.",
    bodyArea: "Blood",
    disease: "Hematology",
  },
  {
    emoji: "🧘",
    title: "Psychiatry",
    desc: "Mental health, anxiety, depression, stress management.",
    bodyArea: "Mental Health",
    disease: "Psychiatry",
  },
  {
    emoji: "🦷",
    title: "Dentistry",
    desc: "Dental care, oral surgery, tooth and gum disorders.",
    bodyArea: "Teeth",
    disease: "Dentistry",
  },
  {
    emoji: "🧪",
    title: "Endocrinology",
    desc: "Diabetes, thyroid disorders, hormonal imbalances.",
    bodyArea: "Hormones",
    disease: "Endocrinology",
  },
];

const HERO_IMAGES = [
  {
    url: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=90&w=1600&auto=format&fit=crop",
    alt: "Modern Hospital Exterior",
  },
  {
    url: "https://images.unsplash.com/photo-1551076805-e1869033e561?q=90&w=1600&auto=format&fit=crop",
    alt: "Doctors Treating Patient",
  },
  {
    url: "/hospital_entrance.png",
    alt: "Hospital Emergency Entrance",
  },
  {
    url: "/healthcare_consulting.png",
    alt: "Doctors Consulting Patient",
  },
  {
    url: "https://images.unsplash.com/photo-1538108149393-fbbd81895907?q=90&w=1600&auto=format&fit=crop",
    alt: "Operation Theatre",
  },
  {
    url: "https://images.unsplash.com/photo-1504439468489-c8920d796a29?q=90&w=1600&auto=format&fit=crop",
    alt: "Ambulance Emergency Response",
  },
  {
    url: "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?q=90&w=1600&auto=format&fit=crop",
    alt: "Modern Medical Technology Lab",
  },
];

function Landing() {
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % HERO_IMAGES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />

      {/* Ken Burns keyframe */}
      <style>{`
        @keyframes kenBurns {
          0%   { transform: scale(1.0) translateX(0px); }
          100% { transform: scale(1.12) translateX(-20px); }
        }
        .kb-active {
          animation: kenBurns 6s ease-out forwards;
        }
      `}</style>

      {/* Hero */}
      <section className="relative overflow-hidden min-h-screen flex items-center bg-[#030c20]">
        {/* Background Image Slider */}
        <div className="absolute inset-0 z-0">
          {HERO_IMAGES.map((img, idx) => (
            <div
              key={idx}
              className={`absolute inset-0 transition-opacity duration-1200 ease-in-out ${
                idx === currentIdx ? "opacity-100" : "opacity-0"
              }`}
              style={{ transitionDuration: "1200ms" }}
            >
              <img
                src={img.url}
                alt={img.alt}
                loading={idx === 0 ? "eager" : "lazy"}
                className={`w-full h-full object-cover object-center md:object-[65%_center] ${
                  idx === currentIdx ? "kb-active" : ""
                }`}
              />
            </div>
          ))}
        </div>

        {/* Dark navy gradient overlay matching the specs exactly */}
        <div
          className="absolute inset-0 z-10 pointer-events-none"
          style={{
            background:
              "linear-gradient(to right, rgba(3,12,32,0.82) 0%, rgba(3,12,32,0.45) 50%, rgba(3,12,32,0.15) 100%)",
          }}
        />

        {/* Content on top */}
        <div className="relative z-20 w-full text-primary-foreground px-6 pl-[5%] sm:pl-[8%] py-24 sm:py-32">
          <div className="flex flex-col items-start text-left max-w-xl lg:max-w-2xl">
            <h1 className="text-5xl font-extrabold tracking-tight sm:text-7xl">MediFind</h1>
            <p className="mt-6 max-w-3xl text-xl font-medium sm:text-2xl opacity-95">
              Find the best hospitals based on your disease, symptoms, medical reports, and
              location.
            </p>
            <p className="mt-6 max-w-2xl text-lg opacity-85">
              MediFind helps users discover nearby hospitals and specialist hospitals using
              AI-powered disease analysis and intelligent recommendations.
            </p>
            <div className="mt-10 flex justify-start">
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="font-semibold px-8 py-6 text-lg rounded-full shadow-lg hover:shadow-xl transition-all"
              >
                <Link to="/find-hospitals">Find Hospitals</Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Navigation Dots */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2 z-30">
          {HERO_IMAGES.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIdx(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`rounded-full transition-all duration-500 cursor-pointer ${
                idx === currentIdx
                  ? "bg-white w-6 h-2"
                  : "bg-white/35 hover:bg-white/60 w-2 h-2"
              }`}
            />
          ))}
        </div>
      </section>

      {/* Why MediFind */}
      <section id="about" className="mx-auto max-w-6xl px-6 py-20">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Why MediFind?</h2>
          <div className="mt-4 h-1 w-20 bg-primary mx-auto rounded-full"></div>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_MEDIFIND.map((f) => (
            <Card
              key={f.title}
              className="shadow-sm hover:shadow-md transition-shadow border-muted bg-card/50 backdrop-blur supports-[backdrop-filter]:bg-card/50"
            >
              <CardContent className="space-y-4 p-8">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="font-bold text-xl leading-tight">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Top Specializations */}
      <section id="specializations" className="bg-muted/20">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Top Specializations</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Find hospitals and specialists based on your health condition.
            </p>
            <div className="mt-6 h-1 w-20 bg-primary mx-auto rounded-full"></div>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {TOP_SPECIALIZATIONS.map((s) => (
              <Link
                key={s.title}
                to="/find-hospitals"
                search={{ bodyArea: s.bodyArea, disease: s.disease }}
                className="group block h-full"
              >
                <Card className="h-full shadow-sm hover:shadow-lg transition-all hover:-translate-y-1 border-muted bg-card">
                  <CardContent className="space-y-3 p-6 flex flex-col h-full">
                    <div className="text-4xl mb-2 group-hover:scale-110 transition-transform origin-left">
                      {s.emoji}
                    </div>
                    <h3 className="font-bold text-lg leading-tight group-hover:text-primary transition-colors">
                      {s.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed flex-grow">
                      {s.desc}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Feedback & Contact */}
      <div id="contact">
        <FeedbackSection />
      </div>

      <SiteFooter />
    </div>
  );
}
