import React from 'react';
import { Check, Cloud, CloudOff, Save } from 'lucide-react';
import type {
  PhotoMap,
  PhotoSlotId,
  ReportFormData,
  StudentRow,
} from '../types/report';
import type { FirebaseSyncState } from '../utils/firebaseSync';
import { MatchStatusPanel } from './MatchStatusPanel';
import { PhotoSlotGrid } from './PhotoSlotGrid';
import { WordImportBox } from './WordImportBox';

interface ControlPanelProps {
  form: ReportFormData;
  photos: PhotoMap;
  students: StudentRow[];
  selectedStudentIdx: number | null;
  importError: string | null;
  wordStatus: string | null;
  importedFlags: {
    comments: boolean;
    photos: boolean;
  };
  saveStatus: 'idle' | 'saved' | 'error';
  firebaseSyncState: FirebaseSyncState;
  firebaseError: string | null;
  onChangeField: <K extends keyof ReportFormData>(key: K, value: ReportFormData[K]) => void;
  onImportWord: (file: File) => void;
  onImportStudentPhotos: (file: File) => void;
  onSelectStudent: (index: number) => void;
  onClearList: () => void;
  onSaveShared: () => void;
  onSelectPhoto: (slotId: PhotoSlotId, file: File) => void;
  onRemovePhoto: (slotId: PhotoSlotId) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  form,
  photos,
  students,
  selectedStudentIdx,
  importError,
  wordStatus,
  importedFlags,
  saveStatus,
  firebaseSyncState,
  firebaseError,
  onChangeField,
  onImportWord,
  onImportStudentPhotos,
  onSelectStudent,
  onClearList,
  onSaveShared,
  onSelectPhoto,
  onRemovePhoto,
}) => {
  return (
    <aside className="control-panel">
      <div className="panel-header">
        <h1>Phiếu Nhận Xét Cuối Tuần</h1>
        <p>Nhập thông tin, thêm ảnh đại diện và chia sẻ/lưu phiếu</p>
        <div
          className={`firebase-badge ${firebaseSyncState}`}
          title={firebaseError ?? 'Firebase không cần đăng nhập'}
        >
          {firebaseSyncState === 'connected' || firebaseSyncState === 'connecting' ? (
            <Cloud size={12} />
          ) : (
            <CloudOff size={12} />
          )}
          <span>
            {firebaseSyncState === 'connected' && 'Đã kết nối với máy chủ'}
            {firebaseSyncState === 'connecting' && 'Đang kết nối tới máy chủ...'}
            {firebaseSyncState === 'error' && 'Lỗi kết nối máy chủ (đang lưu trên máy)'}
            {firebaseSyncState === 'disabled' && 'Chưa cấu hình máy chủ (đang lưu trên máy)'}
          </span>
        </div>
      </div>

      <section className="panel-section highlight-box">
        <h3>Thông tin bé</h3>

        <WordImportBox
          students={students}
          selectedIndex={selectedStudentIdx}
          error={importError}
          wordStatus={wordStatus}
          onImportWord={onImportWord}
          onImportStudentPhotos={onImportStudentPhotos}
          onSelectIndex={onSelectStudent}
          onClearList={onClearList}
        />

        {students.length > 0 && (
          <MatchStatusPanel
            students={students}
            selectedIndex={selectedStudentIdx}
            importedFlags={importedFlags}
            onSelectStudent={onSelectStudent}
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

        <div className="field-group">
          <label htmlFor="comment">Nhận xét của cô (tối đa 10 gạch)</label>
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

        <div className="field-group">
          <label htmlFor="zaloPhone">Số điện thoại người gửi Zalo</label>
          <input
            id="zaloPhone"
            type="tel"
            placeholder="Ví dụ: 0901234567"
            value={form.zaloPhone}
            onChange={(e) => onChangeField('zaloPhone', e.target.value)}
          />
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
