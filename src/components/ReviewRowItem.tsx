import React from 'react';
import { ImagePlus, Lock, UserRound } from 'lucide-react';
import type { StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import { AutoResizeTextarea } from './AutoResizeTextarea';

interface ReviewRowItemProps {
  row: WeeklyReviewRow;
  index: number;
  photo?: StudentPhotoItem;
  isFocused: boolean;
  draftComment?: string;
  remoteDraft?: string;
  snapshotUpdatedAt?: string;
  isLockedByOther: boolean;
  onUploadAvatar: (row: WeeklyReviewRow, file: File) => void;
  onPointerDownComment: () => void;
  onFocusComment: () => void;
  onChangeComment: (value: string) => void;
  onBlurComment: () => void;
}

export const ReviewRowItem: React.FC<ReviewRowItemProps> = React.memo(({
  row,
  index,
  photo,
  isFocused,
  draftComment,
  remoteDraft,
  snapshotUpdatedAt,
  isLockedByOther,
  onUploadAvatar,
  onPointerDownComment,
  onFocusComment,
  onChangeComment,
  onBlurComment,
}) => {
  const commentValue = isFocused ? (draftComment ?? row.comment) : row.comment;
  const remoteChangedWhileTyping =
    isFocused && !isLockedByOther && snapshotUpdatedAt && snapshotUpdatedAt !== row.updatedAt;

  return (
    <tr className={isLockedByOther ? 'row-locked-by-other' : ''}>
      <td className="col-stt" data-label="STT">
        {index + 1}
      </td>
      <td className="col-student" data-label="Học sinh">
        <div className="review-student-cell">
          <label
            className={`mini-avatar mini-avatar-upload ${!photo?.avatar ? 'is-missing' : ''}`}
            title={photo?.avatar ? 'Bấm để đổi ảnh trong hồ sơ' : 'Bấm để thêm ảnh vào hồ sơ'}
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
            {(isLockedByOther || !photo?.avatar) && (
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
              </div>
            )}
          </div>
        </div>
      </td>
      <td data-label="Nhận xét">
        <AutoResizeTextarea
          className="table-comment-input"
          value={isLockedByOther ? (remoteDraft ?? row.comment) : commentValue}
          disabled={isLockedByOther}
          placeholder={
            isLockedByOther
              ? 'Đang có giáo viên sửa ô này...'
              : 'Gõ nhận xét cho bé (tới dấu chấm tự xuống dòng trên phiếu)...'
          }
          onPointerDown={onPointerDownComment}
          onFocus={onFocusComment}
          onChange={(e) => onChangeComment(e.target.value)}
          onBlur={onBlurComment}
        />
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
      </td>
    </tr>
  );
});
