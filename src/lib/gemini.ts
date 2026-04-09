import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateArtFeedback(description: string, artworkTitle: string, artworkArtist: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `미술 작품 '${artworkTitle}' (${artworkArtist})에 대한 학생의 감상평입니다: "${description}"
      이 감상평에 대해 따뜻하고 격려하는 어조로 피드백을 주세요. 
      학생이 작품의 어떤 부분을 잘 포착했는지, 그리고 다음에는 어떤 부분을 더 깊이 있게 관찰하면 좋을지 구체적으로 조언해주세요.
      한국어로 작성해주세요.`,
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Feedback Error:", error);
    return "피드백을 생성하는 중 오류가 발생했습니다.";
  }
}

export async function generateArtImage(description: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [
          {
            text: `Create a high-quality artistic image based on this detailed description: "${description}". The style should be painterly and expressive, like a museum-quality artwork.`,
          },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Gemini Image Generation Error:", error);
    return null;
  }
}
