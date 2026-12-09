export type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type RetroThemeId = 'arcade' | 'pocket' | 'amber';

export interface ActivePiece {
  type: TetrominoType;
  rotation: 0 | 1 | 2 | 3;
  x: number;
  y: number;
}

export type BoardCell = TetrominoType | null;
export type BoardGrid = BoardCell[][];

export interface HighScoreEntry {
  score: number;
  lines: number;
  level: number;
  date: string;
}

export interface BlockStyle {
  base: string;
  light: string;
  dark: string;
  inner: string;
}

export interface RetroTheme {
  id: RetroThemeId;
  label: string;
  bgOuter: string;
  bgCabinet: string;
  bgPanel: string;
  bgWell: string;
  borderOuter: string;
  borderInner: string;
  textPrimary: string;
  textMuted: string;
  accentBg: string;
  accentHover: string;
  accentText: string;
  gridLine: string;
  ghostStroke: string;
  scanlineAlpha: number;
  blocks: Record<TetrominoType, BlockStyle>;
}

export const BOARD_COLS = 10;
export const BOARD_ROWS = 20;
export const HIDDEN_ROWS = 2;
export const TOTAL_ROWS = BOARD_ROWS + HIDDEN_ROWS;

export const RETRO_THEMES: Record<RetroThemeId, RetroTheme> = {
  arcade: {
    id: 'arcade',
    label: 'CRT 아케이드',
    bgOuter: '#0E1014',
    bgCabinet: '#171A21',
    bgPanel: '#1E222B',
    bgWell: '#0B0D11',
    borderOuter: '#343A46',
    borderInner: '#282D38',
    textPrimary: '#F3EFE6',
    textMuted: '#98A0B0',
    accentBg: '#E69F24',
    accentHover: '#F2B13D',
    accentText: '#111317',
    gridLine: 'rgba(243, 239, 230, 0.055)',
    ghostStroke: 'rgba(243, 239, 230, 0.42)',
    scanlineAlpha: 0.11,
    blocks: {
      I: { base: '#2CB7D4', light: '#7CE4F7', dark: '#17758A', inner: '#239CB5' },
      O: { base: '#E5B225', light: '#FBE07A', dark: '#9B710D', inner: '#C99818' },
      T: { base: '#9B5DE5', light: '#C8A2F7', dark: '#5E2F99', inner: '#8146C7' },
      S: { base: '#38B764', light: '#81E09F', dark: '#1E733B', inner: '#2C9951' },
      Z: { base: '#D94343', light: '#F58A8A', dark: '#8A2121', inner: '#BD3333' },
      J: { base: '#3B6FD9', light: '#84AAF5', dark: '#20428A', inner: '#2E59B5' },
      L: { base: '#E37B2B', light: '#F7B37C', dark: '#914811', inner: '#C4631B' },
    },
  },
  pocket: {
    id: 'pocket',
    label: '포켓 1989',
    bgOuter: '#C6C2B6',
    bgCabinet: '#D8D4C8',
    bgPanel: '#9BBC0F',
    bgWell: '#8BAC0F',
    borderOuter: '#57584E',
    borderInner: '#306230',
    textPrimary: '#0F380F',
    textMuted: '#306230',
    accentBg: '#0F380F',
    accentHover: '#1D4D1D',
    accentText: '#9BBC0F',
    gridLine: 'rgba(15, 56, 15, 0.12)',
    ghostStroke: 'rgba(15, 56, 15, 0.55)',
    scanlineAlpha: 0.04,
    blocks: {
      I: { base: '#306230', light: '#8BAC0F', dark: '#0F380F', inner: '#306230' },
      O: { base: '#0F380F', light: '#306230', dark: '#081F08', inner: '#0F380F' },
      T: { base: '#306230', light: '#9BBC0F', dark: '#0F380F', inner: '#1F4B1F' },
      S: { base: '#306230', light: '#8BAC0F', dark: '#0F380F', inner: '#255225' },
      Z: { base: '#0F380F', light: '#8BAC0F', dark: '#081F08', inner: '#1A421A' },
      J: { base: '#306230', light: '#9BBC0F', dark: '#0F380F', inner: '#275727' },
      L: { base: '#0F380F', light: '#306230', dark: '#081F08', inner: '#1C471C' },
    },
  },
  amber: {
    id: 'amber',
    label: '모노 앰버',
    bgOuter: '#100C05',
    bgCabinet: '#191308',
    bgPanel: '#221A0B',
    bgWell: '#0B0803',
    borderOuter: '#5C4314',
    borderInner: '#3D2C0D',
    textPrimary: '#FFB627',
    textMuted: '#A87419',
    accentBg: '#FFB627',
    accentHover: '#FFC857',
    accentText: '#140E04',
    gridLine: 'rgba(255, 182, 39, 0.075)',
    ghostStroke: 'rgba(255, 182, 39, 0.45)',
    scanlineAlpha: 0.14,
    blocks: {
      I: { base: '#FFB627', light: '#FFE08A', dark: '#8A5A00', inner: '#D9920B' },
      O: { base: '#E89B12', light: '#FFD166', dark: '#7A4C00', inner: '#C27C06' },
      T: { base: '#F4A21B', light: '#FFD882', dark: '#855100', inner: '#CC830D' },
      S: { base: '#D98E0E', light: '#FFC960', dark: '#6E4300', inner: '#B57206' },
      Z: { base: '#FFA91F', light: '#FFDA85', dark: '#825200', inner: '#D6890C' },
      J: { base: '#CC820A', light: '#FFBE4F', dark: '#633B00', inner: '#A86804' },
      L: { base: '#F5AA22', light: '#FFE08F', dark: '#875700', inner: '#CF8A10' },
    },
  },
};
