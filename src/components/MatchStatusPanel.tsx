import React, { useState } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import type { StudentRow } from '../types/report';

interface MatchStatusPanelProps {
  students: StudentRow[];
  selectedIndex: number | null;
  importedFlags: {
    comments: boolean;
    photos: boolean;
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
    const hasComment = Boolean(row.comment?.trim());
    const hasPhoto = Boolean(row.avatar);
    const isComplete = hasComment && hasPhoto;
    return { row, index, hasComment, hasPhoto, isComplete };
  });

  const completeCount = rowsWithStatus.filter((r) => r.isComplete).length;
  const missingCount = rowsWithStatus.length - completeCount;
  const visibleRows = onlyMissing
    ? rowsWithStatus.filter((r) => !r.isComplete)
    : rowsWithStatus;

  return (
    <section className="match-panel">
      <div className="saved-panel-header">
        <h2>Đối chiếu 2 file</h2>
        <span className="match-summary-pill">
          Đủ: {completeCount} | Thiếu: {missingCount}
        </span>
      </div>

      <div className="file-badges-row">
        <span className={`file-badge ${importedFlags.comments ? 'ok' : ''}`}>
          NX: {students.filter((s) => s.comment?.trim()).length}
        </span>
        <span className={`file-badge ${importedFlags.photos ? 'ok' : ''}`}>
          Ảnh: {students.filter((s) => s.avatar).length}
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
              <th>NX</th>
              <th>Ảnh</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="match-empty">
                  Không có bé nào bị thiếu.
                </td>
              </tr>
            ) : (
              visibleRows.map(({ row, index, hasComment, hasPhoto }) => (
                <tr
                  key={index}
                  className={selectedIndex === index ? 'selected' : ''}
                  onClick={() => onSelectStudent(index)}
                  title="Bấm để chọn bé này"
                >
                  <td className="match-name">{row.studentName}</td>
                  <td>
                    <StatusIcon ok={hasComment} />
                  </td>
                  <td>
                    <StatusIcon ok={hasPhoto} />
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
