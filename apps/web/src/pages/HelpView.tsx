import React from 'react';
import {
  HelpCircle,
  BookOpen,
  Keyboard,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

interface HelpViewProps {
  onNavigate?: (view: any) => void;
}

export const HelpView: React.FC<HelpViewProps> = ({ onNavigate }) => {
  const faqs = [
    {
      q: 'How do students join a live quiz?',
      a: 'Students open the application on their smartphone browser (or scan the QR code displayed on the teacher or projector screen) and enter the 6-character room PIN. No app installation is required.',
    },
    {
      q: 'Why do students see only 4 colored buttons during questions?',
      a: 'This is Sanjivani Arena’s optional anti-cheating separation mode. When enabled (default), the question text and options are projected on the main classroom screen while student phones display the 4 colored action cards (Red, Blue, Yellow, Green). Teachers can also enable Q&A on mobile phones anytime.',
    },
    {
      q: 'How does the scoring system work?',
      a: 'Correct answers receive 70 base points plus up to 30 speed bonus points calculated as floor(30 × remainingTime / totalDuration). Incorrect or unanswered questions receive 0 points.',
    },
    {
      q: 'What happens if a student phone disconnects or reloads?',
      a: 'Sanjivani Arena features automatic session reconnection. When the student refreshes their browser, the client re-authenticates and seamlessly recovers the active question countdown and submitted state.',
    },
    {
      q: 'What if campus Wi-Fi is unstable or blocks WebSockets?',
      a: 'All Socket.IO traffic operates over standard HTTPS/WSS port 443. If a campus network has captive portal drops, the faculty member can use a 4G/5G mobile hotspot, which comfortably supports 50+ students due to Sanjivani Arena’s sub-1KB lightweight packet design.',
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl pb-12">
      {/* Header Bar */}
      <div className="pb-3 border-b border-white/[0.06]">
        <h1 className="text-2xl font-black text-white tracking-tight font-['Plus_Jakarta_Sans'] flex items-center gap-2.5">
          <HelpCircle className="w-6 h-6 text-blue-400" />
          <span>Help & Classroom Operating Guide</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Everything you need to run smooth, engaging live classroom quiz sessions.
        </p>
      </div>

      {/* 3 Quick Step Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div
          onClick={() => onNavigate?.('my-quizzes')}
          className="rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.15] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-2 cursor-pointer transition-all"
        >
          <div className="w-9 h-9 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 font-bold text-sm">
            1
          </div>
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <span>Create or Pick Quiz</span>
            <Sparkles className="w-3.5 h-3.5 text-rose-400" />
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Build a quiz with 4 options per question or pick from your saved quizzes in My Quizzes.
          </p>
        </div>

        <div className="rounded-2xl p-5 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-2">
          <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 font-bold text-sm">
            2
          </div>
          <h3 className="text-sm font-bold text-white">Project on Classroom TV</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Click "Start Live Quiz", display the room PIN and QR code on the projector, and wait for students to join.
          </p>
        </div>

        <div className="rounded-2xl p-5 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-2">
          <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-bold text-sm">
            3
          </div>
          <h3 className="text-sm font-bold text-white">Compete & Award Coins</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Advance questions, celebrate top students on the live podium, and download audit-ready CSV reports.
          </p>
        </div>
      </div>

      {/* Keyboard Shortcuts Card */}
      <div className="rounded-2xl p-5 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-blue-400" />
          <span>Helpful Keyboard Shortcuts</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B1120] border border-white/[0.07]">
            <span className="text-slate-400">Quick Search Anywhere</span>
            <kbd className="px-2 py-1 rounded bg-white/[0.07] text-white font-mono text-[10px] font-bold border border-white/[0.1]">
              Ctrl + K
            </kbd>
          </div>
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B1120] border border-white/[0.07]">
            <span className="text-slate-400">Projector Fullscreen</span>
            <kbd className="px-2 py-1 rounded bg-white/[0.07] text-white font-mono text-[10px] font-bold border border-white/[0.1]">
              F11
            </kbd>
          </div>
        </div>
      </div>

      {/* FAQs */}
      <div className="rounded-2xl p-6 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-4">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-400" />
          <span>Frequently Asked Questions</span>
        </h3>

        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-[#0B1120] border border-white/[0.07] space-y-1.5">
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 flex-shrink-0" />
                <span>{faq.q}</span>
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed pl-5.5">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
