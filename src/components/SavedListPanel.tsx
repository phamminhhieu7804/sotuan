import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Pencil,
  Send,
  Trash2,
} from 'lucide-react';
import type { SavedStudentReport } from '../types/report';
import { downloadReportPng } from '../utils/canvasExport';
import {
  formatDateKeyDisplay,
  formatDateKeyShort,
  isWithinRetentionDays,
  MAX_SAVED_DAYS,
  shiftDateKey,
} from '../utils/savedDateFilter';
import { toVietnameseTitleCase } from '../utils/textWrap';
import { buildZaloUrl, normalizeZaloPhone } from '../utils/zalo';

interface SavedListPanelProps {
  items: SavedStudentReport[];
  availableDateKeys: string[];
  selectedDateKey: string;
  todayKey: string;
  dateCounts: Record<string, number>;
  editingId: string | null;
  senderZaloPhone: string;
  isExporting: boolean;
  onChangeDate: (dateKey: string) => void;
  onToggleDone: (id: string) => void;
  onLoadItem: (item: SavedStudentReport) => void;
  onDeleteItem: (id: string) => void;
  onShareItem: (item: SavedStudentReport) => void;
  onBulkShare: (items: SavedStudentReport[]) => Promise<void>;
  onClearAll: () => void;
}

export const SavedListPanel: React.FC<SavedListPanelProps> = ({
  items,
  availableDateKeys,
  selectedDateKey,
  todayKey,
  dateCounts,
  editingId,
  senderZaloPhone,
  isExporting,
  onChangeDate,
  onToggleDone,
  onLoadItem,
  onDeleteItem,
  onShareItem,
  onBulkShare,
  onClearAll,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const validSelectedIds = useMemo(() => {
    const idSet = new Set(items.map((item) => item.id));
    return selectedIds.filter((id) => idSet.has(id));
  }, [items, selectedIds]);

  const doneCount = items.filter((item) => item.done).length;
  const allSelected = items.length > 0 && validSelectedIds.length === items.length;
  const displaySenderPhone = normalizeZaloPhone(senderZaloPhone);
  const senderZaloUrl = buildZaloUrl(senderZaloPhone);
  const prevDateKey = shiftDateKey(selectedDateKey, -1);
  const nextDateKey = shiftDateKey(selectedDateKey, 1);
  const canGoPrev = isWithinRetentionDays(prevDateKey, todayKey, MAX_SAVED_DAYS);
  const canGoNext = selectedDateKey < todayKey;
  const selectedLabel = formatDateKeyDisplay(selectedDateKey);

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : items.map((item) => item.id));
  };

  const handleSendSelected = async () => {
    const chosen = items.filter((item) => validSelectedIds.includes(item.id));
    if (chosen.length === 0) return;
    await onBulkShare(chosen);
    setSelectedIds([]);
  };

  const handlePickDate = (dateKey: string) => {
    setSelectedIds([]);
    onChangeDate(dateKey);
  };

  return (
    <section className="saved-section">
      <div className="saved-panel-header">
        <h2>Danh sách đã lưu ({items.length})</h2>
        <div className="saved-header-right">
          <span className="done-counter">
            Đã gửi: {doneCount}/{items.length}
          </span>
          {items.length > 0 && (
            <button
              type="button"
              className="btn-clear-all"
              onClick={onClearAll}
              title={`Xóa tất cả phiếu trong ngày ${selectedLabel}`}
            >
              <Trash2 size={12} />
              Xóa hết
            </button>
          )}
        </div>
      </div>

      <div className="saved-date-box">
        <div className="saved-date-nav">
          <button
            type="button"
            className="btn-icon-sm"
            disabled={!canGoPrev}
            onClick={() => handlePickDate(prevDateKey)}
            title="Ngày trước"
          >
            <ChevronLeft size={14} />
          </button>
          <div className="saved-date-select-wrap">
            <Calendar size={13} />
            <select
              className="saved-date-select"
              value={selectedDateKey}
              onChange={(e) => handlePickDate(e.target.value)}
              title="Chọn ngày gửi"
            >
              {!availableDateKeys.includes(selectedDateKey) && (
                <option value={selectedDateKey}>{selectedLabel} (0)</option>
              )}
              {availableDateKeys.map((key) => (
                <option key={key} value={key}>
                  {key === todayKey
                    ? `Hôm nay (${formatDateKeyShort(key)})`
                    : formatDateKeyDisplay(key)}{' '}
                  · {dateCounts[key] ?? 0}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn-icon-sm"
            disabled={!canGoNext}
            onClick={() => handlePickDate(nextDateKey)}
            title="Ngày sau"
          >
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="saved-date-chips">
          {availableDateKeys.map((key) => (
            <button
              key={key}
              type="button"
              className={`date-chip ${selectedDateKey === key ? 'active' : ''}`}
              onClick={() => handlePickDate(key)}
            >
              {key === todayKey ? 'Hôm nay' : formatDateKeyShort(key)} ({dateCounts[key] ?? 0})
            </button>
          ))}
        </div>
        <span className="saved-retention-note">Lưu tối đa {MAX_SAVED_DAYS} ngày gần nhất</span>
      </div>

      {items.length === 0 ? (
        <div className="saved-empty-day">
          Chưa có phiếu nào trong ngày <strong>{selectedLabel}</strong>.
          {availableDateKeys.length > 1 && <span> Bấm sang ngày cũ ở trên để xem lại.</span>}
        </div>
      ) : (
        <>
          <div className="bulk-action-bar">
            <label className="bulk-select-all">
              <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />
              <span>
                Chọn tất cả ({validSelectedIds.length}/{items.length})
              </span>
            </label>
            <button
              type="button"
              className="btn-bulk-send"
              disabled={validSelectedIds.length === 0 || isExporting}
              onClick={() => void handleSendSelected()}
            >
              <Send size={13} />
              Gửi đã chọn ({validSelectedIds.length})
            </button>
          </div>

          <div className="saved-list">
            {items.map((item) => {
              const isEditing = editingId === item.id;
              const isSelected = validSelectedIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  className={`saved-card ${item.done ? 'is-done' : ''} ${isEditing ? 'is-editing' : ''} ${isSelected ? 'is-selected' : ''}`}
                >
                  <div className="saved-card-top">
                    <div className="saved-card-title-row">
                      <label className="done-check-label" title="Chọn để gửi hàng loạt">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectId(item.id)}
                        />
                        <span className="saved-student-name">
                          {item.studentName
                            ? toVietnameseTitleCase(item.studentName)
                            : '(Chưa nhập tên bé)'}
                        </span>
                      </label>
                      <button
                        type="button"
                        className={`done-toggle-pill ${item.done ? 'done' : ''}`}
                        onClick={() => onToggleDone(item.id)}
                        title={item.done ? 'Đánh dấu chưa gửi' : 'Đánh dấu đã gửi'}
                      >
                        {item.done && <Check size={11} />}
                        {item.done ? 'Đã gửi' : 'Chưa gửi'}
                      </button>
                    </div>

                    <div className="saved-card-actions">
                      <button
                        type="button"
                        className="action-chip-btn"
                        onClick={() => void downloadReportPng(item.form, item.photos)}
                        title="Tải ảnh phiếu này (PNG) để gửi thủ công"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        type="button"
                        className="action-chip-btn"
                        onClick={() => onLoadItem(item)}
                        title="Mở lại phiếu này để sửa"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="action-chip-btn danger"
                        onClick={() => onDeleteItem(item.id)}
                        title="Xóa khỏi danh sách"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="saved-meta">
                    {senderZaloUrl ? (
                      <button
                        type="button"
                        className="zalo-link zalo-action-btn"
                        onClick={() => onShareItem(item)}
                        title="Mở chat Zalo và sao chép ảnh phiếu để gửi"
                      >
                        <span>Zalo: {displaySenderPhone}</span>
                        <ExternalLink size={12} />
                      </button>
                    ) : (
                      <span className="saved-no-phone">
                        Chưa nhập SĐT người gửi Zalo (ở mục Thông tin dùng chung)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
