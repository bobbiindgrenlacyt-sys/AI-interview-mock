import React, { useState, useRef } from 'react';
import { Job, JobStage, ResumeData } from '../types';
import JobAnalysisModal from './JobAnalysisModal';
import AddJobModal from './AddJobModal';

/** 根据拖放结果计算新的 jobs 顺序：同一列内排序或跨列移动 */
function applyDragDrop(
  jobs: Job[],
  jobId: string,
  toStage: JobStage,
  toIndexInColumn: number
): Job[] {
  const job = jobs.find(j => j.id === jobId);
  if (!job) return jobs;
  const without = jobs.filter(j => j.id !== jobId);
  const targetStageIndices: number[] = [];
  without.forEach((j, i) => {
    if (j.stage === toStage) targetStageIndices.push(i);
  });
  const insertAt = toIndexInColumn < targetStageIndices.length
    ? (targetStageIndices[toIndexInColumn] ?? 0)
    : (targetStageIndices[targetStageIndices.length - 1] ?? -1) + 1;
  const updated = { ...job, stage: toStage };
  return [...without.slice(0, insertAt), updated, ...without.slice(insertAt)];
}

interface KanbanBoardProps {
  jobs: Job[];
  resumeData: ResumeData;
  onAddJob: (job: Job) => void;
  onMoveJob: (jobId: string, newStage: JobStage) => void;
  onDeleteJob: (jobId: string) => void;
  onNavigateResume: () => void;
  toggleDarkMode: () => void;
  isDarkMode: boolean;
  setJobs: React.Dispatch<React.SetStateAction<Job[]>>;
}

const KanbanBoard: React.FC<KanbanBoardProps> = ({ 
  jobs, resumeData, onMoveJob, onDeleteJob, onNavigateResume, toggleDarkMode, isDarkMode, setJobs
}) => {
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isAddJobModalOpen, setIsAddJobModalOpen] = useState<boolean>(false);
  const [draggedJobId, setDraggedJobId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ stage: JobStage; index: number } | null>(null);

  const stages = [
    { key: JobStage.WISHLIST, label: '心愿单', color: 'blue', icon: 'folder_open' },
    { key: JobStage.INTERVIEW, label: '面试中', color: 'purple', icon: 'people' },
    { key: JobStage.OUTCOME, label: '结果', color: 'green', icon: 'check_circle_outline' },
  ];

  const handleAddJob = (title: string, company: string, description: string) => {
    const newJob: Job = {
      id: Math.random().toString(36).substr(2, 9),
      title,
      company,
      description,
      logo: 'https://picsum.photos/seed/' + Math.random() + '/64/64',
      location: '远程',
      salary: '面议',
      stage: JobStage.WISHLIST,
      addedAt: '刚刚',
      matchScore: Math.floor(Math.random() * 30) + 65,
    };
    setJobs(prev => [newJob, ...prev]);
    setIsAddJobModalOpen(false);
  };

  const handleUpdateJob = (jobId: string, updates: Partial<Job>) => {
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, ...updates } : j));
    // Also update selectedJob if it is the one being updated
    if (selectedJob?.id === jobId) {
      setSelectedJob(prev => prev ? { ...prev, ...updates } : null);
    }
  };

  return (
    <div className="flex flex-col h-screen relative z-10 transition-colors duration-300 antialiased overflow-hidden">
      <header className="relative z-20 w-full px-6 py-4 flex items-center justify-between border-b border-gray-200 dark:border-white/10 glass-panel bg-white/70 dark:bg-slate-900/70">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-glow">
              <span className="material-icons-round text-white text-2xl">work_outline</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">SmartJob</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-medium hidden sm:block">AI 求职助手</p>
            </div>
          </div>
          <div className="hidden md:flex items-center px-3 py-1 bg-blue-100/50 dark:bg-white/5 rounded-full border border-blue-200/50 dark:border-white/10 ml-6">
            <span className="material-icons-round text-blue-500 text-sm mr-2">info</span>
            <span className="text-xs text-blue-600 dark:text-blue-300">拖动卡片可在阶段间移动</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={onNavigateResume} className="btn-hover hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/10 shadow-sm text-sm font-medium text-gray-700 dark:text-gray-200">
            <span className="material-icons-round text-base">description</span>
            我的简历
          </button>
          <button onClick={() => setIsAddJobModalOpen(true)} className="btn-hover flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white shadow-lg shadow-blue-500/30 text-sm font-semibold">
            <span className="material-icons-round text-lg">add</span>
            添加岗位
          </button>
          <div onClick={toggleDarkMode} className="btn-hover-icon w-8 h-8 rounded-full bg-gray-200 dark:bg-white/10 flex items-center justify-center cursor-pointer ml-2">
            <span className="material-icons-round text-sm text-gray-600 dark:text-yellow-300">
              {isDarkMode ? 'light_mode' : 'dark_mode'}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-x-auto overflow-y-hidden p-6 kanban-scroll">
        <div className="flex h-full min-w-max gap-6 mx-auto">
          {stages.map(stage => (
            <div key={stage.key} className="w-80 md:w-96 flex flex-col h-full">
              <div className="flex items-center justify-between mb-4 px-2">
                <div className="flex items-center gap-2">
                  <span className={`material-icons-round text-${stage.color}-400`}>{stage.icon}</span>
                  <h2 className="font-semibold text-lg text-gray-800 dark:text-white">{stage.label}</h2>
                  <span className={`px-2 py-0.5 rounded-full bg-${stage.color}-100 dark:bg-${stage.color}-900/30 text-${stage.color}-600 dark:text-${stage.color}-300 text-xs font-bold`}>
                    {jobs.filter(j => j.stage === stage.key).length}
                  </span>
                </div>
                <button className="btn-hover-icon text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-lg">
                  <span className="material-icons-round">more_horiz</span>
                </button>
              </div>

              <div
                className="flex-1 rounded-2xl bg-gray-100/50 dark:bg-slate-800/30 border border-gray-200/50 dark:border-white/5 p-3 overflow-y-auto kanban-scroll glass-panel space-y-0"
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }}
              >
                {(() => {
                  const columnJobs = jobs.filter(j => j.stage === stage.key);
                  const isDropHere = dropTarget?.stage === stage.key && dropTarget?.index === columnJobs.length;
                  return (
                    <>
                      {columnJobs.map((job, index) => (
                        <React.Fragment key={job.id}>
                          <DropSlot
                            stage={stage.key}
                            index={index}
                            isActive={dropTarget?.stage === stage.key && dropTarget?.index === index}
                            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropTarget({ stage: stage.key, index }); }}
                            onDragLeave={() => setDropTarget(prev => (prev?.stage === stage.key && prev?.index === index ? null : prev))}
                            onDrop={(e) => {
                              e.preventDefault();
                              const jobId = e.dataTransfer.getData('application/x-smartjob-job-id');
                              if (jobId) setJobs(prev => applyDragDrop(prev, jobId, stage.key, index));
                              setDraggedJobId(null);
                              setDropTarget(null);
                            }}
                          />
                          <JobCard
                            job={job}
                            isDragging={draggedJobId === job.id}
                            onClick={() => setSelectedJob(job)}
                            onDelete={() => onDeleteJob(job.id)}
                            onDragStart={(e) => {
                              setDraggedJobId(job.id);
                              e.dataTransfer.setData('application/x-smartjob-job-id', job.id);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setDragImage(e.currentTarget, 0, 0);
                            }}
                            onDragEnd={() => { setDraggedJobId(null); setDropTarget(null); }}
                          />
                        </React.Fragment>
                      ))}
                      <DropSlot
                        stage={stage.key}
                        index={columnJobs.length}
                        isActive={isDropHere}
                        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropTarget({ stage: stage.key, index: columnJobs.length }); }}
                        onDragLeave={() => setDropTarget(prev => (prev?.stage === stage.key && prev?.index === columnJobs.length ? null : prev))}
                        onDrop={(e) => {
                          e.preventDefault();
                          const jobId = e.dataTransfer.getData('application/x-smartjob-job-id');
                          if (jobId) setJobs(prev => applyDragDrop(prev, jobId, stage.key, columnJobs.length));
                          setDraggedJobId(null);
                          setDropTarget(null);
                        }}
                      />
                    </>
                  );
                })()}
              </div>
            </div>
          ))}
        </div>
      </main>

      <button onClick={() => setIsAddJobModalOpen(true)} className="btn-hover md:hidden fixed bottom-6 right-6 w-14 h-14 rounded-full bg-primary text-white shadow-xl flex items-center justify-center z-50">
        <span className="material-icons-round text-2xl">add</span>
      </button>

      {selectedJob && (
        <JobAnalysisModal 
          job={selectedJob}
          resumeData={resumeData}
          onClose={() => setSelectedJob(null)}
          onMove={onMoveJob}
          onUpdateJob={handleUpdateJob}
        />
      )}

      {isAddJobModalOpen && (
        <AddJobModal 
          onClose={() => setIsAddJobModalOpen(false)}
          onAdd={handleAddJob}
        />
      )}
    </div>
  );
};

const DropSlot: React.FC<{
  stage: JobStage;
  index: number;
  isActive: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
}> = ({ isActive, onDragOver, onDragLeave, onDrop }) => (
  <div
    className={`my-1 min-h-[8px] rounded-lg transition-colors duration-150 flex-shrink-0 ${isActive ? 'bg-indigo-400/30 dark:bg-indigo-500/30 min-h-[28px] border-2 border-dashed border-indigo-400 dark:border-indigo-400' : ''}`}
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
  />
);

const JobCard: React.FC<{
  job: Job;
  isDragging?: boolean;
  onClick: () => void;
  onDelete: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
}> = ({ job, isDragging, onClick, onDelete, onDragStart, onDragEnd }) => {
  const didDragRef = useRef(false);
  return (
    <div 
      draggable
      onDragStart={(e) => { didDragRef.current = true; onDragStart?.(e); }}
      onDragEnd={() => { onDragEnd?.(); setTimeout(() => { didDragRef.current = false; }, 0); }}
      onClick={() => { if (!didDragRef.current) onClick(); }}
      className={`draggable-card bg-white dark:bg-card-dark rounded-xl p-4 shadow-sm border border-gray-200 dark:border-white/5 group relative cursor-grab active:cursor-grabbing my-2 ${job.stage === JobStage.INTERVIEW ? 'border-l-4 border-l-purple-500' : ''} ${isDragging ? 'opacity-50 shadow-lg' : ''}`}
    >
      {job.status && (
        <div className="absolute top-4 right-4">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/40 text-[10px] font-bold text-green-700 dark:text-green-400 uppercase tracking-wide">
            {job.status}
          </span>
        </div>
      )}
      <div className="flex justify-between items-start mb-3">
        <div className="pr-12">
          <h3 className="font-bold text-gray-900 dark:text-white text-base truncate max-w-[160px]">{job.title}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">{job.company}</p>
        </div>
        <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-white/5 flex items-center justify-center shrink-0">
          <img alt="Logo" className="rounded-md w-6 h-6 object-contain" src={job.logo} />
        </div>
      </div>

      {job.stage === JobStage.INTERVIEW && (
        <div className="mb-4">
          <span className="inline-flex items-center px-2 py-1 rounded bg-purple-50 dark:bg-purple-900/20 text-xs font-medium text-purple-700 dark:text-purple-300">
            <span className="material-icons-round text-xs mr-1">videocam</span>
            {job.addedAt}
          </span>
        </div>
      )}

      {job.stage === JobStage.OUTCOME && (
        <div className="w-full h-12 rounded-lg bg-gray-50 dark:bg-white/5 flex items-center px-3 mb-4 gap-3">
          <img alt="Company Logo" className="rounded-full w-8 h-8" src={job.logo} />
          <div className="flex flex-col">
            <span className="text-xs text-gray-500 dark:text-gray-400">状态</span>
            <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">{job.status || '已收 Offer'}</span>
          </div>
        </div>
      )}

      <div className="space-y-2 mb-4">
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span className="material-icons-round text-sm">location_on</span>
          {job.location}
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span className="material-icons-round text-sm">attach_money</span>
          {job.salary}
        </div>
      </div>

      <div className="pt-3 border-t border-gray-100 dark:border-white/5 flex justify-between items-center">
        {job.stage === JobStage.INTERVIEW ? (
          <button className="btn-hover text-xs font-semibold text-purple-500 hover:text-purple-600 dark:hover:text-purple-400 flex items-center">
            用 AI 准备 <span className="material-icons-round text-sm ml-1">auto_awesome</span>
          </button>
        ) : job.stage === JobStage.OUTCOME ? (
          <button className="btn-hover w-full py-1.5 rounded-lg bg-green-500 hover:bg-green-600 text-white text-sm font-medium transition-colors">
            查看详情
          </button>
        ) : (
          <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400">添加于 {job.addedAt}</span>
        )}
        
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-auto">
          <button className="btn-hover-icon p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded"><span className="material-icons-round text-sm">edit</span></button>
          <button onClick={(e) => { e.stopPropagation(); onDelete(); }} className="btn-hover-icon p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded text-red-500"><span className="material-icons-round text-sm">delete</span></button>
        </div>
      </div>
    </div>
  );
};

export default KanbanBoard;
