export type SlideLayout =
  | "cover" | "section" | "icon-point" | "icon-list" | "big-number"
  | "quote" | "image-text" | "comparison" | "three-icons" | "focus"
  | "timeline" | "process" | "stats-grid" | "pros-cons" | "agenda"
  | "team" | "gallery" | "full-image" | "chart" | "table" | "contact" | "closing";

export interface ColumnData {
  icon?: string;
  title: string;
  text?: string;
}

export interface TimelineItem {
  year?: string;
  title: string;
  text?: string;
}

export interface ProcessStep {
  number?: string;
  title: string;
  text?: string;
  icon?: string;
}

export interface StatItem {
  number: string;
  label: string;
}

export interface TeamMember {
  name: string;
  role?: string;
  image?: string;
}

export interface ChartData {
  label: string;
  value: number;
}

export interface TableRow {
  cells: string[];
}

export interface SlideContent {
  layout: SlideLayout;
  title?: string;
  subtitle?: string;
  text?: string;
  bullets?: string[];
  icon?: string;
  image?: string;
  images?: string[];
  number?: string;
  label?: string;
  quote?: string;
  author?: string;
  left?: { title: string; bullets: string[] };
  right?: { title: string; bullets: string[] };
  columns?: ColumnData[];
  items?: TimelineItem[];
  steps?: ProcessStep[];
  stats?: StatItem[];
  pros?: string[];
  cons?: string[];
  sections?: string[];
  members?: TeamMember[];
  chartType?: "bar" | "pie" | "line";
  chartData?: ChartData[];
  headers?: string[];
  rows?: TableRow[];
  email?: string;
  phone?: string;
  website?: string;
  cta?: string;
  notes?: string;
  background?: "dark" | "light" | "accent";
}

export interface ThemeColors {
  bg: string;
  cardBg: string;
  text: string;
  subtle: string;
}

export interface Theme {
  dark: ThemeColors;
  light: ThemeColors;
  accent: string;
}

export interface Deck {
  id: string;
  title: string;
  theme: Theme;
  slides: SlideContent[];
  imageCache?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface AIDesignResponse {
  theme?: Theme;
  slides: SlideContent[];
}
