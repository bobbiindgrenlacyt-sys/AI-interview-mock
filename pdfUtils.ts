/**
 * 从 PDF 文件中提取纯文本，用于简历解析（API 视觉接口不支持 PDF，需先转文本）
 */
export async function extractTextFromPdf(file: File): Promise<string> {
  const pdfjsLib = await import('pdfjs-dist');
  try {
    const workerModule = await import('pdfjs-dist/build/pdf.worker.mjs?url');
    const workerSrc = (workerModule as { default: string }).default;
    if (workerSrc && (pdfjsLib as any).GlobalWorkerOptions) {
      (pdfjsLib as any).GlobalWorkerOptions.workerSrc = workerSrc;
    }
  } catch (_) {
    // 无 worker 时使用主线程解析
  }
  const arrayBuffer = await file.arrayBuffer();
  const doc = await (pdfjsLib as any).getDocument({ data: arrayBuffer }).promise;
  const numPages = doc.numPages;
  const parts: string[] = [];
  for (let i = 1; i <= numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = (content.items as { str?: string }[])
      .map((item) => item.str || '')
      .join(' ');
    parts.push(pageText);
  }
  const fullText = parts.join('\n\n').trim();
  if (!fullText) throw new Error('PDF 中未提取到文字，可能是扫描件或图片版 PDF，请上传可选中文字的 PDF 或使用图片上传。');
  return fullText;
}
