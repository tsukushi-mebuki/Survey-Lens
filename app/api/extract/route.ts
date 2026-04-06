import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

// APIキーの存在チェック（エラーの早期発見のため）
if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is not set in environment variables.");
}
if (!process.env.GAS_WEB_APP_URL) {
  throw new Error("GAS_WEB_APP_URL is not set in environment variables.");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { base64Image } = body;

    if (!base64Image) {
      return NextResponse.json({ success: false, error: "画像データがありません" }, { status: 400 });
    }

    // 1. Gemini API の初期化とプロンプト設定
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `
      この画像は採用アンケートです。以下のルールを厳守して抽出してください。

      1. 選択項目の判定ルール:
         - 枠内や項目の横に、明確な「チェック(v)」「丸(o)」「塗りつぶし」がある場合のみ抽出してください。
         - 単なる点、汚れ、スキャン時のノイズ、文字の一部と思われるものは「選択なし」と判定してください。
         - 確信が持てない場合は、その項目を配列に含めないでください。

      2. 抽出項目:
         - 大学・学年 (university)
         - 氏名 (name)
         - 印象に残った話 (selectedImpressions): 複数回答可
         - 参加希望日 (selectedDates): 複数回答可。印がない場合は必ず空の配列 [] を返すこと。
         - 見学・イベント希望 (selectedWishes): 複数回答可

      出力フォーマット:
      {
        "university": "...",
        "name": "...",
        "selectedImpressions": [],
        "selectedDates": [],
        "selectedWishes": []
      }
    `;

    // Geminiへ画像を送信して解析
    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: base64Image,
          mimeType: "image/jpeg"
        }
      }
    ]);
    
    const responseText = result.response.text();
    
    // JSONとしてパース（Geminiが余計な文字を返した場合に備え、エラーハンドリング）
    let extractedData;
    try {
      // 万が一マークダウンブロックが含まれていた場合の除去処理
      const cleanedText = responseText.replace(/```json\n?|```\n?/g, '').trim();
      extractedData = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error("JSON Parse Error:", responseText);
      return NextResponse.json({ success: false, error: "AIの解析結果を処理できませんでした" }, { status: 500 });
    }

    // 2. 抽出したデータをGASへ送信
    const gasResponse = await fetch(process.env.GAS_WEB_APP_URL as string, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(extractedData),
    });

    if (!gasResponse.ok) {
      throw new Error("GASへのデータ転送に失敗しました");
    }

    // 成功レスポンスをフロントエンドへ返す
    return NextResponse.json({ success: true, data: extractedData });

  } catch (error: any) {
    console.error("API Route Error:", error);
    return NextResponse.json({ success: false, error: error.message || "内部サーバーエラーが発生しました" }, { status: 500 });
  }
}