import { jsPDF } from 'jspdf';
import sharp from 'sharp';

const logoBase = 'https://assets.duffel.com/img/airlines/for-light-background/full-color-logo/';
const ink = '#0f172a';
const muted = '#475569';
const blue = '#1e40af';
const margin = 18;
const bodyWidth = 210 - 2 * margin;
const pageEnd = 270;

function list(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value : [];
}

export function ticketNumbers(value) {
  return [...new Set(list(value).flatMap((ticket) => {
    const number = typeof ticket === 'string' ? ticket : ticket?.unique_identifier;
    return typeof number === 'string' && number.trim() ? [number.trim()] : [];
  }))];
}

function airline(segment) {
  const carrier = segment.marketing_carrier || segment.operating_carrier;
  const code = (segment.img || carrier?.iata_code || '').toUpperCase();
  return {
    code: /^[A-Z0-9]{2}$/.test(code) && code !== 'XX' ? code : null,
    name: segment.airline || carrier?.name || 'Companhia aérea',
  };
}

function airport(segment, departing) {
  const key = departing ? 'departure' : 'arrival';
  const place = departing ? segment.origin : segment.destination;
  const timestamp = departing ? segment.departing_at || segment.departureAt : segment.arriving_at || segment.arrivalAt;
  const date = segment[`${key}_date`] || timestamp?.slice(0, 10) || '';
  const hour = (segment[`${key}_time`] || timestamp?.slice(11, 16) || '').slice(0, 5);
  return {
    code: segment[`${key}_code`] || place?.iata_code || place?.iataCode,
    name: segment[`${key}_airport`] || place?.name,
    terminal: segment[`${key}_terminal`] || (departing ? segment.origin_terminal : segment.destination_terminal),
    schedule: [/^\d{4}-\d\d-\d\d$/.test(date) && date.split('-').reverse().join('/'), hour].filter(Boolean).join(' às '),
  };
}

async function downloadLogo(code, read = fetch) {
  try {
    const response = await read(`${logoBase}${code}.svg`, {
      redirect: 'error', signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const data = Buffer.from(await response.arrayBuffer());
    if (!data.length || data.length > 512_000) return null;
    return await sharp(data, { limitInputPixels: 16_000_000 })
      .resize(180, 100, { fit: 'contain', background: 'white' }).flatten({ background: 'white' }).png().toBuffer();
  } catch {
    return null;
  }
}

export async function createTicketPdf({ id, bookingReference, tickets, itinerary, conditions }, fetchLogo = fetch) {
  const slices = list(itinerary).map((slice) =>
    (Array.isArray(slice) ? slice : Array.isArray(slice?.segments) ? slice.segments : [slice])
      .filter((segment) => segment && typeof segment === 'object')
  ).filter((slice) => slice.length);
  const codes = [...new Set(slices.flat().map((segment) => airline(segment).code).filter(Boolean))];
  const logos = new Map(await Promise.all(codes.map(async (code) => [code, await downloadLogo(code, fetchLogo)])));
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const reference = id.slice(0, 8).toUpperCase();
  pdf.setProperties({ title: `Bilhete electrónico FlySmart ${reference}`, creator: 'FlySmart' });
  let y = margin;

  function font(size, bold, color) {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
  }

  function text(value, { size = 11, bold = false, color = ink, width = bodyWidth } = {}) {
    font(size, bold, color);
    const lines = pdf.splitTextToSize(value, width);
    pdf.text(lines, margin, y, { baseline: 'top', lineHeightFactor: 1.3 });
    y += lines.length * size * 0.46;
  }

  function pageSpace(height) {
    if (y + height <= pageEnd) return;
    pdf.addPage();
    y = margin;
    text(`FlySmart  /  Pedido ${reference}`, { size: 10, bold: true, color: blue });
    y += 4;
  }

  text('FLYSMART', { size: 11, bold: true, color: blue });
  y += 4;
  text('Bilhete electrónico', { size: 24, bold: true });
  text(`Pedido ${reference}  |  Bilhete de teste`, { color: muted });
  y += 7;

  pdf.setFillColor('#eff6ff').roundedRect(margin, y, bodyWidth, 15, 2, 2, 'F');
  font(10, true, blue);
  pdf.text('LOCALIZADOR DA COMPANHIA', margin + 4, y + 5);
  font(13, true, ink);
  pdf.text(bookingReference || 'Por confirmar', margin + 4, y + 11);
  y += 21;
  for (const number of tickets) {
    pageSpace(10);
    text(`Número do bilhete: ${number}`, { bold: true });
    y += 3;
  }
  y += 6;
  pageSpace(21);
  text('Itinerário', { size: 16, bold: true });
  text('Os horários são locais em cada aeroporto.', { size: 10, color: muted });
  y += 5;

  if (!slices.length) text('O itinerário ainda não está disponível.', { color: muted });
  for (const [sliceIndex, segments] of slices.entries()) {
    const origin = airport(segments[0], true).code;
    const destination = airport(segments.at(-1), false).code;
    const label = sliceIndex === 0 ? 'Ida' : sliceIndex === 1 ? 'Regresso' : `Trajecto ${sliceIndex + 1}`;
    pageSpace(44);
    text([label, [origin, destination].filter(Boolean).join(' - ')].filter(Boolean).join('  |  '), { size: 13, bold: true, color: blue });
    y += 3;
    for (const segment of segments) {
      const carrier = airline(segment);
      const departure = airport(segment, true);
      const arrival = airport(segment, false);
      const number = segment.flight_no || segment.marketing_carrier_flight_number || segment.operating_carrier_flight_number;
      const flight = number && [carrier.code && !String(number).startsWith(carrier.code) ? carrier.code : null, number].filter(Boolean).join(' ');
      const heading = [carrier.name, flight && `Voo ${flight}`].filter(Boolean).join('  |  ');
      const placeLine = (label, place) => [`${label}  ${[place.code, place.name].filter(Boolean).join(' - ') || 'Aeroporto por confirmar'}`,
        place.schedule || 'Horário por confirmar', place.terminal && `Terminal ${place.terminal}`].filter(Boolean).join('  |  ');
      const rows = [placeLine('Partida', departure), placeLine('Chegada', arrival)];
      const logo = logos.get(carrier.code);
      font(11, true, ink);
      const headingLines = pdf.splitTextToSize(heading, bodyWidth - (logo ? 34 : 0)).length;
      font(10, false, muted);
      const rowLines = rows.reduce((total, row) => total + pdf.splitTextToSize(row, bodyWidth).length, 0);
      pageSpace(Math.max(headingLines * 5.06, logo ? 17 : 0) + rowLines * 4.6 + 9);
      const top = y;
      text(heading, { bold: true, width: bodyWidth - (logo ? 34 : 0) });
      if (logo) pdf.addImage(new Uint8Array(logo), 'PNG', 210 - margin - 27, top, 27, 15, carrier.code);
      y = Math.max(y + 2, top + (logo ? 17 : 0));
      for (const row of rows) text(row, { size: 10, color: muted });
      y += 4;
      pdf.setDrawColor('#e2e8f0').line(margin, y, 210 - margin, y);
      y += 5;
    }
    y += 3;
  }

  if (conditions) {
    pageSpace(30);
    text('Condições da tarifa', { size: 16, bold: true });
    if (!conditions.confirmed) {
      text('Informação da oferta guardada, quando disponível.', { size: 10, color: muted });
    }
    y += 4;
    for (const { label, description } of [...conditions.fare, ...conditions.baggage]) {
      pageSpace(20);
      text(label, { size: 11, bold: true });
      text(description, { size: 10, color: muted });
      y += 3;
    }
    for (const note of conditions.notes) {
      pageSpace(15);
      text(note, { size: 10, color: muted });
      y += 3;
    }
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    font(9, false, muted);
    pdf.text('FlySmart  |  Ambiente de teste', margin, 283);
    pdf.text(`${page} / ${pages}`, 210 - margin, 283, { align: 'right' });
  }
  return pdf.output('arraybuffer');
}
