import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, Download, FileText, Plus, Send, Trash2 } from 'lucide-react';
import {
  getWeekDateRangeFromKey,
  isWithinWeekRetention,
  MAX_REVIEW_WEEKS,
  shiftWeekKey,
} from '../utils/weeklyReviews';

interface ReviewToolbarProps {
  weekKey: string;
  currentWeekKey: string;
  availableWeekKeys: string[];
  rowCount: number;
  readyToGenerate: number;
  onChangeWeek: (weekKey: string) => void;
  onResetWeek: () => void;
  onToggleAddForm: () => void;
  onImportWordComments: (file: File) => void;
  onExportWordComments: () => void;
  onOpenGenerateModal: () => void;
}

export const ReviewToolbar: React.FC<ReviewToolbarProps> = ({
  weekKey,
  currentWeekKey,
  availableWeekKeys,
  rowCount,
  readyToGenerate,
  onChangeWeek,
  onResetWeek,
  onToggleAddForm,
  onImportWordComments,
  onExportWordComments,
  onOpenGenerateModal,
}) => {
  const wordInputRef = useRef<HTMLInputElement>(null);
  const prevWeek = shiftWeekKey(weekKey, -1);
  const nextWeek = shiftWeekKey(weekKey, 1);
  const canPrev = isWithinWeekRetention(prevWeek, currentWeekKey, MAX_REVIEW_WEEKS);
  const canNext = weekKey < currentWeekKey;
  const weekRange = getWeekDateRangeFromKey(weekKey);

  return (
    <>
      <div className="workspace-header">
        <div>
          <h2>Bảng nhận xét tuần ({weekRange.shortLabel})</h2>
          <p className="workspace-sub">
            Tự khớp ảnh theo tên (không phân biệt hoa/thường/dấu). Bấm vào ảnh để bổ sung vào hồ sơ.
          </p>
        </div>
        <div className="week-nav-group">
          <button
            type="button"
            className="btn-icon-sm"
            disabled={!canPrev}
            onClick={() => onChangeWeek(prevWeek)}
            title="Tuần trước"
            aria-label="Tuần trước"
          >
            <ChevronLeft size={15} />
          </button>
          <select className="week-select" value={weekKey} onChange={(e) => onChangeWeek(e.target.value)}>
            {availableWeekKeys.map((k) => {
              const r = getWeekDateRangeFromKey(k);
              return (
                <option key={k} value={k}>
                  {k === currentWeekKey ? `Tuần này (${r.shortLabel})` : `Tuần ${r.shortLabel}`}
                </option>
              );
            })}
          </select>
          <button
            type="button"
            className="btn-icon-sm"
            disabled={!canNext}
            onClick={() => onChangeWeek(nextWeek)}
            title="Tuần sau"
            aria-label="Tuần sau"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="review-toolbar">
        <button
          type="button"
          className="btn-reset-week-square"
          disabled={rowCount === 0}
          onClick={() => {
            if (window.confirm('Bạn có chắc muốn xóa hết chữ trong ô nhận xét của tuần này để nhập lại?')) {
              onResetWeek();
            }
          }}
          title="Xóa hết chữ nhận xét tuần này"
          aria-label="Xóa hết nhận xét tuần này"
        >
          <Trash2 size={18} />
        </button>
        <button type="button" className="btn-primary-action" onClick={onToggleAddForm}>
          <Plus size={16} />
          Thêm bé
        </button>
        <button type="button" className="btn-secondary-touch" onClick={() => wordInputRef.current?.click()}>
          <FileText size={15} />
          <span className="btn-label-desktop">Nhập file Word</span>
          <span className="btn-label-mobile">Nhập Word</span>
        </button>
        <input
          ref={wordInputRef}
          type="file"
          accept=".docx"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportWordComments(file);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          className="btn-secondary-touch"
          disabled={rowCount === 0}
          onClick={onExportWordComments}
          title="Xuất bảng Tên và Nhận xét ra file Word (.docx)"
        >
          <Download size={15} />
          <span className="btn-label-desktop">Xuất file Word</span>
          <span className="btn-label-mobile">Xuất Word</span>
        </button>
        <button
          type="button"
          className="btn-generate-approved"
          disabled={readyToGenerate === 0}
          onClick={onOpenGenerateModal}
        >
          <Send size={15} />
          Tạo phiếu nhận xét ({readyToGenerate})
        </button>
      </div>
    </>
  );
};
