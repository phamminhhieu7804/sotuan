import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, ImagePlus, Share2 } from 'lucide-react';
import {
  COMMENT_BOX,
  FIELD_POSITIONS,
  PHOTO_SLOTS,
  type PhotoMap,
  type PhotoSlotId,
  type ReportFormData,
  RULED_LINES_Y,
  TEMPLATE_HEIGHT,
  TEMPLATE_WIDTH,
} from '../types/report';
import { wrapTextLines } from '../utils/textWrap';

interface ReportPreviewProps {
  form: ReportFormData;
  photos: PhotoMap;
  isExporting: boolean;
  shareMessage: string | null;
  onSelectPhoto: (slotId: PhotoSlotId, file: File) => void;
  onShare: () => void;
  onSaveToList: () => void;
}

export const ReportPreview: React.FC<ReportPreviewProps> = ({
  form,
  photos,
  isExporting,
  shareMessage,
  onSelectPhoto,
  onShare,
  onSaveToList,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const updateScale = () => {
      const available = el.clientWidth - 32;
      if (available > 0) {
        setScale(Math.min(1, available / TEMPLATE_WIDTH));
      }
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const getCommentLines = (): string[] => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return form.comment.split('\n').slice(0, RULED_LINES_Y.length);
    ctx.font = `600 ${COMMENT_BOX.fontSize}px 'Nunito', 'Quicksand', sans-serif`;
    return wrapTextLines(
      form.comment,
      COMMENT_BOX.maxWidth,
      RULED_LINES_Y.length,
      (s) => ctx.measureText(s).width,
    );
  };
  const commentLines = getCommentLines();

  return (
    <main className="preview-area">
      <div className="preview-toolbar">
        <span className="preview-hint">
          {shareMessage ?? 'Bấm vào khung ảnh trên phiếu để thay ảnh'}
        </span>
        <div className="toolbar-actions">
          <button
            type="button"
            className="btn-share"
            disabled={isExporting}
            onClick={onShare}
          >
            <Share2 size={15} />
            {isExporting ? 'Đang xử lý...' : 'Chia sẻ'}
          </button>
          <button
            type="button"
            className="btn-save-list"
            onClick={onSaveToList}
            title="Lưu phiếu bé này vào danh sách bên cạnh"
          >
            <BookmarkPlus size={15} />
            Lưu
          </button>
        </div>
      </div>

      <div ref={wrapperRef} className="preview-stage-wrapper">
        <div
          className="preview-stage-sizer"
          style={{
            width: TEMPLATE_WIDTH * scale,
            height: TEMPLATE_HEIGHT * scale,
          }}
        >
          <div
            className="report-canvas"
            style={{
              width: TEMPLATE_WIDTH,
              height: TEMPLATE_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            <img
              src={`/templates/${form.theme}.jpg`}
              alt="Mẫu nhận xét cuối tuần"
              className="template-bg"
              draggable={false}
            />

            {PHOTO_SLOTS.map((slot) => {
              const src = photos[slot.id];
              return (
                <label
                  key={slot.id}
                  className={`slot-overlay ${src ? 'has-photo' : ''}`}
                  style={{
                    left: slot.x,
                    top: slot.y,
                    width: slot.w,
                    height: slot.h,
                    borderRadius: slot.radius,
                  }}
                  title={`Chọn ${slot.label}`}
                >
                  {src && <img src={src} alt={slot.label} className="slot-img" />}
                  <span className="slot-hover-badge">
                    <ImagePlus size={16} />
                    <span>{src ? 'Đổi ảnh' : 'Thêm ảnh'}</span>
                  </span>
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
              );
            })}

            <OverlayText text={form.studentName} pos={FIELD_POSITIONS.studentName} bold />
            <OverlayText text={form.className} pos={FIELD_POSITIONS.className} />
            <OverlayText text={form.week} pos={FIELD_POSITIONS.week} />
            <OverlayText text={form.fromDate} pos={FIELD_POSITIONS.fromDate} />
            <OverlayText text={form.toDate} pos={FIELD_POSITIONS.toDate} />
            <OverlayText text={form.teacherName} pos={FIELD_POSITIONS.teacherName} />
            <OverlayText text={form.parentName} pos={FIELD_POSITIONS.parentName} />

            {commentLines.map((line, idx) => (
              <div
                key={idx}
                className="overlay-text comment-line"
                style={{
                  left: COMMENT_BOX.x,
                  top: RULED_LINES_Y[idx] - 17,
                  width: COMMENT_BOX.maxWidth,
                  fontSize: COMMENT_BOX.fontSize,
                }}
              >
                {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
};

interface OverlayTextProps {
  text: string;
  pos: { x: number; y: number; maxWidth: number; fontSize: number };
  bold?: boolean;
}

const OverlayText: React.FC<OverlayTextProps> = ({ text, pos, bold }) => {
  if (!text.trim()) return null;
  return (
    <div
      className="overlay-text"
      style={{
        left: pos.x,
        top: pos.y - Math.round(pos.fontSize * 0.8),
        maxWidth: pos.maxWidth,
        fontSize: pos.fontSize,
        fontWeight: bold ? 700 : 600,
      }}
    >
      {text}
    </div>
  );
};
