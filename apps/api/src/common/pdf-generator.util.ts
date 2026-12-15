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

  // Assemble PDF objects:
  // 1: Catalog, 2: Pages, 3: Font Helvetica (F1), 4: Font Helvetica-Bold (F2),
  // then pairs of (Page, ContentStream) starting at obj 5.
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
