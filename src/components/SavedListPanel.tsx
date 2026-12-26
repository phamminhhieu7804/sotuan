import React, { useMemo, useState } from 'react';
import {
  Check,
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
  MAX_SAVED_DAYS,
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
  onShareItem: (item: SavedStudentReport, targetUrl?: string) => void;
  onBulkShare: (items: SavedStudentReport[]) => Promise<void>;
  onClearAll: () => void;
  onNotice?: (msg: string, durationMs?: number) => void;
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
  onNotice,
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
        <h2 className="tabular-nums">Đã lưu ({items.length})</h2>
        <span className="done-counter tabular-nums">
          Đã gửi {doneCount}/{items.length}
        </span>
      </div>

      <div className="saved-date-bar">
        <div className="saved-date-chips">
          {availableDateKeys.map((key) => (
            <button
              key={key}
              type="button"
              className={`date-chip tabular-nums ${selectedDateKey === key ? 'active' : ''}`}
              onClick={() => handlePickDate(key)}
            >
              {key === todayKey ? 'Hôm nay' : formatDateKeyShort(key)} ({dateCounts[key] ?? 0})
            </button>
          ))}
        </div>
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

      {items.length === 0 ? (
        <div className="saved-empty-day">
          Chưa có phiếu nào trong ngày <strong>{selectedLabel}</strong>.
          {availableDateKeys.length > 1 && <span> Bấm sang ngày cũ ở trên để xem lại.</span>}
        </div>
      ) : (
        <>
          <div className="bulk-action-bar">
            <label className="bulk-select-all tabular-nums">
              <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />
              <span>
                Chọn tất cả ({validSelectedIds.length}/{items.length})
              </span>
            </label>
            <button
              type="button"
              className="btn-bulk-send tabular-nums"
              disabled={validSelectedIds.length === 0 || isExporting}
              onClick={() => void handleSendSelected()}
            >
              <Send size={12} />
              Gửi ({validSelectedIds.length})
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

                  <div className="saved-card-bottom">
                    <div className="saved-meta">
                      {senderZaloUrl ? (
                        <button
                          type="button"
                          className="zalo-link zalo-action-btn tabular-nums"
                          onClick={() => onShareItem(item, senderZaloUrl)}
                          title={`Mở Zalo ${displaySenderPhone} và sao chép ảnh phiếu để gửi`}
                        >
                          <span>Zalo: {displaySenderPhone}</span>
                          <ExternalLink size={11} />
                        </button>
                      ) : (
                        <span className="saved-no-phone">Chưa nhập SĐT Zalo</span>
                      )}
                    </div>

                    <div className="saved-card-actions">
                      <button
                        type="button"
                        className="action-chip-btn"
                        onClick={() => {
                          void downloadReportPng(item.form, item.photos).catch(() => {
                            onNotice?.('Không thể tải ảnh phiếu. Vui lòng thử lại.', 4500);
                          });
                        }}
                        title="Tải ảnh phiếu này (PNG) để gửi thủ công"
                        aria-label={`Tải ảnh phiếu ${item.studentName}`}
                      >
                        <Download size={14} />
                      </button>
                      <button
                        type="button"
                        className="action-chip-btn"
                        onClick={() => onLoadItem(item)}
                        title="Mở lại phiếu này để sửa"
                        aria-label={`Sửa phiếu ${item.studentName}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="action-chip-btn danger"
                        onClick={() => onDeleteItem(item.id)}
                        title="Xóa khỏi danh sách"
                        aria-label={`Xóa phiếu ${item.studentName}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <span className="saved-retention-note tabular-nums">
        Lưu tối đa {MAX_SAVED_DAYS} ngày gần nhất
      </span>
    </section>
  );
};
