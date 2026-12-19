// Port-of-departure options reused by waybill / receivable lists and filters.
export const DEPARTURE_PORTS = ['盐田港', '青岛港', '上海港', '宁波港'];

// Page display fallback required by the PRD; exports keep an empty cell instead.
export function departurePortText(value?: string | null) {
  const text = value?.trim();
  return text ? text : '--';
}
