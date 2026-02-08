
import { Job, JobStage, ResumeData } from './types';

export const INITIAL_JOBS: Job[] = [
  {
    id: '1',
    title: 'Data Analyst Intern',
    company: 'JD.com',
    logo: 'https://lh3.googleusercontent.com/aida-public/AB6AXuC-SYo-YZbYREKoZAgoRGdBxICu4cBpxRZSXQgURCaVrSMrJcME0FjxyokEPZPRuggLii9n5-Z9UR0kuDQiikZHaXsE-RWeYz0aN4Fp1Xxin3zfuUIR0txj3i50oDoG1_AiQ5ODpvU_-ZTQ6aqF9iW6bQgonU6GaAR-3oVfvl7E-aRMVI0J1TDShVhrdeFd2EI7o9nHCksMCGNOduUCWjsIH_KbH-loEYpRH-uiKIGSqrB4WFTn3iIAaB8HAy1bwLBuIZnrV1sBXz4',
    location: 'Beijing',
    salary: '200/Day',
    stage: JobStage.WISHLIST,
    addedAt: '2 天前',
    matchScore: 85,
    description: 'We are looking for an experienced Data Analyst to join our Product Growth team.'
  },
  {
    id: '2',
    title: 'Product Manager',
    company: 'ByteDance',
    logo: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCmf0njiDtNeuvY6sKLsugpTMqsaLoEPlj_B6dg1g05X32VHiFEhpERT6k9Nh7SuL9xMfe_SBPG1p4QTbly4R9WcGjr2jobGyavHpFZS04HoYH-WplRo_dw7M51GNO73uyiJNQ67Rr_QDd-kHobEFhIZQB2gT8WzROVdl8Hs8oz9QWslV57lxDM0utXlduwGklsz1QNvgH34K-BE6AWx24wdpuwpGN7ER8oUfEiKrkrhmVfu85a8Q1uRBg0wo04sayUDSdZA4FRTTU',
    location: 'Shanghai',
    salary: '300/Day',
    stage: JobStage.WISHLIST,
    addedAt: '5 天前',
    matchScore: 78,
    description: 'Lead product strategy for ByteDance internal tools.'
  },
  {
    id: '3',
    title: 'Frontend Engineer',
    company: 'Tencent',
    logo: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCOfQvE9hHumpkpr7qVzm4CYK0fGUsJ5E6TR-op1pzEQwIb6zyLCkD1TpyayIlC0utnJ--1Pn8ncjcdGrxfkhxH4hnZBVDUAtAKF56KF8KypPrcJQRDm7X0XFRt_fXnAql6XSygpTE0_GCQHUimQkgPSQJoPBpUhgrykw67Xb1oNRkANeeRUghjdsfH_vdLekG90EHMHHHRa33MBWKGiw4nnvcPgvls9QEKoKgx8af8CZNA7ZQrEzNa8rOwHS2cPq1aICYrsRbgAXA',
    location: 'Shenzhen',
    salary: '400/Day',
    stage: JobStage.INTERVIEW,
    addedAt: '明日 10:00',
    matchScore: 92,
    description: 'Build responsive and fast user interfaces for Tencent Cloud.'
  },
  {
    id: '4',
    title: 'Backend Dev',
    company: 'Baidu',
    logo: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBwB24uLEeq7jmH60TdRzBOm23h2zLMrPdapOp2dpcKsPVfuKXbZ97Hszc2aXWfN9TdDxsG7ilGzVUrOj73cvZe1HsllR8HFHHOD3HXqrYt-a2HaA67DkOYQL9eNBP2hlLGYOQFd_fIGIiQR0145LPXtgePeaDUdeh1nED8OVUOYp-ueKCDp80xh43wrEFYWNmrkbyUX6fmn-qhebHd7bcA6ZWoRIXqaqBYyoJAG2jvCXf-5hhHNuWKkmdwrGvskWCHjZv9I1V-gto',
    location: 'Beijing',
    salary: '350/Day',
    stage: JobStage.OUTCOME,
    addedAt: '1 周前',
    status: '已收 Offer',
    matchScore: 88,
    description: 'Highly scalable Python/Go backend services.'
  }
];

export const DEFAULT_RESUME: ResumeData = {
  name: 'ALEXANDER DUPONT',
  email: 'alexander.dupont@email.com',
  phone: '+1 (555) 000-1234',
  summary: 'Highly analytical and detail-oriented Senior Product Designer with over 8 years of experience in crafting high-fidelity user interfaces.',
  education: [
    { degree: 'B.S. in Interaction Design', school: 'Stanford University', period: '2012 — 2016', content: 'B.S. in Interaction Design, Stanford University, 2012 — 2016' }
  ],
  workExperience: [
    {
      role: 'Lead UI/UX Designer',
      company: 'TechFlow Solutions Inc.',
      period: 'Jan 2021 — Present',
      content: 'Lead UI/UX Designer, TechFlow Solutions Inc., Jan 2021 — Present\n• Directed complete redesign of SaaS platform, increasing retention by 35%.\n• Maintained design system used by 50+ engineers.'
    }
  ],
  projects: [],
  campusActivities: [],
  skillsAndSelfEvaluation: '',
};
