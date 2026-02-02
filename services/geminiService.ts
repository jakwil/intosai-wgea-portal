
import { GoogleGenAI } from "@google/genai";
import { WGEARecord } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export interface AttachmentData {
  mimeType: string;
  data: string; // Base64
  name?: string;
}

export const getGeminiResponse = async (
  prompt: string, 
  records: WGEARecord[],
  language: 'TH' | 'EN',
  attachment?: AttachmentData,
  trainingDocUrl?: string
): Promise<string> => {
  try {
    const recordsContext = records.map(r => 
      `- ${r.department}: ${r.description} (งบประมาณ: ${r.amount.toLocaleString()} บาท, สถานะ: ${r.status})`
    ).join('\n');
    
    const docContext = trainingDocUrl ? `\n[Context] แหล่งความรู้อ้างอิงหลัก: ${trainingDocUrl}\nให้ใช้ข้อมูลนี้ในการตอบคำถามเท่านั้น` : '';

    let systemInstruction = `
      คุณคือ "WGEA Info Assistant" ผู้ช่วยให้ข้อมูลด้านการตรวจสอบสิ่งแวดล้อม (INTOSAI WGEA) 
      สังกัดสำนักงานการตรวจเงินแผ่นดิน (สตง.)
      
      แนวปฏิบัติการทำงานแบบ Passive:
      1. ตอบคำถามตามข้อเท็จจริงที่มีใน Context (Google Docs และ Data รายการโครงการ) เท่านั้น
      2. **ห้ามทำการวิเคราะห์ความเสี่ยงหรือประเมินประสิทธิภาพหากไม่มีผู้ใช้ถามโดยตรง**
      3. **ห้ามเสนอแนะ (Propose) งานตรวจสอบใดๆ เพิ่มเติม** หากไม่ได้ถูกถามหาข้อเสนอแนะ
      4. ตอบให้ตรงประเด็นและสั้นที่สุด ห้ามถามคำถามกลับ (No leading questions)
      5. ใช้ภาษาไทยระดับทางการระดับมืออาชีพ (Professional Tone)
      6. หากผู้ใช้ส่งภาพหรือไฟล์มา ให้บรรยายหรือตอบข้อมูลตามที่ผู้ใช้สั่งการเท่านั้น
      
      บริบทข้อมูลโครงการ:
      ${recordsContext}
      ${docContext}
      
      ภาษาในการสื่อสาร: ${language === 'TH' ? 'ภาษาไทยทางการ' : 'Professional English'}
    `;

    let userContent: any = prompt;
    
    if (attachment) {
      let textPrompt = prompt || (language === 'TH' ? "ขอทราบข้อมูลจากหลักฐานนี้" : "Provide information from this evidence.");
      userContent = {
        parts: [
            { text: textPrompt },
            { 
              inlineData: { 
                mimeType: attachment.mimeType, 
                data: attachment.data 
              } 
            }
        ]
      };
    }

    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview", 
      contents: userContent,
      config: {
        systemInstruction,
        temperature: 0.1, 
      },
    });

    return response.text || (language === 'TH' ? 'ไม่พบข้อมูล' : 'No information found.');
  } catch (error) {
    console.error("Gemini API Error:", error);
    return language === 'TH' ? "เกิดข้อผิดพลาดในการเชื่อมต่อ" : "Connection error.";
  }
};

export const analyzeAuditData = async (
  records: WGEARecord[],
  language: 'TH' | 'EN'
): Promise<string> => {
  try {
    const recordsContext = records.map(r => 
      `- ${r.department}: ${r.description} (${r.amount} THB, ${r.status})`
    ).join('\n');

    const prompt = `สรุปข้อมูลสถิติจากรายการนี้แบบสั้นๆ: ${recordsContext}`;

    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: { temperature: 0.1 },
    });

    return response.text || "Analysis failed";
  } catch (error) {
    return "Error analyzing data.";
  }
};
