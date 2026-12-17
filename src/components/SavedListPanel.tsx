import React from 'react';
import { Download, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import type { SavedStudentReport } from '../types/report';
import { downloadReportPng } from '../utils/canvasExport';
import { buildZaloUrl, normalizeZaloPhone } from '../utils/excelParser';

interface SavedListPanelProps {
  items: SavedStudentReport[];
  editingId: string | null;
  onToggleDone: (id: string) => void;
  onLoadItem: (item: SavedStudentReport) => void;
  onDeleteItem: (id: string) => void;
  onShareItem: (item: SavedStudentReport) => void;
  onClearAll: () => void;
}

export const SavedListPanel: React.FC<SavedListPanelProps> = ({
  items,
  editingId,
  onToggleDone,
  onLoadItem,
  onDeleteItem,
  onShareItem,
  onClearAll,
}) => {
  const doneCount = items.filter((item) => item.done).length;

  return (
    <section className="saved-section">
      <div className="saved-panel-header">
        <h2>Danh sách đã lưu ({items.length})</h2>
        <div className="saved-header-right">
          <span className="done-counter">
            Đã làm: {doneCount}/{items.length}
          </span>
          <button
            type="button"
            className="btn-clear-all"
            onClick={onClearAll}
            title="Xóa tất cả danh sách đã lưu"
          >
            <Trash2 size={12} />
            Xóa hết
          </button>
        </div>
      </div>

      <div className="saved-list">
        {items.map((item) => {
          const displayPhone = normalizeZaloPhone(item.phone);
          const zaloUrl = buildZaloUrl(item.phone);

          const isEditing = editingId === item.id;

          return (
            <div
              key={item.id}
              className={`saved-card ${item.done ? 'is-done' : ''} ${isEditing ? 'is-editing' : ''}`}
            >
              <div className="saved-card-top">
                <label className="done-check-label">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => onToggleDone(item.id)}
                  />
                  <span className="saved-student-name">
                    {item.studentName || '(Chưa nhập tên bé)'}
                  </span>
                </label>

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
                <div className="saved-parent">
                  Phụ huynh: <strong>{item.parentName || 'Chưa có'}</strong>
                </div>
                {zaloUrl ? (
                  <button
                    type="button"
                    className="zalo-link zalo-action-btn"
                    onClick={() => onShareItem(item)}
                    title="Mở chat Zalo và sao chép ảnh phiếu để gửi"
                  >
                    <span>Zalo: {displayPhone}</span>
                    <ExternalLink size={12} />
                  </button>
                ) : (
                  <span className="saved-no-phone">Chưa có SĐT Zalo</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
