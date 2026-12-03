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
  version?: number;
  accounts: ExpressAccount[];
  useSystemRules: boolean;
  unsupportedWarehouses: string[];
}

const storageKey = 'tiantu-express-accounts-local-v1';
const settingsVersion = 2;

export const uparcelExpressConfig = {
  platform: 'Uparcel',
  expressType: '美线',
  shippingAccount: 'chanpinbutianmei@tttxex.com',
};

export function getExpressPlatformName(platform: string) {
  return platform.trim().toLowerCase() === uparcelExpressConfig.platform.toLowerCase()
    ? uparcelExpressConfig.platform
    : platform;
}

const uparcelAccount: ExpressAccount = {
  id: 'demo-uparcel',
  platform: uparcelExpressConfig.platform,
  weightType: '重量',
  automatic: false,
  enabled: true,
  channels: [],
  postalPrefixes: [],
};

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
    if (saved) {
      const settings = JSON.parse(saved) as ExpressAccountSettings | null;
      if (settings && Array.isArray(settings.accounts)) {
        if ((settings.version ?? 1) >= settingsVersion) return settings;

        const hasUparcel = settings.accounts.some((account) =>
          account.id === uparcelAccount.id || getExpressPlatformName(account.platform) === uparcelAccount.platform,
        );
        return {
          ...settings,
          version: settingsVersion,
          accounts: hasUparcel ? settings.accounts : [...settings.accounts, uparcelAccount],
        };
      }
    }
  } catch {
    // The demo remains usable if browser storage is unavailable.
  }
  return {
    version: settingsVersion,
    accounts: [...seedPlatforms.map(([platform, enabled, weightType = '重量'], index): ExpressAccount => ({
      id: `demo-${index + 1}`,
      platform,
      enabled,
      weightType,
      automatic: false,
      channels: demoChannels[index] ?? [],
      postalPrefixes: [],
    })), uparcelAccount],
    useSystemRules: true,
    unsupportedWarehouses: [],
  };
}

export function saveExpressAccountSettings(settings: ExpressAccountSettings) {
  localStorage.setItem(storageKey, JSON.stringify(settings));
}
