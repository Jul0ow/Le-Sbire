export const colors = {
  bg: '#0F0F14',
  surface: '#1C1C26',
  text: '#F2F2F7',
  textMuted: '#A0A0B0',
  accent: '#1DB954',
  danger: '#E5484D',
  border: '#2C2C3A',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

export const AMBIANCE_COLORS = [
  '#E5484D',
  '#F76B15',
  '#F5D90A',
  '#30A46C',
  '#12A594',
  '#3E63DD',
  '#8E4EC6',
  '#E93D82',
];

// Noms valides de MaterialCommunityIcons.
export const AMBIANCE_ICONS = [
  'tree',
  'wizard-hat',
  'sword',
  'castle',
  'waves',
  'fire',
  'skull',
  'beer',
  'ferry',
  'terrain',
  'weather-pouring',
  'weather-night',
  'crown',
  'ghost',
  'horse',
  'church',
  'map',
  'campfire',
  'bat',
  'city',
] as const;

export type AmbianceIcon = (typeof AMBIANCE_ICONS)[number];
