export type TemplateTheme = 'boy' | 'girl';

export type PhotoSlotId = 'avatar' | 'act1' | 'act2' | 'act3' | 'act4' | 'act5';

export type PhotoMap = Partial<Record<PhotoSlotId, string>>;

export interface PhotoSlotConfig {
  id: PhotoSlotId;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
}

export interface ExcelStudentRow {
  studentName: string;
  parentName: string;
  phone?: string;
  comment?: string;
}

export interface ReportFormData {
  theme: TemplateTheme;
  studentName: string;
  className: string;
  week: string;
  fromDate: string;
  toDate: string;
  comment: string;
  teacherName: string;
  parentName: string;
  phone: string;
}

export interface SavedStudentReport {
  id: string;
  studentName: string;
  parentName: string;
  phone: string;
  done: boolean;
  savedAt: string;
  form: ReportFormData;
  photos: PhotoMap;
}

export interface SharedTemplateData {
  theme: TemplateTheme;
  className: string;
  week: string;
  fromDate: string;
  toDate: string;
  comment: string;
  teacherName: string;
  parentName: string;
  sharedActivityPhotos?: Partial<Record<Exclude<PhotoSlotId, 'avatar'>, string>>;
}

export const TEMPLATE_WIDTH = 1024;
export const TEMPLATE_HEIGHT = 724;

export const PHOTO_SLOTS: PhotoSlotConfig[] = [
  { id: 'avatar', label: 'Ảnh đại diện bé', x: 49, y: 36, w: 145, h: 198, radius: 10 },
  { id: 'act1', label: 'Hoạt động 1 (trên trái)', x: 40, y: 297, w: 205, h: 176, radius: 10 },
  { id: 'act2', label: 'Hoạt động 2 (trên phải)', x: 265, y: 297, w: 205, h: 176, radius: 10 },
  { id: 'act3', label: 'Hoạt động 3 (dưới trái)', x: 40, y: 496, w: 130, h: 176, radius: 10 },
  { id: 'act4', label: 'Hoạt động 4 (dưới giữa)', x: 191, y: 496, w: 128, h: 176, radius: 10 },
  { id: 'act5', label: 'Hoạt động 5 (dưới phải)', x: 341, y: 496, w: 129, h: 176, radius: 10 },
];

export const RULED_LINES_Y = [350, 382, 415, 448, 481, 514, 547, 580, 612];

export const COMMENT_BOX = {
  x: 518,
  maxWidth: 438,
  fontSize: 17,
};

export const FIELD_POSITIONS = {
  studentName: { x: 374, y: 171, maxWidth: 274, fontSize: 17 },
  className: { x: 698, y: 171, maxWidth: 118, fontSize: 17 },
  week: { x: 316, y: 211, maxWidth: 74, fontSize: 16 },
  fromDate: { x: 498, y: 211, maxWidth: 112, fontSize: 16 },
  toDate: { x: 698, y: 211, maxWidth: 118, fontSize: 16 },
  teacherName: { x: 608, y: 665, maxWidth: 140, fontSize: 16 },
  parentName: { x: 846, y: 665, maxWidth: 132, fontSize: 14 },
} as const;
