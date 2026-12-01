import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export function renderPdfElement(el: HTMLElement, filename: string): Promise<void> {
  return html2canvas(el, { scale: 2, backgroundColor: '#ffffff' }).then((canvas) => {
    const img = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const imgH = (canvas.height * pageW) / canvas.width;
    pdf.addImage(img, 'PNG', 0, 0, pageW, Math.min(imgH, pageH));
    pdf.save(filename);
  });
}

export async function buildPdfBlob(el: HTMLElement): Promise<Blob> {
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
  const img = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgH = (canvas.height * pageW) / canvas.width;
  pdf.addImage(img, 'PNG', 0, 0, pageW, Math.min(imgH, pageH));
  return pdf.output('blob');
}

export async function sharePdf(
  blob: Blob,
  filename: string,
  title: string,
  text: string,
): Promise<'shared' | 'downloaded'> {
  const navAny = navigator as Navigator & { canShare?: (d: unknown) => boolean; share?: (d: unknown) => Promise<void> };
  const file = new File([blob], filename, { type: 'application/pdf' });
  if (navAny.canShare && navAny.canShare({ files: [file] })) {
    await navAny.share({ files: [file], title, text });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return 'downloaded';
}

export function waMeLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const withCc = digits.length === 10 ? '91' + digits : digits;
  return `https://wa.me/${withCc}?text=${encodeURIComponent(message)}`;
}
