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
    teacherName: FieldPosition;
    parentName: FieldPosition;
  };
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
}

export const TEMPLATE_LAYOUTS: Record<TemplateTheme, TemplateLayout> = {
  boy: {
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
      teacherName: { x: 608, y: 665, maxWidth: 140, fontSize: 16 },
      parentName: { x: 846, y: 665, maxWidth: 132, fontSize: 14 },
    },
  },
  girl: {
    width: 1024,
    height: 690,
    avatarSlot: { id: 'avatar', label: 'Ảnh đại diện bé', x: 96, y: 73, w: 145, h: 192, radius: 10 },
    ruledLinesY: [395, 425, 455, 485, 514, 545, 574],
    commentBox: { x: 112, maxWidth: 765, fontSize: 17 },
    fields: {
      studentName: { x: 468, y: 207, maxWidth: 256, fontSize: 17 },
      className: { x: 778, y: 207, maxWidth: 142, fontSize: 17 },
      week: { x: 400, y: 249, maxWidth: 66, fontSize: 16 },
      fromDate: { x: 600, y: 249, maxWidth: 112, fontSize: 16 },
      toDate: { x: 811, y: 249, maxWidth: 110, fontSize: 16 },
      teacherName: { x: 513, y: 612, maxWidth: 145, fontSize: 16 },
      parentName: { x: 774, y: 612, maxWidth: 145, fontSize: 14 },
    },
  },
};
