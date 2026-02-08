
export enum AppView {
  LANDING = 'LANDING',
  KANBAN = 'KANBAN',
  RESUME_EDITOR = 'RESUME_EDITOR'
}

export enum JobStage {
  WISHLIST = 'WISHLIST',
  INTERVIEW = 'INTERVIEW',
  OUTCOME = 'OUTCOME'
}

export interface Job {
  id: string;
  title: string;
  company: string;
  logo: string;
  location: string;
  salary: string;
  stage: JobStage;
  addedAt: string;
  status?: string;
  matchScore: number;
  description: string;
  reviewNotes?: string;
  aiEvaluation?: string;
}

export interface ChatMessage {
  role: 'ai' | 'user';
  text: string;
}

export enum AnalysisTab {
  OVERVIEW = 'OVERVIEW',
  OPTIMIZE = 'OPTIMIZE',
  LEARN = 'LEARN',
  INTERVIEW = 'INTERVIEW',
  REVIEW = 'REVIEW'
}

/** 简历区块：content 为该段完整原文，不得删改 */
export interface ResumeBlock {
  sectionTitle?: string;
  content: string;
  role?: string;
  company?: string;
  period?: string;
  school?: string;
  degree?: string;
  name?: string;
  title?: string;
}

export interface ResumeData {
  name: string;
  email: string;
  phone: string;
  summary: string;
  /** 教育经历（宽泛匹配：教育经历/教育背景/学历 等） */
  education: ResumeBlock[];
  /** 工作经历（宽泛匹配：工作经历/实习经历/职业经历 等） */
  workExperience: ResumeBlock[];
  /** 项目经历 */
  projects: ResumeBlock[];
  /** 校园活动（宽泛匹配：校园活动/学生工作/社团 等） */
  campusActivities: ResumeBlock[];
  /** 技能与自我评价（技能/证书/自我评价 等整段原文） */
  skillsAndSelfEvaluation: string;
}
