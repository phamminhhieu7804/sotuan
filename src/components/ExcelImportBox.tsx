import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, X } from 'lucide-react';
import type { ExcelStudentRow } from '../types/report';

interface ExcelImportBoxProps {
  students: ExcelStudentRow[];
  selectedIndex: number | null;
  error: string | null;
  onImportFile: (file: File) => void;
  onSelectIndex: (index: number) => void;
  onClearList: () => void;
}

export const ExcelImportBox: React.FC<ExcelImportBoxProps> = ({
  students,
  selectedIndex,
  error,
  onImportFile,
  onSelectIndex,
  onClearList,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const currentIdx = selectedIndex ?? 0;

  return (
    <div className="excel-box">
      <div className="section-header">
        <button
          type="button"
          className="btn-excel"
          onClick={() => inputRef.current?.click()}
        >
          <FileSpreadsheet size={15} />
          {students.length > 0 ? 'Đổi file Excel' : 'Nhập file Excel / CSV'}
        </button>
        {students.length > 0 && (
          <button
            type="button"
            className="btn-secondary-sm"
            onClick={onClearList}
            title="Xóa danh sách Excel"
          >
            <X size={13} />
            Xóa ({students.length} bé)
          </button>
        )}
        <input
          ref={inputRef}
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
      </div>

      {error && <p className="error-note">{error}</p>}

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
                {idx + 1}. {row.studentName || '(Chưa có tên)'} — Mẹ: {row.parentName || '...'}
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
