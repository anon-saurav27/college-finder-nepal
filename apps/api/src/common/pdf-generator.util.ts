export interface PdfSection {
  heading: string;
  lines: string[];
}

export interface PdfDocumentInput {
  title: string;
  subtitle?: string;
  metaLines?: string[];
  sections: PdfSection[];
}

function toPdfAscii(input: string): string {
  return String(input || '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2022]/g, '*')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfText(input: string): string {
  return toPdfAscii(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = toPdfAscii(text);
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += maxChars) {
        lines.push(word.slice(i, i + maxChars));
      }
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

interface DrawLine {
  text: string;
  font: 'F1' | 'F2';
  size: number;
  leading: number;
  isRule?: boolean;
}

/**
 * Generates a standards-compliant, dependency-free PDF 1.4 binary document.
 */
export function buildPdfBuffer(input: PdfDocumentInput): Buffer {
  const pageWidth = 595; // A4 width in pt
  const pageHeight = 842; // A4 height in pt
  const marginX = 48;
  const topY = 792;
  const bottomY = 56;

  const drawQueue: DrawLine[] = [];

  // Title block
  for (const tLine of wrapText(input.title, 62)) {
    drawQueue.push({ text: tLine, font: 'F2', size: 16, leading: 21 });
  }
  if (input.subtitle) {
    for (const sLine of wrapText(input.subtitle, 84)) {
      drawQueue.push({ text: sLine, font: 'F1', size: 10.5, leading: 15 });
    }
  }
  if (input.metaLines && input.metaLines.length > 0) {
    for (const m of input.metaLines) {
      for (const mLine of wrapText(m, 92)) {
        drawQueue.push({ text: mLine, font: 'F1', size: 9.5, leading: 13 });
      }
    }
  }
  drawQueue.push({ text: '', font: 'F1', size: 9, leading: 10, isRule: true });

  for (const section of input.sections) {
    drawQueue.push({ text: '', font: 'F1', size: 8, leading: 8 });
    for (const hLine of wrapText(section.heading, 76)) {
      drawQueue.push({ text: hLine, font: 'F2', size: 12, leading: 17 });
    }
    for (const rawLine of section.lines) {
      const wrapped = wrapText(rawLine, 92);
      for (const line of wrapped) {
        drawQueue.push({ text: line, font: 'F1', size: 9.8, leading: 14 });
      }
    }
    drawQueue.push({ text: '', font: 'F1', size: 9, leading: 8, isRule: true });
  }

  // Paginate drawQueue into PDF content streams
  const pages: string[] = [];
  let cmds: string[] = [];
  let cursorY = topY;

  const pushPage = (pageNum: number) => {
    cmds.push(
      `BT /F1 8.5 Tf ${marginX} 30 Td (CollegeNepal Official Document - Page ${pageNum}) Tj ET`,
    );
    pages.push(cmds.join('\n'));
    cmds = [];
    cursorY = topY;
  };

  for (const item of drawQueue) {
    if (cursorY - item.leading < bottomY) {
      pushPage(pages.length + 1);
    }
    if (item.isRule) {
      cmds.push(
        `0.82 0.85 0.90 RG 0.6 w ${marginX} ${cursorY - 2} m ${pageWidth - marginX} ${cursorY - 2} l S 0 0 0 RG`,
      );
      cursorY -= item.leading;
      continue;
    }
    if (item.text) {
      cmds.push(
        `BT /${item.font} ${item.size} Tf ${marginX} ${cursorY} Td (${escapePdfText(item.text)}) Tj ET`,
      );
    }
    cursorY -= item.leading;
  }

  if (cmds.length > 0 || pages.length === 0) {
    pushPage(pages.length + 1);
  }

  return assemblePdfDocument(
    pages.map((s) => [s]),
    pageWidth,
    pageHeight,
  );
}

export interface PdfTableColumn {
  header: string;
  weight?: number;
}

export interface PdfTableSection {
  heading: string;
  subtitle?: string;
  columns: PdfTableColumn[];
  rows: string[][];
}

export interface PdfTableDocumentInput {
  title: string;
  subtitle?: string;
  metaLines?: string[];
  tables: PdfTableSection[];
}

function assemblePdfDocument(pagesCmds: string[][], pageWidth: number, pageHeight: number): Buffer {
  // Assemble PDF objects:
  // 1: Catalog, 2: Pages, 3: Font Helvetica (F1), 4: Font Helvetica-Bold (F2),
  // then pairs of (Page, ContentStream) starting at obj 5.
  const pages = pagesCmds.map((cmds) => cmds.join('\n'));
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  for (let i = 0; i < pages.length; i++) {
    pageObjNums.push(5 + i * 2);
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`,
  );
  objects.push(
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
  );
  objects.push(
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`,
  );

  for (let i = 0; i < pages.length; i++) {
    const pageObjId = 5 + i * 2;
    const contentObjId = pageObjId + 1;
    const streamData = pages[i];
    const streamLen = Buffer.byteLength(streamData, 'latin1');

    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamData}\nendstream\nendobj\n`,
    );
  }

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += obj;
  }

  const xrefOffset = Buffer.byteLength(body, 'latin1');
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += `0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body + xref + trailer, 'latin1');
}

function fitPdfCell(value: string, maxChars: number): string {
  const clean = toPdfAscii(value);
  if (!clean) return '-';
  if (clean.length <= maxChars) return clean;
  if (maxChars <= 3) return clean.slice(0, maxChars);
  return `${clean.slice(0, maxChars - 3).trimEnd()}...`;
}

/**
 * Generates a landscape A4 PDF 1.4 binary with formatted tabular sections,
 * automatic page breaks, repeated table headers, and consistent page footers.
 */
export function buildTablePdfBuffer(input: PdfTableDocumentInput): Buffer {
  const pageWidth = 842; // Landscape A4 width in pt
  const pageHeight = 595; // Landscape A4 height in pt
  const marginX = 32;
  const usableWidth = pageWidth - marginX * 2;
  const topY = 556;
  const bottomY = 44;
  const headerHeight = 18;
  const rowHeight = 16;

  const pages: string[][] = [];
  let cmds: string[] = [];
  let cursorY = topY;

  const startNewPage = () => {
    if (cmds.length > 0 || pages.length === 0) {
      pages.push(cmds);
    }
    cmds = [];
    cursorY = topY;
  };

  const ensureSpace = (neededHeight: number): boolean => {
    if (cursorY - neededHeight < bottomY) {
      startNewPage();
      return true;
    }
    return false;
  };

  // Document Title Block
  for (const line of wrapText(input.title, 92)) {
    ensureSpace(20);
    cmds.push(`0.06 0.12 0.24 rg BT /F2 15 Tf ${marginX} ${cursorY} Td (${escapePdfText(line)}) Tj ET`);
    cursorY -= 20;
  }
  if (input.subtitle) {
    for (const line of wrapText(input.subtitle, 130)) {
      ensureSpace(14);
      cmds.push(`0.28 0.34 0.44 rg BT /F1 9.5 Tf ${marginX} ${cursorY} Td (${escapePdfText(line)}) Tj ET`);
      cursorY -= 14;
    }
  }
  if (input.metaLines && input.metaLines.length > 0) {
    for (const meta of input.metaLines) {
      for (const line of wrapText(meta, 140)) {
        ensureSpace(12);
        cmds.push(`0.38 0.44 0.54 rg BT /F1 8.5 Tf ${marginX} ${cursorY} Td (${escapePdfText(line)}) Tj ET`);
        cursorY -= 12;
      }
    }
  }
  cmds.push(
    `0.82 0.85 0.90 RG 0.8 w ${marginX} ${cursorY - 2} m ${pageWidth - marginX} ${cursorY - 2} l S 0 0 0 RG`,
  );
  cursorY -= 14;

  for (const section of input.tables) {
    const colCount = Math.max(1, section.columns.length);
    const totalWeight = section.columns.reduce((sum, col) => sum + (col.weight ?? 1), 0) || colCount;
    const colWidths = section.columns.map((col) => ((col.weight ?? 1) / totalWeight) * usableWidth);
    const colOffsets: number[] = [];
    let accX = marginX;
    for (const w of colWidths) {
      colOffsets.push(accX);
      accX += w;
    }

    const headingExtra = section.subtitle ? 12 : 0;
    ensureSpace(18 + headingExtra + headerHeight + rowHeight);

    cmds.push(
      `0.06 0.12 0.24 rg BT /F2 11 Tf ${marginX} ${cursorY} Td (${escapePdfText(section.heading)}) Tj ET`,
    );
    cursorY -= 15;

    if (section.subtitle) {
      cmds.push(
        `0.38 0.44 0.54 rg BT /F1 8.5 Tf ${marginX} ${cursorY} Td (${escapePdfText(section.subtitle)}) Tj ET`,
      );
      cursorY -= 12;
    }

    const drawHeaderBar = () => {
      const rectBottom = cursorY - headerHeight + 4;
      cmds.push(`0.11 0.31 0.85 rg ${marginX} ${rectBottom} ${usableWidth} ${headerHeight} re f`);
      for (let c = 0; c < section.columns.length; c++) {
        const maxChars = Math.max(4, Math.floor((colWidths[c] - 8) / 4.8));
        const label = fitPdfCell(section.columns[c].header, maxChars);
        const textX = colOffsets[c] + 4;
        const textY = rectBottom + 5;
        cmds.push(`1 1 1 rg BT /F2 8 Tf ${textX.toFixed(2)} ${textY.toFixed(2)} Td (${escapePdfText(label)}) Tj ET`);
      }
      cursorY -= headerHeight + 2;
    };

    drawHeaderBar();

    if (section.rows.length === 0) {
      ensureSpace(rowHeight);
      cmds.push(
        `0.42 0.47 0.55 rg BT /F1 8.5 Tf ${marginX + 4} ${cursorY - 8} Td (No records available.) Tj ET`,
      );
      cursorY -= rowHeight + 8;
      continue;
    }

    for (let r = 0; r < section.rows.length; r++) {
      const wrappedToNewPage = ensureSpace(rowHeight);
      if (wrappedToNewPage) {
        cmds.push(
          `0.30 0.36 0.46 rg BT /F2 9.5 Tf ${marginX} ${cursorY} Td (${escapePdfText(`${section.heading} (continued)`)}) Tj ET`,
        );
        cursorY -= 13;
        drawHeaderBar();
      }

      const rectBottom = cursorY - rowHeight + 3;
      if (r % 2 === 1) {
        cmds.push(`0.96 0.97 0.99 rg ${marginX} ${rectBottom} ${usableWidth} ${rowHeight} re f`);
      }
      const row = section.rows[r];
      for (let c = 0; c < section.columns.length; c++) {
        const maxChars = Math.max(4, Math.floor((colWidths[c] - 8) / 4.4));
        const cell = fitPdfCell(row[c] ?? '', maxChars);
        const textX = colOffsets[c] + 4;
        const textY = rectBottom + 4.5;
        cmds.push(
          `0.12 0.16 0.23 rg BT /F1 7.8 Tf ${textX.toFixed(2)} ${textY.toFixed(2)} Td (${escapePdfText(cell)}) Tj ET`,
        );
      }
      cmds.push(
        `0.88 0.90 0.94 RG 0.4 w ${marginX} ${rectBottom} m ${pageWidth - marginX} ${rectBottom} l S 0 0 0 RG`,
      );
      cursorY -= rowHeight;
    }

    cursorY -= 14;
  }

  if (cmds.length > 0 || pages.length === 0) {
    pages.push(cmds);
  }

  const totalPages = pages.length;
  const finalized = pages.map((pageCmds, idx) => [
    ...pageCmds,
    `0.42 0.47 0.55 rg BT /F1 8 Tf ${marginX} 24 Td (${escapePdfText(`CollegeNepal Data Export | Page ${idx + 1} of ${totalPages}`)}) Tj ET`,
  ]);

  return assemblePdfDocument(finalized, pageWidth, pageHeight);
}
