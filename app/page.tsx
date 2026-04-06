'use client';

import { useState, ChangeEvent } from 'react';

// アンケート用の型定義に書き換え
interface SurveyData {
  university: string;
  name: string;
  selectedImpressions: string[];
  selectedDates: string[];
  selectedWishes: string[];
}

export default function SurveyLensHome() {
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<SurveyData | null>(null);
  const [error, setError] = useState<string>('');

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64String = reader.result as string;
        resolve(base64String.split(',')[1]);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const base64Image = await fileToBase64(file);

      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64Image }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'データの抽出に失敗しました');
      }

      setResult(data.data);

    } catch (err: any) {
      setError(err.message || '予期せぬエラーが発生しました');
    } finally {
      e.target.value = '';
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 border border-gray-100">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-800 tracking-tight">
            SurveyLens
          </h1>
          <p className="text-sm text-gray-500 mt-1">アンケート自動解析・登録システム</p>
        </div>

        {/* ファイルアップロードUI */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            アンケート用紙の画像をアップロード
          </label>
          <input
            type="file"
            accept="image/jpeg, image/png, image/webp"
            onChange={handleFileChange}
            disabled={loading}
            className="block w-full text-sm text-gray-500
              file:mr-4 file:py-2.5 file:px-4
              file:rounded-md file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-50 file:text-blue-700
              hover:file:bg-blue-100
              disabled:opacity-50 disabled:cursor-not-allowed
              cursor-pointer transition-colors"
          />
        </div>

        {/* ステータス表示領域 */}
        <div className="min-h-[120px]">
          {loading && (
            <div className="flex flex-col items-center justify-center h-full text-blue-600 space-y-3">
              <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-sm font-medium animate-pulse">AIが手書き文字とチェックを解析中...</p>
            </div>
          )}

          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-md text-sm border border-red-100">
              <span className="font-bold block mb-1">エラーが発生しました</span>
              {error}
            </div>
          )}

          {result && (
            <div className="bg-green-50 border border-green-200 rounded-md p-5">
              <div className="flex items-center mb-3">
                <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                </svg>
                <h3 className="text-green-800 font-bold">スプレッドシートへ登録完了</h3>
              </div>
              <ul className="text-sm text-green-700 space-y-3 bg-white p-3 rounded border border-green-100">
                <li className="flex flex-col">
                  <span className="font-semibold text-gray-600 text-xs mb-1">大学・氏名</span> 
                  <span>{result.university} / {result.name}</span>
                </li>
                <li className="flex flex-col">
                  <span className="font-semibold text-gray-600 text-xs mb-1">印象に残った話</span> 
                  <span>{result.selectedImpressions.length > 0 ? result.selectedImpressions.join(", ") : "なし"}</span>
                </li>
                <li className="flex flex-col">
                  <span className="font-semibold text-gray-600 text-xs mb-1">希望内容</span> 
                  <span>{result.selectedDates.concat(result.selectedWishes).join(", ") || "なし"}</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}