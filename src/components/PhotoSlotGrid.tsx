import React, { useRef } from 'react';
import { ImagePlus, Trash2, Images } from 'lucide-react';
import { PHOTO_SLOTS, type PhotoMap, type PhotoSlotId } from '../types/report';

interface PhotoSlotGridProps {
  photos: PhotoMap;
  onSelectPhoto: (slotId: PhotoSlotId, file: File) => void;
  onSelectBatchActivity: (files: FileList) => void;
  onRemovePhoto: (slotId: PhotoSlotId) => void;
}

export const PhotoSlotGrid: React.FC<PhotoSlotGridProps> = ({
  photos,
  onSelectPhoto,
  onSelectBatchActivity,
  onRemovePhoto,
}) => {
  const batchInputRef = useRef<HTMLInputElement>(null);

  return (
    <section className="panel-section">
      <div className="section-header">
        <h3>6 Hình ảnh trên phiếu</h3>
        <button
          type="button"
          className="btn-secondary-sm"
          onClick={() => batchInputRef.current?.click()}
          title="Chọn cùng lúc tối đa 5 ảnh hoạt động"
        >
          <Images size={14} />
          Chọn nhanh 5 ảnh HĐ
        </button>
        <input
          ref={batchInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) {
              onSelectBatchActivity(e.target.files);
              e.target.value = '';
            }
          }}
        />
      </div>

      <div className="photo-grid">
        {PHOTO_SLOTS.map((slot, index) => {
          const preview = photos[slot.id];
          return (
            <div key={slot.id} className="photo-card">
              <div className="photo-card-label">
                <span>{index + 1}. {slot.label}</span>
                {preview && (
                  <button
                    type="button"
                    className="icon-btn-danger"
                    onClick={() => onRemovePhoto(slot.id)}
                    title="Xóa ảnh này"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>

              <label className="photo-dropzone">
                {preview ? (
                  <img src={preview} alt={slot.label} className="photo-thumb" />
                ) : (
                  <div className="photo-placeholder">
                    <ImagePlus size={18} />
                    <span>Chọn ảnh</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onSelectPhoto(slot.id, file);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          );
        })}
      </div>
    </section>
  );
};
