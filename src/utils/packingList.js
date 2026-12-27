import { strFromU8, unzipSync } from 'fflate';
import { generateId } from './helpers';

// Reads a supplier packing list (.xlsx) into calculator products. Everything
// happens on-device. Only the sheet XML is unzipped; product photos, which make
// up nearly all of the file size, are never decompressed.

const MAX_FILE_BYTES = 40 * 1024 * 1024;

// Headings are compared in upper case with units, brackets and punctuation removed.
const COLUMNS = {
  itemNo: ['ITEMNO', 'ITEMNUMBER', 'ITEMCODE'],
  description: ['DESCRIPTION', 'ITEMNAME', 'PRODUCTNAME'],
  cartons: ['CTN', 'CTNS', 'CARTONS'],
  packing: ['PACKING', 'PCSCTN', 'QTYCTN'],
  quantity: ['QTY', 'QUANTITY', 'TOTALQTY'],
  unitPrice: ['UNITPRICE', 'PRICE'],
  amount: ['AMOUNT', 'TOTALAMOUNT'],
  totalCbm: ['TOTALCBM', 'TTLCBM'],
};

function normalizeHeading(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/\(.*?\)|（.*?）/g, '')
    .replace(/USD|RMB|CNY/g, '')
    .replace(/[^A-Z]/g, '');
}

function toPositive(value) {
  if (value === undefined || value === null || value === '') return 0;
  const parsed = Number(String(value).replace(/[,\s$]/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function cleanText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function elements(node, name) {
  return Array.from(node.getElementsByTagNameNS('*', name));
}

function parseXml(bytes) {
  const doc = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
  if (elements(doc, 'parsererror').length) throw new Error('Invalid XML');
  return doc;
}

// Text of a string node, ignoring phonetic hints (<rPh>).
function richText(node) {
  return elements(node, 't')
    .filter((t) => t.parentNode.localName !== 'rPh')
    .map((t) => t.textContent)
    .join('');
}

function readRows(sheetBytes, sharedStrings) {
  return elements(parseXml(sheetBytes), 'row').map((row, rowIndex) => {
    const cells = {};
    elements(row, 'c').forEach((cell) => {
      const column = (cell.getAttribute('r') || '').replace(/\d/g, '');
      const type = cell.getAttribute('t');
      const raw = elements(cell, 'v')[0]?.textContent;
      let value;
      if (type === 'inlineStr') value = richText(cell);
      else if (type === 's') value = sharedStrings[Number(raw)];
      else if (type !== 'e') value = raw;
      if (column && value !== undefined && value !== '') cells[column] = value;
    });
    return { number: Number(row.getAttribute('r')) || rowIndex + 1, cells };
  });
}

function findHeader(rows) {
  for (let index = 0; index < Math.min(rows.length, 30); index += 1) {
    const columns = {};
    Object.entries(rows[index].cells).forEach(([letter, value]) => {
      const heading = normalizeHeading(value);
      const key = Object.keys(COLUMNS).find((name) => COLUMNS[name].includes(heading));
      if (key && !columns[key]) columns[key] = letter;
    });
    if (Object.keys(columns).length >= 3) return { index, columns };
  }
  return null;
}

function missingColumns(columns) {
  const missing = [];
  if (!columns.description && !columns.itemNo) missing.push('DESCRIPTION');
  if (!columns.quantity && !(columns.cartons && columns.packing)) missing.push('QTY');
  if (!columns.amount && !columns.unitPrice) missing.push('AMOUNT');
  if (!columns.totalCbm) missing.push('TOTAL CBM');
  return missing;
}

function readProducts(rows, header) {
  const { columns } = header;
  const products = [];
  const skipped = [];
  const warnings = [];

  const headings = Object.values(rows[header.index].cells).join(' ');
  if (/RMB|CNY|[¥￥元]/i.test(headings)) {
    warnings.push('This file looks priced in yuan (RMB). The calculator treats prices as US dollars.');
  }

  rows.slice(header.index + 1).forEach(({ number, cells }) => {
    const get = (key) => cells[columns[key]];
    const isTotal = Object.values(cells).some((v) => /^(grand |sub ?)?total:?$/i.test(cleanText(v)));
    if (isTotal) return;

    const description = cleanText(get('description'));
    const itemNo = cleanText(get('itemNo'));
    const itemName = [description, itemNo].filter(Boolean).join(' · ');

    const cartons = toPositive(get('cartons'));
    const unitPrice = toPositive(get('unitPrice'));
    const quantity = toPositive(get('quantity')) || cartons * toPositive(get('packing'));
    const amount = toPositive(get('amount')) || quantity * unitPrice;
    const cbm = toPositive(get('totalCbm'));

    if (!itemName && !quantity && !amount && !cbm) return;

    const missing = [];
    if (!itemName) missing.push('name');
    if (!quantity) missing.push('quantity');
    if (!amount) missing.push('price');
    if (!cbm) missing.push('CBM');
    if (missing.length) {
      skipped.push({ row: number, name: itemName, reason: `missing ${missing.join(', ')}` });
      return;
    }

    if (unitPrice && Math.abs(quantity * unitPrice - amount) > Math.max(0.05, amount * 0.01)) {
      warnings.push(`Row ${number}: AMOUNT doesn't match QTY × UNIT PRICE. AMOUNT was used.`);
    }

    // The calculator works on a whole line: total goods value, pieces and CBM.
    products.push({
      id: generateId('item'),
      itemName,
      cartonPriceUSD: amount,
      quantityPerCarton: quantity,
      cartonCBM: cbm,
      cartonCount: cartons || 1,
    });
  });

  return { products, skipped, warnings };
}

// Throws an Error whose message is safe to show to the user.
export async function readPackingList(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error('This file is too large (over 40 MB).');

  let sheets;
  try {
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: ({ name }) => name === 'xl/sharedStrings.xml' || /^xl\/worksheets\/[^/]+\.xml$/.test(name),
    });
    const strings = files['xl/sharedStrings.xml']
      ? elements(parseXml(files['xl/sharedStrings.xml']), 'si').map(richText)
      : [];
    sheets = Object.keys(files)
      .filter((name) => name.startsWith('xl/worksheets/'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((name) => readRows(files[name], strings));
    if (!sheets.length) throw new Error('No sheets');
  } catch {
    throw new Error("Couldn't read this file. Open it in Excel and save it as .xlsx, then try again.");
  }

  let missing = null;
  for (const rows of sheets) {
    const header = findHeader(rows);
    if (!header) continue;
    const absent = missingColumns(header.columns);
    if (absent.length) {
      missing = missing || absent;
      continue;
    }
    const result = readProducts(rows, header);
    if (result.products.length || result.skipped.length) return { fileName: file.name, ...result };
  }

  if (missing) throw new Error(`Missing column: ${missing.join(', ')}. Check the headings in your file.`);
  throw new Error('No products found. The file needs DESCRIPTION, QTY, AMOUNT and TOTAL CBM columns.');
}
