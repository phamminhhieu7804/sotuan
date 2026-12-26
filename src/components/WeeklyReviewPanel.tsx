import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import type { ReviewStatus, StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import { useLiveCommentSync } from '../hooks/useLiveCommentSync';
import { useReviewLocks } from '../hooks/useReviewLocks';
import { readAndResizeImage } from '../utils/imageLoader';
import { normalizeStudentKey } from '../utils/wordParser';
import { GenerateApprovedModal } from './GenerateApprovedModal';
import { ReviewRowItem } from './ReviewRowItem';
import { ReviewToolbar } from './ReviewToolbar';

type FilterMode = 'all' | ReviewStatus | 'revised';

interface WeeklyReviewPanelProps {
  firebaseEnabled: boolean;
  weekKey: string;
  currentWeekKey: string;
  availableWeekKeys: string[];
  rows: WeeklyReviewRow[];
  photoLibrary: StudentPhotoItem[];
  onChangeWeek: (weekKey: string) => void;
  onAddStudent: (name: string) => Promise<void>;
  onAttachPhoto: (row: WeeklyReviewRow, avatar: string) => Promise<void>;
  onImportWordComments: (file: File) => Promise<void>;
  onSaveComment: (row: WeeklyReviewRow, nextComment: string) => Promise<void>;
  onApproveRow: (row: WeeklyReviewRow) => Promise<void>;
  onResetWeek: () => Promise<void>;
  onFlagNeedsFix: (row: WeeklyReviewRow, note: string) => Promise<void>;
  onGenerateApproved: (selectedRowIds: string[]) => void;
  statusMessage: string | null;
  errorMessage: string | null;
}

export const WeeklyReviewPanel: React.FC<WeeklyReviewPanelProps> = ({
  firebaseEnabled,
  weekKey,
  currentWeekKey,
  availableWeekKeys,
  rows,
  photoLibrary,
  onChangeWeek,
  onAddStudent,
  onAttachPhoto,
  onImportWordComments,
  onSaveComment,
  onApproveRow,
  onResetWeek,
  onFlagNeedsFix,
  onGenerateApproved,
  statusMessage,
  errorMessage,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [draftComments, setDraftComments] = useState<Record<string, string>>({});
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const [focusSnapshotAt, setFocusSnapshotAt] = useState<Record<string, string>>({});
  const [flaggingId, setFlaggingId] = useState<string | null>(null);
  const [flagNote, setFlagNote] = useState('');
  const [unlockedApprovedIds, setUnlockedApprovedIds] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const draftCommentsRef = useRef<Record<string, string>>({});
  const focusBaselineRef = useRef<Record<string, WeeklyReviewRow>>({});
  const rowsRef = useRef(rows);
  useEffect(() => { rowsRef.current = rows; }, [rows]);
  const { remoteDrafts, pushLiveDraft, clearBroadcast, cancelPending } = useLiveCommentSync(firebaseEnabled);

  const setDraftValue = (rowId: string, value: string, syncLive = false) => {
    draftCommentsRef.current[rowId] = value;
    setDraftComments((prev) => ({ ...prev, [rowId]: value }));
    if (syncLive) pushLiveDraft(rowId, value, getActiveLockPayload(rowId));
  };
  const clearDraftValue = (rowId: string) => {
    delete draftCommentsRef.current[rowId];
    setDraftComments((prev) => {
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
  };
  const handleLostLock = (rowId: string, reason: 'conflict' | 'error' = 'conflict') => {
    cancelPending(rowId);
    const target = focusBaselineRef.current[rowId] ?? rowsRef.current.find((r) => r.id === rowId);
    delete focusBaselineRef.current[rowId];
    const typed = draftCommentsRef.current[rowId];
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setFocusedRowId((cur) => (cur === rowId ? null : cur));
    clearDraftValue(rowId);
    setUnlockedApprovedIds((prev) => prev.filter((id) => id !== rowId));
    const label = target?.studentName ? `bé "${target.studentName}"` : 'này';
    const hasUnsaved = Boolean(typed && target && typed.trim() !== target.comment.trim());
    const prefix = reason === 'error'
      ? `Không khóa được ô ${label} do lỗi mạng hoặc quyền Firestore.`
      : `Giáo viên khác vừa bấm sửa ô ${label} trước.`;
    setLocalError(hasUnsaved ? `${prefix} Chữ chưa lưu: "${typed}"` : `${prefix} Vui lòng thử lại.`);
  };
  const { isLockedByOther, getActiveLockPayload, acquireLock, releaseLock, lockError } = useReviewLocks(firebaseEnabled, rows, handleLostLock);

  const photoById = useMemo(() => new Map(photoLibrary.map((i) => [i.id, i])), [photoLibrary]);
  const photoByKey = useMemo(() => new Map(photoLibrary.map((i) => [i.nameKey || normalizeStudentKey(i.name), i])), [photoLibrary]);
  const resolvePhoto = (row: WeeklyReviewRow) =>
    photoById.get(row.studentId) ?? photoByKey.get(normalizeStudentKey(row.studentName));
  const approvedRows = useMemo(() => rows.filter((r) => r.status === 'approved' && r.comment.trim().length > 0), [rows]);

  // Only count/filter rows with actual comment text in "Chờ duyệt" and "Đã duyệt".
  const counts = useMemo(() => {
    const pending = rows.filter((r) => r.status === 'pending' && r.comment.trim().length > 0).length;
    const needsFix = rows.filter((r) => r.status === 'needs_fix').length;
    const revised = rows.filter((r) => r.wasRevised).length;
    return {
      pending,
      needsFix,
      approved: approvedRows.length,
      revised,
      readyToGenerate: approvedRows.length,
    };
  }, [rows, approvedRows]);

  const visibleRows = useMemo(() => {
    const q = normalizeStudentKey(search);
    return rows.filter((row) => {
      if (filter === 'revised' && !row.wasRevised) return false;
      if (filter === 'pending' && (row.status !== 'pending' || !row.comment.trim())) return false;
      if (filter === 'approved' && (row.status !== 'approved' || !row.comment.trim())) return false;
      if (filter === 'needs_fix' && row.status !== 'needs_fix') return false;
      return !q || normalizeStudentKey(row.studentName).includes(q);
    });
  }, [rows, filter, search]);

  const handleSubmitAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim()) return;
    await onAddStudent(newStudentName);
    setNewStudentName('');
    setShowAddForm(false);
  };

  const handleUploadAvatar = async (row: WeeklyReviewRow, file: File) => {
    setLocalError(null);
    try {
      await onAttachPhoto(row, await readAndResizeImage(file));
    } catch {
      setLocalError('Không thể đọc file ảnh. Vui lòng chọn file ảnh hợp lệ (JPG, PNG, WEBP).');
    }
  };

  const handleFocusComment = async (row: WeeklyReviewRow) => {
    if (isLockedByOther(row.id)) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      setLocalError(`Đang có giáo viên sửa ô của bé "${row.studentName}". Vui lòng chờ ô mở khóa.`);
      return;
    }
    setLocalError(null);
    setFocusedRowId(row.id);
    focusBaselineRef.current[row.id] = row;
    setDraftValue(row.id, row.comment, false);
    setFocusSnapshotAt((prev) => ({ ...prev, [row.id]: row.updatedAt }));
    const outcome = await acquireLock(row.id);
    if (outcome !== 'acquired') handleLostLock(row.id, outcome === 'error' ? 'error' : 'conflict');
  };

  const handleBlurComment = async (row: WeeklyReviewRow) => {
    const baseline = focusBaselineRef.current[row.id] ?? row;
    delete focusBaselineRef.current[row.id];
    const nextText = (draftCommentsRef.current[row.id] ?? row.comment).trim();
    const { wasDenied } = releaseLock(row.id);
    clearBroadcast(row.id);
    setFocusedRowId(null);
    clearDraftValue(row.id);
    setUnlockedApprovedIds((prev) => prev.filter((id) => id !== row.id));
    // Never overwrite the winning teacher's comment if this tab lost the lock race.
    if (wasDenied || isLockedByOther(row.id)) return;
    if (nextText === baseline.comment.trim()) return;
    await onSaveComment(baseline, nextText);
  };

  const handleConfirmFlag = async (row: WeeklyReviewRow) => {
    await onFlagNeedsFix(row, flagNote.trim());
    setFlaggingId(null);
    setFlagNote('');
  };

  const filterOptions: Array<{ mode: FilterMode; label: string }> = [
    { mode: 'all', label: `Tất cả (${rows.length})` },
    { mode: 'pending', label: `Chờ duyệt (${counts.pending})` },
    { mode: 'needs_fix', label: `Cần sửa (${counts.needsFix})` },
    { mode: 'revised', label: `Đã sửa (${counts.revised})` },
    { mode: 'approved', label: `Đã duyệt (${counts.approved})` },
  ];

  return (
    <main className="tab-page-container">
      <section className="workspace-card">
        <ReviewToolbar
          weekKey={weekKey}
          currentWeekKey={currentWeekKey}
          availableWeekKeys={availableWeekKeys}
          rowCount={rows.length}
          readyToGenerate={counts.readyToGenerate}
          onChangeWeek={onChangeWeek}
          onResetWeek={() => void onResetWeek()}
          onToggleAddForm={() => setShowAddForm((prev) => !prev)}
          onImportWordComments={(file) => void onImportWordComments(file)}
          onOpenGenerateModal={() => setShowGenerateModal(true)}
        />

        {showAddForm && (
          <form className="inline-add-card" onSubmit={(e) => void handleSubmitAddStudent(e)}>
            <input type="text" className="inline-text-input" placeholder="Nhập tên bé" value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} autoFocus required />
            <div className="inline-add-btns">
              <button type="button" className="btn-secondary-sm" onClick={() => { setShowAddForm(false); setNewStudentName(''); }}>Hủy</button>
              <button type="submit" className="btn-primary-action" disabled={!newStudentName.trim()}>Thêm vào bảng</button>
            </div>
          </form>
        )}

        {(localError || lockError || errorMessage) && <p className="error-note">{localError ?? lockError ?? errorMessage}</p>}
        {statusMessage && <p className="word-status-note">{statusMessage}</p>}

        <div className="review-filter-bar">
          <div className="review-filter-chips">
            {filterOptions.map((opt) => (
              <button key={opt.mode} type="button" className={`filter-chip filter-chip-lg ${filter === opt.mode ? 'active' : ''}`} onClick={() => setFilter(opt.mode)}>
                {opt.label}
              </button>
            ))}
          </div>
          <div className="search-bar-wrap compact">
            <Search size={15} />
            <input type="text" placeholder="Tìm tên bé..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {visibleRows.length === 0 ? (
          <div className="workspace-empty">
            {rows.length === 0 ? 'Tuần này chưa có nhận xét nào. Bấm "Thêm bé" hoặc "Nhập nhanh từ Word".' : 'Không có dòng nào phù hợp bộ lọc.'}
          </div>
        ) : (
          <div className="responsive-table-wrap">
            <table className="data-table review-table">
              <thead>
                <tr><th className="col-stt">STT</th><th className="col-student">Ảnh &amp; Tên bé</th><th>Nhận xét tuần</th><th className="col-manager">Thao tác</th></tr>
              </thead>
              <tbody>
                {visibleRows.map((row, idx) => (
                  <ReviewRowItem
                    key={row.id}
                    row={row}
                    index={idx}
                    photo={resolvePhoto(row)}
                    isFocused={focusedRowId === row.id}
                    draftComment={draftComments[row.id]}
                    remoteDraft={remoteDrafts[row.id]}
                    snapshotUpdatedAt={focusSnapshotAt[row.id]}
                    isUnlockedApproved={unlockedApprovedIds.includes(row.id)}
                    isLockedByOther={isLockedByOther(row.id)}
                    isFlagging={flaggingId === row.id}
                    flagNote={flagNote}
                    onUploadAvatar={(target, file) => void handleUploadAvatar(target, file)}
                    onPointerDownComment={() => { if (!isLockedByOther(row.id)) void acquireLock(row.id); }}
                    onFocusComment={() => void handleFocusComment(row)}
                    onChangeComment={(val) => { if (!isLockedByOther(row.id)) setDraftValue(row.id, val, true); }}
                    onBlurComment={() => void handleBlurComment(row)}
                    onUnlockApproved={() => {
                      if (!isLockedByOther(row.id)) setUnlockedApprovedIds((prev) => (prev.includes(row.id) ? prev : [...prev, row.id]));
                    }}
                    onApprove={() => {
                      if ((draftComments[row.id] ?? row.comment).trim()) void onApproveRow(row);
                    }}
                    onToggleFlag={() => {
                      setFlaggingId(flaggingId === row.id ? null : row.id);
                      setFlagNote(row.managerNote || '');
                    }}
                    onChangeFlagNote={setFlagNote}
                    onCancelFlag={() => { setFlaggingId(null); setFlagNote(''); }}
                    onConfirmFlag={() => void handleConfirmFlag(row)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showGenerateModal && (
        <GenerateApprovedModal
          rows={approvedRows}
          resolvePhoto={resolvePhoto}
          onClose={() => setShowGenerateModal(false)}
          onConfirm={(selectedIds) => { setShowGenerateModal(false); onGenerateApproved(selectedIds); }}
        />
      )}
    </main>
  );
};
