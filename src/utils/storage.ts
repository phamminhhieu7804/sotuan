import type { PhotoMap, ReportFormData, SavedStudentReport, SharedTemplateData } from '../types/report';

const STORAGE_KEY = 'nhan_xet_cuoi_tuan_shared_v1';
const SAVED_REPORTS_KEY = 'nhan_xet_cuoi_tuan_saved_list_v1';

export const DEFAULT_FORM_DATA: ReportFormData = {
  theme: 'boy',
  studentName: '',
  className: '',
  week: '',
  fromDate: '',
  toDate: '',
  comment: '',
  teacherName: '',
  parentName: '',
  phone: '',
};

/**
 * Extracts reusable class/week fields (excluding studentName and avatar).
 */
export function extractSharedData(
  form: ReportFormData,
  photos: PhotoMap,
  includeActivityPhotos: boolean,
): SharedTemplateData {
  const shared: SharedTemplateData = {
    theme: form.theme,
    className: form.className,
    week: form.week,
    fromDate: form.fromDate,
    toDate: form.toDate,
    comment: form.comment,
    teacherName: form.teacherName,
    parentName: form.parentName,
  };

  if (includeActivityPhotos) {
    shared.sharedActivityPhotos = {
      act1: photos.act1,
      act2: photos.act2,
      act3: photos.act3,
      act4: photos.act4,
      act5: photos.act5,
    };
  }

  return shared;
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
    fromDate: shared.fromDate ?? '',
    toDate: shared.toDate ?? '',
    comment: shared.comment ?? '',
    teacherName: shared.teacherName ?? '',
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
