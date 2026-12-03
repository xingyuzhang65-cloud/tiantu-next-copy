export interface ExpressChannel {
  id: string;
  name: string;
  carrier: string;
  port: string;
  country: string;
  demoRate: number;
}

export interface ExpressAccount {
  id: string;
  platform: string;
  weightType: '重量' | '邮编';
  automatic: boolean;
  enabled: boolean;
  channels: ExpressChannel[];
  postalPrefixes: string[];
}

export interface ExpressAccountSettings {
  accounts: ExpressAccount[];
  useSystemRules: boolean;
  unsupportedWarehouses: string[];
}

const storageKey = 'tiantu-express-accounts-local-v1';

const seedPlatforms: [string, boolean, ExpressAccount['weightType']?][] = [
  ['DNA', true], ['佳邮ShipOS', false], ['Dragon', true], ['佳邮', false],
  ['在窗', false], ['ups', true], ['纽酷', true], ['cheaperparcel', false],
  ['ups', true], ['ups', false], ['永达', false], ['SKYE', false, '邮编'],
  ['SKYE', true], ['环洋', true], ['晓运', false, '邮编'], ['进取', true], ['中盟', true],
];

const demoChannels: Record<number, ExpressChannel[]> = {
  2: [{ id: 'dragon-ground', name: 'UPS Ground', carrier: 'UPS', port: '洛杉矶', country: '美国', demoRate: 1.25 }],
  5: [{ id: 'ups-ground', name: 'UPS Ground', carrier: 'UPS', port: '长滩', country: '美国', demoRate: 1.4 }],
  6: [{ id: 'niuku-home', name: 'FedEx Home Delivery', carrier: 'FedEx', port: '纽约', country: '美国', demoRate: 1.6 }],
  15: [{ id: 'jinqv-standard', name: 'UPS Standard', carrier: 'UPS', port: '温哥华', country: '加拿大', demoRate: 1.5 }],
};

export function loadExpressAccountSettings(): ExpressAccountSettings {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) return JSON.parse(saved) as ExpressAccountSettings;
  } catch {
    // The demo remains usable if browser storage is unavailable.
  }
  return {
    accounts: seedPlatforms.map(([platform, enabled, weightType = '重量'], index) => ({
      id: `demo-${index + 1}`,
      platform,
      enabled,
      weightType,
      automatic: false,
      channels: demoChannels[index] ?? [],
      postalPrefixes: [],
    })),
    useSystemRules: true,
    unsupportedWarehouses: [],
  };
}

export function saveExpressAccountSettings(settings: ExpressAccountSettings) {
  localStorage.setItem(storageKey, JSON.stringify(settings));
}
