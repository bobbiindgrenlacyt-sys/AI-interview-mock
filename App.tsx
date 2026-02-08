
import React, { useState, useEffect } from 'react';
import { AppView, Job, JobStage, ResumeData } from './types';
import Landing from './components/Landing';
import KanbanBoard from './components/KanbanBoard';
import ResumeManager from './components/ResumeManager';
import { INITIAL_JOBS, DEFAULT_RESUME } from './constants';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>(AppView.LANDING);
  const [jobs, setJobs] = useState<Job[]>(INITIAL_JOBS);
  const [resumeData, setResumeData] = useState<ResumeData>(DEFAULT_RESUME);
  const [hasResume, setHasResume] = useState<boolean>(true);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const handleMoveJob = (jobId: string, newStage: JobStage) => {
    setJobs(prev => prev.map(job => 
      job.id === jobId ? { ...job, stage: newStage } : job
    ));
  };

  const handleDeleteJob = (jobId: string) => {
    setJobs(prev => prev.filter(job => job.id !== jobId));
  };

  const navigateTo = (newView: AppView) => {
    setView(newView);
  };

  return (
    <div className="relative h-screen overflow-hidden">
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-500/10 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-500/10 rounded-full blur-[120px]"></div>
      </div>

      {view === AppView.LANDING && (
        <Landing onStart={() => navigateTo(AppView.KANBAN)} onResume={() => navigateTo(AppView.RESUME_EDITOR)} />
      )}

      {view === AppView.KANBAN && (
        <KanbanBoard 
          jobs={jobs} 
          resumeData={resumeData}
          onAddJob={() => {}}
          onMoveJob={handleMoveJob}
          onDeleteJob={handleDeleteJob}
          onNavigateResume={() => setView(AppView.RESUME_EDITOR)}
          toggleDarkMode={() => setIsDarkMode(!isDarkMode)}
          isDarkMode={isDarkMode}
          setJobs={setJobs}
        />
      )}

      {view === AppView.RESUME_EDITOR && (
        <ResumeManager 
          initialData={resumeData}
          onClose={() => setView(AppView.KANBAN)} 
          onSave={(updatedData) => {
            setResumeData(updatedData);
            setHasResume(true);
            setView(AppView.KANBAN);
          }}
        />
      )}
    </div>
  );
};

export default App;
