import type { ReportFormData } from '../types/report';
import { toVietnameseTitleCase } from './textWrap';
import { formatShortDateRange, getSchoolYearLabel } from './weekDates';

export interface ReportTexts {
  studentName: string;
  schoolYear: string;
  dateRange: string;
  teachers: string;
}

/** Teachers are printed by given name only, e.g. "Ms Linh". */
function toShortTeacherName(fullName: string): string {
  const words = toVietnameseTitleCase(fullName).split(' ').filter(Boolean);
  return words.length > 0 ? `Ms ${words[words.length - 1]}` : '';
}

/**
 * Builds every text line printed on the report so the live preview
 * and the exported image always show the same content.
 */
export function buildReportTexts(form: ReportFormData): ReportTexts {
  // Older saved reports may still carry a single `teacherName` field.
  const legacyTeacher = (form as unknown as { teacherName?: string }).teacherName;
  const teacherNames = [form.teacher1 ?? legacyTeacher, form.teacher2, form.teacher3]
    .map((name) => toShortTeacherName(name ?? ''))
    .filter(Boolean);

  const schoolYear = getSchoolYearLabel(form.fromDate ?? '');

  return {
    studentName: toVietnameseTitleCase(form.studentName ?? ''),
    schoolYear: schoolYear ? `School year: ${schoolYear}` : '',
    dateRange: formatShortDateRange(form.fromDate ?? '', form.toDate ?? ''),
    teachers: teacherNames.length > 0 ? `Teachers: ${teacherNames.join(' - ')}` : '',
  };
}
