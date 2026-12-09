import type { ReportFormData, SavedStudentReport, SharedTemplateData } from '../types/report';

const STORAGE_KEY = 'nhan_xet_cuoi_tuan_shared_v2';
const SAVED_REPORTS_KEY = 'nhan_xet_cuoi_tuan_saved_list_v1';

export const DEFAULT_FORM_DATA: ReportFormData = {
  theme: 'boy',
  studentName: '',
  className: '',
  week: '',
  fromDate: '',
  toDate: '',
  comment: '',
  teacher1: 'Dương Thị Thu Hiền',
  teacher2: 'Huỳnh Thị Kiều Linh',
  teacher3: 'Nguyễn thị Phương Thúy',
  parentName: '',
  phone: '',
};

/**
 * Extracts reusable class/week fields (excluding studentName and avatar).
 */
export function extractSharedData(
  form: ReportFormData,
): SharedTemplateData {
  return {
    theme: form.theme,
    className: form.className,
    week: form.week,
    fromDate: form.fromDate,
    toDate: form.toDate,
    comment: form.comment,
    teacher1: form.teacher1,
    teacher2: form.teacher2,
    teacher3: form.teacher3,
    parentName: form.parentName,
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
 * Merges saved shared data into current form state while preserving studentName.
 */
export function applySharedToForm(
  current: ReportFormData,
  shared: SharedTemplateData,
): ReportFormData {
  return {
    ...current,
    theme: shared.theme ?? current.theme,
    className: shared.className ?? '',
    week: shared.week ?? '',
    comment: shared.comment ?? '',
    teacher1: shared.teacher1 || DEFAULT_FORM_DATA.teacher1,
    teacher2: shared.teacher2 || DEFAULT_FORM_DATA.teacher2,
    teacher3: shared.teacher3 || DEFAULT_FORM_DATA.teacher3,
    parentName: shared.parentName ?? '',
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
    return false;
  }
}
