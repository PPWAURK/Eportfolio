export const photoUploadOptions = [
  { key: 'italy', countryKey: 'italy', countryLabel: '意大利', label: '威尼斯 / 米兰 / 加尔达湖' },
  { key: 'nice', countryKey: 'france', countryLabel: '法国', label: '尼斯 / 蔚蓝海岸' },
  { key: 'strasbourg', countryKey: 'france', countryLabel: '法国', label: '斯特拉斯堡' },
  { key: 'paris', countryKey: 'france', countryLabel: '法国', label: '巴黎' },
  { key: 'mont-saint-michel', countryKey: 'france', countryLabel: '法国', label: '圣米歇尔山' },
  { key: 'spain', countryKey: 'spain', countryLabel: '西班牙', label: '巴塞罗那与山城' },
  { key: 'chine', countryKey: 'china', countryLabel: '中国', label: '街巷与夜色' },
] as const;

export type PhotoUploadLocationKey = (typeof photoUploadOptions)[number]['key'];

export function photoUploadLocation(key: string) {
  return photoUploadOptions.find((location) => location.key === key);
}
