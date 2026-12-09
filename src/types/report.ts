export type TemplateTheme = 'boy' | 'girl';

export type PhotoSlotId = 'avatar';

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

export interface FieldPosition {
  x: number;
  y: number;
  maxWidth: number;
  fontSize: number;
}

export interface TemplateLayout {
  width: number;
  height: number;
  avatarSlot: PhotoSlotConfig;
  ruledLinesY: number[];
  commentBox: {
    x: number;
    maxWidth: number;
    fontSize: number;
  };
  fields: {
    studentName: FieldPosition;
    className: FieldPosition;
    week: FieldPosition;
    fromDate: FieldPosition;
    toDate: FieldPosition;
    teacher1: FieldPosition;
    teacher2: FieldPosition;
    teacher3: FieldPosition;
  };
}

export interface ExcelStudentRow {
  studentName: string;
  parentName: string;
  phone?: string;
  comment?: string;
  avatar?: string;
}

export interface ReportFormData {
  theme: TemplateTheme;
  studentName: string;
  className: string;
  week: string;
  fromDate: string;
  toDate: string;
  comment: string;
  teacher1: string;
  teacher2: string;
  teacher3: string;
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
  teacher1: string;
  teacher2: string;
  teacher3: string;
  parentName: string;
}

const SHARED_LAYOUT: TemplateLayout = {
  width: 1024,
  height: 724,
  avatarSlot: { id: 'avatar', label: 'Ảnh đại diện bé', x: 49, y: 36, w: 145, h: 198, radius: 10 },
  ruledLinesY: [350, 383, 415, 448, 481, 514, 547, 580, 612],
  commentBox: { x: 96, maxWidth: 830, fontSize: 17 },
  fields: {
    studentName: { x: 374, y: 171, maxWidth: 274, fontSize: 17 },
    className: { x: 698, y: 171, maxWidth: 118, fontSize: 17 },
    week: { x: 316, y: 211, maxWidth: 74, fontSize: 16 },
    fromDate: { x: 498, y: 211, maxWidth: 112, fontSize: 16 },
    toDate: { x: 698, y: 211, maxWidth: 118, fontSize: 16 },
    teacher1: { x: 318, y: 665, maxWidth: 198, fontSize: 15 },
    teacher2: { x: 546, y: 665, maxWidth: 198, fontSize: 15 },
    teacher3: { x: 775, y: 665, maxWidth: 185, fontSize: 15 },
  },
};

export const TEMPLATE_LAYOUTS: Record<TemplateTheme, TemplateLayout> = {
  boy: SHARED_LAYOUT,
  girl: SHARED_LAYOUT,
};
