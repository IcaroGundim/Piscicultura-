import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export type RGB = [number, number, number];
export const ink: RGB = [17, 48, 64],
  teal: RGB = [6, 108, 101],
  muted: RGB = [75, 101, 115],
  mist: RGB = [237, 247, 245],
  white: RGB = [255, 255, 255],
  negative: RGB = [164, 53, 39],
  line: RGB = [211, 227, 228];
export const fmt = (value: number, digits = 2) =>
  value.toLocaleString('pt-BR', { maximumFractionDigits: digits });
export const money = (value: number) =>
  (value < 0 ? '-R$ ' : 'R$ ') +
  Math.abs(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const tankNumber = (id: number) => String(id).padStart(2, '0');
export const rgb = (hex: string): RGB =>
  /^#[0-9a-f]{6}$/i.test(hex)
    ? ([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB)
    : teal;

// Helvetica includes Portuguese and superscripts in WinAnsi. Normalize unsupported punctuation.
function printable(text: string) {
  return text
    .normalize('NFC')
    .replace(/→/g, ' > ')
    .replace(/[–—−]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\xff\n]/gu, ' ');
}
type Pair = [string, string];
type TableOptions = {
  right?: number[];
  widths: number[];
  total?: string[];
  color?: RGB;
  compact?: boolean;
};
export class Report {
  readonly doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  readonly date = new Date();
  private chapters: { title: string; page: number }[] = [];
  y = 0;
  constructor(
    readonly title: string,
    readonly unit = ''
  ) {
    this.doc.setProperties({
      title: title + ' · ' + unit,
      author: 'Manati',
      subject: 'Piscicultura',
    });
    this.doc.setLanguage('pt-BR');
  }
  text(
    value: string,
    x: number,
    y: number,
    size = 10,
    color: RGB = ink,
    bold = false,
    align: 'left' | 'right' | 'center' = 'left',
    width = 182
  ) {
    const doc = this.doc;
    const label = printable(value);
    doc
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(...color);
    const w = doc.getTextWidth(label);
    if (w > width) doc.setFontSize((size * width) / w);
    doc.text(label, x, y, { align });
  }
  box(x: number, y: number, w: number, h: number, fill: RGB, r = 2) {
    this.doc.setFillColor(...fill).roundedRect(x, y, w, h, r, r, 'F');
  }
  rule(y: number, x = 14, end = 196) {
    this.doc
      .setDrawColor(...line)
      .setLineWidth(0.25)
      .line(x, y, end, y);
  }
  chapter(title: string, description: string) {
    if (this.chapters.length) this.doc.addPage();
    this.chapters.push({ title, page: this.doc.getNumberOfPages() });
    this.text(title, 14, 34, 21, ink, true);
    this.text(description, 14, 41, 9.5, muted);
    this.y = 48;
  }
  ensure(height: number) {
    if (this.y + height > 278) {
      this.doc.addPage();
      this.y = 31;
    }
  }
  heading(title: string, color: RGB = teal) {
    this.box(14, this.y, 1.3, 5, color, 0.6);
    this.text(title, 18, this.y + 4.2, 12, ink, true);
    this.y += 9;
  }
  metrics(items: Pair[]) {
    this.ensure(32);
    const w = 182 / items.length;
    this.box(14, this.y, 182, 24, mist, 3);
    items.forEach(([label, value], i) => {
      const x = 14 + i * w;
      if (i)
        this.doc
          .setDrawColor(...line)
          .setLineWidth(0.3)
          .line(x, this.y + 5, x, this.y + 19);
      this.text(label, x + 4, this.y + 8, 8.5, muted, false, 'left', w - 8);
      this.text(
        value,
        x + 4,
        this.y + 17,
        14,
        value.startsWith('-') && value !== '-' ? negative : teal,
        true,
        'left',
        w - 8
      );
    });
    this.y += 32;
  }
  bars(
    title: string,
    items: { label: string; value: number; color: RGB }[],
    format: (n: number) => string
  ) {
    if (!items.length) return;
    const sum = items.reduce((a, b) => a + b.value, 0);
    this.ensure(15 + items.length * 9);
    this.heading(title);
    for (const item of items) {
      const share = sum ? item.value / sum : 0;
      this.text(item.label, 14, this.y + 4, 9, ink, false, 'left', 54);
      this.box(71, this.y + 1, 61, 3, line, 1);
      if (share > 0) this.box(71, this.y + 1, 61 * share, 3, item.color, Math.min(1, 30 * share));
      this.text(format(item.value), 173, this.y + 4, 9, ink, true, 'right', 38);
      this.text(fmt(100 * share, 1) + '%', 196, this.y + 4, 9, muted, false, 'right', 21);
      this.y += 9;
    }
    this.y += 5;
  }
  table(
    title: string,
    headers: string[],
    rows: string[][],
    { right = [], widths, total, color = teal, compact = false }: TableOptions
  ) {
    if (!rows.length) return;
    const doc = this.doc;
    const pad = compact ? 1.45 : 2.15;
    const font = compact ? 8.5 : 9;
    const widthsSum = widths.reduce((a, b) => a + b, 0);
    // Reserve the section heading, column labels and first record together.
    doc.setFont('helvetica', 'normal').setFontSize(font);
    const height = (row: string[]) =>
      Math.max(
        ...row.map(
          (cell, i) =>
            doc.splitTextToSize(printable(cell), (182 * widths[i]) / widthsSum - 2 * pad).length
        )
      ) *
        font *
        0.41 +
      2 * pad;
    const headHeight = 11 + height(headers);
    const firstRows = rows.slice(0, 3).reduce((h, row) => h + height(row), headHeight);
    // Keep short tables together. Long lists can use the remaining space.
    let needed = firstRows;
    if (rows.length <= 20) {
      const full = rows.slice(3).reduce((h, row) => h + height(row), firstRows) + (total ? 10 : 0);
      if (full < 110 || rows.length <= 3) needed = full;
    }
    this.ensure(needed);
    const start = this.y;
    autoTable(doc, {
      startY: start + 9,
      margin: { left: 14, right: 14, top: 40, bottom: 19 },
      theme: 'plain',
      rowPageBreak: 'avoid',
      showHead: 'everyPage',
      showFoot: 'lastPage',
      head: [headers],
      body: rows.map((row) => row.map(printable)),
      foot: total ? [total] : [],
      styles: {
        font: 'helvetica',
        fontSize: font,
        cellPadding: pad,
        textColor: ink,
        valign: 'middle',
        overflow: 'linebreak',
      },
      headStyles: { fillColor: [21, 75, 85], textColor: white, fontSize: 8.2, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [242, 247, 248] },
      footStyles: { fillColor: mist, textColor: teal, fontStyle: 'bold' },
      columnStyles: Object.fromEntries(
        widths.map((w, i) => [i, { cellWidth: (182 * w) / widthsSum }])
      ),
      didParseCell: ({ cell, column, section }) => {
        if (right.includes(column.index)) cell.styles.halign = 'right';
        if (right.includes(column.index) && /^-(R\$|\d)/.test(cell.text[0]))
          cell.styles.textColor = negative;
        if (section === 'body' && column.index === 0) cell.styles.fontStyle = 'bold';
      },
      willDrawPage: ({ pageNumber }) => {
        this.y = pageNumber === 1 ? start : 31;
        this.heading(title + (pageNumber > 1 ? '  ·  continuação' : ''), color);
      },
      didDrawPage: ({ cursor }) => {
        this.y = (cursor?.y ?? this.y) + 8;
      },
    });
  }
  finish(prefix: string, indexY?: number) {
    const { doc, date, unit } = this;
    const pages = doc.getNumberOfPages();
    const stamp =
      date.toLocaleDateString('pt-BR') +
      '  ·  ' +
      date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      const current = this.chapters.filter((c) => c.page <= i).at(-1)!;
      this.box(14, 10, 8, 8, teal, 3.8);
      doc
        .setFillColor(...white)
        .ellipse(17.7, 14, 2.1, 1.15, 'F')
        .triangle(19, 14, 20.6, 12.8, 20.6, 15.2, 'F');
      doc.setFillColor(...teal).circle(16.7, 13.8, 0.24, 'F');
      this.text('Manati', 24, 16, 15, teal, true);
      this.text(unit, 49, 15.6, 10, muted, false, 'left', 60);
      this.text(
        i === current.page ? this.title : current.title + '  ·  continuação',
        196,
        15.6,
        9,
        teal,
        true,
        'right',
        83
      );
      this.rule(22);
      this.rule(282);
      this.text('Emitido em ' + stamp, 14, 289, 8, muted);
      if (i > 1) {
        this.text('Voltar ao início', 105, 289, 8, teal, true, 'center');
        doc.link(88, 284, 34, 8, { pageNumber: 1 });
      }
      this.text('Página ' + i + ' de ' + pages, 196, 289, 8, muted, true, 'right');
    }
    if (indexY && pages > 1) {
      doc.setPage(1);
      const list = this.chapters.slice(1);
      const w = 182 / list.length;
      this.rule(indexY);
      list.forEach(({ title, page }, i) => {
        const x = 14 + i * w;
        this.text(
          title + '   /   ' + tankNumber(page),
          x,
          indexY + 6,
          9,
          teal,
          true,
          'left',
          w - 4
        );
        doc.link(x, indexY + 1, w, 8, { pageNumber: page });
      });
    }
    const slug = unit
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '_');
    const day = [
      date.getFullYear(),
      tankNumber(date.getMonth() + 1),
      tankNumber(date.getDate()),
    ].join('-');
    doc.save(prefix + (slug ? '_' + slug : '') + '_' + day + '.pdf');
  }
}
