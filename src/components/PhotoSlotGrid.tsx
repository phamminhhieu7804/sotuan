import React from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { PhotoMap, PhotoSlotId } from '../types/report';

interface PhotoSlotGridProps {
  photos: PhotoMap;
  onSelectPhoto: (slotId: PhotoSlotId, file: File) => void;
  onRemovePhoto: (slotId: PhotoSlotId) => void;
}

export const PhotoSlotGrid: React.FC<PhotoSlotGridProps> = ({
  photos,
  onSelectPhoto,
  onRemovePhoto,
}) => {
  const preview = photos.avatar;

  return (
    <section className="panel-section">
      <div className="section-header">
        <h3>Ảnh đại diện bé</h3>
        {preview && (
          <button
            type="button"
            className="icon-btn-danger"
            onClick={() => onRemovePhoto('avatar')}
            title="Xóa ảnh này"
            aria-label="Xóa ảnh đại diện bé"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      <label className="photo-dropzone single-avatar-dropzone">
        {preview ? (
          <img src={preview} alt="Ảnh đại diện bé" className="photo-thumb" />
        ) : (
          <div className="photo-placeholder-row">
            <span className="photo-icon-tile">
              <ImagePlus size={18} />
            </span>
            <span className="photo-placeholder-copy">
              <strong>Chọn ảnh đại diện</strong>
              <span>Chạm để tải hoặc đổi ảnh</span>
            </span>
          </div>
        )}
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onSelectPhoto('avatar', file);
              e.target.value = '';
            }
          }}
        />
      </label>
    </section>
  );
};
