
import React from 'react';

interface LandingProps {
  onStart: () => void;
  onResume: () => void;
}

const Landing: React.FC<LandingProps> = ({ onStart, onResume }) => {
  return (
    <div className="relative h-screen w-full flex flex-col overflow-hidden bg-gradient-to-br from-slate-50 via-purple-50 to-blue-50">
      <nav className="h-20 flex items-center justify-between px-12 bg-white/40 backdrop-blur-md border-b border-white/40 sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-violet-600 rounded-lg flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-xl">rocket_launch</span>
          </div>
          <span className="text-2xl font-black tracking-tight text-slate-900">SmartJob</span>
        </div>
        <div className="flex items-center gap-10">
          <div className="hidden lg:flex items-center gap-8">
            <button className="btn-hover text-sm font-bold text-slate-600 hover:text-blue-600">Products</button>
            <button className="btn-hover text-sm font-bold text-slate-600 hover:text-blue-600">Solutions</button>
            <button className="btn-hover text-sm font-bold text-slate-600 hover:text-blue-600">Pricing</button>
            <button className="btn-hover text-sm font-bold text-slate-600 hover:text-blue-600">Company</button>
          </div>
          <div className="flex items-center gap-4">
            <button className="btn-hover px-5 py-2 text-sm font-bold text-slate-700 hover:text-blue-600">Log In</button>
            <button onClick={onStart} className="btn-hover px-6 py-2.5 bg-slate-900 text-white rounded-full text-sm font-bold hover:bg-slate-800 shadow-md">Get Started</button>
          </div>
        </div>
      </nav>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-12 px-12 max-w-7xl mx-auto w-full items-center relative">
        <div className="flex flex-col justify-center gap-8">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-100/50 border border-blue-200/50 text-blue-700 text-xs font-bold uppercase tracking-widest">
              <span className="material-symbols-outlined text-sm">auto_awesome</span>
              AI Career Intelligence
            </div>
            <h1 className="text-5xl lg:text-7xl font-black leading-[1.05] tracking-tighter text-slate-900">
              SmartJob <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-violet-600">Start Hunting!</span>
            </h1>
            <p className="text-xl text-slate-600 max-w-lg leading-relaxed font-medium">
              SmartJob acts as your personal career copilot, optimizing every step of your journey with industry-leading AI precision.
            </p>
          </div>
          {/* Buttons removed from here to move to the bottom section */}
        </div>

        <div className="relative h-full hidden lg:flex items-center justify-center">
          <div className="absolute w-[600px] h-[600px] bg-blue-200/30 blur-[120px] rounded-full"></div>
          {/* Hero illustration card */}
          <div className="relative w-full max-w-xl transform -translate-y-4">
            <div className="relative bg-white/60 backdrop-blur-xl border border-white/60 shadow-xl shadow-blue-100/50 w-96 p-8 rounded-[2rem] z-20 scale-110 mx-auto">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-200">
                    <span className="material-symbols-outlined text-white text-2xl">architecture</span>
                  </div>
                  <div>
                    <h3 className="text-slate-900 font-bold text-lg leading-tight">Lead UX Designer</h3>
                    <p className="text-slate-500 text-sm">Palo Alto, CA</p>
                  </div>
                </div>
                <div className="bg-blue-50 text-blue-600 px-3 py-1 rounded-md text-[10px] font-bold uppercase">Remote</div>
              </div>
              <div className="space-y-5">
                <div className="flex justify-between items-center text-xs font-bold text-slate-500">
                  <span>AI MATCH SCORE</span>
                  <span className="text-blue-600">EXCELLENT</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-blue-500 to-violet-500 w-[98%]"></div>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex -space-x-2 overflow-hidden py-1">
                    {[1, 2, 3].map(i => (
                      <div key={i} className={`inline-block h-8 w-8 rounded-full ring-2 ring-white bg-slate-${i+1}00`}></div>
                    ))}
                    <div className="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">+12</div>
                  </div>
                  <div className="bg-white/60 px-4 py-1.5 rounded-full flex items-center gap-2 border border-white/80 shadow-sm">
                    <span className="material-symbols-outlined text-green-500 text-base">check_circle</span>
                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-tight">Profile Optimized</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute top-0 right-10 z-30 bg-gradient-to-br from-blue-600 to-violet-600 text-white font-black text-4xl h-28 w-28 rounded-full shadow-2xl shadow-indigo-200 flex items-center justify-center border-[8px] border-white">
              98%
            </div>
          </div>
        </div>
      </main>

      {/* Footer section with buttons on the left and feature cards on the right */}
      <div className="px-12 pb-12 flex flex-col md:flex-row items-end justify-between z-10 max-w-7xl mx-auto w-full gap-8">
        <div className="flex items-center gap-5 pb-1 shrink-0">
          <button onClick={onStart} className="btn-hover h-12 px-8 bg-gradient-to-r from-blue-600 to-violet-600 text-white rounded-full font-bold flex items-center gap-3 shadow-lg shadow-blue-200/50">
            <span>Job Board</span>
            <span className="material-symbols-outlined">arrow_forward</span>
          </button>
          <button onClick={onResume} className="btn-hover h-12 px-8 bg-white/60 backdrop-blur-md text-slate-900 border border-white/80 rounded-full font-bold hover:bg-white/80 shadow-sm">
            My Resume
          </button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-3xl">
          <LandingCard icon="data_object" title="Resume Parser" desc="Advanced extraction logic that maps your skills." color="blue" />
          <LandingCard icon="view_kanban" title="Visual Kanban" desc="Centralized tracking dashboard for applications." color="purple" />
          <LandingCard icon="psychology" title="AI Interview Coach" desc="Train with an AI for real-time feedback." color="indigo" />
        </div>
      </div>
    </div>
  );
};

const LandingCard: React.FC<{ icon: string, title: string, desc: string, color: string }> = ({ icon, title, desc, color }) => {
  const colorMap: Record<string, string> = {
    blue: 'text-blue-600 bg-blue-50 border-blue-100/50',
    purple: 'text-purple-600 bg-purple-50 border-purple-100/50',
    indigo: 'text-indigo-600 bg-indigo-50 border-indigo-100/50'
  };
  return (
    <div className="btn-hover bg-white/60 backdrop-blur-xl border border-white/60 shadow-xl shadow-blue-100/50 p-4 rounded-2xl flex flex-col gap-2.5 group cursor-pointer hover:-translate-y-1">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm border ${colorMap[color]}`}>
        <span className="material-symbols-outlined text-xl font-semibold">{icon}</span>
      </div>
      <div>
        <h4 className="text-slate-900 font-extrabold text-sm mb-1">{title}</h4>
        <p className="text-slate-600 text-[11px] leading-tight">{desc}</p>
      </div>
    </div>
  );
};

export default Landing;
