import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  FileText,
  GraduationCap,
  Layers,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BrandMark } from '../components/ui/BrandMark';

const HERO_IMAGE = '/src/assets/images/hero_nexus_workspace_1796321111906.jpg';
const SYNTHESIS_IMAGE = '/src/assets/images/feature_ai_synthesis_1796321111370.jpg';
const STUDENT_AVATAR = '/src/assets/images/avatar_student_portrait_1796321111895.jpg';

const FEATURES = [
  {
    icon: MessageSquare,
    kicker: 'Bilingual · English & Somali',
    title: 'AI Tutor Grounded in Your Notes',
    description:
      'Ask complex academic questions, request step-by-step derivations, and switch seamlessly between English and Somali with full conversation history.',
  },
  {
    icon: FileText,
    kicker: 'PDF & Markdown · Folder Search',
    title: 'Smart Notes Library',
    description:
      'Upload lecture PDFs and text documents, extract clean searchable text automatically, organize by course folder, and preview materials in seconds.',
  },
  {
    icon: Sparkles,
    kicker: 'Short or Detailed · Exportable',
    title: 'Structured AI Summarizer',
    description:
      'Turn dense 40-page slide decks into crisp summaries, key concept lists, glossary definitions, and exam-ready revision sheets.',
  },
  {
    icon: GraduationCap,
    kicker: 'MCQ & True/False · Timed',
    title: 'Adaptive Quiz Generator',
    description:
      'Generate custom quizzes from any uploaded note with adjustable difficulty, countdown timers, instant grading, and detailed explanations.',
  },
  {
    icon: Layers,
    kicker: '3D Flip · Mastery Tracking',
    title: 'Active-Recall Flashcards',
    description:
      'Build decks automatically from lecture notes, practice with smooth 3D card flips, and mark cards as mastered or needing revision.',
  },
  {
    icon: BarChart3,
    kicker: 'Weekly & Monthly · Streaks',
    title: 'Learning Progress Analytics',
    description:
      'Visualize study hours, quiz accuracy trends, subject breakdown, and daily learning streaks across your entire semester.',
  },
];

const STEPS = [
  {
    num: '01.',
    title: 'Upload Your Course Materials',
    body: 'Drop lecture PDFs, syllabus documents, or raw study notes into organized course folders. NEXUS AI extracts and indexes every page automatically.',
  },
  {
    num: '02.',
    title: 'Ask Questions & Distill Key Ideas',
    body: 'Open the bilingual AI Tutor to clarify difficult concepts in English or Somali, or generate structured summaries with highlighted definitions.',
  },
  {
    num: '03.',
    title: 'Test Retention & Track Mastery',
    body: 'Challenge yourself with timed multiple-choice quizzes and 3D flashcards, then monitor your accuracy and weekly study momentum in Analytics.',
  },
];

const TESTIMONIALS = [
  {
    name: 'Amina Hassan',
    role: 'MSc Computer Science · University of Nairobi',
    quote:
      'Before finals I used to spend three evenings rewriting distributed systems PDFs. With NEXUS AI, I summarize lectures in minutes and drill practice quizzes until every concept sticks.',
    outcome: '+18% average exam score across 4 modules',
    avatar: STUDENT_AVATAR,
  },
  {
    name: 'Daniel Okafor',
    role: 'Pre-Med & Biochemistry · Imperial College',
    quote:
      'Generating flashcards directly from metabolic pathway notes cut my revision prep in half. Being able to ask follow-up questions grounded in the exact PDF made office hours effortless.',
    outcome: '14 hours saved per exam block',
    avatar: null,
  },
  {
    name: 'Khadija Warsame',
    role: 'Economics & Finance · Mogadishu University',
    quote:
      'Having an academic tutor that explains macroeconomic models clearly in both Somali and English helped me bridge textbook terminology and ace my quantitative methods paper.',
    outcome: '22-day uninterrupted study streak',
    avatar: null,
  },
];

const PRICING_TIERS = [
  {
    name: 'Free Scholar',
    audience: 'For getting started with organized coursework',
    price: '$0',
    cadence: 'per month',
    highlighted: false,
    limits: [
      'Up to 15 PDF & text documents',
      '30 AI Tutor messages per day',
      '5 AI summaries per week',
      '3 custom quizzes & 50 flashcards',
    ],
  },
  {
    name: 'Pro Academic',
    audience: 'For full-time university students across all courses',
    price: '$12',
    cadence: 'per month',
    highlighted: true,
    limits: [
      'Unlimited PDF uploads & course folders',
      'Unlimited bilingual AI Tutor (English & Somali)',
      'Unlimited detailed summaries & revision export',
      'Unlimited timed quizzes, flashcards & analytics',
    ],
  },
  {
    name: 'University Cohort',
    audience: 'For study groups, labs, and academic departments',
    price: '$39',
    cadence: 'per 5 seats / month',
    highlighted: false,
    limits: [
      'Shared department note libraries',
      'Collaborative quiz & flashcard banks',
      'Cohort-wide progress insights',
      'Priority processing for large textbooks',
    ],
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [synthImgFailed, setSynthImgFailed] = useState(false);

  const primaryDestination = user ? '/dashboard' : '/register';

  return (
    <div className="min-h-screen bg-[#09090E] text-slate-100 selection:bg-violet-500/30">
      {/* Subtle architectural ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/4 h-[460px] w-[460px] rounded-full bg-violet-600/12 blur-[130px]" />
        <div className="absolute top-1/3 right-1/5 h-[380px] w-[380px] rounded-full bg-blue-600/10 blur-[130px]" />
      </div>

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#09090E]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#testimonials" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Testimonials
            </a>
            <a href="#pricing" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigate(primaryDestination)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-violet-300 mb-4">
                NEXUS AI · Your Intelligent Study Companion
              </p>
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
              >
                Study Smarter. Learn Faster. Achieve More.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                Upload lecture PDFs, converse with a bilingual AI tutor in English or Somali,
                distill structured revision notes, and master every exam with adaptive quizzes
                and active-recall flashcards.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={primaryDestination}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white shadow-lg shadow-violet-600/20 transition-all whitespace-nowrap shrink-0"
                >
                  <span>{user ? 'Go to Dashboard' : 'Get Started'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium border border-white/15 text-slate-200 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-4 h-4 text-violet-400" />
                  <span>Explore Features</span>
                </a>
                {!user && (
                  <Link
                    to="/login"
                    className="text-sm font-medium text-slate-400 hover:text-white transition-colors px-2 py-2 whitespace-nowrap"
                  >
                    Sign in to your account
                  </Link>
                )}
              </div>

              <div className="mt-10 pt-6 border-t border-white/[0.08] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
                <span>PDF & Markdown Extraction</span>
                <span aria-hidden="true">·</span>
                <span>English & Somali AI Tutor</span>
                <span aria-hidden="true">·</span>
                <span>Timed Quizzes & 3D Flashcards</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-white/10 bg-[#111118]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Student studying in a modern architectural library workspace with NEXUS AI"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full lg:h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[320px] flex flex-col items-center justify-center bg-gradient-to-br from-violet-950/60 via-[#111118] to-blue-950/60 p-8 text-center">
                    <Sparkles className="w-10 h-10 text-violet-400 mb-3" />
                    <p className="font-display font-semibold text-white">NEXUS AI Study Workspace</p>
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#09090E]/90 via-[#09090E]/20 to-transparent"
                />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#09090E]/80 backdrop-blur-md px-4 py-3">
                  <div>
                    <p className="text-xs text-slate-400">Active Study Pipeline</p>
                    <p className="text-sm font-semibold text-white">
                      Lecture PDFs to Quizzes & Flashcards
                    </p>
                  </div>
                  <span className="font-mono text-xs text-blue-300 tabular-nums">
                    EN / SO Bilingual
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Showcase */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/[0.06]">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-violet-300 mb-2">Core Capabilities</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Everything required to master complex coursework
            </h2>
            <p className="mt-3 text-slate-400">
              Built as a single focused workspace so you never scatter notes, summaries, and practice tests across disconnected tabs.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Marquee Feature Visual Card */}
            <div className="md:col-span-2 rounded-2xl border border-white/10 bg-[#111118]/90 overflow-hidden grid grid-cols-1 sm:grid-cols-2 items-stretch">
              <div className="p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-slate-400 mb-3">
                    {FEATURES[0].kicker}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-white">
                    {FEATURES[0].title}
                  </h3>
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                    {FEATURES[0].description}
                  </p>
                </div>
                <div className="mt-6">
                  <Link
                    to={primaryDestination}
                    className="inline-flex items-center gap-2 text-sm font-medium text-violet-300 hover:text-violet-200 transition-colors"
                  >
                    <span>Try the AI Tutor</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
              <div className="relative min-h-[220px] bg-[#0D0D14]">
                {!synthImgFailed ? (
                  <img
                    src={SYNTHESIS_IMAGE}
                    alt="Layered glass prism diagram representing AI knowledge synthesis"
                    referrerPolicy="no-referrer"
                    onError={() => setSynthImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-900/30 to-blue-900/30">
                    <MessageSquare className="w-10 h-10 text-violet-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Remaining 5 Features */}
            {FEATURES.slice(1).map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-white/10 bg-[#111118]/80 hover:border-violet-500/40 transition-colors p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <Icon className="w-5 h-5 text-violet-400" />
                      <span className="text-xs text-slate-400">{feat.kicker}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {feat.title}
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-400 leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/[0.06]">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-blue-300 mb-2">How It Works</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              From raw lecture slides to exam readiness in three steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-white/10 bg-[#111118]/70 p-6 sm:p-7"
              >
                <span className="font-mono text-sm font-semibold text-violet-400">
                  {step.num}
                </span>
                <h3 className="mt-3 font-display text-xl font-semibold text-white">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm text-slate-400 leading-relaxed">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonials */}
        <section id="testimonials" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/[0.06]">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-violet-300 mb-2">Student Outcomes</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Trusted by focused university students
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl border border-white/10 bg-[#111118]/80 p-6 flex flex-col justify-between"
              >
                <div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    "{item.quote}"
                  </p>
                </div>
                <div className="mt-6 pt-5 border-t border-white/[0.08]">
                  <p className="text-xs font-medium text-blue-300 mb-3 tabular-nums">
                    {item.outcome}
                  </p>
                  <div className="flex items-center gap-3">
                    {item.avatar ? (
                      <img
                        src={item.avatar}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border border-white/10"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-600/40 to-blue-600/40 border border-white/10 flex items-center justify-center text-xs font-semibold text-white">
                        {item.name
                          .split(' ')
                          .map((p) => p[0])
                          .join('')}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{item.name}</p>
                      <p className="text-xs text-slate-400 truncate">{item.role}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/[0.06]">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-blue-300 mb-2">Transparent Plans</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Start free, scale when exam season arrives
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between border ${
                  tier.highlighted
                    ? 'border-violet-500/60 bg-gradient-to-b from-violet-950/35 to-[#111118]'
                    : 'border-white/10 bg-[#111118]/80'
                }`}
              >
                <div>
                  <h3 className="font-display text-xl font-semibold text-white">{tier.name}</h3>
                  <p className="mt-1 text-xs text-slate-400">{tier.audience}</p>
                  <div className="mt-6 flex items-baseline gap-2">
                    <span className="font-display text-4xl font-bold text-white tabular-nums">
                      {tier.price}
                    </span>
                    <span className="text-xs text-slate-400">{tier.cadence}</span>
                  </div>

                  <ul className="mt-6 space-y-3 border-t border-white/[0.08] pt-6">
                    {tier.limits.map((limit) => (
                      <li key={limit} className="flex items-start gap-2.5 text-sm text-slate-300">
                        <Check className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                        <span>{limit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <Link
                    to={primaryDestination}
                    className={`w-full inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      tier.highlighted
                        ? 'bg-violet-600 hover:bg-violet-500 text-white'
                        : 'border border-white/15 hover:bg-white/5 text-white'
                    }`}
                  >
                    {user ? 'Open Workspace' : `Choose ${tier.name}`}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.08] bg-[#09090E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <BrandMark />
            <p className="mt-2 text-xs text-slate-400">
              Your Intelligent Study Companion.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-400">
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
            <Link to="/login" className="hover:text-white transition-colors">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-white transition-colors">
              Create Account
            </Link>
          </div>
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} NEXUS AI. Built for academic excellence.
          </p>
        </div>
      </footer>
    </div>
  );
}
