import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, FileText, Image, X } from 'lucide-react';
import type { StudentRow } from '../types/report';

interface WordImportBoxProps {
  students: StudentRow[];
  selectedIndex: number | null;
  error: string | null;
  wordStatus: string | null;
  onImportWord: (file: File) => void;
  onImportStudentPhotos: (file: File) => void;
  onSelectIndex: (index: number) => void;
  onClearList: () => void;
}

export const WordImportBox: React.FC<WordImportBoxProps> = ({
  students,
  selectedIndex,
  error,
  wordStatus,
  onImportWord,
  onImportStudentPhotos,
  onSelectIndex,
  onClearList,
}) => {
  const wordInputRef = useRef<HTMLInputElement>(null);
  const photoWordInputRef = useRef<HTMLInputElement>(null);
  const currentIdx = selectedIndex ?? 0;

  return (
    <div className="excel-box">
      <div className="import-actions-stack">
        <div className="import-excel-row">
          <button
            type="button"
            className="btn-word btn-full"
            onClick={() => wordInputRef.current?.click()}
            title="Nhập file Word (.docx) bảng 2 cột Tên và Nhận xét (file chính)"
          >
            <FileText size={14} />
            Nhận xét cuối tuần file Word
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
          title="Nhập file Word (.docx) tên và ảnh của bé để đối chiếu lấy ảnh"
        >
          <Image size={14} />
          Ảnh và tên của bé file Word
        </button>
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
                {row.avatar ? 'Có ảnh' : 'Thiếu ảnh'}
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
