export const MOBILE_THEME = {
  colors: {
    primary: '#1D4ED8',
    primaryLight: '#2563EB',
    accentBg: '#EFF6FF',
    accentBorder: '#DBEAFE',
    canvas: '#FAFAFA',
    surface: '#FFFFFF',
    ink: '#0F172A',
    hairline: '#E2E8F0',
    text: '#0F172A',
    textMuted: '#475569',
    success: '#16A34A',
    danger: '#DC2626',
  },
  borderRadius: {
    card: 16,
    button: 12,
    badge: 999,
  },
} as const;


export function formatFee(amount: number | string | null | undefined): string {
  return amount == null || amount === '' || !Number.isFinite(Number(amount))
    ? 'Fee unavailable' : 'NPR ' + Number(amount).toLocaleString('en-IN');
}
