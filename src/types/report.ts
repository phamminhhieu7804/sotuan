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
  datePill: {
    x: number;
    y: number;
    w: number;
    h: number;
    textX: number;
    textY: number;
    fontSize: number;
  };
  ruledLinesY: number[];
  commentBox: {
    x: number;
    maxWidth: number;
    fontSize: number;
  };
  fields: {
    studentName: FieldPosition;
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
  datePill: { x: 350, y: 162, w: 325, h: 46, textX: 512, textY: 193, fontSize: 21 },
  ruledLinesY: [350, 383, 415, 448, 481, 514, 547, 580, 612],
  commentBox: { x: 96, maxWidth: 830, fontSize: 17 },
  fields: {
    studentName: { x: 121, y: 268, maxWidth: 164, fontSize: 15 },
    teacher1: { x: 346, y: 666, maxWidth: 175, fontSize: 13.5 },
    teacher2: { x: 577, y: 666, maxWidth: 175, fontSize: 13.5 },
    teacher3: { x: 805, y: 666, maxWidth: 180, fontSize: 13.5 },
  },
};

export const TEMPLATE_LAYOUTS: Record<TemplateTheme, TemplateLayout> = {
  boy: SHARED_LAYOUT,
  girl: SHARED_LAYOUT,
};
