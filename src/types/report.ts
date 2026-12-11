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

/** A single line of text drawn on the template (y is the text baseline). */
export interface TextSlot {
  x: number;
  y: number;
  maxWidth: number;
  fontSize: number;
  align: 'left' | 'center';
  weight: number;
  italic?: boolean;
  color: string;
}

export interface TemplateLayout {
  width: number;
  height: number;
  templateUrl: string;
  avatarSlot: PhotoSlotConfig;
  studentName: TextSlot;
  schoolYear: TextSlot;
  dateRange: TextSlot;
  teachers: TextSlot;
  ruledLinesY: number[];
  commentBox: {
    x: number;
    maxWidth: number;
    fontSize: number;
    weight: number;
    color: string;
    /** Distance between the ruled line and the text baseline. */
    baselineOffset: number;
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

/**
 * Single "Student Progress Report" template shared by boys and girls.
 * Coordinates were measured on the 1024 x 726 template image.
 */
export const TEMPLATE_LAYOUT: TemplateLayout = {
  width: 1024,
  height: 726,
  templateUrl: '/templates/report.png',
  avatarSlot: {
    id: 'avatar',
    label: 'Ảnh đại diện bé',
    x: 73,
    y: 9,
    w: 237,
    h: 237,
    radius: 118.5,
  },
  studentName: {
    x: 191,
    y: 276,
    maxWidth: 370,
    fontSize: 26,
    align: 'center',
    weight: 800,
    color: '#0b3a8c',
  },
  schoolYear: {
    x: 627,
    y: 156,
    maxWidth: 400,
    fontSize: 20,
    align: 'center',
    weight: 800,
    italic: true,
    color: '#0a47a2',
  },
  dateRange: {
    x: 627,
    y: 190,
    maxWidth: 400,
    fontSize: 27,
    align: 'center',
    weight: 500,
    color: '#1a5bb5',
  },
  teachers: {
    x: 480,
    y: 693,
    maxWidth: 410,
    fontSize: 19,
    align: 'center',
    weight: 800,
    color: '#0a3d91',
  },
  ruledLinesY: [369, 416, 463, 505, 547, 594, 640],
  commentBox: {
    x: 152,
    maxWidth: 735,
    fontSize: 24,
    weight: 600,
    color: '#1e2f55',
    baselineOffset: 8,
  },
};
