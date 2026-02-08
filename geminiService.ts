
import { GoogleGenAI, GenerateContentResponse, Chat, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const getGeminiChat = (systemInstruction: string): Chat => {
  return ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction,
    },
  });
};

export const generateInterviewQuestion = async (jobTitle: string, company: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `You are an interviewer for a ${jobTitle} position at ${company}. Ask one challenging behavioral question to start the interview session.`,
    });
    return response.text || "Could you describe a specific time when an A/B test result contradicted your team's initial hypothesis?";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Tell me about yourself and your experience relevant to this role.";
  }
};

export const getResumeOptimization = async (currentResume: string, jobDescription: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Current Resume: ${currentResume}\nJob Description: ${jobDescription}\nSuggest 3-4 bullet point optimizations to increase matching score. Highlight impact with numbers.`,
    });
    return response.text || "";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Focus on quantifiable achievements and relevant technical keywords.";
  }
};

export const extractJobDetails = async (description: string): Promise<{skills: string[], requirements: string[]}> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `From the following Job Description, extract a list of specific skills and formal requirements.
      Return the data strictly in JSON format.
      
      Job Description: ${description}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            skills: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of technical and soft skills."
            },
            requirements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Formal requirements such as education or years of experience."
            }
          },
          required: ['skills', 'requirements']
        }
      }
    });
    
    return JSON.parse(response.text || '{"skills": [], "requirements": []}');
  } catch (error) {
    console.error("Extraction Error:", error);
    return {
      skills: ['SQL', 'Python', 'A/B Testing'],
      requirements: ['Bachelor\'s degree', '3+ years experience']
    };
  }
};

export const evaluateInterviewNotes = async (jobTitle: string, company: string, notes: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Job: ${jobTitle} at ${company}\nCandidate Interview Notes: ${notes}\nProvide a professional evaluation and feedback (面试点评) on this interview performance based on the notes. Highlight strengths and areas for improvement. Use Markdown.`,
    });
    return response.text || "No evaluation could be generated.";
  } catch (error) {
    console.error("Evaluation Error:", error);
    return "Error generating AI evaluation.";
  }
};

/**
 * Extracts job text content (Title, Company, and Description) from an image or PDF file.
 */
export const extractJobFromMedia = async (base64Data: string, mimeType: string): Promise<{title: string, company: string, description: string}> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType
          }
        },
        {
          text: "Extract the Job Title, Company Name, and Full Job Description from this document. Return strictly in JSON format."
        }
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            company: { type: Type.STRING },
            description: { type: Type.STRING }
          },
          required: ['title', 'company', 'description']
        }
      }
    });

    return JSON.parse(response.text || '{"title": "", "company": "", "description": ""}');
  } catch (error) {
    console.error("Media Extraction Error:", error);
    throw error;
  }
};

/**
 * Extracts structured Resume data from an image or PDF file.
 */
export const extractResumeFromMedia = async (base64Data: string, mimeType: string): Promise<any> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType
          }
        },
        {
          text: "Extract professional resume details. Return strictly in JSON format with fields: name, email, phone, summary, experience (array of {role, company, period, details}), and education (array of {degree, school, period})."
        }
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            email: { type: Type.STRING },
            phone: { type: Type.STRING },
            summary: { type: Type.STRING },
            experience: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  role: { type: Type.STRING },
                  company: { type: Type.STRING },
                  period: { type: Type.STRING },
                  details: { type: Type.STRING }
                }
              }
            },
            education: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  degree: { type: Type.STRING },
                  school: { type: Type.STRING },
                  period: { type: Type.STRING }
                }
              }
            }
          },
          required: ['name', 'email', 'phone', 'summary', 'experience', 'education']
        }
      }
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Resume Media Extraction Error:", error);
    throw error;
  }
};
