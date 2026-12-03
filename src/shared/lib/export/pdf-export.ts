import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrency } from '@/shared/lib/formatters/currency';

export interface PeriodSummaryData {
  ruc: string;
  businessName: string;

  registryType: 'RVIE' | 'RVCE';
  period: string; // YYYY/MM
  isDeclared: boolean;
  recordCount: number;
  transactionDate?: string;

  totals: {
    taxableBase?: number;
    vatTotal?: number;
    totalAmount: number;

    taxableBasePurchases?: number;
    vatPurchases?: number;
    nonTaxableAmount?: number;

    vatBreakdown?: Array<{
      rate: number;
      amount: number;
    }>;
  };
}

export function generateSunatPeriodReport(data: PeriodSummaryData, logoImageData?: string): Blob {
  const doc = new jsPDF();

  const reportTitle =
    data.registryType === 'RVIE'
      ? 'Reporte de Registro de Ventas e Ingresos'
      : 'Reporte de Registro de Compras Electrónico';

  doc.setProperties({
    title: `${reportTitle} - ${data.period}`,
    subject: `${data.businessName} - Período ${data.period}`,
    author: 'Tax Books Manager',
    creator: 'Tax Books Manager'
  });

  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const leftMargin = 15;
  const labelWidth = 60;
  let currentY = 15;
  const lineHeight = 6;

  if (logoImageData) {
    const logoSize = 12;
    doc.addImage(logoImageData, 'PNG', leftMargin, currentY - 3, logoSize, logoSize);
  } else {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 51, 153);
    doc.text('TAX BOOKS', leftMargin, currentY);
    doc.text('MANAGER', leftMargin, currentY + 4);
  }

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.text(reportTitle, pageWidth / 2, currentY + 2, { align: 'center' });
  currentY += 20;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Transacción', leftMargin, currentY);
  currentY += lineHeight + 2;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Nombre:', leftMargin, currentY);
  doc.setFont('helvetica', 'normal');
  const transactionName =
    data.registryType === 'RVIE' ? 'Generación del RVIE' : 'Generación del Registro de Compras Electrónico(RCE)';
  doc.text(transactionName, leftMargin + labelWidth, currentY);
  currentY += lineHeight;

  if (data.transactionDate) {
    doc.setFont('helvetica', 'bold');
    doc.text('Fecha y hora:', leftMargin, currentY);
    doc.setFont('helvetica', 'normal');
    doc.text(data.transactionDate, leftMargin + labelWidth, currentY);
    currentY += lineHeight;
  }

  currentY += 5;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Datos del Contribuyente', leftMargin, currentY);
  currentY += lineHeight + 2;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Número de RUC:', leftMargin, currentY);
  doc.setFont('helvetica', 'normal');
  doc.text(data.ruc, leftMargin + labelWidth, currentY);
  currentY += lineHeight;

  doc.setFont('helvetica', 'bold');
  doc.text('Nombre o Razón Social:', leftMargin, currentY);
  doc.setFont('helvetica', 'normal');
  doc.text(data.businessName, leftMargin + labelWidth, currentY);
  currentY += lineHeight + 5;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Datos del Registro', leftMargin, currentY);
  currentY += lineHeight + 2;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Registro:', leftMargin, currentY);
  doc.setFont('helvetica', 'normal');
  const registryLabel = data.registryType === 'RVIE' ? 'RVIE' : 'Registro de Compras Electrónico';
  doc.text(registryLabel, leftMargin + labelWidth, currentY);
  currentY += lineHeight;

  doc.setFont('helvetica', 'bold');
  doc.text('Periodo:', leftMargin, currentY);
  doc.setFont('helvetica', 'normal');
  doc.text(data.period, leftMargin + labelWidth, currentY);
  currentY += lineHeight;

  doc.setFont('helvetica', 'bold');
  doc.text('Estado:', leftMargin, currentY);
  doc.setFont('helvetica', 'normal');

  const textX = leftMargin + labelWidth;
  const statusText = data.isDeclared ? 'Declarado' : 'No Declarado';

  doc.setTextColor(0, 0, 0);
  doc.text(statusText, textX, currentY);

  const textWidth = doc.getTextWidth(statusText);
  const circleX = textX + textWidth + 2;
  const circleY = currentY - 1;
  const circleRadius = 1.5;

  if (data.isDeclared) {
    doc.setFillColor(34, 197, 94);
    doc.circle(circleX, circleY, circleRadius, 'F');
  } else {
    doc.setFillColor(239, 68, 68);
    doc.circle(circleX, circleY, circleRadius, 'F');
  }
  currentY += lineHeight;

  doc.setFont('helvetica', 'bold');
  doc.text('Cantidad de registros:', leftMargin, currentY);
  doc.setFont('helvetica', 'normal');
  doc.text(data.recordCount.toString(), leftMargin + labelWidth, currentY);
  currentY += lineHeight + 7;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Datos Totales', leftMargin, currentY);
  currentY += 6;

  let tableRows: string[][] = [];

  if (data.registryType === 'RVIE') {
    tableRows = [
      ['Monto Total de la base imponible de la operación gravada.', formatCurrency(data.totals.taxableBase || 0)]
    ];

    if (data.totals.vatBreakdown && data.totals.vatBreakdown.length > 0) {
      tableRows.push(['IGV y/o IPM:', '']);

      let totalVatSum = 0;
      data.totals.vatBreakdown.forEach((breakdown) => {
        const rateLabel = breakdown.rate > 0 ? `${breakdown.rate}%` : '0%';
        tableRows.push([`   • IGV/IPM (${rateLabel})`, formatCurrency(breakdown.amount)]);
        totalVatSum += breakdown.amount;
      });

      tableRows.push(['Monto Total del IGV y/o IPM.', formatCurrency(totalVatSum)]);
    } else {
      tableRows.push(['Monto Total del IGV y/o IPM.', formatCurrency(data.totals.vatTotal || 0)]);
    }

    tableRows.push(['Monto Total del Comprobante de Pago.', formatCurrency(data.totals.totalAmount)]);
  } else {
    tableRows = [
      [
        'Monto Total de la Base imponible de las adquisiciones gravadas que dan derecho a ' +
          'crédito fiscal y/o saldo a favor por exportación, destinadas exclusivamente a ' +
          'operaciones gravadas y/o de exportación.',
        formatCurrency(data.totals.taxableBasePurchases || 0)
      ]
    ];

    if (data.totals.vatBreakdown && data.totals.vatBreakdown.length > 0) {
      tableRows.push(['IGV y/o IPM destinado a operac. Gravadas y/o Exp.:', '']);

      let totalVatSum = 0;
      data.totals.vatBreakdown.forEach((breakdown) => {
        const rateLabel = breakdown.rate > 0 ? `${breakdown.rate}%` : '0%';
        tableRows.push([`   • IGV/IPM (${rateLabel})`, formatCurrency(breakdown.amount)]);
        totalVatSum += breakdown.amount;
      });

      tableRows.push([
        'Monto Total del IGV y/o IPM destinado a operac. Gravadas y/o Exp.',
        formatCurrency(totalVatSum)
      ]);
    } else {
      tableRows.push([
        'Monto Total del IGV y/o IPM destinado a operac. Gravadas y/o Exp.',
        formatCurrency(data.totals.vatPurchases || 0)
      ]);
    }

    tableRows.push(
      ['Monto Total de adquisiciones no gravadas.', formatCurrency(data.totals.nonTaxableAmount || 0)],
      [
        'Importe Total de las adquisiciones registradas según comprobante de pago.',
        formatCurrency(data.totals.totalAmount)
      ]
    );
  }

  autoTable(doc, {
    startY: currentY,
    head: [['Descripción', 'Totales S/']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [220, 220, 220],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'center'
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [0, 0, 0]
    },
    columnStyles: {
      0: {
        cellWidth: 130,
        halign: 'left'
      },
      1: {
        cellWidth: 50,
        halign: 'right'
      }
    },
    didParseCell: function (data) {
      const rowCells = data.row.cells;

      const descriptionText = rowCells[0]?.text[0] || '';

      if (
        descriptionText &&
        (descriptionText.includes('base imponible de la operación gravada') ||
          descriptionText.includes('Base imponible de las adquisiciones gravadas'))
      ) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [240, 240, 240];
      }

      // Only "Monto Total del IGV", not the "IGV y/o IPM:" header
      if (descriptionText && descriptionText.includes('Monto Total del IGV')) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [240, 240, 240];
      }

      if (descriptionText && descriptionText.includes('adquisiciones no gravadas')) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [240, 240, 240];
      }

      if (
        descriptionText &&
        (descriptionText.includes('Monto Total del Comprobante') ||
          descriptionText.includes('Importe Total de las adquisiciones'))
      ) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [240, 240, 240];
        data.cell.styles.fontSize = 10;
      }
    },
    margin: { left: leftMargin, right: leftMargin },
    tableLineColor: [0, 0, 0],
    tableLineWidth: 0.1
  });

  const footerY = pageHeight - 20;

  doc.setFontSize(7);
  doc.setTextColor(255, 0, 0);
  doc.setFont('helvetica', 'bold');

  const disclaimerLines = [
    'AVISO LEGAL: Este reporte ha sido generado con el programa "Registro de Libros Electrónicos".',
    'Este documento NO constituye una declaración oficial ante SUNAT ni tiene valor legal.',
    'Para presentar sus declaraciones oficiales, debe utilizar el Sistema de Libros Electrónicos de SUNAT.'
  ];

  let disclaimerY = footerY;
  disclaimerLines.forEach((line) => {
    doc.text(line, pageWidth / 2, disclaimerY, { align: 'center' });
    disclaimerY += 3.5;
  });

  doc.setTextColor(100, 100, 100);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);

  const footerDate = data.transactionDate || new Date().toLocaleString('es-PE');
  doc.text(`Generado: ${footerDate}`, pageWidth / 2, disclaimerY + 2, { align: 'center' });

  return doc.output('blob');
}

export async function downloadSunatPeriodReport(data: PeriodSummaryData, fileName?: string): Promise<string | null> {
  const timestamp = new Date();
  const year = timestamp.getFullYear();
  const month = String(timestamp.getMonth() + 1).padStart(2, '0');
  const day = String(timestamp.getDate()).padStart(2, '0');
  const hours = String(timestamp.getHours()).padStart(2, '0');
  const minutes = String(timestamp.getMinutes()).padStart(2, '0');
  const seconds = String(timestamp.getSeconds()).padStart(2, '0');
  const timestampStr = `${year}${month}${day}_${hours}${minutes}${seconds}`;

  const periodYYYYMM = data.period.replace('/', '');

  const defaultFileName = `reporte_${data.registryType}_${data.ruc}_${periodYYYYMM}_${timestampStr}`;
  const finalFileName = fileName || defaultFileName;

  const { save } = await import('@tauri-apps/plugin-dialog');
  const { writeFile } = await import('@tauri-apps/plugin-fs');

  const filePath = await save({
    defaultPath: `${finalFileName}.pdf`,
    filters: [
      {
        name: 'PDF',
        extensions: ['pdf']
      }
    ],
    title: 'Guardar Reporte PDF'
  });

  if (!filePath) {
    return null;
  }

  let logoImageData: string | undefined;
  try {
    const response = await fetch('/app-icon.png');
    const imageBlob = await response.blob();
    const reader = new FileReader();

    logoImageData = await new Promise<string>((resolve, reject) => {
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(imageBlob);
    });
  } catch {
    logoImageData = undefined;
  }

  const pdfBlob = generateSunatPeriodReport(data, logoImageData);

  const arrayBuffer = await pdfBlob.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);

  await writeFile(filePath, uint8Array);

  return filePath;
}
