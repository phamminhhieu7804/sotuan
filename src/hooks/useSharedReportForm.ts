import { useEffect, useRef, useState } from 'react';
import type { PhotoMap, PhotoSlotId, ReportFormData } from '../types/report';
import { readFirebaseConfigFromEnv } from '../lib/firebase';
import { syncSaveSharedInfo, type FirebaseSyncState } from '../utils/firebaseSync';
import { readAndResizeImage } from '../utils/imageLoader';
import {
  applySharedToForm,
  DEFAULT_FORM_DATA,
  extractSharedData,
  loadSharedInfo,
  saveSharedInfo,
} from '../utils/storage';
import { getSchoolWeekDates } from '../utils/weekDates';

export function useSharedReportForm() {
  const [form, setForm] = useState<ReportFormData>(() => {
    const saved = loadSharedInfo();
    const weekDates = getSchoolWeekDates();
    const base: ReportFormData = {
      ...DEFAULT_FORM_DATA,
      fromDate: weekDates.fromDate,
      toDate: weekDates.toDate,
    };
    return saved ? applySharedToForm(base, saved) : base;
  });
  const [photos, setPhotos] = useState<PhotoMap>({});
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [firebaseSyncState, setFirebaseSyncState] = useState<FirebaseSyncState>(() =>
    readFirebaseConfigFromEnv() ? 'connecting' : 'disabled',
  );
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
  }, []);

  const handleChangeField = <K extends keyof ReportFormData>(key: K, value: ReportFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const clearStudentFields = () => {
    setForm((prev) => ({ ...prev, studentName: '', comment: '' }));
    setPhotos((prev) => {
      const next = { ...prev };
      delete next.avatar;
      return next;
    });
  };

  const handleSelectPhoto = async (slotId: PhotoSlotId, file: File) => {
    const dataUrl = await readAndResizeImage(file);
    setPhotos((prev) => ({ ...prev, [slotId]: dataUrl }));
  };

  const handleRemovePhoto = (slotId: PhotoSlotId) => {
    setPhotos((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  const handleSaveShared = () => {
    const payload = extractSharedData(form);
    setSaveStatus(saveSharedInfo(payload) ? 'saved' : 'error');
    void syncSaveSharedInfo(payload).catch((err) => {
      setFirebaseSyncState('error');
      setFirebaseError(err instanceof Error ? err.message : 'Lỗi đồng bộ Firebase');
    });
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSaveStatus('idle'), 2500);
  };

  return {
    form,
    setForm,
    photos,
    setPhotos,
    saveStatus,
    firebaseSyncState,
    setFirebaseSyncState,
    firebaseError,
    setFirebaseError,
    handleChangeField,
    clearStudentFields,
    handleSelectPhoto,
    handleRemovePhoto,
    handleSaveShared,
  };
}
