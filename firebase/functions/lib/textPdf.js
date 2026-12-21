'use strict';

function escapePdfText(s) {
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '?');
}

/**
 * Simple one-column PDF so attachments do not depend on Apps Script HTML conversion.
 * @param {string[]} lines
 * @returns {string} base64
 */
function buildTextPdfBase64(lines) {
  const pageW = 612;
  const pageH = 792;
  const margin = 48;
  const lineH = 14;
  const usable = pageH - margin * 2;
  const perPage = Math.max(1, Math.floor(usable / lineH));
  const pages = [];
  const src = (lines || []).map((l) => String(l || ''));
  if (!src.length) src.push('No attendance to report.');

  for (let i = 0; i < src.length; i += perPage) {
    pages.push(src.slice(i, i + perPage));
  }

  const objects = [];
  function add(body) {
    objects.push(body);
    return objects.length;
  }

  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds = [];

  pages.forEach((pageLines) => {
    const text = pageLines
      .map((line, idx) => {
        const y = pageH - margin - idx * lineH;
        return `1 0 0 1 ${margin} ${y} Tm (${escapePdfText(line)}) Tj`;
      })
      .join('\n');
    const stream = `BT\n/F1 10 Tf\n${text}\nET`;
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = add(
      `<< /Type /Page /Parent PAGES /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  const kids = pageIds.map((id) => `${id} 0 R`).join(' ');
  const pagesId = add(`<< /Type /Pages /Kids [${kids}] /Count ${pageIds.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    const fixed = body.replace('Parent PAGES', `/Parent ${pagesId} 0 R`);
    pdf += `${i + 1} 0 obj\n${fixed}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'utf8').toString('base64');
}

module.exports = { buildTextPdfBase64 };
