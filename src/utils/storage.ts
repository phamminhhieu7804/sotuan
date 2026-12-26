import type {
  ReportFormData,
  SavedStudentReport,
  SharedTemplateData,
  StudentPhotoItem,
  WeeklyReviewRow,
} from '../types/report';

const STORAGE_KEY = 'nhan_xet_cuoi_tuan_shared_v2';
const SAVED_REPORTS_KEY = 'nhan_xet_cuoi_tuan_saved_list_v1';
const STUDENT_PHOTOS_KEY = 'nhan_xet_cuoi_tuan_student_photos_v1';
const WEEKLY_REVIEWS_KEY = 'nhan_xet_cuoi_tuan_weekly_reviews_v1';

export const DEFAULT_FORM_DATA: ReportFormData = {
  studentName: '',
  className: '',
  week: '',
  fromDate: '',
  toDate: '',
  comment: '',
  teacher1: 'Dương Thị Thu Hiền',
  teacher2: 'Huỳnh Thị Kiều Linh',
  teacher3: 'Nguyễn Thị Phương Thúy',
  zaloPhone: '',
  parentName: '',
  phone: '',
};

/**
 * Extracts reusable class/week/teacher/sender-Zalo fields (excluding studentName, comment, and avatar).
 */
export function extractSharedData(
  form: ReportFormData,
): SharedTemplateData {
  return {
    className: form.className,
    week: form.week,
    fromDate: form.fromDate,
    toDate: form.toDate,
    teacher1: form.teacher1,
    teacher2: form.teacher2,
    teacher3: form.teacher3,
    zaloPhone: form.zaloPhone,
  };
}

/**
 * Saves shared template data to localStorage.
 */
export function saveSharedInfo(data: SharedTemplateData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads shared template data from localStorage, if present.
 */
export function loadSharedInfo(): SharedTemplateData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SharedTemplateData;
  } catch {
    return null;
  }
}

/**
 * Merges saved shared data into current form state while preserving studentName and comment.
 */
export function applySharedToForm(
  current: ReportFormData,
  shared: SharedTemplateData,
): ReportFormData {
  return {
    ...current,
    className: shared.className ?? '',
    week: shared.week ?? '',
    fromDate: shared.fromDate || current.fromDate,
    toDate: shared.toDate || current.toDate,
    teacher1: shared.teacher1 || DEFAULT_FORM_DATA.teacher1,
    teacher2: shared.teacher2 || DEFAULT_FORM_DATA.teacher2,
    teacher3: shared.teacher3 || DEFAULT_FORM_DATA.teacher3,
    zaloPhone: shared.zaloPhone ?? current.zaloPhone ?? '',
  };
}

export function clearSharedInfo(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function loadSavedReports(): SavedStudentReport[] {
  try {
    const raw = localStorage.getItem(SAVED_REPORTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SavedStudentReport[];
  } catch {
    return [];
  }
}

export function saveSavedReports(items: SavedStudentReport[]): boolean {
  try {
    localStorage.setItem(SAVED_REPORTS_KEY, JSON.stringify(items));
    return true;
  } catch {
    // Fallback without heavy base64 images so text and sent statuses survive offline reloads.
    try {
      const compact = items.map((item) => ({ ...item, photos: {} }));
      localStorage.setItem(SAVED_REPORTS_KEY, JSON.stringify(compact));
    } catch {
      // Storage completely full or unavailable
    }
    return false;
  }
}

export function loadStudentPhotosCache(): StudentPhotoItem[] {
  try {
    const raw = localStorage.getItem(STUDENT_PHOTOS_KEY);
    return raw ? (JSON.parse(raw) as StudentPhotoItem[]) : [];
  } catch {
    return [];
  }
}

export function saveStudentPhotosCache(items: StudentPhotoItem[]): boolean {
  try {
    localStorage.setItem(STUDENT_PHOTOS_KEY, JSON.stringify(items));
    return true;
  } catch {
    try {
      const compact = items.map((item) =>
        item.avatar?.startsWith('data:') ? { ...item, avatar: '' } : item,
      );
      localStorage.setItem(STUDENT_PHOTOS_KEY, JSON.stringify(compact));
    } catch {
      // Ignore secondary quota error
    }
    return false;
  }
}

export function loadWeeklyReviewsCache(): WeeklyReviewRow[] {
  try {
    const raw = localStorage.getItem(WEEKLY_REVIEWS_KEY);
    return raw ? (JSON.parse(raw) as WeeklyReviewRow[]) : [];
  } catch {
    return [];
  }
}

export function saveWeeklyReviewsCache(items: WeeklyReviewRow[]): boolean {
  try {
    localStorage.setItem(WEEKLY_REVIEWS_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}
