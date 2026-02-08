
import React, { useState, useEffect, useRef } from 'react';
import { Job, AnalysisTab, JobStage, ChatMessage, ResumeData } from '../types';
import {
  AiService,
  generateInterviewQuestion,
  sendInterviewMessage,
  evaluateInterviewNotes,
  summarizeInterviewPerformance,
  getInterviewSystemPrompt,
} from '../aiService';
import { formatJobDescription } from '../utils/formatJd';

/** 去掉 Markdown 的 # 和 *，便于纯文本展示 */
function stripMarkdownSharpAndStar(text: string): string {
  if (!text) return text;
  return text
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*\*/g, '');
}

function resumeDataToText(data: ResumeData): string {
  const parts: string[] = [
    [data.name, data.email, data.phone].filter(Boolean).join(' | '),
    data.summary,
    ...(data.education || []).map((e) => e.content),
    ...(data.workExperience || []).map((e) => e.content),
    ...(data.projects || []).map((e) => e.content),
    ...(data.campusActivities || []).map((e) => e.content),
    data.skillsAndSelfEvaluation || '',
  ];
  return parts.filter(Boolean).join('\n\n');
}

interface JobAnalysisModalProps {
  job: Job;
  resumeData: ResumeData;
  onClose: () => void;
  onMove: (jobId: string, stage: JobStage) => void;
  onUpdateJob?: (jobId: string, updates: Partial<Job>) => void;
}

const JobAnalysisModal: React.FC<JobAnalysisModalProps> = ({ job, resumeData, onClose, onMove, onUpdateJob }) => {
  const [activeTab, setActiveTab] = useState<AnalysisTab>(
    job.stage === JobStage.OUTCOME ? AnalysisTab.REVIEW : AnalysisTab.OVERVIEW
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [reviewText, setReviewText] = useState(job.reviewNotes || '');
  const [aiEvaluation, setAiEvaluation] = useState(job.aiEvaluation || '');
  const [isTyping, setIsTyping] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [interviewSummary, setInterviewSummary] = useState('');
  const [interviewView, setInterviewView] = useState<'chat' | 'summary'>('chat');
  const [isInterviewFullscreen, setIsInterviewFullscreen] = useState(false);
  const [interviewMode, setInterviewMode] = useState<string>('resume_deep_dive');
  const interviewModeRef = useRef<string>('resume_deep_dive');
  const [isSummarizing, setIsSummarizing] = useState(false);

  const INTERVIEW_MODE_OPTIONS = [
    { value: 'resume_deep_dive', label: '简历深挖' },
    { value: 'business', label: '业务面' },
    { value: 'stress', label: '压力面' },
  ];
  const [isFitLoading, setIsFitLoading] = useState(false);
  const [isTailorLoading, setIsTailorLoading] = useState(false);
  const [isLearnLoading, setIsLearnLoading] = useState(false);
  const [analysis, setAnalysis] = useState<{ skills: string[]; requirements: string[] }>({
    skills: [],
    requirements: [],
  });
  const [fitResult, setFitResult] = useState<{
    matchScore: number;
    summary: string;
    matchingHighlights: string[];
    missingCriticalSkills: string[];
    riskFactors: string[];
  } | null>(null);
  const [tailorSuggestions, setTailorSuggestions] = useState<Array<{ original: string; optimized: string; reason: string; type: string }>>([]);
  const [learnResources, setLearnResources] = useState<Array<{
    skill: string;
    bilibiliSearch: string;
    youtubeSearch: string;
    recommendedChannels: string[];
    estimatedHours: string;
  }>>([]);

  const resumeText = resumeDataToText(resumeData);

  useEffect(() => {
    performJdAnalysis();
  }, [job.id]);

  useEffect(() => {
    if (activeTab === AnalysisTab.INTERVIEW && messages.length === 0) {
      startInterview();
    }
    if (activeTab === AnalysisTab.OVERVIEW) loadFitAnalysis();
    if (activeTab === AnalysisTab.OPTIMIZE) loadTailorSuggestions();
    if (activeTab === AnalysisTab.LEARN) loadLearnResources();
  }, [activeTab]);

  const performJdAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const data = await AiService.analyzeJobDescription(job.description);
      const skillsFlat = [
        ...(data.skills.languages || []),
        ...(data.skills.frameworks || []),
        ...(data.skills.tools || []),
        ...(data.skills.concepts || []),
      ];
      const req = data.requirements;
      const requirementsFlat = [req.education, req.experience, req.location, req.languages, req.visa].filter(
        (x): x is string => x != null && x !== ''
      );
      setAnalysis({ skills: skillsFlat, requirements: requirementsFlat });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const loadFitAnalysis = async () => {
    if (fitResult != null || !resumeText.trim()) return;
    setIsFitLoading(true);
    try {
      const result = await AiService.analyzeFit(resumeText, job.description);
      if (result) {
        setFitResult(result);
        onUpdateJob?.(job.id, { matchScore: result.matchScore });
      }
    } finally {
      setIsFitLoading(false);
    }
  };

  const loadTailorSuggestions = async () => {
    if (tailorSuggestions.length > 0 || !resumeText.trim()) return;
    setIsTailorLoading(true);
    try {
      const result = await AiService.tailorResume(resumeText, job.description);
      if (result?.suggestions?.length) setTailorSuggestions(result.suggestions);
    } finally {
      setIsTailorLoading(false);
    }
  };

  const loadLearnResources = async () => {
    const missing = fitResult?.missingCriticalSkills?.length ? fitResult.missingCriticalSkills : analysis.skills.slice(0, 5);
    if (learnResources.length > 0 && missing.length === 0) return;
    setIsLearnLoading(true);
    try {
      const result = await AiService.recommendLearning(missing.length ? missing : ['技术技能']);
      if (result?.resources?.length) setLearnResources(result.resources);
    } finally {
      setIsLearnLoading(false);
    }
  };

  /** 用指定模式生成第一个问题；整场对话都用该模式的提示词；简历深挖时注入用户上传的简历原文 */
  const startInterviewWithMode = async (mode: string) => {
    interviewModeRef.current = mode;
    setIsTyping(true);
    try {
      const systemPrompt = getInterviewSystemPrompt(mode, (mode === 'resume_deep_dive' || mode === 'stress') ? resumeText : undefined);
      const firstQuestion = await generateInterviewQuestion(job.title, job.company, systemPrompt);
      setMessages([{ role: 'ai', text: firstQuestion }]);
    } finally {
      setIsTyping(false);
    }
  };

  const startInterview = () => startInterviewWithMode(interviewMode);

  const handleSendMessage = async () => {
    if (!inputText.trim()) return;
    const userMsg = inputText;
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInputText('');
    setIsTyping(true);
    try {
      const history = messages.map(m => ({ role: m.role, text: m.text }));
      const systemPrompt = getInterviewSystemPrompt(interviewModeRef.current, (interviewModeRef.current === 'resume_deep_dive' || interviewModeRef.current === 'stress') ? resumeText : undefined);
      const reply = await sendInterviewMessage(job.title, job.company, history, userMsg, systemPrompt);
      setMessages(prev => [...prev, { role: 'ai', text: reply }]);
    } catch (e: any) {
      console.error(e);
      const raw = e?.message && typeof e.message === 'string' ? e.message : '网络异常，请稍后重试。';
      const errText = raw.length > 150 ? raw.slice(0, 147) + '...' : raw;
      setMessages(prev => [...prev, { role: 'ai', text: errText }]);
    } finally {
      setIsTyping(false);
    }
  };

  const NETWORK_ERROR_MSG = '网络异常，请稍后重试。';

  const handleRetryLastReply = async () => {
    const lastUserIdx = messages.map((m, i) => (m.role === 'user' ? i : -1)).filter(i => i >= 0).pop();
    if (lastUserIdx == null) return;
    const userMsg = messages[lastUserIdx].text;
    const history = messages.slice(0, lastUserIdx).map(m => ({ role: m.role, text: m.text }));
    setMessages(prev => prev.slice(0, -1));
    setIsTyping(true);
    try {
      const systemPrompt = getInterviewSystemPrompt(interviewModeRef.current, (interviewModeRef.current === 'resume_deep_dive' || interviewModeRef.current === 'stress') ? resumeText : undefined);
      const reply = await sendInterviewMessage(job.title, job.company, history, userMsg, systemPrompt);
      setMessages(prev => [...prev, { role: 'ai', text: reply }]);
    } catch (e: any) {
      const raw = e?.message && typeof e.message === 'string' ? e.message : NETWORK_ERROR_MSG;
      const errText = raw.length > 150 ? raw.slice(0, 147) + '...' : raw;
      setMessages(prev => [...prev, { role: 'ai', text: errText }]);
    } finally {
      setIsTyping(false);
    }
  };

  const lastAiIsError = messages.length > 0 && messages[messages.length - 1].role === 'ai' && (messages[messages.length - 1].text === NETWORK_ERROR_MSG || messages[messages.length - 1].text.includes('认证失败') || messages[messages.length - 1].text.includes('请求失败') || messages[messages.length - 1].text.includes('未配置') || messages[messages.length - 1].text.includes('VITE_OPENAI'));

  const handleAiReview = async () => {
    if (!reviewText.trim()) return;
    setIsEvaluating(true);
    try {
      const evaluation = await evaluateInterviewNotes(job.title, job.company, reviewText);
      setAiEvaluation(evaluation);
      onUpdateJob?.(job.id, { reviewNotes: reviewText, aiEvaluation: evaluation });
    } catch (e) {
      console.error(e);
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleInterviewSummary = async () => {
    if (!messages.length) return;
    setIsSummarizing(true);
    setInterviewSummary('');
    try {
      const text = await summarizeInterviewPerformance(job.title, job.company, messages);
      setInterviewSummary(text);
      setInterviewView('summary');
    } catch (e) {
      console.error(e);
      setInterviewSummary('生成失败，请稍后重试。');
    } finally {
      setIsSummarizing(false);
    }
  };

  const isOutcome = job.stage === JobStage.OUTCOME;
  const isWishlist = job.stage === JobStage.WISHLIST;

  // Determine which tabs to display
  const availableTabs = [
    AnalysisTab.OVERVIEW, 
    AnalysisTab.OPTIMIZE, 
    AnalysisTab.LEARN, 
    AnalysisTab.INTERVIEW
  ].filter(tab => {
    if (isWishlist && tab === AnalysisTab.INTERVIEW) return false;
    return true;
  });

  const tabLabelMap: Record<AnalysisTab, string> = {
    [AnalysisTab.OVERVIEW]: '总览',
    [AnalysisTab.OPTIMIZE]: '润色',
    [AnalysisTab.LEARN]: '学习',
    [AnalysisTab.INTERVIEW]: '面试',
    [AnalysisTab.REVIEW]: '面试复盘',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
      <main className="relative z-10 w-full max-w-[1400px] h-[90vh] glass-panel bg-white/95 dark:bg-slate-900/95 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300 border border-white/20">
        <header className="flex items-center justify-between px-6 py-4 border-b border-gray-200/30 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
              <span className="material-icons-round text-white text-xl">dataset</span>
            </div>
            <div>
              <h1 className="font-outfit font-bold text-lg dark:text-white leading-tight">{job.title}</h1>
              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                <span className="flex items-center gap-1"><span className="material-icons-round text-sm">business</span> {job.company}</span>
                <span className="w-1 h-1 rounded-full bg-gray-400"></span>
                <span className="flex items-center gap-1"><span className="material-icons-round text-sm">location_on</span> {job.location}</span>
                <span className="w-1 h-1 rounded-full bg-gray-400"></span>
                <span className="text-green-600 dark:text-green-400 font-medium">{job.salary}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 transition-transform duration-200 hover:scale-110 active:scale-95"><span className="material-icons-round">bookmark_border</span></button>
            <button className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 transition-transform duration-200 hover:scale-110 active:scale-95"><span className="material-icons-round">share</span></button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 transition-all duration-200 hover:scale-110 active:scale-95"><span className="material-icons-round">close</span></button>
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden">
          {/* Left Aside: Job Description & Extracted Data */}
          <aside className="w-[40%] border-r border-gray-200/30 dark:border-white/10 flex flex-col bg-white/40 dark:bg-black/20">
            <div className="p-8 overflow-y-auto glass-scroll flex-1">
              <div className="prose dark:prose-invert prose-sm max-w-none">
                <div className="mb-10">
                  <div className="flex items-center gap-2 mb-4">
                    <span className="material-symbols-outlined text-primary text-xl">description</span>
                    <h3 className="text-gray-900 dark:text-white font-outfit font-bold text-lg m-0">岗位描述</h3>
                  </div>
                  <div className="text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                    {formatJobDescription(job.description)}
                  </div>
                </div>

                <div className="mb-10">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-accent-purple text-xl">psychology</span>
                      <h3 className="text-gray-900 dark:text-white font-outfit font-bold text-lg m-0">提取技能</h3>
                    </div>
                    {isAnalyzing && <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {analysis.skills.length > 0 ? (
                      analysis.skills.map(tag => (
                        <span key={tag} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-100 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200/50 dark:border-blue-500/20">
                          {tag}
                        </span>
                      ))
                    ) : !isAnalyzing && (
                      <p className="text-xs text-slate-400 italic">暂无识别到的技能。</p>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-orange-500 text-xl">assignment_turned_in</span>
                      <h3 className="text-gray-900 dark:text-white font-outfit font-bold text-lg m-0">任职要求</h3>
                    </div>
                  </div>
                  <ul className="text-gray-600 dark:text-gray-300 list-disc pl-5 m-0 space-y-2">
                    {analysis.requirements.length > 0 ? (
                      analysis.requirements.map((req, i) => (
                        <li key={i} className="text-sm">{req}</li>
                      ))
                    ) : !isAnalyzing && (
                      <li className="text-sm italic text-slate-400">完成分析后可查看要求。</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
            
            <div className="p-6 border-t border-gray-200/30 dark:border-white/10 bg-white/50 dark:bg-black/30 backdrop-blur-md">
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">匹配分数</span>
                <span className="text-xs font-black text-primary">{fitResult?.matchScore ?? job.matchScore}%</span>
              </div>
              <div className="h-2 w-full bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-1000" style={{ width: `${fitResult?.matchScore ?? job.matchScore}%` }}></div>
              </div>
            </div>
          </aside>

          {/* Right Section: Tabs Content */}
          <section className="w-[60%] flex flex-col bg-white/60 dark:bg-[#0B1120]/50 relative">
            <div className="flex items-center px-6 pt-4 gap-1 border-b border-gray-200/30 dark:border-white/5">
              {isOutcome ? (
                <button
                  onClick={() => setActiveTab(AnalysisTab.REVIEW)}
                  className="px-4 py-3 text-sm font-bold transition-all duration-200 border-b-2 text-primary border-primary hover:scale-[1.02] active:scale-[0.98]"
                >
                  <div className="flex items-center gap-2 uppercase tracking-tighter">
                    <span className="material-icons-round text-base">rate_review</span>
                    面试复盘
                  </div>
                </button>
              ) : (
                availableTabs.map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-4 py-3 text-sm font-bold transition-all duration-200 border-b-2 ${activeTab === tab ? 'text-primary border-primary' : 'text-gray-500 dark:text-gray-400 border-transparent hover:text-gray-800 dark:hover:text-gray-200 hover:scale-[1.02] active:scale-[0.98]'}`}
                  >
                    <div className="flex items-center gap-2 tracking-tighter">
                      <span className="material-icons-round text-base">{
                        tab === AnalysisTab.OVERVIEW ? 'dashboard' :
                        tab === AnalysisTab.OPTIMIZE ? 'auto_fix_high' :
                        tab === AnalysisTab.LEARN ? 'school' : 'mic'
                      }</span>
                      {tabLabelMap[tab]}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="flex-1 overflow-y-auto glass-scroll p-8">
              {isOutcome && activeTab === AnalysisTab.REVIEW ? (
                <div className="animate-in slide-in-from-right-4 duration-300 h-full flex flex-col space-y-6">
                  <div>
                    <h2 className="text-2xl font-outfit font-bold text-gray-900 dark:text-white mb-2">面试记录与复盘</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">记录你在面试中的表现、遇到的问题以及你的回答。</p>
                    <textarea 
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder="在这里输入面试复盘内容..."
                      className="w-full h-48 p-4 rounded-xl border border-gray-200/30 dark:border-white/10 bg-white/50 dark:bg-white/5 focus:ring-2 focus:ring-primary outline-none text-sm leading-relaxed"
                    />
                    <div className="mt-4 flex justify-end">
                      <button 
                        onClick={handleAiReview}
                        disabled={isEvaluating || !reviewText.trim()}
                        className="px-6 py-2.5 bg-primary text-white font-bold rounded-xl shadow-glow transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] flex items-center gap-2 disabled:opacity-50 disabled:hover:scale-100 disabled:active:scale-100"
                      >
                        {isEvaluating ? '正在点评...' : '获取 AI 点评'}
                        <span className="material-icons-round text-sm">auto_awesome</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 border-t border-gray-200/30 dark:border-white/10 pt-6">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                      <span className="material-icons-round text-primary">insights</span>
                      AI 面试点评
                    </h3>
                    <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-6 min-h-[150px]">
                      {isEvaluating ? (
                        <div className="flex flex-col items-center justify-center h-full py-8 text-gray-400">
                          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
                          <p className="text-sm animate-pulse">AI 正在深度分析你的面试记录...</p>
                        </div>
                      ) : aiEvaluation ? (
                        <div className="prose dark:prose-invert prose-sm max-w-none text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                          {stripMarkdownSharpAndStar(aiEvaluation)}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full py-8 text-gray-400">
                          <span className="material-icons-round text-4xl mb-2 opacity-20">psychology</span>
                          <p className="text-sm italic">完成上方复盘内容并点击“获取 AI 点评”</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : activeTab === AnalysisTab.OVERVIEW && (
                <div className="animate-in slide-in-from-right-4 duration-300">
                  <div className="flex items-start justify-between mb-8">
                    <div>
                      <h2 className="text-2xl font-outfit font-bold text-gray-900 dark:text-white mb-1">匹配分析</h2>
                      <p className="text-sm text-gray-500 dark:text-gray-400">根据你的简历与该岗位描述的对比。</p>
                    </div>
                    {fitResult && (
                      <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400 text-xs font-semibold">
                        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                        分析完成
                      </div>
                    )}
                  </div>
                  {isFitLoading && (
                    <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                      <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
                      <p className="text-sm font-medium">AI 正在分析简历与岗位契合度...</p>
                    </div>
                  )}
                  {!isFitLoading && (fitResult || !resumeText.trim()) && (
                    <div className="grid grid-cols-12 gap-6">
                      <div className="col-span-4 flex flex-col items-center justify-center p-6 bg-white/50 dark:bg-white/5 border border-white/20 rounded-2xl">
                        <div className="relative w-32 h-32 mb-4">
                          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <circle cx="18" cy="18" r="16" fill="none" className="stroke-gray-200 dark:stroke-white/10" strokeWidth="2.5" />
                            <circle cx="18" cy="18" r="16" fill="none" className="stroke-primary" strokeWidth="2.5" strokeDasharray={`${fitResult?.matchScore ?? job.matchScore}, 100`} strokeLinecap="round" />
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-3xl font-outfit font-black text-gray-900 dark:text-white">{fitResult?.matchScore ?? job.matchScore}%</span>
                          </div>
                        </div>
                        <h3 className="text-gray-900 dark:text-white font-bold mb-1">{fitResult && fitResult.matchScore >= 70 ? '匹配度高' : '仍有提升空间'}</h3>
                        {fitResult?.summary && <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">{fitResult.summary}</p>}
                      </div>
                      <div className="col-span-8 space-y-4">
                        <div className="p-5 bg-white/30 dark:bg-white/5 border border-white/10 rounded-2xl shadow-sm">
                          <h4 className="text-sm font-bold mb-3 flex items-center gap-2 uppercase tracking-wide">
                            <span className="material-icons-round text-green-500">check_circle</span> 
                            你的匹配亮点
                          </h4>
                          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                            {(fitResult?.matchingHighlights?.length ? fitResult.matchingHighlights : ['分析中或暂无亮点。']).map((h, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="material-icons-round text-green-500 text-sm shrink-0">done</span> 
                                {h}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-5 bg-red-500/5 dark:bg-red-500/5 border border-red-500/10 rounded-2xl shadow-sm">
                          <h4 className="text-sm font-bold mb-3 flex items-center gap-2 uppercase tracking-wide">
                            <span className="material-icons-round text-red-500">cancel</span> 
                            缺失条件
                          </h4>
                          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                            {(fitResult?.missingCriticalSkills?.length ? fitResult.missingCriticalSkills : ['暂无。']).map((s, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="material-icons-round text-red-500/60 text-sm shrink-0">close</span> 
                                {s}
                              </li>
                            ))}
                          </ul>
                        </div>
                        {fitResult?.riskFactors?.length > 0 && (
                          <div className="p-5 bg-amber-500/5 border border-amber-500/10 rounded-2xl">
                            <h4 className="text-sm font-bold mb-2 flex items-center gap-2 uppercase tracking-wide text-amber-600 dark:text-amber-400">
                              <span className="material-icons-round">warning</span> 风险因素
                            </h4>
                            <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
                              {fitResult.riskFactors.map((r, i) => <li key={i}>• {r}</li>)}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {!isFitLoading && !fitResult && resumeText.trim() && (
                    <div className="text-center py-8 text-gray-500">点击或刷新以运行匹配分析。</div>
                  )}
                </div>
              )}

              {activeTab === AnalysisTab.OPTIMIZE && (
                <div className="animate-in slide-in-from-right-4 duration-300 space-y-6">
                  <h2 className="text-2xl font-outfit font-bold text-gray-900 dark:text-white">简历润色</h2>
                  {isTailorLoading && (
                    <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                      <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
                      <p className="text-sm font-medium">AI 正在生成润色建议...</p>
                    </div>
                  )}
                  {!isTailorLoading && tailorSuggestions.length === 0 && resumeText.trim() && (
                    <p className="text-sm text-gray-500 py-4">暂无润色建议，请稍后再试。</p>
                  )}
                  {!isTailorLoading && tailorSuggestions.length > 0 && (
                    <div className="space-y-4">
                      {tailorSuggestions.map((s, i) => (
                        <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-white/20 dark:bg-white/5 rounded-xl border border-white/10">
                          <div>
                            <span className="text-[10px] font-bold text-gray-400 uppercase">{s.type === 'Keyword' ? '关键词' : s.type === 'Impact' ? '影响力' : s.type === 'Clarity' ? '清晰度' : s.type}</span>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{s.original}</p>
                          </div>
                          <div className="border-l border-white/10 pl-4">
                            <p className="text-sm text-green-700 dark:text-green-300 font-medium">{s.optimized}</p>
                            <p className="text-xs text-gray-500 mt-2">{s.reason}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === AnalysisTab.LEARN && (
                <div className="animate-in slide-in-from-right-4 duration-300 space-y-8">
                  {isLearnLoading && (
                    <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                      <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
                      <p className="text-sm font-medium">AI 正在推荐学习资源...</p>
                    </div>
                  )}
                  {!isLearnLoading && learnResources.length > 0 && (
                    <>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <span className="material-icons-round text-indigo-500">menu_book</span> 待掌握知识
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {learnResources.map((r, i) => (
                          <div key={i} className="p-4 bg-white/30 dark:bg-white/5 rounded-xl border border-white/10">
                            <span className="text-[10px] font-bold text-indigo-500 uppercase">{r.skill}</span>
                            <h4 className="font-bold mt-1 text-gray-900 dark:text-white">{r.skill}</h4>
                            <p className="text-xs text-gray-500 mt-2">预计 {r.estimatedHours}</p>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
                              B站: {r.bilibiliSearch} · YouTube: {r.youtubeSearch}
                            </p>
                            {r.recommendedChannels?.length > 0 && (
                              <p className="text-xs text-primary mt-1">推荐: {r.recommendedChannels.join(', ')}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  {!isLearnLoading && learnResources.length === 0 && (
                    <p className="text-sm text-gray-500 py-4">完成匹配分析后，将根据缺失技能推荐学习资源。</p>
                  )}
                </div>
              )}

              {activeTab === AnalysisTab.INTERVIEW && interviewView === 'summary' && (
                <div className="flex flex-col h-full min-h-0 animate-in slide-in-from-right-4 duration-300">
                  <div className="flex-1 min-h-0 overflow-y-auto pr-2">
                    <div className="p-4 rounded-xl border border-indigo-200/50 dark:border-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-900/20">
                      <h4 className="text-sm font-bold text-gray-800 dark:text-white mb-3 flex items-center gap-2">
                        <span className="material-icons-round text-indigo-500 text-lg">summarize</span>
                        面试总结
                      </h4>
                      <div className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed whitespace-pre-wrap prose prose-sm dark:prose-invert max-w-none">
                        {stripMarkdownSharpAndStar(interviewSummary)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {activeTab === AnalysisTab.INTERVIEW && interviewView === 'chat' && (
                <div className="flex flex-col h-full min-h-0 animate-in slide-in-from-right-4 duration-300">
                  <div className="flex justify-between items-center mb-4 shrink-0">
                    <span className="text-[10px] uppercase tracking-widest text-gray-400 px-3 py-1 rounded-full border border-white/10">面试已开始</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsInterviewFullscreen(true)}
                        className="p-2 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-white/10 dark:hover:bg-white/10 text-gray-600 dark:text-gray-400 transition-colors"
                        title="全屏沉浸式对话"
                      >
                        <span className="material-icons-round text-lg">fullscreen</span>
                      </button>
                      <span className="text-xs text-gray-500 dark:text-gray-400">面试模式</span>
                      <select
                        value={interviewMode}
                        onChange={(e) => {
                          const next = e.target.value;
                          setInterviewMode(next);
                          setMessages([]);
                          startInterviewWithMode(next);
                        }}
                        className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm font-medium text-gray-800 dark:text-white focus:ring-2 focus:ring-primary/20 outline-none"
                      >
                        {INTERVIEW_MODE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-4 mb-4">
                    {messages.map((m, i) => (
                      <div key={i} className={`flex items-start gap-3 max-w-[85%] ${m.role === 'user' ? 'self-end flex-row-reverse' : ''}`}>
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${m.role === 'ai' ? 'bg-indigo-500 text-white' : 'bg-slate-200 dark:bg-slate-700'}`}>
                          <span className="material-icons-round text-sm">{m.role === 'ai' ? 'smart_toy' : 'person'}</span>
                        </div>
                        <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${m.role === 'ai' ? 'bg-indigo-500/10 border border-indigo-500/20 text-gray-700 dark:text-gray-200' : 'bg-blue-500/10 border border-blue-500/20 text-gray-800 dark:text-white'}`}>
                          {m.text}
                        </div>
                      </div>
                    ))}
                    {isTyping && (
                      <div className="flex items-start gap-3">
                         <div className="w-8 h-8 rounded-lg bg-indigo-500 text-white flex items-center justify-center"><span className="material-icons-round text-sm">smart_toy</span></div>
                         <div className="bg-indigo-500/10 p-3 rounded-2xl flex gap-1 h-10 items-center">
                           <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full typing-dot"></div>
                           <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full typing-dot"></div>
                           <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full typing-dot"></div>
                         </div>
                      </div>
                    )}
                  </div>
                  <div className="p-4 border-t border-white/10 bg-white/40 dark:bg-black/20 rounded-2xl shrink-0">
                    {lastAiIsError && (
                      <div className="mb-3 px-3 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-200 text-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">上一条回复发送失败</span>
                          <button onClick={handleRetryLastReply} disabled={isTyping} className="btn-hover px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold disabled:opacity-50">
                            重试
                          </button>
                        </div>
                        <p className="text-[11px] opacity-90">面试回复与「简历解析」「添加岗位」使用同一套 AI 配置。请确认 .env.local 已设置 VITE_OPENAI_API_KEY、VITE_OPENAI_BASE_URL，修改后需重启 npm run dev。</p>
                      </div>
                    )}
                    <div className="flex items-center gap-3">
                      <button className="p-3 bg-white/10 rounded-xl hover:bg-white/20 transition-all duration-200 hover:scale-110 active:scale-95"><span className="material-icons-round">mic</span></button>
                      <input 
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                        placeholder="输入你的回答..." 
                        className="flex-1 bg-transparent border-none focus:ring-0 text-sm" 
                      />
                      <button onClick={handleSendMessage} disabled={isTyping} className="bg-primary text-white px-5 py-2.5 rounded-xl flex items-center gap-2 font-bold shadow-glow transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] disabled:opacity-60">
                        发送 <span className="material-icons-round text-sm">send</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-gray-200/30 dark:border-white/10 bg-white/40 dark:bg-black/20 backdrop-blur-xl flex justify-between items-center shrink-0">
               <div className="text-xs text-gray-500">最近分析：刚刚</div>
               <div className="flex gap-3">
                  {job.stage === JobStage.WISHLIST && (
                    <button onClick={() => { onMove(job.id, JobStage.INTERVIEW); onClose(); }} className="px-6 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-600 text-white text-sm font-bold shadow-glow transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] flex items-center gap-2">
                      <span className="material-icons-round text-lg">arrow_forward</span>
                      移至面试
                    </button>
                  )}
                  {job.stage === JobStage.INTERVIEW && activeTab === AnalysisTab.INTERVIEW && interviewView === 'summary' && (
                    <button
                      onClick={() => setInterviewView('chat')}
                      className="px-6 py-2.5 rounded-xl bg-slate-600 hover:bg-slate-700 text-white text-sm font-bold shadow-glow transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] flex items-center gap-2"
                    >
                      <span className="material-icons-round text-lg">arrow_back</span>
                      返回面试
                    </button>
                  )}
                  {job.stage === JobStage.INTERVIEW && (activeTab !== AnalysisTab.INTERVIEW || interviewView === 'chat') && (
                    <>
                      {activeTab === AnalysisTab.INTERVIEW && (
                        <button
                          onClick={handleInterviewSummary}
                          disabled={isSummarizing || !messages.length}
                          className="px-6 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-bold shadow-glow transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] disabled:opacity-50 flex items-center gap-2"
                        >
                          {isSummarizing ? (
                            <>
                              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              生成中...
                            </>
                          ) : (
                            <>
                              <span className="material-icons-round text-lg">summarize</span>
                              面试总结
                            </>
                          )}
                        </button>
                      )}
                      <button onClick={() => { onMove(job.id, JobStage.OUTCOME); onClose(); }} className="px-6 py-2.5 rounded-xl bg-green-500 text-white text-sm font-bold shadow-glow transition-all duration-200 hover:scale-[1.03] active:scale-[0.98]">标记为已完成</button>
                    </>
                  )}
               </div>
            </div>
          </section>
        </div>
      </main>

      {/* 全屏沉浸式面试对话 */}
      {isInterviewFullscreen && activeTab === AnalysisTab.INTERVIEW && interviewView === 'chat' && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-slate-50 dark:bg-slate-950 animate-in fade-in duration-200">
          <header className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 backdrop-blur shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-gray-800 dark:text-white">{job.title} · 面试对话</span>
              <span className="text-xs text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10">
                {INTERVIEW_MODE_OPTIONS.find(o => o.value === interviewMode)?.label ?? interviewMode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsInterviewFullscreen(false)}
              className="p-2.5 rounded-xl border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 text-gray-600 dark:text-gray-300 transition-colors flex items-center gap-2"
              title="退出全屏"
            >
              <span className="material-icons-round">fullscreen_exit</span>
              <span className="text-sm font-medium">退出全屏</span>
            </button>
          </header>
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6">
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((m, i) => (
                <div key={i} className={`flex items-start gap-4 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${m.role === 'ai' ? 'bg-indigo-500 text-white' : 'bg-slate-200 dark:bg-slate-700'}`}>
                    <span className="material-icons-round">{m.role === 'ai' ? 'smart_toy' : 'person'}</span>
                  </div>
                  <div className={`flex-1 min-w-0 p-5 rounded-2xl text-base leading-relaxed shadow-sm ${m.role === 'ai' ? 'bg-indigo-500/10 border border-indigo-500/20 text-gray-700 dark:text-gray-200' : 'bg-blue-500/10 border border-blue-500/20 text-gray-800 dark:text-white'}`}>
                    <div className="whitespace-pre-wrap">{m.text}</div>
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500 text-white flex items-center justify-center shrink-0"><span className="material-icons-round">smart_toy</span></div>
                  <div className="bg-indigo-500/10 p-4 rounded-2xl flex gap-1.5 h-12 items-center">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full typing-dot"></div>
                    <div className="w-2 h-2 bg-indigo-500 rounded-full typing-dot"></div>
                    <div className="w-2 h-2 bg-indigo-500 rounded-full typing-dot"></div>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="border-t border-gray-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 backdrop-blur px-4 py-4 shrink-0">
            <div className="max-w-3xl mx-auto flex flex-col gap-3">
              {lastAiIsError && (
                <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  <span className="text-sm text-amber-800 dark:text-amber-200">上一条回复失败</span>
                  <button onClick={handleRetryLastReply} disabled={isTyping} className="text-sm font-medium text-amber-700 dark:text-amber-300 hover:underline disabled:opacity-50">重试</button>
                </div>
              )}
              <div className="flex items-center gap-3">
                <input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="输入你的回答..."
                  className="flex-1 px-4 py-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-800 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500/30 outline-none text-base"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={isTyping}
                  className="px-6 py-3.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-semibold shadow-lg transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  发送 <span className="material-icons-round text-lg">send</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JobAnalysisModal;
