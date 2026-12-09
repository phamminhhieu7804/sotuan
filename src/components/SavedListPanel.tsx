import React from 'react';
import { ExternalLink, FileText, Pencil, Trash2 } from 'lucide-react';
import type { SavedStudentReport } from '../types/report';
import { buildZaloUrl, normalizeZaloPhone } from '../utils/excelParser';

interface SavedListPanelProps {
  items: SavedStudentReport[];
  isExportingWord: boolean;
  onToggleDone: (id: string) => void;
  onLoadItem: (item: SavedStudentReport) => void;
  onDeleteItem: (id: string) => void;
  onExportWord: () => void;
}

export const SavedListPanel: React.FC<SavedListPanelProps> = ({
  items,
  isExportingWord,
  onToggleDone,
  onLoadItem,
  onDeleteItem,
  onExportWord,
}) => {
  const doneCount = items.filter((item) => item.done).length;

  return (
    <aside className="saved-panel">
      <div className="saved-panel-header">
        <div>
          <h2>Danh sách đã lưu ({items.length})</h2>
          <span className="done-counter">
            Đã làm: {doneCount}/{items.length}
          </span>
        </div>
        <button
          type="button"
          className="btn-export-word"
          disabled={isExportingWord}
          onClick={onExportWord}
          title="Xuất tổng hợp ra file Word để quản lý duyệt"
        >
          <FileText size={14} />
          {isExportingWord ? 'Đang xuất...' : 'Xuất Word'}
        </button>
      </div>

      <div className="saved-list">
        {items.map((item) => {
          const displayPhone = normalizeZaloPhone(item.phone);
          const zaloUrl = buildZaloUrl(item.phone);

          return (
            <div key={item.id} className={`saved-card ${item.done ? 'is-done' : ''}`}>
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
                    className="icon-btn-neutral"
                    onClick={() => onLoadItem(item)}
                    title="Mở lại phiếu này để sửa"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn-danger"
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
                  <a
                    href={zaloUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="zalo-link"
                    title="Mở Zalo phụ huynh"
                  >
                    <span>Zalo: {displayPhone}</span>
                    <ExternalLink size={12} />
                  </a>
                ) : (
                  <span className="saved-no-phone">Chưa có SĐT Zalo</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
