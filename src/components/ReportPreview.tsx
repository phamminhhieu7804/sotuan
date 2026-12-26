import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkPlus, ImagePlus, Share2 } from 'lucide-react';
import {
  TEMPLATE_LAYOUT,
  type PhotoMap,
  type PhotoSlotId,
  type ReportFormData,
  type TextSlot,
} from '../types/report';
import { buildReportTexts } from '../utils/reportContent';
import { computeDynamicCardHeight, layoutDynamicCommentBlocks } from '../utils/textWrap';

interface ReportPreviewProps {
  form: ReportFormData;
  photos: PhotoMap;
  isExporting: boolean;
  shareMessage: string | null;
  editingName: string | null;
  onCancelEdit: () => void;
  onSelectPhoto: (slotId: PhotoSlotId, file: File) => void;
  onShare: () => void;
  onSaveToList: () => void;
}

const layout = TEMPLATE_LAYOUT;
let measureCtxCache: CanvasRenderingContext2D | null | undefined;
function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (measureCtxCache === undefined) {
    measureCtxCache = document.createElement('canvas').getContext('2d');
  }
  return measureCtxCache;
}

export const ReportPreview: React.FC<ReportPreviewProps> = ({
  form,
  photos,
  isExporting,
  shareMessage,
  editingName,
  onCancelEdit,
  onSelectPhoto,
  onShare,
  onSaveToList,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    let active = true;
    if (!document.fonts?.ready) return;
    void document.fonts.ready.then(() => { if (active) setFontsReady(true); });
    return () => { active = false; };
  }, []);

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
  }, []);

  const box = layout.commentBox;
  const commentLayout = useMemo(() => {
    const ctx = getMeasureCtx();
    const fontFamily = fontsReady ? "'Nunito', 'Quicksand', sans-serif" : "'Nunito', 'Quicksand', sans-serif";
    return layoutDynamicCommentBlocks(form.comment ?? '', box.maxWidth, box.maxHeight, (fontSize, str) => {
      if (!ctx) return str.length * fontSize * 0.55;
      ctx.font = `${box.weight} ${fontSize}px ${fontFamily}`;
      return ctx.measureText(str).width;
    });
  }, [form.comment, box.maxWidth, box.maxHeight, box.weight, fontsReady]);
  const cardHeight = computeDynamicCardHeight(
    commentLayout.lines,
    box.topY,
    layout.height,
    layout.minHeight,
  );
  const middleH = Math.max(0, cardHeight - layout.topSliceH - layout.bottomSliceH);
  const teachersSlot: TextSlot = {
    ...layout.teachers,
    y: cardHeight - (layout.height - layout.teachers.y),
  };
  const avatarSlot = layout.avatarSlot;
  const avatarSrc = photos.avatar;
  const texts = buildReportTexts(form);

  return (
    <main className="preview-area">
      <div className="preview-toolbar">
        <span className="preview-hint">
          {shareMessage ??
            (editingName
              ? `Đang sửa phiếu của bé ${editingName} — bấm Lưu hoặc Chia sẻ để cập nhật`
              : 'Bấm vào khung ảnh đại diện trên phiếu để thay ảnh')}
        </span>
        <div className="toolbar-actions">
          {editingName && (
            <button type="button" className="btn-secondary-sm" onClick={onCancelEdit} title="Hủy chế độ sửa phiếu đã lưu">
              Hủy sửa
            </button>
          )}
          <button type="button" className="btn-share" disabled={isExporting} onClick={onShare}>
            <Share2 size={15} />
            {isExporting ? 'Đang xử lý...' : 'Chia sẻ'}
          </button>
          <button type="button" className="btn-save-list" onClick={onSaveToList} title="Lưu phiếu bé này vào danh sách bên cạnh">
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
            height: cardHeight * scale,
          }}
        >
          <div
            className="report-canvas"
            style={{
              width: layout.width,
              height: cardHeight,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            {cardHeight === layout.height ? (
              <img
                src={layout.templateUrl}
                alt="Mẫu Student Progress Report"
                className="template-bg"
                style={{ width: layout.width, height: layout.height }}
                draggable={false}
              />
            ) : (
              <>
                <div style={{ width: layout.width, height: layout.topSliceH, overflow: 'hidden' }}>
                  <img
                    src={layout.templateUrl}
                    alt="Mẫu Student Progress Report"
                    className="template-bg"
                    style={{ width: layout.width, height: layout.height, marginTop: 0 }}
                    draggable={false}
                  />
                </div>
                {middleH > 0 && (
                  <div style={{ width: layout.width, height: middleH, overflow: 'hidden' }}>
                    <div
                      style={{
                        width: layout.width,
                        height: layout.midSampleH,
                        overflow: 'hidden',
                        transform: `scaleY(${middleH / layout.midSampleH})`,
                        transformOrigin: 'top left',
                      }}
                    >
                      <img
                        src={layout.templateUrl}
                        alt=""
                        className="template-bg"
                        style={{ width: layout.width, height: layout.height, marginTop: -layout.midSampleY }}
                        draggable={false}
                      />
                    </div>
                  </div>
                )}
                <div style={{ width: layout.width, height: layout.bottomSliceH, overflow: 'hidden' }}>
                  <img
                    src={layout.templateUrl}
                    alt=""
                    className="template-bg"
                    style={{ width: layout.width, height: layout.height, marginTop: -layout.bottomSliceY }}
                    draggable={false}
                  />
                </div>
                <div
                  style={{
                    position: 'absolute',
                    left: 145,
                    top: layout.topSliceH,
                    width: 760,
                    height: middleH,
                    background: '#ffffff',
                    pointerEvents: 'none',
                  }}
                />
              </>
            )}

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

            <OverlayText text={texts.studentName} slot={layout.studentName} />
            <OverlayText text={texts.schoolYear} slot={layout.schoolYear} />
            <OverlayText text={texts.dateRange} slot={layout.dateRange} />
            <OverlayText text={texts.teachers} slot={teachersSlot} />

            {commentLayout.lines.map((line, idx) => (
              <React.Fragment key={idx}>
                <div
                  className="overlay-text comment-line"
                  style={{
                    left: box.x,
                    top: box.topY + line.y - Math.round(commentLayout.fontSize * 0.8),
                    width: box.maxWidth,
                    fontSize: commentLayout.fontSize,
                    fontWeight: box.weight,
                    color: box.color,
                  }}
                >
                  {line.text}
                </div>
                {line.dividerY !== undefined && (
                  <div
                    className="comment-divider-line"
                    style={{
                      left: box.x,
                      top: box.topY + line.dividerY,
                      width: box.maxWidth,
                      backgroundColor: box.dividerColor,
                    }}
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
};

const OverlayText: React.FC<{ text: string; slot: TextSlot }> = ({ text, slot }) => {
  if (!text.trim()) return null;
  const centered = slot.align === 'center';
  return (
    <div
      className="overlay-text"
      style={{
        left: centered ? slot.x - slot.maxWidth / 2 : slot.x,
        top: slot.y - Math.round(slot.fontSize * 0.8),
        width: centered ? slot.maxWidth : undefined,
        maxWidth: slot.maxWidth,
        fontSize: slot.fontSize,
        fontWeight: slot.weight,
        fontStyle: slot.italic ? 'italic' : 'normal',
        color: slot.color,
        textAlign: slot.align,
      }}
    >
      {text}
    </div>
  );
};
