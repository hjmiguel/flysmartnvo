const change = 'change_before_departure';
const refund = 'refund_before_departure';
const bagLabels = { carry_on: 'bagagem de mão', checked: 'bagagem de porão', personal_item: 'artigo pessoal' };

export function snapshotFareConditions(conditions) {
  function rule(value) {
    if (typeof value?.allowed !== 'boolean') return null;
    return { allowed: value.allowed, penalty_amount: value.penalty_amount ?? null, penalty_currency: value.penalty_currency ?? null };
  }
  return { [change]: rule(conditions?.[change]), [refund]: rule(conditions?.[refund]) };
}

export function snapshotBags(passengers) {
  return (passengers || []).map(({ baggages }) => (baggages || []).filter(({ type, quantity }) =>
    bagLabels[type] && Number.isInteger(quantity) && quantity >= 0
  ).map(({ type, quantity }) => ({ type, quantity })));
}

function bagRule(items, type) {
  if (!items.length) return null;
  const quantities = items.map((bags) => bags.find((bag) => bag.type === type)?.quantity);
  if (quantities.some((quantity) => !Number.isInteger(quantity))) return null;
  const min = Math.min(...quantities);
  const max = Math.max(...quantities);
  return min === max ? `${bagLabels[type]}: ${min} ${min === 1 ? 'peça' : 'peças'} por viajante`
    : `${bagLabels[type]}: ${min}–${max} peças por viajante`;
}

function describeRule(rule) {
  if (typeof rule?.allowed !== 'boolean') return 'A companhia não informou esta condição.';
  if (!rule.allowed) return 'Não permitido pela tarifa.';
  if (rule.penalty_amount === null || rule.penalty_amount === undefined || !/^[A-Z]{3}$/.test(rule.penalty_currency || '')) {
    return 'Permitido. A companhia ainda não informou a taxa aplicável.';
  }
  const value = Number(rule.penalty_amount);
  if (!Number.isFinite(value) || value < 0) return 'Permitido. Confirme a taxa com a FlySmart.';
  return value === 0 ? 'Permitido sem penalização informada.'
    : `Permitido. Penalização informada: ${value.toLocaleString('pt-PT', { style: 'currency', currency: rule.penalty_currency })}.`;
}

function route(segment) {
  const from = segment.departure_code || segment.origin?.iata_code;
  const to = segment.arrival_code || segment.destination?.iata_code;
  return from && to ? `${from} - ${to}` : 'Trajecto';
}

export function describeFareConditions(itinerary, order) {
  let saved = itinerary;
  if (typeof saved === 'string') {
    try { saved = JSON.parse(saved); } catch { saved = []; }
  }
  const savedSlices = Array.isArray(saved) ? saved.map((slice) =>
    (Array.isArray(slice) ? slice : Array.isArray(slice?.segments) ? slice.segments : [slice]).filter(Boolean)
  ).filter((slice) => slice.length) : [];
  const hasOrder = Boolean(order);
  const rules = hasOrder ? order.conditions : savedSlices[0]?.[0]?.fare_conditions;
  const fare = [
    { label: 'Alterações antes da partida', description: describeRule(rules?.[change]) },
    { label: 'Cancelamento e reembolso antes da partida', description: describeRule(rules?.[refund]) },
  ];
  const slices = hasOrder && order.slices?.length ? order.slices.map((slice) => slice.segments) : savedSlices;
  const baggage = [];
  for (const [index, segments] of slices.entries()) {
    const rule = hasOrder ? order.slices?.[index]?.conditions?.[change] : segments[0]?.slice_change;
    if (slices.length > 1 && typeof rule?.allowed === 'boolean') {
      fare.push({ label: `Alteração apenas da ${index === 0 ? 'ida' : index === 1 ? 'volta' : 'etapa ' + (index + 1)}`, description: describeRule(rule) });
    }
    for (const segment of segments) {
      const items = Array.isArray(segment.passengers) ? snapshotBags(segment.passengers) : segment.baggage_by_traveler || [];
      const allowances = Object.keys(bagLabels).flatMap((type) => {
        const rule = bagRule(items, type);
        return rule ? [rule] : [];
      });
      const details = allowances.length ? allowances.join('; ')
        : Number.isInteger(segment.baggage) ? `Bagagem de porão indicada na oferta: ${segment.baggage} peças.`
          : 'Franquia por confirmar com a companhia.';
      baggage.push({ label: route(segment), description: details });
    }
  }
  return {
    fare, baggage, confirmed: hasOrder,
    notes: [
      'Uma alteração pode incluir diferença de tarifa, além da penalização indicada.',
      'Para condições após a partida, não comparência e limites de peso e dimensões da bagagem, consulte a FlySmart ou a companhia.',
    ],
  };
}
