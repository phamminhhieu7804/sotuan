import React from 'react';
import { Check, Save } from 'lucide-react';
import type { PhotoMap, PhotoSlotId, ReportFormData } from '../types/report';
import { AutoResizeTextarea } from './AutoResizeTextarea';
import { PhotoSlotGrid } from './PhotoSlotGrid';

interface ControlPanelProps {
  form: ReportFormData;
  photos: PhotoMap;
  saveStatus: 'idle' | 'saved' | 'error';
  onChangeField: <K extends keyof ReportFormData>(key: K, value: ReportFormData[K]) => void;
  onSaveShared: () => void;
  onSelectPhoto: (slotId: PhotoSlotId, file: File) => void;
  onRemovePhoto: (slotId: PhotoSlotId) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  form,
  photos,
  saveStatus,
  onChangeField,
  onSaveShared,
  onSelectPhoto,
  onRemovePhoto,
}) => {
  return (
    <aside className="control-panel">
      <section className="panel-section">
        <h3>Thông tin bé</h3>

        <div className="field-group">
          <label htmlFor="studentName">Họ tên bé</label>
          <input
            id="studentName"
            type="text"
            placeholder="Ví dụ: Nguyễn Minh Anh"
            value={form.studentName}
            onChange={(e) => onChangeField('studentName', e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="comment">Nhận xét của cô (tối đa 10 gạch)</label>
          <AutoResizeTextarea
            id="comment"
            placeholder="Tuần này con đi học ngoan, ăn ngủ đúng giờ..."
            value={form.comment}
            onChange={(e) => onChangeField('comment', e.target.value)}
          />
        </div>
      </section>

      <section className="panel-section">
        <h3>Thông tin dùng chung</h3>
        <div className="fields-row">
          <div className="field-group">
            <label htmlFor="fromDate">Từ ngày</label>
            <input
              id="fromDate"
              type="text"
              className="tabular-nums"
              placeholder="02/12/2026"
              value={form.fromDate}
              onChange={(e) => onChangeField('fromDate', e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="toDate">Đến ngày</label>
            <input
              id="toDate"
              type="text"
              className="tabular-nums"
              placeholder="06/12/2026"
              value={form.toDate}
              onChange={(e) => onChangeField('toDate', e.target.value)}
            />
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="teacher1">Giáo viên 1</label>
          <input
            id="teacher1"
            type="text"
            placeholder="Ví dụ: Cô Lan Anh"
            value={form.teacher1}
            onChange={(e) => onChangeField('teacher1', e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="teacher2">Giáo viên 2</label>
          <input
            id="teacher2"
            type="text"
            placeholder="Ví dụ: Cô Thu Thảo"
            value={form.teacher2}
            onChange={(e) => onChangeField('teacher2', e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="teacher3">Giáo viên 3</label>
          <input
            id="teacher3"
            type="text"
            placeholder="Ví dụ: Cô Ngọc Mai"
            value={form.teacher3}
            onChange={(e) => onChangeField('teacher3', e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="zaloPhone">SĐT người gửi Zalo</label>
          <input
            id="zaloPhone"
            type="tel"
            className="tabular-nums"
            placeholder="Ví dụ: 0901234567"
            value={form.zaloPhone}
            onChange={(e) => onChangeField('zaloPhone', e.target.value)}
          />
        </div>

        <button type="button" className="btn-save-shared" onClick={onSaveShared}>
          {saveStatus === 'saved' ? <Check size={15} /> : <Save size={15} />}
          {saveStatus === 'saved'
            ? 'Đã lưu thông tin chung!'
            : 'Lưu thông tin dùng chung'}
        </button>
        {saveStatus === 'error' && (
          <p className="error-note">Không thể lưu vào trình duyệt (ảnh quá nặng hoặc bộ nhớ đầy).</p>
        )}
      </section>

      <PhotoSlotGrid
        photos={photos}
        onSelectPhoto={onSelectPhoto}
        onRemovePhoto={onRemovePhoto}
      />
    </aside>
  );
};
