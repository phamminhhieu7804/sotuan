import React from 'react';
import { Save, Check } from 'lucide-react';
import type {
  ExcelStudentRow,
  PhotoMap,
  PhotoSlotId,
  ReportFormData,
  TemplateTheme,
} from '../types/report';
import { ExcelImportBox } from './ExcelImportBox';
import { MatchStatusPanel } from './MatchStatusPanel';
import { PhotoSlotGrid } from './PhotoSlotGrid';

interface ControlPanelProps {
  form: ReportFormData;
  photos: PhotoMap;
  excelStudents: ExcelStudentRow[];
  selectedStudentIdx: number | null;
  excelError: string | null;
  wordStatus: string | null;
  importedFlags: {
    excel: boolean;
    photos: boolean;
    comments: boolean;
  };
  saveStatus: 'idle' | 'saved' | 'error';
  onChangeField: <K extends keyof ReportFormData>(key: K, value: ReportFormData[K]) => void;
  onImportExcel: (file: File) => void;
  onImportStudentPhotos: (file: File) => void;
  onImportWord: (file: File) => void;
  onSelectExcelStudent: (index: number) => void;
  onClearExcel: () => void;
  onSaveShared: () => void;
  onSelectPhoto: (slotId: PhotoSlotId, file: File) => void;
  onRemovePhoto: (slotId: PhotoSlotId) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  form,
  photos,
  excelStudents,
  selectedStudentIdx,
  excelError,
  wordStatus,
  importedFlags,
  saveStatus,
  onChangeField,
  onImportExcel,
  onImportStudentPhotos,
  onImportWord,
  onSelectExcelStudent,
  onClearExcel,
  onSaveShared,
  onSelectPhoto,
  onRemovePhoto,
}) => {
  const handleTheme = (theme: TemplateTheme) => onChangeField('theme', theme);

  return (
    <aside className="control-panel">
      <div className="panel-header">
        <h1>Phiếu Nhận Xét Cuối Tuần</h1>
        <p>Nhập thông tin, thêm ảnh đại diện và chia sẻ/lưu phiếu</p>
      </div>

      <section className="panel-section">
        <h3>Chọn mẫu phiếu</h3>
        <div className="theme-switcher">
          <button
            type="button"
            className={`theme-btn ${form.theme === 'boy' ? 'active boy' : ''}`}
            onClick={() => handleTheme('boy')}
          >
            Bé trai (Xanh mint)
          </button>
          <button
            type="button"
            className={`theme-btn ${form.theme === 'girl' ? 'active girl' : ''}`}
            onClick={() => handleTheme('girl')}
          >
            Bé gái (Hồng pastel)
          </button>
        </div>
      </section>

      <section className="panel-section highlight-box">
        <h3>Thông tin bé & mẹ</h3>

        <ExcelImportBox
          students={excelStudents}
          selectedIndex={selectedStudentIdx}
          error={excelError}
          wordStatus={wordStatus}
          onImportFile={onImportExcel}
          onImportStudentPhotos={onImportStudentPhotos}
          onImportWord={onImportWord}
          onSelectIndex={onSelectExcelStudent}
          onClearList={onClearExcel}
        />

        {excelStudents.length > 0 && (
          <MatchStatusPanel
            students={excelStudents}
            selectedIndex={selectedStudentIdx}
            importedFlags={importedFlags}
            onSelectStudent={onSelectExcelStudent}
          />
        )}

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

        <div className="fields-row">
          <div className="field-group">
            <label htmlFor="parentName">Họ tên mẹ</label>
            <input
              id="parentName"
              type="text"
              placeholder="Ví dụ: Hà Thị Như Thuỷ"
              value={form.parentName}
              onChange={(e) => onChangeField('parentName', e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="phone">SĐT mẹ (Zalo)</label>
            <input
              id="phone"
              type="text"
              placeholder="0901991255"
              value={form.phone}
              onChange={(e) => onChangeField('phone', e.target.value)}
            />
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="comment">Nhận xét của cô (tối đa 9 dòng)</label>
          <textarea
            id="comment"
            rows={4}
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
            <label htmlFor="className">Lớp</label>
            <input
              id="className"
              type="text"
              placeholder=""
              value={form.className}
              onChange={(e) => onChangeField('className', e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="week">Tuần</label>
            <input
              id="week"
              type="text"
              placeholder=""
              value={form.week}
              onChange={(e) => onChangeField('week', e.target.value)}
            />
          </div>
        </div>

        <div className="fields-row">
          <div className="field-group">
            <label htmlFor="fromDate">Từ ngày</label>
            <input
              id="fromDate"
              type="text"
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
            placeholder=""
            value={form.teacher1}
            onChange={(e) => onChangeField('teacher1', e.target.value)}
          />
        </div>

        <div className="fields-row">
          <div className="field-group">
            <label htmlFor="teacher2">Giáo viên 2</label>
            <input
              id="teacher2"
              type="text"
              placeholder=""
              value={form.teacher2}
              onChange={(e) => onChangeField('teacher2', e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="teacher3">Giáo viên 3</label>
            <input
              id="teacher3"
              type="text"
              placeholder=""
              value={form.teacher3}
              onChange={(e) => onChangeField('teacher3', e.target.value)}
            />
          </div>
        </div>

        <button type="button" className="btn-save-shared" onClick={onSaveShared}>
          {saveStatus === 'saved' ? <Check size={16} /> : <Save size={16} />}
          {saveStatus === 'saved'
            ? 'Đã lưu thông tin dùng chung!'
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
