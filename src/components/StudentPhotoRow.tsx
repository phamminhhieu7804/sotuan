import React from 'react';
import { Trash2, UserRound } from 'lucide-react';
import type { StudentPhotoItem } from '../types/report';

interface StudentPhotoRowProps {
  item: StudentPhotoItem;
  index: number;
  value: string;
  onReplacePhoto: (item: StudentPhotoItem, file: File) => void;
  onFocusName: () => void;
  onChangeName: (value: string) => void;
  onBlurName: () => void;
  onRemoveAvatar: () => void;
  onDeleteStudent: () => void;
}

export const StudentPhotoRow: React.FC<StudentPhotoRowProps> = ({
  item,
  index,
  value,
  onReplacePhoto,
  onFocusName,
  onChangeName,
  onBlurName,
  onRemoveAvatar,
  onDeleteStudent,
}) => (
  <tr>
    <td className="col-stt" data-label="STT">
      {index + 1}
    </td>
    <td className="col-photo" data-label="Ảnh">
      <label className="table-avatar-btn" title="Bấm để đổi ảnh">
        {item.avatar ? <img src={item.avatar} alt={item.name} /> : <UserRound size={22} />}
        <span className="avatar-change-tag">Đổi ảnh</span>
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onReplacePhoto(item, file);
              e.target.value = '';
            }
          }}
        />
      </label>
    </td>
    <td data-label="Tên bé">
      <input
        type="text"
        className="table-name-input"
        value={value}
        onFocus={onFocusName}
        onChange={(e) => onChangeName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        onBlur={onBlurName}
      />
    </td>
    <td className="col-actions" data-label="Thao tác">
      <div className="row-btn-group">
        {item.avatar && (
          <button
            type="button"
            className="action-btn-touch"
            onClick={onRemoveAvatar}
            title="Xóa ảnh đại diện (giữ tên bé)"
          >
            Xóa ảnh
          </button>
        )}
        <button
          type="button"
          className="action-btn-touch danger"
          onClick={() => {
            if (
              window.confirm(
                `Xóa học sinh "${item.name}" khỏi hồ sơ? Nhận xét tuần hiện tại của bé cũng sẽ bị xóa (lịch sử các tuần cũ vẫn được giữ).`,
              )
            ) {
              onDeleteStudent();
            }
          }}
          title="Xóa học sinh"
        >
          <Trash2 size={15} />
          <span>Xóa</span>
        </button>
      </div>
    </td>
  </tr>
);
