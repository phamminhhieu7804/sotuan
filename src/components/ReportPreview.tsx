import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, ImagePlus, Share2 } from 'lucide-react';
import {
  TEMPLATE_LAYOUTS,
  type PhotoMap,
  type PhotoSlotId,
  type ReportFormData,
} from '../types/report';
import { toVietnameseTitleCase, wrapTextLines } from '../utils/textWrap';
import { formatPillDateRange } from '../utils/weekDates';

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
  const layout = TEMPLATE_LAYOUTS[form.theme];
  const [scale, setScale] = useState(0.8);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const updateScale = () => {
      const available = el.clientWidth - 32;
      if (available > 0) {
        setScale(Math.min(1, available / layout.width));
      }
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [layout.width]);

  const getCommentLines = (): string[] => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return form.comment.split('\n').slice(0, layout.ruledLinesY.length);
    ctx.font = `600 ${layout.commentBox.fontSize}px 'Nunito', 'Quicksand', sans-serif`;
    return wrapTextLines(
      form.comment,
      layout.commentBox.maxWidth,
      layout.ruledLinesY.length,
      (s) => ctx.measureText(s).width,
    );
  };
  const commentLines = getCommentLines();
  const avatarSlot = layout.avatarSlot;
  const avatarSrc = photos.avatar;
  const dateText = formatPillDateRange(form.fromDate, form.toDate);
  const pill = layout.datePill;

  return (
    <main className="preview-area">
      <div className="preview-toolbar">
        <span className="preview-hint">
          {shareMessage ?? 'Bấm vào khung ảnh đại diện trên phiếu để thay ảnh'}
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
            width: layout.width * scale,
            height: layout.height * scale,
          }}
        >
          <div
            className="report-canvas"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            <img
              src={`/templates/${form.theme}.jpg`}
              alt="Mẫu nhận xét cuối tuần"
              className="template-bg"
              style={{ width: layout.width, height: layout.height }}
              draggable={false}
            />

            <label
              className={`slot-overlay ${avatarSrc ? 'has-photo' : ''}`}
              style={{
                left: avatarSlot.x,
                top: avatarSlot.y,
                width: avatarSlot.w,
                height: avatarSlot.h,
                borderRadius: avatarSlot.radius,
              }}
              title="Chọn ảnh đại diện bé"
            >
              {avatarSrc && <img src={avatarSrc} alt="Ảnh đại diện bé" className="slot-img" />}
              <span className="slot-hover-badge">
                <ImagePlus size={16} />
                <span>{avatarSrc ? 'Đổi ảnh' : 'Thêm ảnh'}</span>
              </span>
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

            <OverlayText
              text={toVietnameseTitleCase(form.studentName)}
              pos={layout.fields.studentName}
              bold
              center
            />

            {dateText && (
              <div
                className="date-pill-overlay"
                style={{
                  left: pill.x,
                  top: pill.y,
                  width: pill.w,
                  height: pill.h,
                  fontSize: pill.fontSize,
                }}
              >
                {dateText}
              </div>
            )}

            <OverlayText text={toVietnameseTitleCase(form.teacher1)} pos={layout.fields.teacher1} />
            <OverlayText text={toVietnameseTitleCase(form.teacher2)} pos={layout.fields.teacher2} />
            <OverlayText text={toVietnameseTitleCase(form.teacher3)} pos={layout.fields.teacher3} />

            {commentLines.map((line, idx) => (
              <div
                key={idx}
                className="overlay-text comment-line"
                style={{
                  left: layout.commentBox.x,
                  top: layout.ruledLinesY[idx] - 17,
                  width: layout.commentBox.maxWidth,
                  fontSize: layout.commentBox.fontSize,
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
  center?: boolean;
}

const OverlayText: React.FC<OverlayTextProps> = ({ text, pos, bold, center }) => {
  if (!text.trim()) return null;
  return (
    <div
      className="overlay-text"
      style={{
        left: center ? pos.x - pos.maxWidth / 2 : pos.x,
        top: pos.y - Math.round(pos.fontSize * 0.8),
        width: center ? pos.maxWidth : undefined,
        maxWidth: pos.maxWidth,
        fontSize: pos.fontSize,
        fontWeight: bold ? 700 : 600,
        textAlign: center ? 'center' : 'left',
      }}
    >
      {text}
    </div>
  );
};
