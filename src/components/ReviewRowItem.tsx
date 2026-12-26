import React from 'react';
import { AlertTriangle, Check, ImagePlus, Lock, Pencil, UserRound } from 'lucide-react';
import type { StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import { formatEditedBadge } from '../utils/studentLibrary';
import { AutoResizeTextarea } from './AutoResizeTextarea';

interface ReviewRowItemProps {
  row: WeeklyReviewRow;
  index: number;
  photo?: StudentPhotoItem;
  isFocused: boolean;
  draftComment?: string;
  remoteDraft?: string;
  snapshotUpdatedAt?: string;
  isUnlockedApproved: boolean;
  isLockedByOther: boolean;
  isFlagging: boolean;
  flagNote: string;
  onUploadAvatar: (row: WeeklyReviewRow, file: File) => void;
  onPointerDownComment: () => void;
  onFocusComment: () => void;
  onChangeComment: (value: string) => void;
  onBlurComment: () => void;
  onUnlockApproved: () => void;
  onApprove: () => void;
  onToggleFlag: () => void;
  onChangeFlagNote: (value: string) => void;
  onCancelFlag: () => void;
  onConfirmFlag: () => void;
}

export const ReviewRowItem: React.FC<ReviewRowItemProps> = React.memo(({
  row,
  index,
  photo,
  isFocused,
  draftComment,
  remoteDraft,
  snapshotUpdatedAt,
  isUnlockedApproved,
  isLockedByOther,
  isFlagging,
  flagNote,
  onUploadAvatar,
  onPointerDownComment,
  onFocusComment,
  onChangeComment,
  onBlurComment,
  onUnlockApproved,
  onApprove,
  onToggleFlag,
  onChangeFlagNote,
  onCancelFlag,
  onConfirmFlag,
}) => {
  const commentValue = isFocused ? (draftComment ?? row.comment) : row.comment;
  const hasComment = commentValue.trim().length > 0;
  const isLockedApproved = row.status === 'approved' && !isUnlockedApproved;
  const showActions = hasComment && row.status !== 'needs_fix' && !isLockedByOther;
  const remoteChangedWhileTyping =
    isFocused && !isLockedByOther && snapshotUpdatedAt && snapshotUpdatedAt !== row.updatedAt;
  const rowClasses = [
    isLockedByOther ? 'row-locked-by-other' : '',
    row.status === 'needs_fix' ? 'row-needs-fix' : '',
    row.status === 'approved' ? 'row-approved' : '',
    row.wasRevised ? 'row-revised' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <tr className={rowClasses}>
      <td className="col-stt" data-label="STT">
        {index + 1}
      </td>
      <td className="col-student" data-label="Học sinh">
        <div className="review-student-cell">
          <label
            className={`mini-avatar mini-avatar-upload ${!photo?.avatar ? 'is-missing' : ''}`}
            title={
              photo?.avatar ? 'Bấm để đổi ảnh trong hồ sơ' : 'Bấm để thêm ảnh vào hồ sơ'
            }
          >
            {photo?.avatar ? (
              <img src={photo.avatar} alt={row.studentName} />
            ) : (
              <UserRound size={18} />
            )}
            {!photo?.avatar && (
              <span className="mini-avatar-plus">
                <ImagePlus size={11} />
              </span>
            )}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadAvatar(row, file);
                  e.target.value = '';
                }
              }}
            />
          </label>
          <div className="review-student-meta">
            <div className="review-student-name">{photo?.name ?? row.studentName}</div>
            <div className="review-badge-stack">
              {isLockedByOther && (
                <span className="editing-lock-badge">
                  <Lock size={11} />
                  Giáo viên khác đang sửa
                </span>
              )}
              {!photo?.avatar && (
                <span className="missing-photo-tag">Thiếu ảnh · Bấm để thêm</span>
              )}
              {row.status === 'approved' && <span className="status-pill approved">Đã duyệt</span>}
              {row.status === 'needs_fix' && <span className="status-pill needs_fix">Cần sửa</span>}
            </div>
          </div>
        </div>
      </td>
      <td data-label="Nhận xét">
        {isLockedApproved ? (
          <div className="locked-comment-wrap">
            <div className="locked-comment-text">{row.comment}</div>
            {!isLockedByOther && (
              <button
                type="button"
                className="btn-unlock-edit"
                onClick={onUnlockApproved}
                title="Mở khóa để sửa lại nhận xét này"
              >
                <Pencil size={13} />
                Sửa
              </button>
            )}
          </div>
        ) : (
          <AutoResizeTextarea
            className="table-comment-input"
            value={isLockedByOther ? (remoteDraft ?? row.comment) : commentValue}
            disabled={isLockedByOther}
            placeholder={
              isLockedByOther
                ? 'Đang có giáo viên sửa ô này...'
                : 'Gõ nhận xét cho bé (tới dấu chấm tự xuống dòng trên phiếu)...'
            }
            autoFocus={isUnlockedApproved && !isLockedByOther}
            onPointerDown={onPointerDownComment}
            onFocus={onFocusComment}
            onChange={(e) => onChangeComment(e.target.value)}
            onBlur={onBlurComment}
          />
        )}
        {isLockedByOther && (
          <div className="locked-by-other-note">
            <Lock size={12} />
            Đang có giáo viên sửa ở ô này — tạm khóa để tránh ghi đè nhầm.
          </div>
        )}
        {remoteChangedWhileTyping && (
          <div className="conflict-hint">
            Máy khác vừa cập nhật dòng này — lưu xong kiểm tra lại nhé.
          </div>
        )}
        {row.managerNote && row.status === 'needs_fix' && (
          <div className="manager-note-banner">
            Lý do: <strong>{row.managerNote}</strong>
          </div>
        )}
        {row.wasRevised && (
          <div className="audit-meta-row">
            <span className="edited-badge">
              {formatEditedBadge(row.revisedAt ?? row.updatedAt)}
            </span>
          </div>
        )}
        {isFlagging && (
          <div className="flag-note-editor">
            <input
              type="text"
              placeholder="Lý do cần sửa (không bắt buộc)..."
              value={flagNote}
              onChange={(e) => onChangeFlagNote(e.target.value)}
            />
            <div className="flag-note-actions">
              <button type="button" className="btn-secondary-sm" onClick={onCancelFlag}>
                Hủy
              </button>
              <button type="button" className="btn-flag-confirm" onClick={onConfirmFlag}>
                Xác nhận Cần sửa
              </button>
            </div>
          </div>
        )}
      </td>
      <td className={`col-manager ${!showActions ? 'is-empty' : ''}`} data-label="Thao tác">
        {showActions && (
          <div className="row-btn-group vertical-desktop">
            <button
              type="button"
              className={`btn-approve-touch ${row.status === 'approved' ? 'is-active' : ''}`}
              disabled={row.status === 'approved'}
              onClick={onApprove}
            >
              <Check size={15} />
              {row.status === 'approved' ? 'Đã duyệt' : 'Duyệt'}
            </button>
            <button type="button" className="btn-flag-touch" onClick={onToggleFlag}>
              <AlertTriangle size={15} />
              Cần sửa
            </button>
          </div>
        )}
      </td>
    </tr>
  );
});
