import React, { useEffect, useMemo, useState } from 'react';
import { Check, Send, UserRound, X } from 'lucide-react';
import type { StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import { toVietnameseTitleCase } from '../utils/textWrap';

interface GenerateApprovedModalProps {
  rows: WeeklyReviewRow[];
  resolvePhoto: (row: WeeklyReviewRow) => StudentPhotoItem | undefined;
  onClose: () => void;
  onConfirm: (selectedRowIds: string[]) => void;
}

export const GenerateApprovedModal: React.FC<GenerateApprovedModalProps> = ({
  rows,
  resolvePhoto,
  onClose,
  onConfirm,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => rows.map((r) => r.id));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const validIds = useMemo(() => {
    const idSet = new Set(rows.map((r) => r.id));
    return selectedIds.filter((id) => idSet.has(id));
  }, [rows, selectedIds]);

  const allSelected = rows.length > 0 && validIds.length === rows.length;

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : rows.map((r) => r.id));
  };

  return (
    <div
      className="welcome-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="generateApprovedTitle"
      onClick={onClose}
    >
      <div className="welcome-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab-handle" aria-hidden="true" />
        <div className="welcome-modal-header">
          <div className="welcome-title-wrap">
            <span className="modal-icon-tile" aria-hidden="true">
              <Check size={16} />
            </span>
            <h2 id="generateApprovedTitle" className="tabular-nums">Danh sách đã duyệt ({rows.length})</h2>
          </div>
          <button
            type="button"
            className="welcome-close-icon"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        <div className="welcome-modal-body">
          <label className="bulk-select-all">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} />
            <span>
              Chọn tất cả ({validIds.length}/{rows.length})
            </span>
          </label>

          <div className="approved-preview-list">
            {rows.map((row) => {
              const photo = resolvePhoto(row);
              const displayName = toVietnameseTitleCase(photo?.name ?? row.studentName);
              const checked = validIds.includes(row.id);

              return (
                <label
                  key={row.id}
                  className={`approved-preview-item ${checked ? 'is-checked' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleId(row.id)}
                  />
                  <div className="mini-avatar">
                    {photo?.avatar ? (
                      <img src={photo.avatar} alt={displayName} />
                    ) : (
                      <UserRound size={18} />
                    )}
                  </div>
                  <div className="approved-preview-text">
                    <div className="review-student-name">{displayName}</div>
                    <div className="approved-preview-comment">{row.comment}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="welcome-modal-footer">
          <button
            type="button"
            className="btn-generate-approved modal-confirm-btn"
            disabled={validIds.length === 0}
            onClick={() => onConfirm(validIds)}
          >
            <Send size={15} />
            Tạo phiếu ({validIds.length})
          </button>
        </div>
      </div>
    </div>
  );
};
