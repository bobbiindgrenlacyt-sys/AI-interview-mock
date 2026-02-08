/**
 * OpenAI-compatible AI service for SmartJob.
 * Uses VITE_OPENAI_API_KEY and VITE_OPENAI_BASE_URL from .env.local
 */
import {
  PARSE_RESUME_PROMPT,
  EXTRACT_JD_SKILLS_PROMPT,
  EXTRACT_JD_REQUIREMENTS_PROMPT,
  FIT_ANALYSIS_PROMPT,
  RESUME_TAILORING_PROMPT,
  LEARNING_PATH_PROMPT,
  INTERVIEW_RESUME_DEEP_DIVE,
  INTERVIEW_BUSINESS,
  INTERVIEW_STRESS,
} from './prompts';
import type { ResumeData } from './types';

const API_KEY = import.meta.env.VITE_OPENAI_API_KEY as string;
const BASE_URL = (import.meta.env.VITE_OPENAI_BASE_URL as string)?.replace(/\/$/, '') || 'https://api.openai.com/v1';
const MODEL = (import.meta.env.VITE_OPENAI_MODEL as string) || 'gpt-4-turbo';

type MessageRole = 'system' | 'user' | 'assistant';
type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

async function chatCompletion(
  content: string | ContentPart[],
  options?: { system?: string; temperature?: number; top_p?: number }
): Promise<string> {
  const messages: { role: MessageRole; content: string | ContentPart[] }[] = [];
  if (options?.system) {
    messages.push({ role: 'system', content: options.system });
  }
  messages.push({ role: 'user', content });

  const body: Record<string, unknown> = {
    model: MODEL,
    messages,
    max_tokens: 4096,
  };
  if (options?.temperature != null) body.temperature = options.temperature;
  if (options?.top_p != null) body.top_p = options.top_p;

  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`AI API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const rawContent = data?.choices?.[0]?.message?.content;
  // 标准 OpenAI：content 为字符串；部分中继返回数组 [{ type: "text", text: "..." }]
  let text: string;
  if (typeof rawContent === 'string') {
    text = rawContent;
  } else if (Array.isArray(rawContent)) {
    const part = rawContent.find((p: any) => p?.type === 'text');
    text = part?.text != null ? String(part.text) : '';
  } else {
    text = '';
  }
  if (!text || typeof text !== 'string') {
    console.error('AI response content shape:', typeof rawContent, rawContent);
    throw new Error('Invalid AI response: unexpected content format');
  }
  return text;
}

function stripJsonBlock(raw: string): string {
  return raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
}

/** 修复 AI 返回的 JSON：字符串内的字面换行 → \\n；字符串内未转义的 " → \\" */
function repairJsonStrings(str: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  let i = 0;
  const nextNonSpace = (start: number): string => {
    let j = start;
    while (j < str.length && /[\s]/.test(str[j])) j++;
    return str[j] ?? '';
  };
  while (i < str.length) {
    const c = str[i];
    if (escaped) {
      out += c;
      escaped = false;
      i++;
      continue;
    }
    if (c === '\\' && inString) {
      escaped = true;
      out += c;
      i++;
      continue;
    }
    if (c === '"') {
      if (inString) {
        const next = nextNonSpace(i + 1);
        if (next === ',' || next === '}' || next === ']' || next === '"' || next === ':') {
          inString = false;
          out += c;
          i++;
          continue;
        }
        out += '\\"';
        i++;
        continue;
      }
      inString = true;
      out += c;
      i++;
      continue;
    }
    if (inString && (c === '\n' || c === '\r')) {
      out += '\\n';
      i++;
      if (c === '\r' && str[i] === '\n') i++;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

/** 把 AI 常误用的智能引号、中文引号等统一成标准 JSON 双引号 */
function normalizeJsonQuotes(str: string): string {
  return str
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036\u02BA\u02EE\uFF02]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2039\u203A]/g, "'");
}

/** 去掉会破坏 JSON 的控制字符（保留 \\n \\r \\t） */
function removeJsonBreakingControlChars(str: string): string {
  return str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

/** 从回复中提取 JSON 并解析：先做全部修复再 parse，一次到位 */
function parseJSONFromResponse<T = unknown>(raw: string): T {
  let jsonString = stripJsonBlock(raw);
  jsonString = removeJsonBreakingControlChars(jsonString);
  jsonString = normalizeJsonQuotes(jsonString);
  const firstBrace = jsonString.indexOf('{');
  const lastBrace = jsonString.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    jsonString = jsonString.slice(firstBrace, lastBrace + 1);
  }
  jsonString = repairJsonStrings(jsonString);
  jsonString = jsonString.replace(/,(\s*[}\]])/g, '$1');
  jsonString = jsonString.replace(/"(\s+)"(?=[a-zA-Z_])/g, '", "');
  try {
    return JSON.parse(jsonString) as T;
  } catch (e) {
    console.error('JSON parse failed. Raw (first 500 chars):', jsonString.slice(0, 500));
    throw e;
  }
}

async function getJSONResponse<T = unknown>(prompt: string, imagePart?: ContentPart): Promise<T | null> {
  try {
    const content: ContentPart[] = imagePart
      ? [{ type: 'text', text: prompt }, imagePart]
      : [{ type: 'text', text: prompt }];
    const text = await chatCompletion(content);
    return parseJSONFromResponse<T>(text);
  } catch (error) {
    console.error('AI getJSONResponse error:', error);
    return null;
  }
}

const OUTPUT_IN_CHINESE = '\n\n重要：请用中文输出。所有字符串字段（如 summary、matchingHighlights、missingCriticalSkills、riskFactors、original、optimized、reason、suggestions 等）的内容必须为中文。技术名词（如 React、Python）可保留英文。';

async function getJSONResponseTextOnly<T = unknown>(fullPrompt: string): Promise<T | null> {
  try {
    const text = await chatCompletion(fullPrompt);
    return parseJSONFromResponse<T>(text);
  } catch (error) {
    console.error('AI getJSONResponseTextOnly error:', error);
    return null;
  }
}

function fileToImageUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// --- Resume parse result → ResumeData mapping
interface ParsedResume {
  personalInfo?: { name?: string; email?: string; phone?: string; location?: string; personalInfoOther?: string };
  education?: Array<{ sectionTitle?: string; fullText?: string; school?: string; degree?: string; period?: string }>;
  workExperience?: Array<{ sectionTitle?: string; fullText?: string; role?: string; company?: string; period?: string }>;
  projects?: Array<{ sectionTitle?: string; fullText?: string; name?: string; role?: string; period?: string }>;
  campusActivities?: Array<{ sectionTitle?: string; fullText?: string; title?: string; role?: string; period?: string }>;
  skillsAndSelfEvaluation?: string;
}

function mapBlock(b: { sectionTitle?: string; fullText?: string; [k: string]: any }): import('./types').ResumeBlock {
  return {
    sectionTitle: b.sectionTitle,
    content: b.fullText ?? '',
    role: b.role,
    company: b.company,
    period: b.period,
    school: b.school,
    degree: b.degree,
    name: b.name,
    title: b.title,
  };
}

function mappedParsedResumeToResumeData(parsed: ParsedResume): ResumeData {
  const pi = parsed.personalInfo || {};
  const summary = (pi.personalInfoOther || '').trim() || '';

  return {
    name: pi.name || '',
    email: pi.email || '',
    phone: pi.phone || '',
    summary: summary || ' ',
    education: (parsed.education || []).map((e) => mapBlock({ ...e, fullText: e.fullText ?? '' })),
    workExperience: (parsed.workExperience || []).map((e) => mapBlock({ ...e, fullText: e.fullText ?? '' })),
    projects: (parsed.projects || []).map((e) => mapBlock({ ...e, fullText: e.fullText ?? '' })),
    campusActivities: (parsed.campusActivities || []).map((e) => mapBlock({ ...e, fullText: e.fullText ?? '' })),
    skillsAndSelfEvaluation: parsed.skillsAndSelfEvaluation ?? '',
  };
}

// --- Public API

export const AiService = {
  /** 1. 简历解析 (图片、PDF 或文本) — PDF 会先提取文本再解析，因多数 API 视觉接口不支持 PDF */
  async parseResume(input: File | string): Promise<ResumeData | null> {
    if (!API_KEY || API_KEY === '') {
      throw new Error('未配置 AI 密钥。请在项目根目录 .env.local 中设置 VITE_OPENAI_API_KEY，修改后需重启 npm run dev。');
    }
    if (!BASE_URL || BASE_URL === 'https://api.openai.com/v1') {
      // 使用中继时必须配置 BASE_URL，否则会打到 OpenAI 官方
      console.warn('建议在 .env.local 中设置 VITE_OPENAI_BASE_URL（与 PyCharm 里 base_url 一致）');
    }
    let parsed: ParsedResume | null = null;
    if (input instanceof File) {
      const isPdf = input.type === 'application/pdf' || input.name.toLowerCase().endsWith('.pdf');
      if (isPdf) {
        try {
          const { extractTextFromPdf } = await import('./pdfUtils');
          const text = await extractTextFromPdf(input);
          parsed = await getJSONResponseTextOnly<ParsedResume>(
            `${PARSE_RESUME_PROMPT}\n\nRESUME TEXT:\n${text}`
          );
        } catch (e) {
          console.error('PDF 文本提取失败:', e);
          throw e;
        }
      } else {
        const url = await fileToImageUrl(input);
        const imagePart: ContentPart = { type: 'image_url', image_url: { url } };
        parsed = await getJSONResponse<ParsedResume>(PARSE_RESUME_PROMPT, imagePart);
      }
    } else {
      parsed = await getJSONResponseTextOnly<ParsedResume>(
        `${PARSE_RESUME_PROMPT}\n\nRESUME TEXT:\n${input}`
      );
    }
    if (!parsed) return null;
    return mappedParsedResumeToResumeData(parsed);
  },

  /** 2. JD 解析：同时提取技能 + 硬性要求 */
  async analyzeJobDescription(jdText: string): Promise<{
    skills: { languages: string[]; frameworks: string[]; tools: string[]; concepts: string[] };
    requirements: { education: string | null; experience: string | null; location: string | null; languages: string | null; visa: string | null };
  }> {
    const [skills, requirements] = await Promise.all([
      getJSONResponseTextOnly<{ languages?: string[]; frameworks?: string[]; tools?: string[]; concepts?: string[] }>(
        `${EXTRACT_JD_SKILLS_PROMPT}\n\nJD TEXT:\n${jdText}${OUTPUT_IN_CHINESE}`
      ),
      getJSONResponseTextOnly<{ education?: string | null; experience?: string | null; location?: string | null; languages?: string | null; visa?: string | null }>(
        `${EXTRACT_JD_REQUIREMENTS_PROMPT}\n\nJD TEXT:\n${jdText}${OUTPUT_IN_CHINESE}`
      )
    ]);
    return {
      skills: {
        languages: skills?.languages ?? [],
        frameworks: skills?.frameworks ?? [],
        tools: skills?.tools ?? [],
        concepts: skills?.concepts ?? [],
      },
      requirements: {
        education: requirements?.education ?? null,
        experience: requirements?.experience ?? null,
        location: requirements?.location ?? null,
        languages: requirements?.languages ?? null,
        visa: requirements?.visa ?? null,
      },
    };
  },

  /** 3. 匹配度分析 */
  async analyzeFit(resumeText: string, jdText: string): Promise<{
    matchScore: number;
    summary: string;
    matchingHighlights: string[];
    missingCriticalSkills: string[];
    riskFactors: string[];
  } | null> {
    return getJSONResponseTextOnly(
      `${FIT_ANALYSIS_PROMPT}\n\nRESUME:\n${resumeText}\n\nTARGET JD:\n${jdText}${OUTPUT_IN_CHINESE}`
    );
  },

  /** 4. 简历润色建议 */
  async tailorResume(resumeText: string, jdText: string): Promise<{
    suggestions: Array<{ original: string; optimized: string; reason: string; type: string }>;
  } | null> {
    return getJSONResponseTextOnly(
      `${RESUME_TAILORING_PROMPT}\n\nRESUME:\n${resumeText}\n\nTARGET JD:\n${jdText}${OUTPUT_IN_CHINESE}`
    );
  },

  /** 5. 学习资源推荐 */
  async recommendLearning(missingSkills: string[]): Promise<{
    resources: Array<{
      skill: string;
      bilibiliSearch: string;
      youtubeSearch: string;
      recommendedChannels: string[];
      estimatedHours: string;
    }>;
  } | null> {
    return getJSONResponseTextOnly(
      `${LEARNING_PATH_PROMPT}\n\nMISSING SKILLS:\n${missingSkills.join(', ')}${OUTPUT_IN_CHINESE}`
    );
  },
};

// --- 扩展：JD 图片/PDF 提取、从文本提取职位/公司、面试问题等

const EXTRACT_JD_FROM_IMAGE_PROMPT = `Extract Job Title, Company Name, and Full Job Description from this document. Return ONLY valid JSON with keys: "title", "company", "description".`;

const EXTRACT_JD_TITLE_COMPANY_PROMPT = `从下面这段岗位描述中识别出「职位名称」和「公司名称」。只输出一个 JSON 对象，不要其他文字。格式：{"title": "职位名称", "company": "公司名称"}`;

/** 从纯文本 JD 中提取职位名、公司名（description 即原文） */
export async function extractJobFromText(jdText: string): Promise<{ title: string; company: string; description: string }> {
  const trimmed = jdText?.trim() || '';
  if (!trimmed) return { title: '', company: '', description: '' };
  const parsed = await getJSONResponseTextOnly<{ title?: string; company?: string }>(
    `${EXTRACT_JD_TITLE_COMPANY_PROMPT}\n\n岗位描述：\n${trimmed}`
  );
  return {
    title: parsed?.title?.trim() ?? '',
    company: parsed?.company?.trim() ?? '',
    description: trimmed,
  };
}

export async function extractJobFromMedia(base64Data: string, mimeType: string): Promise<{ title: string; company: string; description: string }> {
  const url = `data:${mimeType};base64,${base64Data}`;
  const imagePart: ContentPart = { type: 'image_url', image_url: { url } };
  const parsed = await getJSONResponse<{ title?: string; company?: string; description?: string }>(
    EXTRACT_JD_FROM_IMAGE_PROMPT,
    imagePart
  );
  return {
    title: parsed?.title ?? '',
    company: parsed?.company ?? '',
    description: parsed?.description ?? '',
  };
}

const INTERVIEW_MODE_PROMPTS: Record<string, string> = {
  resume_deep_dive: INTERVIEW_RESUME_DEEP_DIVE,
  business: INTERVIEW_BUSINESS,
  stress: INTERVIEW_STRESS,
};

/**
 * 获取面试系统提示词。简历深挖、压力面需传入候选人简历原文，以便基于真实内容追问。
 * @param mode 面试模式
 * @param resumeText 候选人简历全文（resume_deep_dive、stress 时使用）
 */
export function getInterviewSystemPrompt(mode: string, resumeText?: string): string {
  const base = INTERVIEW_MODE_PROMPTS[mode] ?? INTERVIEW_RESUME_DEEP_DIVE;
  if ((mode === 'resume_deep_dive' || mode === 'stress') && resumeText?.trim()) {
    return base + '\n\n【候选人简历原文】\n' + resumeText.trim();
  }
  return base;
}

export async function generateInterviewQuestion(jobTitle: string, company: string, systemPrompt: string): Promise<string> {
  const randomSeed = Date.now().toString() + Math.random().toString(36).substring(7);
  const system = `${systemPrompt}\n\n当前岗位：${jobTitle}，公司：${company}。请根据以上要求，用中文提出本场面试的第一个问题，只输出问题本身，不要其他铺垫。

[System Note: Random_Seed: ${randomSeed}. Use this seed to generate a unique starting question different from previous sessions—avoid repeating the same question in a different wording.]`;
  try {
    const text = await chatCompletion('请开始本场面试，直接提出第一个问题。', {
      system,
      temperature: 0.85,
      top_p: 0.95,
    });
    return text?.trim() || "请先简单介绍一下你自己，以及和这个岗位相关的经历。";
  } catch (e) {
    console.error(e);
    return "请先简单介绍一下你自己，以及和这个岗位相关的经历。";
  }
}

/** 从 chat/completions 响应中取出回复正文（兼容 content 为字符串或数组） */
function extractContentFromCompletionResponse(data: any): string {
  const rawContent = data?.choices?.[0]?.message?.content;
  if (typeof rawContent === 'string') return rawContent.trim();
  if (Array.isArray(rawContent)) {
    const part = rawContent.find((p: any) => p?.type === 'text');
    return part?.text != null ? String(part.text).trim() : '';
  }
  return '';
}

export async function sendInterviewMessage(
  jobTitle: string,
  company: string,
  history: { role: 'user' | 'assistant'; text: string }[],
  userMessage: string,
  systemPrompt: string
): Promise<string> {
  if (!API_KEY?.trim()) throw new Error('未配置 AI 密钥。请在项目根目录 .env.local 中设置 VITE_OPENAI_API_KEY、VITE_OPENAI_BASE_URL，保存后重启 npm run dev。');
  const system = `${systemPrompt}\n\n当前岗位：${jobTitle}，公司：${company}。请根据以上要求，用中文对候选人的回答做反馈并提下一个问题。回复保持简洁。`;
  try {
    const messages: { role: MessageRole; content: string }[] = [
      { role: 'system', content: system },
      ...history.map(m => ({ role: m.role as MessageRole, content: m.text })),
      { role: 'user', content: userMessage },
    ];
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({ model: MODEL, messages, max_tokens: 512 }),
    });
    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 401) throw new Error('AI 认证失败：请检查 .env.local 中 VITE_OPENAI_API_KEY、VITE_OPENAI_BASE_URL 是否与「简历解析」一致。');
      throw new Error(errText || `请求失败 ${res.status}`);
    }
    const data = await res.json();
    const text = extractContentFromCompletionResponse(data);
    return text || '请继续。';
  } catch (firstErr: any) {
    if (history.length > 0) {
      try {
        return await chatCompletion(userMessage, { system });
      } catch (_) {
        throw firstErr;
      }
    }
    throw firstErr;
  }
}

export async function evaluateInterviewNotes(jobTitle: string, company: string, notes: string): Promise<string> {
  try {
    return await chatCompletion(
      `岗位：${jobTitle}，公司：${company}\n候选人面试复盘内容：\n${notes}\n\n请用中文对本次面试表现做专业点评，指出亮点与可改进之处。分点或分段表述，可使用 Markdown。`
    );
  } catch (e) {
    console.error(e);
    return 'AI 点评生成失败，请稍后重试。';
  }
}

/** 根据模拟面试对话记录，生成表现优缺点与改进建议 */
export async function summarizeInterviewPerformance(
  jobTitle: string,
  company: string,
  messages: { role: 'user' | 'ai'; text: string }[]
): Promise<string> {
  const transcript = messages
    .map(m => (m.role === 'ai' ? `面试官：${m.text}` : `候选人：${m.text}`))
    .join('\n\n');
  return chatCompletion(
    `岗位：${jobTitle}，公司：${company}\n\n以下是一场模拟面试的对话记录：\n\n${transcript}\n\n请用中文对候选人在本场模拟面试中的表现做简要总结，包含：\n1. 优点（做得好的地方）\n2. 不足（可改进之处）\n3. 改进建议（具体、可操作）\n\n分点或分段表述，可使用 Markdown。`
  );
}
