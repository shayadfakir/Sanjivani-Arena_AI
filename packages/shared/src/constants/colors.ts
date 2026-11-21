export const ANSWER_COLORS = ['RED', 'BLUE', 'YELLOW', 'GREEN'] as const;
export type AnswerColor = (typeof ANSWER_COLORS)[number];

export interface ColorMeta {
  id: AnswerColor;
  name: string;
  hex: string;
  bgClass: string;
  hoverClass: string;
  activeClass: string;
  textClass: string;
  borderClass: string;
  shape: 'triangle' | 'diamond' | 'circle' | 'square';
}

export const COLOR_CONFIGS: Record<AnswerColor, ColorMeta> = {
  RED: {
    id: 'RED',
    name: 'Red',
    hex: '#EF4444',
    bgClass: 'bg-red-500',
    hoverClass: 'hover:bg-red-600',
    activeClass: 'active:bg-red-700',
    textClass: 'text-white',
    borderClass: 'border-red-600',
    shape: 'triangle',
  },
  BLUE: {
    id: 'BLUE',
    name: 'Blue',
    hex: '#3B82F6',
    bgClass: 'bg-blue-500',
    hoverClass: 'hover:bg-blue-600',
    activeClass: 'active:bg-blue-700',
    textClass: 'text-white',
    borderClass: 'border-blue-600',
    shape: 'diamond',
  },
  YELLOW: {
    id: 'YELLOW',
    name: 'Yellow',
    hex: '#EAB308',
    bgClass: 'bg-amber-400',
    hoverClass: 'hover:bg-amber-500',
    activeClass: 'active:bg-amber-600',
    textClass: 'text-gray-900',
    borderClass: 'border-amber-500',
    shape: 'circle',
  },
  GREEN: {
    id: 'GREEN',
    name: 'Green',
    hex: '#10B981',
    bgClass: 'bg-emerald-500',
    hoverClass: 'hover:bg-emerald-600',
    activeClass: 'active:bg-emerald-700',
    textClass: 'text-white',
    borderClass: 'border-emerald-600',
    shape: 'square',
  },
};
