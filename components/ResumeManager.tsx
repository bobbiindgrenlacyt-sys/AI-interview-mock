import React, { useState, useRef, useEffect } from 'react';
import { ResumeData, ResumeBlock } from '../types';
import { AiService } from '../aiService';

interface ResumeManagerProps {
  initialData: ResumeData;
  onClose: () => void;
  onSave: (data: ResumeData) => void;
}

const SECTION_KEYS = ['education', 'workExperience', 'projects', 'campusActivities'] as const;

const ResumeManager: React.FC<ResumeManagerProps> = ({ initialData, onClose, onSave }) => {
  const [currentData, setCurrentData] = useState<ResumeData>(initialData);
  const [isParsing, setIsParsing] = useState(false);
  const [recentUploadName, setRecentUploadName] = useState<string | null>(null);
  const resumeRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCurrentData(initialData);
  }, [initialData]);

  const handleClear = () => {
    if (resumeRef.current) {
      const editableElements = resumeRef.current.querySelectorAll('[contentEditable="true"]');
      editableElements.forEach((el) => {
        (el as HTMLElement).innerText = '';
      });
    }
  };

  const handleSave = () => {
    if (!resumeRef.current) return;
    const root = resumeRef.current;
    const getText = (selector: string) => root.querySelector(selector)?.textContent?.trim() ?? '';

    const readBlocks = (group: string, contentPrefix: string, titlePrefix: string, existing: ResumeBlock[]): ResumeBlock[] => {
      const els = root.querySelectorAll(`[data-group="${group}"]`);
      return Array.from(els).map((el, idx) => {
        const content = el.querySelector(`[data-field="${contentPrefix}-${idx}"]`)?.textContent ?? '';
        const sectionTitle = el.querySelector(`[data-field="${titlePrefix}-${idx}"]`)?.textContent?.trim();
        const prev = existing[idx] || {};
        return { ...prev, sectionTitle: sectionTitle || prev.sectionTitle, content };
      });
    };

    onSave({
      name: getText('[data-field="name"]'),
      email: getText('[data-field="email"]'),
      phone: getText('[data-field="phone"]'),
      summary: getText('[data-field="summary"]'),
      education: readBlocks('education', 'edu-content', 'edu-title', currentData.education || []),
      workExperience: readBlocks('workExperience', 'work-content', 'work-title', currentData.workExperience || []),
      projects: readBlocks('projects', 'proj-content', 'proj-title', currentData.projects || []),
      campusActivities: readBlocks('campusActivities', 'campus-content', 'campus-title', currentData.campusActivities || []),
      skillsAndSelfEvaluation: getText('[data-field="skillsAndSelfEvaluation"]'),
    });
  };

  const handleBrowseClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    setRecentUploadName(file.name);
    try {
      const result = await AiService.parseResume(file);
      if (result) setCurrentData(result);
      else alert('简历解析失败：AI 返回格式异常或未返回有效内容。请重试或检查 .env.local 中的 VITE_OPENAI_API_KEY、VITE_OPENAI_BASE_URL 是否配置正确。');
    } catch (error: any) {
      console.error('Parse resume error:', error);
      const msg = (error?.message || '').trim();
      if (msg.includes('未配置') || msg.includes('VITE_OPENAI')) {
        alert(msg);
      } else if (msg.includes('PDF') || msg.includes('pdf') || msg.includes('未提取到文字')) {
        alert(msg || 'PDF 解析失败。若是扫描版 PDF 请拍照或截图后以图片上传。');
      } else if (msg.includes('dynamically imported') || msg.includes('Cannot find module')) {
        alert('解析 PDF 需要安装依赖。请在项目目录运行：npm install pdfjs-dist');
      } else if (msg.includes('401') || msg.includes('API error')) {
        alert('AI 接口认证失败，请检查 .env.local 中的 VITE_OPENAI_API_KEY 和 VITE_OPENAI_BASE_URL 是否正确。');
      } else {
        alert('简历解析失败：' + (msg || '请确保文件清晰、网络正常后重试。'));
      }
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const renderBlockList = (
    key: (typeof SECTION_KEYS)[number],
    items: ResumeBlock[],
    contentField: string,
    titleField: string
  ) => (
    <div className="space-y-6">
      {items.map((item, idx) => (
        <div key={idx} data-group={key} className="relative pl-4 border-l border-slate-200 dark:border-white/10">
          <div
            className="text-xs font-bold text-primary uppercase tracking-wider mb-1 outline-none focus:bg-blue-50/50 dark:focus:bg-blue-900/20 rounded px-1 min-h-[1.25em]"
            contentEditable
            data-field={`${titleField}-${idx}`}
            suppressContentEditableWarning
          >
            {item.sectionTitle ?? ''}
          </div>
          <div
            className="text-slate-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap outline-none focus:bg-blue-50/50 dark:focus:bg-blue-900/20 rounded p-1 min-h-[2em]"
            contentEditable
            data-field={`${contentField}-${idx}`}
            suppressContentEditableWarning
          >
            {item.content}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in zoom-in-95">
      <div className="relative w-full max-w-6xl h-[85vh] bg-white dark:bg-slate-900 rounded-xl shadow-2xl flex overflow-hidden flex-col md:flex-row border border-white/40">
        <aside className="w-full md:w-[30%] bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-white/10 p-8 flex flex-col items-center justify-center relative">
          <input type="file" ref={fileInputRef} className="hidden" accept=".pdf,.doc,.docx,.txt,image/*" onChange={handleFileChange} />
          <div className="w-full h-full max-h-[500px] border-2 border-dashed border-primary/30 rounded-xl bg-white dark:bg-white/5 flex flex-col items-center justify-center p-6 text-center group transition-all text-slate-900 dark:text-white relative">
            {isParsing && (
              <div className="absolute inset-0 z-10 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center rounded-xl animate-in fade-in">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-sm font-bold text-primary animate-pulse">AI 正在解析简历...</p>
              </div>
            )}
            <div className="size-20 rounded-full bg-gradient-to-br from-primary to-blue-400 flex items-center justify-center text-white mb-6 shadow-lg">
              <span className="material-symbols-outlined text-4xl">cloud_upload</span>
            </div>
            <h3 className="font-bold text-xl mb-2">上传简历</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">支持 PDF、DOCX、TXT 格式。</p>
            <button
              onClick={handleBrowseClick}
              disabled={isParsing}
              className="btn-hover flex items-center gap-2 px-6 py-2.5 bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 rounded-lg text-sm font-semibold shadow-sm hover:shadow-md disabled:opacity-50 disabled:hover:scale-100 disabled:active:scale-100"
            >
              <span className="material-symbols-outlined text-lg">folder_open</span>
              浏览文件
            </button>
            <div className="mt-10 pt-10 border-t border-slate-200 dark:border-white/10 w-full">
              <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-4">最近上传</p>
              <div className="flex items-center gap-3 p-2 rounded-lg bg-white/60 dark:bg-white/5 text-left">
                <span className="material-symbols-outlined text-primary">description</span>
                <div>
                  <p className="text-xs font-semibold truncate max-w-[120px]">{recentUploadName || '示例简历.pdf'}</p>
                  <p className="text-[10px] text-slate-400">{recentUploadName ? '刚刚' : '2.4 MB · 之前'}</p>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <section className="flex-1 flex flex-col overflow-hidden">
          <header className="h-16 border-b border-slate-100 dark:border-white/10 flex items-center justify-between px-8 bg-white dark:bg-slate-900 shrink-0">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary">edit_note</span>
              <h2 className="text-slate-800 dark:text-white font-semibold text-lg">简历预览与编辑</h2>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={handleClear} className="btn-hover px-4 py-2 text-slate-500 text-sm font-medium hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg">清空</button>
              <button onClick={handleSave} className="btn-hover ml-4 flex items-center gap-2 px-5 py-2 bg-primary text-white rounded-lg text-sm font-bold shadow-glow">
                <span className="material-symbols-outlined text-lg">save</span>
                保存简历
              </button>
              <button onClick={onClose} className="btn-hover-icon p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-400">
                <span className="material-icons-round">close</span>
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-900 p-10 glass-scroll">
            <div
              ref={resumeRef}
              className="mx-auto max-w-[800px] bg-white dark:bg-white/10 shadow-xl min-h-[1000px] rounded-sm p-16 border border-slate-100 dark:border-white/5 transition-opacity"
              style={{ opacity: isParsing ? 0.5 : 1 }}
            >
              <div className="space-y-8">
                <div className="border-b-2 border-primary pb-6">
                  <h1 className="text-4xl font-bold dark:text-white outline-none focus:bg-blue-50/50 dark:focus:bg-blue-900/20 rounded px-1" contentEditable data-field="name" suppressContentEditableWarning>
                    {currentData.name}
                  </h1>
                  <div className="flex flex-wrap gap-4 mt-4 text-slate-500 text-sm">
                    <span className="flex items-center gap-1.5 outline-none focus:bg-blue-50/50 rounded px-1" contentEditable data-field="email" suppressContentEditableWarning>
                      <span className="material-symbols-outlined text-sm">mail</span> {currentData.email}
                    </span>
                    <span className="flex items-center gap-1.5 outline-none focus:bg-blue-50/50 rounded px-1" contentEditable data-field="phone" suppressContentEditableWarning>
                      <span className="material-symbols-outlined text-sm">phone_iphone</span> {currentData.phone}
                    </span>
                  </div>
                </div>

                <section>
                  <h3 className="text-xs font-bold text-primary uppercase tracking-[0.2em] mb-3">个人信息</h3>
                  <div className="text-slate-700 dark:text-gray-300 leading-relaxed outline-none focus:bg-blue-50/50 dark:focus:bg-blue-900/20 rounded p-1" contentEditable data-field="summary" suppressContentEditableWarning>
                    {currentData.summary}
                  </div>
                </section>

                <section>
                  <h3 className="text-xs font-bold text-primary uppercase tracking-[0.2em] mb-4">教育经历</h3>
                  {renderBlockList('education', currentData.education || [], 'edu-content', 'edu-title')}
                </section>

                <section>
                  <h3 className="text-xs font-bold text-primary uppercase tracking-[0.2em] mb-4">工作经历</h3>
                  {renderBlockList('workExperience', currentData.workExperience || [], 'work-content', 'work-title')}
                </section>

                <section>
                  <h3 className="text-xs font-bold text-primary uppercase tracking-[0.2em] mb-4">项目经历</h3>
                  {renderBlockList('projects', currentData.projects || [], 'proj-content', 'proj-title')}
                </section>

                <section>
                  <h3 className="text-xs font-bold text-primary uppercase tracking-[0.2em] mb-4">校园活动</h3>
                  {renderBlockList('campusActivities', currentData.campusActivities || [], 'campus-content', 'campus-title')}
                </section>

                <section>
                  <h3 className="text-xs font-bold text-primary uppercase tracking-[0.2em] mb-4">技能与自我评价</h3>
                  <div
                    className="text-slate-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap outline-none focus:bg-blue-50/50 dark:focus:bg-blue-900/20 rounded p-1 min-h-[4em]"
                    contentEditable
                    data-field="skillsAndSelfEvaluation"
                    suppressContentEditableWarning
                  >
                    {currentData.skillsAndSelfEvaluation || ''}
                  </div>
                </section>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ResumeManager;
