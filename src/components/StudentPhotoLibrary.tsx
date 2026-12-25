import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Plus, Search, Upload } from 'lucide-react';
import type { StudentPhotoItem } from '../types/report';
import { readAndResizeImage } from '../utils/imageLoader';
import { normalizeStudentKey } from '../utils/wordParser';
import { StudentPhotoRow } from './StudentPhotoRow';

interface StudentPhotoLibraryProps {
  items: StudentPhotoItem[];
  onAddStudent: (name: string, avatar: string) => Promise<boolean>;
  onUpdateName: (item: StudentPhotoItem, nextName: string) => Promise<void>;
  onUpdateAvatar: (item: StudentPhotoItem, avatar: string) => Promise<void>;
  onRemoveAvatar: (item: StudentPhotoItem) => Promise<void>;
  onDeleteStudent: (item: StudentPhotoItem) => Promise<void>;
  onImportWordPhotos: (file: File) => Promise<void>;
  importStatus: string | null;
  importError: string | null;
}

export const StudentPhotoLibrary: React.FC<StudentPhotoLibraryProps> = ({
  items,
  onAddStudent,
  onUpdateName,
  onUpdateAvatar,
  onRemoveAvatar,
  onDeleteStudent,
  onImportWordPhotos,
  importStatus,
  importError,
}) => {
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState('');
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const wordInputRef = useRef<HTMLInputElement>(null);
  const saveTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = saveTimersRef.current;
    return () => {
      for (const timer of Object.values(timers)) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const visibleItems = useMemo(() => {
    const q = normalizeStudentKey(search);
    if (!q) return items;
    return items.filter((item) => normalizeStudentKey(item.name).includes(q));
  }, [items, search]);

  const handlePickNewAvatar = async (file: File) => {
    setLocalError(null);
    try {
      setNewAvatar(await readAndResizeImage(file));
    } catch {
      setLocalError('Không thể đọc file ảnh. Vui lòng chọn file ảnh hợp lệ (JPG, PNG, WEBP).');
    }
  };

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setLocalError(null);
    setIsBusy(true);
    try {
      if (await onAddStudent(newName.trim(), newAvatar)) {
        setNewName('');
        setNewAvatar('');
        setShowAddForm(false);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveRowName = async (item: StudentPhotoItem, rawName?: string) => {
    const timer = saveTimersRef.current[item.id];
    if (timer) {
      window.clearTimeout(timer);
      delete saveTimersRef.current[item.id];
    }
    const nextName = (rawName ?? draftNames[item.id] ?? item.name).trim();
    if (!nextName || nextName === item.name) return;
    setLocalError(null);
    await onUpdateName(item, nextName);
  };

  const handleChangeRowName = (item: StudentPhotoItem, value: string) => {
    setDraftNames((prev) => ({ ...prev, [item.id]: value }));
    const prevTimer = saveTimersRef.current[item.id];
    if (prevTimer) window.clearTimeout(prevTimer);
    saveTimersRef.current[item.id] = window.setTimeout(() => {
      delete saveTimersRef.current[item.id];
      const trimmed = value.trim();
      if (trimmed && trimmed !== item.name) {
        void onUpdateName(item, trimmed);
      }
    }, 600);
  };

  const handleReplacePhoto = async (item: StudentPhotoItem, file: File) => {
    setLocalError(null);
    try {
      await onUpdateAvatar(item, await readAndResizeImage(file));
    } catch {
      setLocalError('Không thể đọc file ảnh. Vui lòng chọn file ảnh hợp lệ (JPG, PNG, WEBP).');
    }
  };

  return (
    <main className="tab-page-container">
      <section className="workspace-card">
        <div className="workspace-header">
          <div>
            <h2>Hồ sơ học sinh ({items.length})</h2>
            <p className="workspace-sub">
              Lưu trực tiếp trên máy chủ dùng chung. Bấm vào ảnh để đổi hoặc chụp ảnh mới.
            </p>
          </div>
          <div className="workspace-actions">
            <button type="button" className="btn-student-info" disabled={isBusy} onClick={() => wordInputRef.current?.click()}>
              <Upload size={15} />
              Nhập file Word ảnh (gộp)
            </button>
            <button type="button" className="btn-primary-action" onClick={() => setShowAddForm((prev) => !prev)}>
              <Plus size={15} />
              Thêm học sinh
            </button>
            <input
              ref={wordInputRef}
              type="file"
              accept=".docx"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void onImportWordPhotos(file);
                  e.target.value = '';
                }
              }}
            />
          </div>
        </div>

        {(localError || importError) && <p className="error-note">{localError ?? importError}</p>}
        {importStatus && <p className="word-status-note">{importStatus}</p>}

        {showAddForm && (
          <form className="inline-add-card" onSubmit={(e) => void handleSubmitNew(e)}>
            <label className="add-avatar-picker" title="Chọn hoặc chụp ảnh bé">
              {newAvatar ? <img src={newAvatar} alt="Ảnh xem trước" /> : <ImagePlus size={20} />}
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handlePickNewAvatar(file);
                    e.target.value = '';
                  }
                }}
              />
            </label>
            <input type="text" className="inline-text-input" placeholder="Nhập họ tên bé..." value={newName} onChange={(e) => setNewName(e.target.value)} required />
            <div className="inline-add-btns">
              <button type="button" className="btn-secondary-sm" onClick={() => { setShowAddForm(false); setNewName(''); setNewAvatar(''); }}>
                Hủy
              </button>
              <button type="submit" className="btn-primary-action" disabled={isBusy || !newName.trim()}>
                Lưu bé
              </button>
            </div>
          </form>
        )}

        <div className="search-bar-wrap">
          <Search size={15} />
          <input type="text" placeholder="Tìm theo tên học sinh..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        {visibleItems.length === 0 ? (
          <div className="workspace-empty">
            {items.length === 0
              ? 'Hồ sơ đang trống. Bấm "Nhập file Word ảnh (gộp)" hoặc "Thêm học sinh".'
              : 'Không tìm thấy học sinh phù hợp.'}
          </div>
        ) : (
          <div className="responsive-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="col-stt">STT</th>
                  <th className="col-photo">Ảnh</th>
                  <th>Họ tên học sinh</th>
                  <th className="col-actions">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item, idx) => (
                  <StudentPhotoRow
                    key={item.id}
                    item={item}
                    index={idx}
                    value={focusedId === item.id ? (draftNames[item.id] ?? item.name) : item.name}
                    onReplacePhoto={(target, file) => void handleReplacePhoto(target, file)}
                    onFocusName={() => {
                      setFocusedId(item.id);
                      setDraftNames((prev) => ({ ...prev, [item.id]: item.name }));
                    }}
                    onChangeName={(val) => handleChangeRowName(item, val)}
                    onBlurName={() => {
                      setFocusedId(null);
                      const pending = draftNames[item.id];
                      setDraftNames((prev) => {
                        const next = { ...prev };
                        delete next[item.id];
                        return next;
                      });
                      void handleSaveRowName(item, pending);
                    }}
                    onRemoveAvatar={() => void onRemoveAvatar(item)}
                    onDeleteStudent={() => void onDeleteStudent(item)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
};
