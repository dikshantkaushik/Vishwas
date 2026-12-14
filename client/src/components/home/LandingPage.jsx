import React from 'react';
import {
  ShieldCheck,
  UploadCloud,
  Mic,
  FileText,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Lock,
  FileCheck,
  TrendingUp,
  Receipt,
  Share2,
  Printer,
  Scale,
  Users,
  Check,
  X,
  AlertCircle,
} from 'lucide-react';
import GoogleIcon from '../auth/GoogleIcon';

export const LandingPage = ({ onGetStarted }) => {
  return (
    <div className="space-y-16 sm:space-y-24 pb-16">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white p-8 sm:p-14 lg:p-16 border border-slate-800 shadow-2xl">
        {/* Ambient Gradient Glows */}
        <div className="absolute top-0 right-0 -mt-16 -mr-16 w-[450px] h-[450px] bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-16 -ml-16 w-[450px] h-[450px] bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
          {/* Eyebrow Tag */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-800/90 border border-slate-700/80 text-xs sm:text-sm font-semibold text-emerald-300 backdrop-blur-xs shadow-xs">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>Digital Trust for India's 63+ Million MSMEs & Trades</span>
          </div>

          {/* Main Title */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.15] text-white">
            Turn Verbal Deals into{' '}
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-blue-400 bg-clip-text text-transparent">
              Trusted Agreements
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Never lose an advance payment or dispute a work scope again. Create customer-signed digital micro-agreements in 30 seconds via Handwritten Slip Upload, Voice, or Text.
          </p>

          {/* Call to Action: Single prominent Get Started button */}
          <div className="pt-4 flex justify-center">
            <button
              type="button"
              onClick={() => onGetStarted('signup')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-100 text-slate-900 font-bold px-8 py-4 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-200 active:scale-[0.98] text-base group cursor-pointer"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4 text-slate-600 group-hover:translate-x-1 transition" />
            </button>
          </div>

          {/* Micro Trust Bullets */}
          <div className="pt-8 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs sm:text-sm text-slate-400 text-left">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>₹ INR Denominated</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Indian Contract Act 1872</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Slip & Voice AI</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Print & PDF Ready</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Mockup Preview Card: What a Vishwas Agreement Looks Like */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-lg">
        <div className="max-w-3xl mx-auto text-center mb-8">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Digital Agreement Preview
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-3">
            What your customer receives on WhatsApp or SMS
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            No 20-page legal mumbo jumbo. Just crystal-clear work scope, advance paid, balance due, and delivery date.
          </p>
        </div>

        {/* The Card */}
        <div className="max-w-2xl mx-auto bg-slate-50 rounded-2xl border border-slate-300 p-6 sm:p-8 shadow-inner relative">
          {/* Stamp */}
          <div className="absolute top-6 right-6 border-2 border-emerald-600 text-emerald-700 rounded-lg px-2.5 py-1 text-xs font-extrabold uppercase tracking-widest rotate-6 bg-emerald-50/80 shadow-2xs">
            Confirmed &bull; Active
          </div>

          <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Digital Micro-Agreement
              </div>
              <div className="text-base font-extrabold text-slate-900 font-mono">
                AGR-20261110-1011
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-400 font-medium">Merchant / Contractor</span>
              <div className="font-bold text-slate-800 text-sm mt-0.5">Sharma Woodworks</div>
              <div className="text-slate-500 text-[11px]">+91 98110 XXXXX</div>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Customer / Client</span>
              <div className="font-bold text-slate-800 text-sm mt-0.5">Rajesh Verma</div>
              <div className="text-slate-500 text-[11px]">+91 98765 XXXXX</div>
            </div>
          </div>

          <div className="mt-4 p-3.5 bg-white rounded-xl border border-slate-200 text-xs">
            <span className="text-slate-400 font-medium">Scope of Work</span>
            <div className="font-semibold text-slate-800 mt-1">
              Custom Teakwood 6-Seater Dining Table & Chairs with PU Walnut Finish
            </div>
          </div>

          {/* Financial Breakdown */}
          <div className="mt-4 grid grid-cols-3 gap-3 p-3 bg-white rounded-xl border border-slate-200 text-center">
            <div>
              <span className="text-[11px] text-slate-400 font-medium uppercase">Total Value</span>
              <div className="font-black text-slate-900 text-sm sm:text-base mt-0.5">₹48,000</div>
            </div>
            <div className="border-x border-slate-100">
              <span className="text-[11px] text-emerald-600 font-semibold uppercase">Advance Paid</span>
              <div className="font-black text-emerald-600 text-sm sm:text-base mt-0.5">₹20,000</div>
            </div>
            <div>
              <span className="text-[11px] text-amber-600 font-semibold uppercase">Pending Due</span>
              <div className="font-black text-amber-600 text-sm sm:text-base mt-0.5">₹28,000</div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
              <Lock className="w-3.5 h-3.5" />
              <span>Protected under Indian Contract Act 1872</span>
            </div>
            <div className="text-slate-400 text-[11px]">
              Delivery Target: <strong>25 Nov 2026</strong>
            </div>
          </div>
        </div>
      </section>

      {/* 3. 3 Ways to Create in 30 Seconds */}
      <section id="how-it-works" className="space-y-6">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Zero Learning Curve
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-1">
            3 Ways to Make an Agreement in 30 Seconds
          </h2>
          <p className="text-sm sm:text-base text-slate-500 mt-2">
            Built for busy merchants standing in noisy workshops, markets, or on-site client visits.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          {/* Method 1: Upload Handwritten Slip */}
          <div className="bg-white rounded-2xl border-2 border-slate-200 hover:border-emerald-500 p-6 shadow-xs hover:shadow-xl transition flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                <UploadCloud className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Option 1 &bull; Upload & OCR
              </span>
              <h3 className="text-lg font-bold text-slate-900 mt-3">
                Upload Handwritten Slip & OCR
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Take a photograph of your handwritten receipt, estimate paper, or rough note on any device and upload it. VISHWAS extracts customer details, items, advance, and total amount via OCR for your review.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-emerald-600 flex items-center gap-1">
              <Check className="w-4 h-4" />
              <span>Upload Slip → OCR Extraction → Review → Generate Agreement</span>
            </div>
          </div>

          {/* Method 2: Natural Language Text */}
          <div className="bg-white rounded-2xl border-2 border-slate-200 hover:border-blue-500 p-6 shadow-xs hover:shadow-xl transition flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                <FileText className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                Option 2 &bull; Type in Own Words
              </span>
              <h3 className="text-lg font-bold text-slate-900 mt-3">
                Conversational AI Parser
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Type rough notes like <em>"4 teakwood chairs for Rajesh, total 12000, 5000 advance, deliver in 10 days"</em>. The smart engine converts it into a formal structured contract.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-blue-600 flex items-center gap-1">
              <Check className="w-4 h-4" />
              <span>No legal terminology needed</span>
            </div>
          </div>

          {/* Method 3: Speech to Agreement */}
          <div className="bg-white rounded-2xl border-2 border-slate-200 hover:border-purple-500 p-6 shadow-xs hover:shadow-xl transition flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
                <Mic className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                Option 3 &bull; Voice Input
              </span>
              <h3 className="text-lg font-bold text-slate-900 mt-3">
                Speech to Agreement
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                Hands dirty or on the move? Simply speak into your phone in Hindi or English. Live speech recognition listens, structures the terms, and generates the deal on the spot.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-purple-600 flex items-center gap-1">
              <Check className="w-4 h-4" />
              <span>Hindi & English supported</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Comparison: Without Vishwas vs With Vishwas */}
      <section className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-sm">
        <div className="max-w-2xl mx-auto text-center mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            The Reality of Small Business in India
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Why Informal Verbal Deals Cost You Money
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Without Vishwas */}
          <div className="p-6 sm:p-8 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-4">
            <div className="flex items-center gap-2 text-rose-800 font-bold text-lg">
              <span className="w-6 h-6 rounded-full bg-rose-200 text-rose-700 flex items-center justify-center text-sm">
                &times;
              </span>
              <span>Without Vishwas (Verbal / WhatsApp)</span>
            </div>
            <ul className="space-y-3 text-sm text-rose-900">
              <li className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <span>Clients dispute advance deposit amounts when the project is delivered.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <span>Scope creep: "You said you'd also include polish/wiring for the same price!"</span>
              </li>
              <li className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <span>Handwritten slips get lost, smudged, or thrown out by accident.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <span>No legal standing under the Indian Contract Act if a client refuses to pay.</span>
              </li>
            </ul>
          </div>

          {/* With Vishwas */}
          <div className="p-6 sm:p-8 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-4">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-lg">
              <span className="w-6 h-6 rounded-full bg-emerald-200 text-emerald-700 flex items-center justify-center text-sm">
                 {/* &check; */}
              </span>
              <span>With Vishwas (Digital Micro-Agreements)</span>
            </div>
            <ul className="space-y-3 text-sm text-emerald-900">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Both parties have an instant copy on WhatsApp with an immutable Agreement ID.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Exact scope, material specs, and deadline locked in advance.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Cloud-synced in MongoDB: search, view, or reprint your agreements anytime.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Legally recognized under Section 10 of the Indian Contract Act 1872.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. Supported Professions */}
      <section className="space-y-6">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Every Trade Covered
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Who Uses Vishwas Every Day?
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { title: 'Carpenters & Woodworkers', desc: 'Custom furniture, kitchens & interior woodwork' },
            { title: 'Boutique Tailors & Designers', desc: 'Bridal wear, custom stitching & alterations' },
            { title: 'Electrical & Plumbing Contractors', desc: 'Concealed wiring, fittings & site works' },
            { title: 'Fabrication & Iron Works', desc: 'Gates, railings, grilles & structural frames' },
            { title: 'Freelancers & Creatives', desc: 'Designers, coders, photographers & content' },
          ].map((item, idx) => (
            <div
              key={idx}
              className="p-4 bg-white rounded-2xl border border-slate-200 text-center hover:border-slate-800 transition"
            >
              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 mx-auto flex items-center justify-center font-bold text-xs mb-2">
                {idx + 1}
              </div>
              <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{item.title}</h4>
              <p className="text-[11px] text-slate-500 mt-1">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Final Call to Action */}
      <section className="rounded-3xl bg-slate-900 text-white p-8 sm:p-14 text-center relative overflow-hidden shadow-xl border border-slate-800">
        <div className="relative z-10 max-w-2xl mx-auto space-y-5">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Protect your next project in 30 seconds.
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Sign in with your email or Google account. No credit card, no complex legal training required.
          </p>

          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => onGetStarted('signup')}
              className="inline-flex items-center gap-2.5 bg-white hover:bg-slate-100 text-slate-900 font-bold px-8 py-4 rounded-2xl shadow-xl transition active:scale-[0.98] text-base cursor-pointer group"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4 text-slate-600 group-hover:translate-x-1 transition" />
            </button>
          </div>

          <div className="text-xs text-slate-400 pt-2 flex items-center justify-center gap-4">
            <span>Free for Indian MSMEs</span>
            <span>&bull;</span>
            <span>Zero Setup Fees</span>
            <span>&bull;</span>
            <span>100% Cloud Protected</span>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
