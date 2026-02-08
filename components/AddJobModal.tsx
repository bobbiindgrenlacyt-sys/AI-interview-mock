
import React, { useState, useRef } from 'react';
import { extractJobFromMedia, extractJobFromText } from '../aiService';
import { formatJobDescription } from '../utils/formatJd';

interface AddJobModalProps {
  onClose: () => void;
  onAdd: (title: string, company: string, description: string) => void;
}

const AddJobModal: React.FC<AddJobModalProps> = ({ onClose, onAdd }) => {
  const [jdText, setJdText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [pasteHint, setPasteHint] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handlePasteFromClipboard = async () => {
    setPasteHint(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) {
        setJdText(text.trim());
        setPasteHint('已粘贴，点击「分析并匹配」由 AI 识别职位与公司');
      } else {
        textareaRef.current?.focus();
        setPasteHint('请在下框粘贴完整 JD（Ctrl+V）');
      }
    } catch {
      textareaRef.current?.focus();
      setPasteHint('请在下框粘贴完整 JD（Ctrl+V）');
    }
    setTimeout(() => setPasteHint(null), 4000);
  };

  const handleAnalyze = async () => {
    const trimmed = jdText.trim();
    if (!trimmed) return;
    setIsParsing(true);
    try {
      const formatted = formatJobDescription(trimmed);
      const { title, company, description } = await extractJobFromText(formatted);
      onAdd(title || '未识别职位', company || '未识别公司', formatJobDescription(description));
      onClose();
    } catch (e) {
      console.error('JD 解析失败:', e);
      alert('识别职位与公司失败，请重试或检查网络与 API 配置。');
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    try {
      const base64 = await fileToBase64(file);
      const base64Data = base64.split(',')[1];
      if (!base64Data) throw new Error('Failed to read file');
      const result = await extractJobFromMedia(base64Data, file.type);
      onAdd(result.title || '未识别职位', result.company || '未识别公司', formatJobDescription(result.description));
      onClose();
    } catch (error) {
      console.error('Failed to parse document:', error);
      alert('文件读取失败，请使用更清晰的图片或直接粘贴文本。');
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="relative z-20 w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl border border-white/60 shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-8 py-5 border-b border-slate-100/80 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-white shadow-glow">
              <span className="material-symbols-outlined text-[24px]">add_task</span>
            </div>
            <div>
              <h2 className="text-slate-900 dark:text-white text-xl font-bold tracking-tight">添加岗位描述</h2>
              <p className="text-slate-400 text-xs mt-1 font-medium">粘贴完整 JD，职位与公司由 AI 自动识别</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-hover-icon w-10 h-10 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden h-[500px]">
          <div className="w-72 bg-slate-50 dark:bg-slate-900/50 border-r border-slate-100 dark:border-white/5 p-8 flex flex-col gap-6">
            <div>
              <h3 className="text-slate-900 dark:text-white font-bold text-base mb-2">岗位来源</h3>
              <p className="text-slate-500 text-sm">粘贴完整 JD 或上传图片/PDF，由 AI 识别职位与公司。</p>
            </div>
            <button
              type="button"
              onClick={handlePasteFromClipboard}
              disabled={isParsing}
              className="btn-hover w-full flex items-center gap-3 p-4 bg-white dark:bg-white/5 border-2 border-primary/30 dark:border-primary/40 rounded-xl shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-primary">content_paste</span>
              <span className="text-sm font-semibold dark:text-white text-left">粘贴完整 JD</span>
            </button>
            {pasteHint && (
              <p className="text-xs text-primary font-medium animate-in fade-in">{pasteHint}</p>
            )}
            <div className="pt-4 mt-2 border-t border-slate-200/50 dark:border-white/10">
              <p className="text-[10px] uppercase font-bold text-slate-400 mb-3 tracking-widest">或上传文件</p>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isParsing}
                className="btn-hover w-full flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-200 dark:border-white/10 rounded-xl hover:border-primary/50 hover:bg-primary/5 group disabled:hover:scale-100"
              >
                <span className="material-symbols-outlined text-3xl text-slate-300 group-hover:text-primary mb-2">image_search</span>
                <span className="text-xs font-bold text-slate-500 group-hover:text-primary">{isParsing ? '解析中...' : '上传图片/PDF'}</span>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*,application/pdf"
                  onChange={handleFileUpload}
                />
              </button>
            </div>
          </div>
          <div className="flex-1 flex flex-col p-8 relative">
            <textarea
              ref={textareaRef}
              className="flex-1 w-full min-h-[280px] p-6 text-slate-700 dark:text-gray-200 text-base leading-relaxed border border-slate-200 dark:border-white/10 rounded-2xl bg-slate-50/20 dark:bg-white/5 resize-none placeholder:text-slate-300 placeholder:italic outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              placeholder="在此粘贴完整岗位描述（从招聘页复制整段 JD 即可），职位名称与公司名称由 AI 自动识别，无需单独填写。"
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              disabled={isParsing}
            />
            {isParsing && (
              <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center rounded-2xl">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white">AI 正在识别职位与公司...</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-8 py-6 border-t border-slate-100 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span className="material-symbols-outlined text-slate-400">info</span>
            <span>粘贴完整 JD 后点击「分析并匹配」，AI 将识别职位、公司及 <span className="text-slate-800 dark:text-white font-bold">15+ 项关键技能</span></span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={onClose} className="btn-hover text-sm font-bold text-slate-400 hover:text-slate-700">取消</button>
            <button
              disabled={!jdText.trim() || isParsing}
              onClick={handleAnalyze}
              className="btn-hover flex items-center gap-3 px-8 py-3 bg-gradient-to-r from-primary to-indigo-600 text-white font-bold rounded-xl shadow-glow disabled:opacity-50 disabled:hover:scale-100 disabled:active:scale-100"
            >
              分析并匹配 <span className="material-symbols-outlined">bolt</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddJobModal;
