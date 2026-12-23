// Port-of-departure options reused by waybill / receivable lists and filters.
export const DEPARTURE_PORTS = ['盐田港', '青岛港', '上海港', '宁波港'];

export const departureAirportKey = 'tiantu-departure-airports-v1';
const demoAirports = ['深圳宝安国际机场', '广州白云国际机场', '上海浦东国际机场'];
const seaPorts = ['盐田', '南沙', '蛇口', '上海', '宁波', '厦门', '青岛'];

export function departureAirports(): string[] {
  const saved: unknown = JSON.parse(globalThis.localStorage?.getItem(departureAirportKey) ?? 'null');
  return Array.isArray(saved) && saved.every(item => typeof item === 'string') ? saved : demoAirports;
}

export function departureOptions() {
  return [...seaPorts, ...departureAirports()];
}

export function departureCode(value: string) {
  const name = value.trim();
  const short = name.replace(/港$/, '');
  return seaPorts.includes(short) ? short : name;
}

export function departureLabel(value: string) {
  return seaPorts.includes(value) ? value + '港' : value;
}

// Page display fallback required by the PRD; exports keep an empty cell instead.
export function departurePortText(value?: string | null) {
  const text = value?.trim();
  return text ? text : '--';
}
