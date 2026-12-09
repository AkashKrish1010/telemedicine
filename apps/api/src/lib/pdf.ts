import { Buffer } from 'node:buffer';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';

type Drug = { drugName: string; dosage: string; frequency: string; durationDays: number; instructions?: string };

type PrescriptionPdfInput = {
  id: string;
  issuedAt: string;
  diagnosis: string;
  drugs: Drug[];
  notes: string;
  doctorName: string;
  patientName: string;
};

/**
 * Builds an A4 e-prescription PDF using pdfmake. Returns a Node Buffer.
 */
export async function buildPrescriptionPdf(input: PrescriptionPdfInput): Promise<Buffer> {
  const PdfPrinter = (await import('pdfmake')).default;
  const fonts = {
    Helvetica: {
      normal: 'Helvetica',
      bold: 'Helvetica-Bold',
    },
  };
  const printer = new PdfPrinter(fonts as never);
  const docDefinition: unknown = {
    pageSize: 'A4' as const,
    pageMargins: 40,
    defaultStyle: { font: 'Helvetica', fontSize: 11 },
    content: [
      { text: 'MediConnect', style: 'brand' },
      { text: 'Electronic Prescription', style: 'title' },
      {
        table: {
          widths: ['*', '*'],
          body: [
            [
              { text: `Patient: ${input.patientName}` },
              { text: `Doctor: ${input.doctorName}` },
            ],
            [
              { text: `Issued: ${new Date(input.issuedAt).toLocaleString()}` },
              { text: `Reference: ${input.id.slice(0, 8).toUpperCase()}` },
            ],
          ],
        },
        layout: 'lightHorizontalLines',
      },
      { text: 'Diagnosis', style: 'section', margin: [0, 16, 0, 4] },
      { text: input.diagnosis },
      { text: 'Medications', style: 'section', margin: [0, 12, 0, 4] },
      {
        table: {
          headerRows: 1,
          widths: ['*', 70, 70, 60],
          body: [
            ['Medication', 'Dosage', 'Frequency', 'Days'],
            ...input.drugs.map((d) => [
              d.drugName + (d.instructions ? `\n${d.instructions}` : ''),
              d.dosage,
              d.frequency,
              String(d.durationDays),
            ]),
          ],
        },
      },
      ...(input.notes ? [{ text: 'Notes', style: 'section' as const, margin: [0, 12, 0, 4] as [number, number, number, number] }, { text: input.notes }] : []),
      {
        text: 'This prescription was generated electronically and is valid without a physical signature.',
        style: 'footer',
        margin: [0, 24, 0, 0],
      },
    ],
    styles: {
      brand: { fontSize: 22, bold: true, color: '#0f766e', margin: [0, 0, 0, 4] },
      title: { fontSize: 14, color: '#334155', margin: [0, 0, 0, 12] },
      section: { fontSize: 12, bold: true },
      footer: { fontSize: 9, color: '#64748b' },
    },
  };

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    const pdfDoc = printer.createPdfKitDocument(docDefinition as TDocumentDefinitions);
    pdfDoc.on('data', (chunk: Buffer) => chunks.push(chunk));
    pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
    pdfDoc.on('error', reject);
    pdfDoc.end();
  });
}
