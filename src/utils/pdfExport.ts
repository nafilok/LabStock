import type { jsPDF as JsPdfInstance } from 'jspdf';
import type { CellHookData, RowInput, UserOptions } from 'jspdf-autotable';
import type {
  AnalyticsSummary,
  Product,
  RestockPlanWithProduct,
  RestockStatus,
  StockTransactionWithProduct,
  TransactionType,
} from '../types/labstock';
import {
  formatDateID,
  formatDateTimeID,
  formatIDR,
  formatNumber,
  toISODateLocal,
} from './formatters';
import {
  getExpiryStatus,
  getProductAssetValue,
  getStockStatus,
} from './stockStatus';

export interface PdfReportOptions {
  operatorName?: string;
  filterSummary?: string;
  filename?: string;
  referenceDate?: Date;
}

type RgbColor = [number, number, number];

interface KpiCardSpec {
  label: string;
  value: string;
  subtext: string;
  bgColor: RgbColor;
  borderColor: RgbColor;
  accentColor: RgbColor;
  valueColor: RgbColor;
}

type JsPdfWithAutoTable = JsPdfInstance & {
  lastAutoTable?: {
    finalY?: number;
  };
};

// Page geometry: A4 Landscape (297mm x 210mm) with generous 14mm margins
const PAGE_WIDTH = 297;
const PAGE_HEIGHT = 210;
const MARGIN_X = 14;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 269mm
const FOOTER_DIVIDER_Y = PAGE_HEIGHT - 16; // 194mm
const SAFE_BOTTOM_Y = PAGE_HEIGHT - 22; // 188mm
const SIGNATURE_BLOCK_HEIGHT = 36;

// High-contrast Clean Clinical Lab palette (WCAG AA+ for 50+ readers & crisp printing)
const COLOR = {
  tealDark: [15, 118, 110] as RgbColor, // #0F766E
  tealMid: [13, 148, 136] as RgbColor, // #0D9488
  tealSoft: [240, 253, 250] as RgbColor, // #F0FDFA
  tealBorder: [153, 246, 228] as RgbColor, // #99F6E4

  ink: [15, 23, 42] as RgbColor, // #0F172A
  slateDark: [51, 65, 85] as RgbColor, // #334155
  slateMuted: [71, 85, 105] as RgbColor, // #475569
  slateBorder: [203, 213, 225] as RgbColor, // #CBD5E1
  slateBorderStrong: [148, 163, 184] as RgbColor, // #94A3B8
  slateSurface: [248, 250, 252] as RgbColor, // #F8FAFC
  slateFooter: [241, 245, 249] as RgbColor, // #F1F5F9
  white: [255, 255, 255] as RgbColor,

  roseBg: [255, 228, 230] as RgbColor, // #FFE4E6
  roseCard: [255, 241, 242] as RgbColor, // #FFF1F2
  roseBorder: [254, 205, 211] as RgbColor, // #FECDD3
  roseText: [190, 18, 60] as RgbColor, // #BE123C

  amberBg: [254, 243, 199] as RgbColor, // #FEF3C7
  amberCard: [255, 251, 235] as RgbColor, // #FFFBEB
  amberBorder: [253, 230, 138] as RgbColor, // #FDE68A
  amberText: [146, 64, 14] as RgbColor, // #92400E

  emeraldBg: [209, 250, 229] as RgbColor, // #D1FAE5
  emeraldCard: [236, 253, 245] as RgbColor, // #ECFDF5
  emeraldBorder: [167, 243, 208] as RgbColor, // #A7F3D0
  emeraldText: [6, 95, 70] as RgbColor, // #065F46

  skyBg: [224, 242, 254] as RgbColor, // #E0F2FE
  skyCard: [240, 249, 255] as RgbColor, // #F0F9FF
  skyBorder: [186, 230, 253] as RgbColor, // #BAE6FD
  skyText: [3, 105, 161] as RgbColor, // #0369A1
};

/**
 * Normalizes strings for jsPDF built-in Helvetica (WinAnsi / Latin-1) so PDF text
 * never renders mojibake or missing glyphs while preserving °C (\u00B0C), ± (\u00B1), µ (\u00B5), and × (\u00D7).
 */
export function sanitizePdfText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  return String(value)
    .normalize('NFC')
    .replace(/\u03BC/g, '\u00B5') // Greek mu μ -> Latin-1 micro sign µ
    .replace(/[\u2013\u2014\u2212]/g, '-') // En-dash, em-dash, minus -> ASCII hyphen
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/[\u2022\u00B7]/g, '-') // Bullet / middle dot -> hyphen
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, '...')
    .replace(/[\u00A0\u2009\u202F]/g, ' ') // Non-breaking / narrow spaces -> regular space
    .replace(/[^\x09\x0A\x0D\x20-\x7E\u00B0\u00B1\u00B5\u00D7\u00C0-\u00FF]/g, '')
    .trim();
}

async function loadPdfModules() {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default ?? autoTableModule.autoTable;
  return { jsPDF, autoTable };
}

function getLastTableFinalY(doc: JsPdfWithAutoTable, fallbackY: number): number {
  const y = doc.lastAutoTable?.finalY;
  return typeof y === 'number' && Number.isFinite(y) ? y : fallbackY;
}

function truncateToWidth(
  doc: JsPdfInstance,
  text: string,
  maxWidthMm: number,
): string {
  const clean = sanitizePdfText(text);
  if (doc.getTextWidth(clean) <= maxWidthMm) {
    return clean;
  }
  const ellipsis = '...';
  let result = clean;
  while (
    result.length > 0 &&
    doc.getTextWidth(result + ellipsis) > maxWidthMm
  ) {
    result = result.slice(0, -1);
  }
  return result.trimEnd() + ellipsis;
}

function drawReportHeader(
  doc: JsPdfInstance,
  title: string,
  options: {
    printedAt: string;
    operatorName: string;
    filterSummary: string;
  },
): number {
  // Crisp full-bleed deep clinical teal top bar (toner-friendly, clean authority)
  doc.setFillColor(...COLOR.tealDark);
  doc.rect(0, 0, PAGE_WIDTH, 3.5, 'F');

  // Brand pill badge
  doc.setFillColor(...COLOR.tealDark);
  doc.roundedRect(MARGIN_X, 9, 25, 6.2, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.white);
  doc.text('LABSTOCK', MARGIN_X + 12.5, 13.2, { align: 'center' });

  // Secondary subtitle next to badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLOR.tealDark);
  doc.text(
    sanitizePdfText('SISTEM INVENTARIS & ANALITIK LABORATORIUM'),
    MARGIN_X + 28,
    13.2,
  );

  // Main Report Title (16pt bold dark slate — crystal clear for 50+ eyes)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLOR.ink);
  doc.text(sanitizePdfText(title), MARGIN_X, 23.8);

  // Right-aligned Metadata Summary Box
  const metaWidth = 96;
  const metaX = PAGE_WIDTH - MARGIN_X - metaWidth;
  const metaY = 8.2;
  const metaH = 18.6;

  doc.setFillColor(...COLOR.slateSurface);
  doc.setDrawColor(...COLOR.slateBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(metaX, metaY, metaWidth, metaH, 2, 2, 'FD');

  const labelX = metaX + 3.5;
  const valueX = metaX + 29.5;
  const maxValW = metaWidth - 32.5;

  const metaRows: Array<[string, string]> = [
    ['Tanggal Cetak', options.printedAt],
    ['Disiapkan oleh', options.operatorName],
    ['Cakupan Data', options.filterSummary],
  ];

  metaRows.forEach(([label, value], idx) => {
    const rowY = metaY + 5.2 + idx * 5.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR.slateMuted);
    doc.text(`${label}:`, labelX, rowY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR.ink);
    doc.text(truncateToWidth(doc, value, maxValW), valueX, rowY);
  });

  // Crisp header bottom divider
  const dividerY = 30;
  doc.setDrawColor(...COLOR.slateBorder);
  doc.setLineWidth(0.4);
  doc.line(MARGIN_X, dividerY, PAGE_WIDTH - MARGIN_X, dividerY);

  return dividerY + 4;
}

function drawKpiStrip(
  doc: JsPdfInstance,
  startY: number,
  cards: [KpiCardSpec, KpiCardSpec, KpiCardSpec, KpiCardSpec],
): number {
  const gap = 4.5;
  const cardWidth = (CONTENT_WIDTH - gap * 3) / 4; // 63.875mm
  const cardHeight = 19;

  cards.forEach((card, index) => {
    const x = MARGIN_X + index * (cardWidth + gap);

    // Card background & border
    doc.setFillColor(...card.bgColor);
    doc.setDrawColor(...card.borderColor);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 2.2, 2.2, 'FD');

    // Left vertical semantic accent strip
    doc.setFillColor(...card.accentColor);
    doc.roundedRect(x, startY, 1.8, cardHeight, 1, 1, 'F');

    // Uppercase label
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLOR.slateMuted);
    doc.text(
      truncateToWidth(doc, card.label.toUpperCase(), cardWidth - 7),
      x + 4.5,
      startY + 5.6,
    );

    // Large bold value (13.5pt default, scales smoothly if very long Rupiah value)
    const cleanValue = sanitizePdfText(card.value);
    doc.setFont('helvetica', 'bold');
    let valueSize = 13.5;
    doc.setFontSize(valueSize);
    while (doc.getTextWidth(cleanValue) > cardWidth - 7.5 && valueSize > 10.5) {
      valueSize -= 0.5;
      doc.setFontSize(valueSize);
    }
    doc.setTextColor(...card.valueColor);
    doc.text(cleanValue, x + 4.5, startY + 12.6);

    // Helpful high-contrast subtext
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLOR.slateDark);
    doc.text(
      truncateToWidth(doc, card.subtext, cardWidth - 7),
      x + 4.5,
      startY + 16.9,
    );
  });

  return startY + cardHeight + 5.5;
}

function drawSectionHeading(
  doc: JsPdfInstance,
  y: number,
  heading: string,
  subtitle?: string,
): number {
  doc.setFillColor(...COLOR.tealDark);
  doc.rect(MARGIN_X, y - 3.3, 1.5, 4.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLOR.ink);
  doc.text(sanitizePdfText(heading), MARGIN_X + 3.5, y);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR.slateMuted);
    doc.text(
      sanitizePdfText(subtitle),
      PAGE_WIDTH - MARGIN_X,
      y,
      { align: 'right' },
    );
  }

  return y + 3.5;
}

function drawSignatureBlock(
  doc: JsPdfWithAutoTable,
  afterTableY: number,
  operatorName: string,
  printedDateOnly: string,
): void {
  let blockY = afterTableY + 8;

  if (blockY + SIGNATURE_BLOCK_HEIGHT > SAFE_BOTTOM_Y) {
    doc.addPage();
    const headingBottom = drawSectionHeading(
      doc,
      22,
      'Pengesahan Laporan',
      'Verifikasi & Tanda Tangan Resmi Laboratorium',
    );
    blockY = headingBottom + 8;
  }

  const colWidth = 86;
  const leftCenterX = MARGIN_X + 48;
  const rightCenterX = PAGE_WIDTH - MARGIN_X - 48;
  const lineHalf = 34;

  // Date & location note right-aligned above signature area
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLOR.slateDark);
  doc.text(
    sanitizePdfText(`Tanggal Laporan: ${printedDateOnly}`),
    rightCenterX,
    blockY,
    { align: 'center' },
  );

  const labelY = blockY + 5.5;
  const lineY = labelY + 18;
  const nameY = lineY + 4.8;
  const roleY = nameY + 4.2;

  // Left signature column: Disiapkan oleh
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLOR.slateDark);
  doc.text('Disiapkan oleh,', leftCenterX, labelY, { align: 'center' });

  doc.setDrawColor(...COLOR.slateBorderStrong);
  doc.setLineWidth(0.35);
  doc.setLineDashPattern([1.2, 1.2], 0);
  doc.line(leftCenterX - lineHalf, lineY, leftCenterX + lineHalf, lineY);
  doc.setLineDashPattern([], 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR.ink);
  doc.text(
    truncateToWidth(doc, operatorName, colWidth),
    leftCenterX,
    nameY,
    { align: 'center' },
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slateMuted);
  doc.text('Staf / Analis Laboratorium', leftCenterX, roleY, {
    align: 'center',
  });

  // Right signature column: Mengetahui
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLOR.slateDark);
  doc.text('Mengetahui,', rightCenterX, labelY, { align: 'center' });

  doc.setDrawColor(...COLOR.slateBorderStrong);
  doc.setLineWidth(0.35);
  doc.setLineDashPattern([1.2, 1.2], 0);
  doc.line(rightCenterX - lineHalf, lineY, rightCenterX + lineHalf, lineY);
  doc.setLineDashPattern([], 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR.ink);
  doc.text('Penanggung Jawab Laboratorium', rightCenterX, nameY, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slateMuted);
  doc.text('Kepala / Koordinator Lab', rightCenterX, roleY, {
    align: 'center',
  });
}

function applyPageChrome(
  doc: JsPdfInstance,
  reportTitle: string,
  printedAt: string,
): void {
  const totalPages = doc.getNumberOfPages();

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    // Continuation pages (page 2+) get a clean slim running header
    if (page > 1) {
      doc.setFillColor(...COLOR.tealDark);
      doc.rect(0, 0, PAGE_WIDTH, 2.5, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...COLOR.tealDark);
      doc.text(
        sanitizePdfText(`LabStock - ${reportTitle}`),
        MARGIN_X,
        10.5,
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLOR.slateMuted);
      doc.text(
        sanitizePdfText(`Tanggal Cetak: ${printedAt}`),
        PAGE_WIDTH - MARGIN_X,
        10.5,
        { align: 'right' },
      );

      doc.setDrawColor(...COLOR.slateBorder);
      doc.setLineWidth(0.25);
      doc.line(MARGIN_X, 13, PAGE_WIDTH - MARGIN_X, 13);
    }

    // Bottom footer divider + page numbers on EVERY page
    doc.setDrawColor(...COLOR.slateBorder);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, FOOTER_DIVIDER_Y, PAGE_WIDTH - MARGIN_X, FOOTER_DIVIDER_Y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR.slateMuted);
    doc.text(
      'LabStock - Sistem Inventaris & Analitik Laboratorium',
      MARGIN_X,
      FOOTER_DIVIDER_Y + 5.2,
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR.slateDark);
    doc.text(
      `Halaman ${page} dari ${totalPages}`,
      PAGE_WIDTH - MARGIN_X,
      FOOTER_DIVIDER_Y + 5.2,
      { align: 'right' },
    );
  }
}

function createBaseTableOptions(startY: number): Partial<UserOptions> {
  return {
    startY,
    theme: 'grid',
    rowPageBreak: 'avoid',
    margin: { left: MARGIN_X, right: MARGIN_X, top: 18, bottom: 20 },
    tableWidth: CONTENT_WIDTH,
    showHead: 'everyPage',
    showFoot: 'lastPage',
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      textColor: COLOR.ink,
      lineColor: COLOR.slateBorder,
      lineWidth: 0.25,
      cellPadding: { top: 3.5, bottom: 3.5, left: 3, right: 3 },
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: COLOR.tealDark,
      textColor: COLOR.white,
      fontStyle: 'bold',
      fontSize: 9.5,
      halign: 'left',
      cellPadding: { top: 3.8, bottom: 3.8, left: 3, right: 3 },
    },
    alternateRowStyles: {
      fillColor: COLOR.slateSurface,
    },
    footStyles: {
      fillColor: COLOR.slateFooter,
      textColor: COLOR.ink,
      fontStyle: 'bold',
      fontSize: 9.5,
      lineColor: COLOR.slateBorderStrong,
      lineWidth: 0.35,
      cellPadding: { top: 3.8, bottom: 3.8, left: 3, right: 3 },
    },
  };
}

function applyBadgeStyle(
  data: CellHookData,
  bgColor: RgbColor,
  textColor: RgbColor,
): void {
  data.cell.styles.fillColor = bgColor;
  data.cell.styles.textColor = textColor;
  data.cell.styles.fontStyle = 'bold';
  data.cell.styles.halign = 'center';
}

function getRestockStatusPdfLabel(status: RestockStatus): string {
  switch (status) {
    case 'PENDING':
      return 'MENUNGGU';
    case 'ORDERED':
      return 'DIPESAN';
    case 'RECEIVED':
      return 'DITERIMA';
  }
}

function getTransactionTypePdfLabel(type: TransactionType): string {
  switch (type) {
    case 'IN':
      return 'MASUK (IN)';
    case 'OUT':
      return 'PEMAKAIAN (OUT)';
    case 'ADJUSTMENT':
      return 'OPNAME';
  }
}

// ============================================================================
// 1. INVENTORY REPORT PDF
// ============================================================================

export async function buildInventoryPdfDoc(
  products: Product[],
  options: PdfReportOptions = {},
): Promise<JsPdfInstance> {
  const { jsPDF, autoTable } = await loadPdfModules();
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  }) as JsPdfWithAutoTable;

  const now = options.referenceDate ?? new Date();
  const printedAt = formatDateTimeID(now);
  const printedDateOnly = formatDateID(now);
  const operatorName = sanitizePdfText(options.operatorName || 'Tim Lab') || 'Tim Lab';
  const filterSummary =
    sanitizePdfText(options.filterSummary || 'Seluruh Inventaris Laboratorium') ||
    'Seluruh Inventaris Laboratorium';

  const reportTitle = 'Laporan Daftar Stok & Nilai Aset Laboratorium';

  // Compute executive summary KPIs over the exported list
  let totalUnits = 0;
  let totalAssetValue = 0;
  let criticalCount = 0;
  let outOfStockCount = 0;
  let warningCount = 0;
  let safeCount = 0;

  for (const p of products) {
    totalUnits += p.current_stock;
    totalAssetValue += getProductAssetValue(p);
    const status = getStockStatus(p.current_stock, p.min_stock);
    if (status === 'CRITICAL') {
      criticalCount += 1;
      if (p.current_stock <= 0) outOfStockCount += 1;
    } else if (status === 'WARNING') {
      warningCount += 1;
    } else {
      safeCount += 1;
    }
  }

  let cursorY = drawReportHeader(doc, reportTitle, {
    printedAt,
    operatorName,
    filterSummary,
  });

  cursorY = drawKpiStrip(doc, cursorY, [
    {
      label: 'Total Jenis Barang',
      value: `${formatNumber(products.length, 0)} item`,
      subtext: `Total ${formatNumber(totalUnits)} unit tersimpan`,
      bgColor: COLOR.slateSurface,
      borderColor: COLOR.slateBorder,
      accentColor: COLOR.tealDark,
      valueColor: COLOR.ink,
    },
    {
      label: 'Total Nilai Aset Stok',
      value: formatIDR(totalAssetValue),
      subtext: 'Kalkulasi stok saat ini x harga satuan',
      bgColor: COLOR.tealSoft,
      borderColor: COLOR.tealBorder,
      accentColor: COLOR.tealMid,
      valueColor: COLOR.tealDark,
    },
    {
      label: 'Stok Kritis / Habis',
      value: `${formatNumber(criticalCount, 0)} item`,
      subtext:
        outOfStockCount > 0
          ? `${outOfStockCount} habis (0), ${criticalCount - outOfStockCount} di bawah minimum`
          : 'Di bawah batas stok minimum',
      bgColor: COLOR.roseCard,
      borderColor: COLOR.roseBorder,
      accentColor: COLOR.roseText,
      valueColor: COLOR.roseText,
    },
    {
      label: 'Stok Menipis (Warning)',
      value: `${formatNumber(warningCount, 0)} item`,
      subtext: `Stok Aman: ${formatNumber(safeCount, 0)} item`,
      bgColor: COLOR.amberCard,
      borderColor: COLOR.amberBorder,
      accentColor: COLOR.amberText,
      valueColor: COLOR.amberText,
    },
  ]);

  const bodyRows: RowInput[] =
    products.length > 0
      ? products.map((p, idx) => {
          const status = getStockStatus(p.current_stock, p.min_stock);
          const statusText =
            status === 'CRITICAL'
              ? p.current_stock <= 0
                ? 'HABIS'
                : 'KRITIS'
              : status === 'WARNING'
                ? 'MENIPIS'
                : 'AMAN';

          const metaLine = [p.sku, p.brand_supplier]
            .filter(Boolean)
            .join(' | ');
          const nameCell = metaLine
            ? `${sanitizePdfText(p.name)}\n${sanitizePdfText(metaLine)}`
            : sanitizePdfText(p.name);

          const storageCell = p.storage_notes
            ? `${sanitizePdfText(p.storage_temp)}\n${sanitizePdfText(p.storage_notes)}`
            : sanitizePdfText(p.storage_temp);

          const stockCell = `${formatNumber(p.current_stock)} / ${formatNumber(p.min_stock)} ${sanitizePdfText(p.unit)}`;
          const expiryText = p.expired_date ? formatDateID(p.expired_date) : '-';

          return [
            String(idx + 1),
            nameCell,
            sanitizePdfText(p.category),
            storageCell,
            stockCell,
            statusText,
            formatIDR(p.unit_price),
            formatIDR(getProductAssetValue(p)),
            expiryText,
          ];
        })
      : [
          [
            {
              content: 'Tidak ada data barang yang sesuai dengan filter.',
              colSpan: 9,
              styles: { halign: 'center', textColor: COLOR.slateMuted },
            },
          ],
        ];

  const footRows: RowInput[] =
    products.length > 0
      ? [
          [
            {
              content: sanitizePdfText(
                `TOTAL NILAI ASET STOK (${formatNumber(products.length, 0)} Jenis Barang)`,
              ),
              colSpan: 7,
              styles: { halign: 'right' },
            },
            {
              content: formatIDR(totalAssetValue),
              styles: { halign: 'right' },
            },
            {
              content: '',
              styles: { halign: 'center' },
            },
          ],
        ]
      : [];

  // Exact column widths summing to 269mm
  autoTable(doc, {
    ...createBaseTableOptions(cursorY),
    head: [
      [
        { content: 'No', styles: { halign: 'center', cellPadding: { top: 3.8, bottom: 3.8, left: 1.5, right: 1.5 } } },
        { content: 'Nama Barang & SKU', styles: { halign: 'left' } },
        { content: 'Kategori', styles: { halign: 'left' } },
        { content: 'Suhu & Lokasi Penyimpanan', styles: { halign: 'left' } },
        { content: 'Stok / Min', styles: { halign: 'right' } },
        { content: 'Status', styles: { halign: 'center' } },
        { content: 'Harga Satuan', styles: { halign: 'right' } },
        { content: 'Total Nilai Aset', styles: { halign: 'right' } },
        { content: 'Kedaluwarsa', styles: { halign: 'center' } },
      ],
    ],
    body: bodyRows,
    foot: footRows,
    columnStyles: {
      0: { cellWidth: 11, halign: 'center', cellPadding: { top: 3.5, bottom: 3.5, left: 1.5, right: 1.5 } },
      1: { cellWidth: 53, halign: 'left' },
      2: { cellWidth: 28, halign: 'left' },
      3: { cellWidth: 46, halign: 'left' },
      4: { cellWidth: 26, halign: 'right' },
      5: { cellWidth: 21, halign: 'center' },
      6: { cellWidth: 27, halign: 'right' },
      7: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
      8: { cellWidth: 27, halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section !== 'body' || products.length === 0) return;

      // Color-coded stock status cell
      if (data.column.index === 5) {
        const raw = String(data.cell.raw ?? '');
        if (raw === 'HABIS' || raw === 'KRITIS') {
          applyBadgeStyle(data, COLOR.roseBg, COLOR.roseText);
        } else if (raw === 'MENIPIS') {
          applyBadgeStyle(data, COLOR.amberBg, COLOR.amberText);
        } else if (raw === 'AMAN') {
          applyBadgeStyle(data, COLOR.emeraldBg, COLOR.emeraldText);
        }
      }

      // Highlight expired / expiring-soon dates for quick visual scan
      if (data.column.index === 8) {
        const product = products[data.row.index];
        if (product) {
          const expStatus = getExpiryStatus(product.expired_date, now);
          if (expStatus === 'EXPIRED') {
            applyBadgeStyle(data, COLOR.roseBg, COLOR.roseText);
          } else if (expStatus === 'EXPIRING_SOON') {
            applyBadgeStyle(data, COLOR.amberBg, COLOR.amberText);
          }
        }
      }
    },
  });

  const finalY = getLastTableFinalY(doc, cursorY + 20);
  drawSignatureBlock(doc, finalY, operatorName, printedDateOnly);
  applyPageChrome(doc, reportTitle, printedAt);

  return doc;
}

export async function exportInventoryToPdf(
  products: Product[],
  options: PdfReportOptions = {},
): Promise<void> {
  const doc = await buildInventoryPdfDoc(products, options);
  const dateTag = toISODateLocal(options.referenceDate ?? new Date());
  const rawName = options.filename ?? `LabStock_Daftar_Stok_${dateTag}.pdf`;
  doc.save(rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`);
}

// ============================================================================
// 2. RESTOCK PLANS REPORT PDF
// ============================================================================

export async function buildRestockPlansPdfDoc(
  plans: RestockPlanWithProduct[],
  options: PdfReportOptions = {},
): Promise<JsPdfInstance> {
  const { jsPDF, autoTable } = await loadPdfModules();
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  }) as JsPdfWithAutoTable;

  const now = options.referenceDate ?? new Date();
  const printedAt = formatDateTimeID(now);
  const printedDateOnly = formatDateID(now);
  const operatorName = sanitizePdfText(options.operatorName || 'Tim Lab') || 'Tim Lab';
  const filterSummary =
    sanitizePdfText(options.filterSummary || 'Semua Rencana Belanja') ||
    'Semua Rencana Belanja';

  const reportTitle = 'Laporan Rencana Belanja Laboratorium (Restock Planner)';

  let pendingCount = 0;
  let pendingCost = 0;
  let orderedCount = 0;
  let orderedCost = 0;
  let receivedCount = 0;
  let receivedCost = 0;
  let totalCostAll = 0;

  for (const plan of plans) {
    const cost = Math.max(0, plan.estimated_cost);
    totalCostAll += cost;
    if (plan.status === 'PENDING') {
      pendingCount += 1;
      pendingCost += cost;
    } else if (plan.status === 'ORDERED') {
      orderedCount += 1;
      orderedCost += cost;
    } else {
      receivedCount += 1;
      receivedCost += cost;
    }
  }

  const activeCost = pendingCost + orderedCost;
  const activeCount = pendingCount + orderedCount;

  let cursorY = drawReportHeader(doc, reportTitle, {
    printedAt,
    operatorName,
    filterSummary,
  });

  cursorY = drawKpiStrip(doc, cursorY, [
    {
      label: 'Total Estimasi Belanja Aktif',
      value: formatIDR(activeCost),
      subtext: `${formatNumber(activeCount, 0)} rencana (Menunggu + Dipesan)`,
      bgColor: COLOR.tealSoft,
      borderColor: COLOR.tealBorder,
      accentColor: COLOR.tealDark,
      valueColor: COLOR.tealDark,
    },
    {
      label: 'Menunggu (Pending)',
      value: `${formatNumber(pendingCount, 0)} rencana`,
      subtext: formatIDR(pendingCost),
      bgColor: COLOR.amberCard,
      borderColor: COLOR.amberBorder,
      accentColor: COLOR.amberText,
      valueColor: COLOR.amberText,
    },
    {
      label: 'Sudah Dipesan (Ordered)',
      value: `${formatNumber(orderedCount, 0)} rencana`,
      subtext: formatIDR(orderedCost),
      bgColor: COLOR.skyCard,
      borderColor: COLOR.skyBorder,
      accentColor: COLOR.skyText,
      valueColor: COLOR.skyText,
    },
    {
      label: 'Sudah Diterima (Received)',
      value: `${formatNumber(receivedCount, 0)} rencana`,
      subtext: `${formatIDR(receivedCost)} (selesai)`,
      bgColor: COLOR.emeraldCard,
      borderColor: COLOR.emeraldBorder,
      accentColor: COLOR.emeraldText,
      valueColor: COLOR.emeraldText,
    },
  ]);

  const bodyRows: RowInput[] =
    plans.length > 0
      ? plans.map((plan, idx) => {
          const p = plan.product;
          const unit = p?.unit ?? 'unit';
          const nameLine = sanitizePdfText(p?.name ?? 'Produk Terhapus');
          const subLine = [p?.sku, p?.brand_supplier]
            .filter(Boolean)
            .join(' | ');
          const productCell = subLine
            ? `${nameLine}\n${sanitizePdfText(subLine)}`
            : nameLine;

          const stockCell = p
            ? `${formatNumber(p.current_stock)} / ${formatNumber(p.min_stock)} ${sanitizePdfText(unit)}`
            : '-';

          const unitPrice =
            plan.status === 'RECEIVED' && plan.target_qty > 0
              ? plan.estimated_cost / plan.target_qty
              : (p?.unit_price ?? 0);
          const priceCell =
            plan.status === 'RECEIVED'
              ? `${formatIDR(unitPrice)}\n(aktual)`
              : formatIDR(unitPrice);

          return [
            String(idx + 1),
            productCell,
            sanitizePdfText(p?.category ?? '-'),
            stockCell,
            `${formatNumber(plan.target_qty)} ${sanitizePdfText(unit)}`,
            priceCell,
            formatIDR(plan.estimated_cost),
            getRestockStatusPdfLabel(plan.status),
            formatDateID(plan.created_at),
          ];
        })
      : [
          [
            {
              content: 'Belum ada rencana belanja pada cakupan filter ini.',
              colSpan: 9,
              styles: { halign: 'center', textColor: COLOR.slateMuted },
            },
          ],
        ];

  const footRows: RowInput[] =
    plans.length > 0
      ? [
          [
            {
              content: sanitizePdfText(
                `TOTAL ESTIMASI BIAYA (${formatNumber(plans.length, 0)} Rencana Belanja)`,
              ),
              colSpan: 6,
              styles: { halign: 'right' },
            },
            {
              content: formatIDR(totalCostAll),
              styles: { halign: 'right' },
            },
            {
              content: sanitizePdfText(`Aktif: ${formatIDR(activeCost)}`),
              colSpan: 2,
              styles: { halign: 'center', fontSize: 8.5 },
            },
          ],
        ]
      : [];

  // Exact column widths summing to 269mm
  autoTable(doc, {
    ...createBaseTableOptions(cursorY),
    head: [
      [
        { content: 'No', styles: { halign: 'center', cellPadding: { top: 3.8, bottom: 3.8, left: 1.5, right: 1.5 } } },
        { content: 'Nama Barang & Supplier', styles: { halign: 'left' } },
        { content: 'Kategori', styles: { halign: 'left' } },
        { content: 'Stok / Min', styles: { halign: 'right' } },
        { content: 'Target Beli', styles: { halign: 'right' } },
        { content: 'Harga Satuan', styles: { halign: 'right' } },
        { content: 'Estimasi Biaya', styles: { halign: 'right' } },
        { content: 'Status', styles: { halign: 'center' } },
        { content: 'Tanggal Dibuat', styles: { halign: 'center' } },
      ],
    ],
    body: bodyRows,
    foot: footRows,
    columnStyles: {
      0: { cellWidth: 11, halign: 'center', cellPadding: { top: 3.5, bottom: 3.5, left: 1.5, right: 1.5 } },
      1: { cellWidth: 63, halign: 'left' },
      2: { cellWidth: 28, halign: 'left' },
      3: { cellWidth: 27, halign: 'right' },
      4: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 29, halign: 'right' },
      6: { cellWidth: 33, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 26, halign: 'center' },
      8: { cellWidth: 27, halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section !== 'body' || plans.length === 0) return;

      if (data.column.index === 7) {
        const raw = String(data.cell.raw ?? '');
        if (raw === 'MENUNGGU') {
          applyBadgeStyle(data, COLOR.amberBg, COLOR.amberText);
        } else if (raw === 'DIPESAN') {
          applyBadgeStyle(data, COLOR.skyBg, COLOR.skyText);
        } else if (raw === 'DITERIMA') {
          applyBadgeStyle(data, COLOR.emeraldBg, COLOR.emeraldText);
        }
      }
    },
  });

  const finalY = getLastTableFinalY(doc, cursorY + 20);
  drawSignatureBlock(doc, finalY, operatorName, printedDateOnly);
  applyPageChrome(doc, reportTitle, printedAt);

  return doc;
}

export async function exportRestockPlansToPdf(
  plans: RestockPlanWithProduct[],
  options: PdfReportOptions = {},
): Promise<void> {
  const doc = await buildRestockPlansPdfDoc(plans, options);
  const dateTag = toISODateLocal(options.referenceDate ?? new Date());
  const rawName = options.filename ?? `LabStock_Rencana_Belanja_${dateTag}.pdf`;
  doc.save(rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`);
}

// ============================================================================
// 3. ANALYTICS & TRANSACTION HISTORY REPORT PDF
// ============================================================================

export async function buildAnalyticsPdfDoc(
  products: Product[],
  transactions: StockTransactionWithProduct[],
  analytics: AnalyticsSummary,
  options: PdfReportOptions = {},
): Promise<JsPdfInstance> {
  const { jsPDF, autoTable } = await loadPdfModules();
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  }) as JsPdfWithAutoTable;

  const now = options.referenceDate ?? new Date();
  const printedAt = formatDateTimeID(now);
  const printedDateOnly = formatDateID(now);
  const operatorName = sanitizePdfText(options.operatorName || 'Tim Lab') || 'Tim Lab';
  const filterSummary =
    sanitizePdfText(options.filterSummary || 'Semua Riwayat Transaksi') ||
    'Semua Riwayat Transaksi';

  const reportTitle = 'Laporan Analitik Belanja & Riwayat Transaksi Stok';

  let filteredInSpending = 0;
  let inCount = 0;
  let outCount = 0;
  let adjCount = 0;

  for (const tx of transactions) {
    if (tx.transaction_type === 'IN') {
      inCount += 1;
      filteredInSpending += Math.max(0, tx.total_cost);
    } else if (tx.transaction_type === 'OUT') {
      outCount += 1;
    } else {
      adjCount += 1;
    }
  }

  let cursorY = drawReportHeader(doc, reportTitle, {
    printedAt,
    operatorName,
    filterSummary,
  });

  cursorY = drawKpiStrip(doc, cursorY, [
    {
      label: 'Total Nilai Aset Stok',
      value: formatIDR(analytics.kpis.totalAssetValue),
      subtext: `${formatNumber(products.length, 0)} jenis barang | ${formatNumber(analytics.kpis.totalStockUnits)} unit`,
      bgColor: COLOR.tealSoft,
      borderColor: COLOR.tealBorder,
      accentColor: COLOR.tealDark,
      valueColor: COLOR.tealDark,
    },
    {
      label: 'Belanja Bulan Ini (IN)',
      value: formatIDR(analytics.kpis.monthlySpendingCurrent),
      subtext:
        analytics.kpis.monthlySpendingPrevious > 0
          ? `Bulan lalu: ${formatIDR(analytics.kpis.monthlySpendingPrevious)}`
          : 'Total transaksi barang masuk bulan ini',
      bgColor: COLOR.skyCard,
      borderColor: COLOR.skyBorder,
      accentColor: COLOR.skyText,
      valueColor: COLOR.skyText,
    },
    {
      label: 'Total Belanja (IN) pada Filter',
      value: formatIDR(filteredInSpending),
      subtext: `Dari ${formatNumber(inCount, 0)} transaksi masuk (IN)`,
      bgColor: COLOR.amberCard,
      borderColor: COLOR.amberBorder,
      accentColor: COLOR.amberText,
      valueColor: COLOR.amberText,
    },
    {
      label: 'Jumlah Transaksi',
      value: `${formatNumber(transactions.length, 0)} transaksi`,
      subtext: `IN: ${inCount} | OUT: ${outCount} | Opname: ${adjCount}`,
      bgColor: COLOR.slateSurface,
      borderColor: COLOR.slateBorder,
      accentColor: COLOR.slateDark,
      valueColor: COLOR.ink,
    },
  ]);

  // --- Section 1: Compact Category Summary Table ---
  cursorY = drawSectionHeading(
    doc,
    cursorY + 1,
    '1. Ringkasan Inventaris & Nilai Aset per Kategori',
    `Total ${formatNumber(analytics.kpis.totalProductTypes, 0)} jenis barang`,
  );

  const categoryRows: RowInput[] = analytics.categoryDistribution.map((cat) => {
    const alertLabel =
      cat.criticalCount + cat.warningCount > 0
        ? `${cat.criticalCount} Kritis, ${cat.warningCount} Menipis`
        : 'Semua Aman';

    return [
      sanitizePdfText(cat.category),
      `${formatNumber(cat.itemCount, 0)} item (${formatNumber(cat.percentageOfItems, 1)}%)`,
      `${formatNumber(cat.totalStock)} unit`,
      alertLabel,
      formatIDR(cat.totalAssetValue),
      `${formatNumber(cat.percentageOfValue, 1)}%`,
    ];
  });

  // Exact column widths summing to 269mm
  autoTable(doc, {
    ...createBaseTableOptions(cursorY),
    head: [
      [
        { content: 'Kategori', styles: { halign: 'left' } },
        { content: 'Jumlah Jenis Barang', styles: { halign: 'right' } },
        { content: 'Total Unit Stok', styles: { halign: 'right' } },
        { content: 'Peringatan Stok', styles: { halign: 'center' } },
        { content: 'Total Nilai Aset', styles: { halign: 'right' } },
        { content: 'Porsi Nilai', styles: { halign: 'right' } },
      ],
    ],
    body: categoryRows,
    foot: [
      [
        { content: 'TOTAL KESELURUHAN', styles: { halign: 'left' } },
        {
          content: `${formatNumber(analytics.kpis.totalProductTypes, 0)} item (${analytics.kpis.totalProductTypes > 0 ? '100%' : '0%'})`,
          styles: { halign: 'right' },
        },
        {
          content: `${formatNumber(analytics.kpis.totalStockUnits)} unit`,
          styles: { halign: 'right' },
        },
        {
          content: `${analytics.kpis.criticalCount} Kritis, ${analytics.kpis.warningCount} Menipis`,
          styles: { halign: 'center' },
        },
        {
          content: formatIDR(analytics.kpis.totalAssetValue),
          styles: { halign: 'right' },
        },
        {
          content: analytics.kpis.totalAssetValue > 0 ? '100%' : '0%',
          styles: { halign: 'right' },
        },
      ],
    ],
    columnStyles: {
      0: { cellWidth: 45, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 44, halign: 'right' },
      2: { cellWidth: 38, halign: 'right' },
      3: { cellWidth: 54, halign: 'center' },
      4: { cellWidth: 54, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 34, halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 3) return;
      const cat = analytics.categoryDistribution[data.row.index];
      if (!cat) return;
      if (cat.criticalCount > 0) {
        applyBadgeStyle(data, COLOR.roseBg, COLOR.roseText);
      } else if (cat.warningCount > 0) {
        applyBadgeStyle(data, COLOR.amberBg, COLOR.amberText);
      } else {
        applyBadgeStyle(data, COLOR.emeraldBg, COLOR.emeraldText);
      }
    },
  });

  // --- Section 2: Stock Transaction History Table ---
  let txSectionY = getLastTableFinalY(doc, cursorY + 45) + 9;
  if (txSectionY + 34 > SAFE_BOTTOM_Y) {
    doc.addPage();
    txSectionY = 22;
  }

  txSectionY = drawSectionHeading(
    doc,
    txSectionY,
    '2. Riwayat Transaksi Stok (Harga Historis Saat Transaksi)',
    `${formatNumber(transactions.length, 0)} transaksi ditampilkan`,
  );

  const txBodyRows: RowInput[] =
    transactions.length > 0
      ? transactions.map((tx, idx) => {
          const p = tx.product;
          const unit = p?.unit ?? 'unit';
          const nameLine = sanitizePdfText(p?.name ?? 'Produk Terhapus');
          const productCell = p?.sku
            ? `${nameLine}\n${sanitizePdfText(p.sku)}`
            : nameLine;

          return [
            String(idx + 1),
            formatDateTimeID(tx.created_at),
            productCell,
            sanitizePdfText(p?.category ?? '-'),
            getTransactionTypePdfLabel(tx.transaction_type),
            `${formatNumber(tx.quantity)} ${sanitizePdfText(unit)}`,
            formatIDR(tx.unit_price_at_time),
            formatIDR(tx.total_cost),
            sanitizePdfText(tx.notes || '-'),
          ];
        })
      : [
          [
            {
              content:
                'Belum ada riwayat transaksi yang sesuai dengan filter.',
              colSpan: 9,
              styles: { halign: 'center', textColor: COLOR.slateMuted },
            },
          ],
        ];

  const txFootRows: RowInput[] =
    transactions.length > 0
      ? [
          [
            {
              content: sanitizePdfText(
                `TOTAL PENGELUARAN BARANG MASUK / IN (${formatNumber(inCount, 0)} Transaksi)`,
              ),
              colSpan: 7,
              styles: { halign: 'right' },
            },
            {
              content: formatIDR(filteredInSpending),
              styles: { halign: 'right' },
            },
            {
              content: '',
              styles: { halign: 'left' },
            },
          ],
        ]
      : [];

  // Exact column widths summing to 269mm
  const txBaseOptions = createBaseTableOptions(txSectionY);
  autoTable(doc, {
    ...txBaseOptions,
    styles: {
      ...txBaseOptions.styles,
      cellPadding: { top: 2.8, bottom: 2.8, left: 3, right: 3 },
    },
    head: [
      [
        { content: 'No', styles: { halign: 'center', cellPadding: { top: 3.6, bottom: 3.6, left: 1.5, right: 1.5 } } },
        { content: 'Tanggal & Waktu', styles: { halign: 'left' } },
        { content: 'Nama Barang', styles: { halign: 'left' } },
        { content: 'Kategori', styles: { halign: 'left' } },
        { content: 'Tipe', styles: { halign: 'center' } },
        { content: 'Jumlah', styles: { halign: 'right' } },
        { content: 'Harga Transaksi', styles: { halign: 'right' } },
        { content: 'Total Nilai', styles: { halign: 'right' } },
        { content: 'Catatan', styles: { halign: 'left' } },
      ],
    ],
    body: txBodyRows,
    foot: txFootRows,
    columnStyles: {
      0: { cellWidth: 11, halign: 'center', cellPadding: { top: 2.8, bottom: 2.8, left: 1.5, right: 1.5 } },
      1: { cellWidth: 31, halign: 'left' },
      2: { cellWidth: 51, halign: 'left' },
      3: { cellWidth: 28, halign: 'left' },
      4: { cellWidth: 28, halign: 'center' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 29, halign: 'right' },
      7: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
      8: { cellWidth: 39, halign: 'left' },
    },
    didParseCell: (data) => {
      if (data.section !== 'body' || transactions.length === 0) return;

      if (data.column.index === 4) {
        const raw = String(data.cell.raw ?? '');
        if (raw === 'MASUK (IN)') {
          applyBadgeStyle(data, COLOR.emeraldBg, COLOR.emeraldText);
        } else if (raw === 'PEMAKAIAN (OUT)') {
          applyBadgeStyle(data, COLOR.roseBg, COLOR.roseText);
        } else if (raw === 'OPNAME') {
          applyBadgeStyle(data, COLOR.skyBg, COLOR.skyText);
        }
      }
    },
  });

  const finalY = getLastTableFinalY(doc, txSectionY + 20);
  drawSignatureBlock(doc, finalY, operatorName, printedDateOnly);
  applyPageChrome(doc, reportTitle, printedAt);

  return doc;
}

export async function exportAnalyticsToPdf(
  products: Product[],
  transactions: StockTransactionWithProduct[],
  analytics: AnalyticsSummary,
  options: PdfReportOptions = {},
): Promise<void> {
  const doc = await buildAnalyticsPdfDoc(
    products,
    transactions,
    analytics,
    options,
  );
  const dateTag = toISODateLocal(options.referenceDate ?? new Date());
  const rawName =
    options.filename ?? `LabStock_Analitik_Transaksi_${dateTag}.pdf`;
  doc.save(rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`);
}
