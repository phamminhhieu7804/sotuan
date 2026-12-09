import React, { useState } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import type { ExcelStudentRow } from '../types/report';

interface MatchStatusPanelProps {
  students: ExcelStudentRow[];
  selectedIndex: number | null;
  importedFlags: {
    excel: boolean;
    photos: boolean;
    comments: boolean;
  };
  onSelectStudent: (index: number) => void;
}

export const MatchStatusPanel: React.FC<MatchStatusPanelProps> = ({
  students,
  selectedIndex,
  importedFlags,
  onSelectStudent,
}) => {
  const [onlyMissing, setOnlyMissing] = useState(false);

  const rowsWithStatus = students.map((row, index) => {
    const hasExcel = Boolean(row.parentName.trim() || row.phone?.trim());
    const hasPhoto = Boolean(row.avatar);
    const hasComment = Boolean(row.comment?.trim());
    const isComplete = hasExcel && hasPhoto && hasComment;
    return { row, index, hasExcel, hasPhoto, hasComment, isComplete };
  });

  const completeCount = rowsWithStatus.filter((r) => r.isComplete).length;
  const missingCount = rowsWithStatus.length - completeCount;
  const visibleRows = onlyMissing
    ? rowsWithStatus.filter((r) => !r.isComplete)
    : rowsWithStatus;

  return (
    <section className="match-panel">
      <div className="saved-panel-header">
        <h2>Đối chiếu 3 file</h2>
        <span className="match-summary-pill">
          Đủ: {completeCount} | Thiếu: {missingCount}
        </span>
      </div>

      <div className="file-badges-row">
        <span className={`file-badge ${importedFlags.excel ? 'ok' : ''}`}>
          Excel: {students.filter((s) => s.parentName || s.phone).length}
        </span>
        <span className={`file-badge ${importedFlags.photos ? 'ok' : ''}`}>
          Ảnh: {students.filter((s) => s.avatar).length}
        </span>
        <span className={`file-badge ${importedFlags.comments ? 'ok' : ''}`}>
          NX: {students.filter((s) => s.comment?.trim()).length}
        </span>
      </div>

      <div className="match-filter-row">
        <button
          type="button"
          className={`filter-chip ${!onlyMissing ? 'active' : ''}`}
          onClick={() => setOnlyMissing(false)}
        >
          Tất cả ({rowsWithStatus.length})
        </button>
        <button
          type="button"
          className={`filter-chip ${onlyMissing ? 'active' : ''}`}
          onClick={() => setOnlyMissing(true)}
        >
          Còn thiếu ({missingCount})
        </button>
      </div>

      <div className="match-table-wrap">
        <table className="match-table">
          <thead>
            <tr>
              <th>Tên bé</th>
              <th>Mẹ</th>
              <th>Ảnh</th>
              <th>NX</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={4} className="match-empty">
                  Không có bé nào bị thiếu.
                </td>
              </tr>
            ) : (
              visibleRows.map(({ row, index, hasExcel, hasPhoto, hasComment }) => (
                <tr
                  key={index}
                  className={selectedIndex === index ? 'selected' : ''}
                  onClick={() => onSelectStudent(index)}
                  title="Bấm để chọn bé này"
                >
                  <td className="match-name">{row.studentName}</td>
                  <td>
                    <StatusIcon ok={hasExcel} />
                  </td>
                  <td>
                    <StatusIcon ok={hasPhoto} />
                  </td>
                  <td>
                    <StatusIcon ok={hasComment} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const StatusIcon: React.FC<{ ok: boolean }> = ({ ok }) =>
  ok ? (
    <span className="status-ok" title="Đã khớp">
      <Check size={13} />
    </span>
  ) : (
    <span className="status-miss" title="Thiếu / Chưa khớp">
      <AlertCircle size={13} />
    </span>
  );
