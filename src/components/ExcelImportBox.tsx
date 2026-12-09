import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Image, X } from 'lucide-react';
import type { ExcelStudentRow } from '../types/report';

interface ExcelImportBoxProps {
  students: ExcelStudentRow[];
  selectedIndex: number | null;
  error: string | null;
  wordStatus: string | null;
  onImportFile: (file: File) => void;
  onImportStudentPhotos: (file: File) => void;
  onImportWord: (file: File) => void;
  onSelectIndex: (index: number) => void;
  onClearList: () => void;
}

export const ExcelImportBox: React.FC<ExcelImportBoxProps> = ({
  students,
  selectedIndex,
  error,
  wordStatus,
  onImportFile,
  onImportStudentPhotos,
  onImportWord,
  onSelectIndex,
  onClearList,
}) => {
  const excelInputRef = useRef<HTMLInputElement>(null);
  const photoWordInputRef = useRef<HTMLInputElement>(null);
  const wordInputRef = useRef<HTMLInputElement>(null);
  const currentIdx = selectedIndex ?? 0;

  return (
    <div className="excel-box">
      <div className="import-actions-stack">
        <div className="import-excel-row">
          <button
            type="button"
            className="btn-excel btn-full"
            onClick={() => excelInputRef.current?.click()}
            title="Đổi file Excel danh sách mẹ & SĐT"
          >
            <FileSpreadsheet size={14} />
            {students.length > 0 ? 'Đổi file Excel' : 'Nhập file Excel'}
          </button>
          {students.length > 0 && (
            <button
              type="button"
              className="btn-secondary-sm"
              onClick={onClearList}
              title="Xóa danh sách"
            >
              <X size={12} />
              {students.length}
            </button>
          )}
        </div>
        <button
          type="button"
          className="btn-student-info btn-full"
          onClick={() => photoWordInputRef.current?.click()}
          title="Nhập file Word (.docx) tên và ảnh của bé"
        >
          <Image size={14} />
          Ảnh và tên của bé file Word
        </button>
        <button
          type="button"
          className="btn-word btn-full"
          onClick={() => wordInputRef.current?.click()}
          title="Nhập file Word (.docx) bảng nhận xét cuối tuần"
        >
          <FileText size={14} />
          Nhận xét cuối tuần file Word
        </button>
        <input
          ref={excelInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportFile(file);
              e.target.value = '';
            }
          }}
        />
        <input
          ref={photoWordInputRef}
          type="file"
          accept=".docx"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportStudentPhotos(file);
              e.target.value = '';
            }
          }}
        />
        <input
          ref={wordInputRef}
          type="file"
          accept=".docx"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportWord(file);
              e.target.value = '';
            }
          }}
        />
      </div>

      {error && <p className="error-note">{error}</p>}
      {wordStatus && <p className="word-status-note">{wordStatus}</p>}

      {students.length > 0 && (
        <div className="excel-nav">
          <button
            type="button"
            className="btn-icon"
            disabled={currentIdx <= 0}
            onClick={() => onSelectIndex(currentIdx - 1)}
            title="Bé trước"
          >
            <ChevronLeft size={16} />
          </button>
          <select
            className="excel-select"
            value={currentIdx}
            onChange={(e) => onSelectIndex(Number(e.target.value))}
          >
            {students.map((row, idx) => (
              <option key={idx} value={idx}>
                {idx + 1}. {row.studentName || '(Chưa có tên)'} —{' '}
                {row.parentName ? `Mẹ: ${row.parentName}` : 'Thiếu tên mẹ/SĐT'}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-icon"
            disabled={currentIdx >= students.length - 1}
            onClick={() => onSelectIndex(currentIdx + 1)}
            title="Bé tiếp theo"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
};
