import { useCallback, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { ReportPreview } from './components/ReportPreview';
import { SavedListPanel } from './components/SavedListPanel';
import { StudentPhotoLibrary } from './components/StudentPhotoLibrary';
import { TabNav } from './components/TabNav';
import { WeeklyReviewPanel } from './components/WeeklyReviewPanel';
import { WelcomeModal } from './components/WelcomeModal';
import { useLibraryAndReviews } from './hooks/useLibraryAndReviews';
import { useReportSharing } from './hooks/useReportSharing';
import { useSavedReports } from './hooks/useSavedReports';
import { readFirebaseConfigFromEnv } from './lib/firebase';
import type { AppTab } from './types/report';

type ReportsSubTab = 'form' | 'preview' | 'saved';

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('reviews');
  const [reportsSubTab, setReportsSubTab] = useState<ReportsSubTab>('preview');
  const [firebaseEnabled] = useState<boolean>(() => readFirebaseConfigFromEnv() !== null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  const showShareNotice = useCallback((msg: string, durationMs = 4500) => {
    setShareMessage(msg);
    window.setTimeout(() => setShareMessage(null), durationMs);
  }, []);

  const lib = useLibraryAndReviews(firebaseEnabled);
  const reports = useSavedReports(showShareNotice);
  const sharing = useReportSharing({
    form: reports.form,
    photos: reports.photos,
    editingSavedId: reports.editingSavedId,
    setEditingSavedId: reports.setEditingSavedId,
    clearStudentFields: reports.clearStudentFields,
    upsertSavedReport: reports.upsertSavedReport,
    markReportsDone: reports.markReportsDone,
    showNotice: showShareNotice,
  });

  const handleGenerateApproved = (selectedRowIds: string[]) => {
    const idSet = new Set(selectedRowIds);
    const chosenRows = lib.weekRows.filter((row) => idSet.has(row.id));
    if (reports.generateFromApproved(chosenRows, lib.studentPhotos, lib.selectedWeekKey) > 0) {
      setReportsSubTab('saved');
      setActiveTab('reports');
    }
  };

  const needsFixCount = lib.weekRows.filter((row) => row.status === 'needs_fix').length;
  const savedTodayCount = reports.dateCounts[reports.todayKey] ?? 0;
  const hasSaved = reports.savedReports.length > 0;

  return (
    <div className="app-shell">
      <WelcomeModal />
      <TabNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        photoCount={lib.studentPhotos.length}
        needsFixCount={needsFixCount}
        savedTodayCount={savedTodayCount}
        firebaseSyncState={reports.firebaseSyncState}
        firebaseError={reports.firebaseError}
      />

      {activeTab === 'photos' && (
        <StudentPhotoLibrary
          items={lib.studentPhotos}
          onAddStudent={lib.handleAddStudentPhoto}
          onUpdateName={lib.handleUpdateStudentName}
          onUpdateAvatar={lib.handleUpdateStudentAvatar}
          onRemoveAvatar={lib.handleRemoveStudentAvatar}
          onDeleteStudent={lib.handleDeleteStudentPhoto}
          onImportWordPhotos={lib.handleImportWordPhotosToLibrary}
          importStatus={lib.photoStatus}
          importError={lib.photoError}
        />
      )}

      {activeTab === 'reviews' && (
        <WeeklyReviewPanel
          firebaseEnabled={firebaseEnabled}
          weekKey={lib.selectedWeekKey}
          currentWeekKey={lib.currentWeekKey}
          availableWeekKeys={lib.availableWeekKeys}
          rows={lib.weekRows}
          photoLibrary={lib.studentPhotos}
          onChangeWeek={lib.setSelectedWeekKey}
          onAddStudent={lib.handleAddReviewStudent}
          onAttachPhoto={lib.handleAttachPhotoFromReview}
          onImportWordComments={lib.handleImportWordCommentsToWeek}
          onSaveComment={lib.handleSaveReviewComment}
          onApproveRow={lib.handleApproveReviewRow}
          onResetWeek={lib.handleResetWeekComments}
          onFlagNeedsFix={lib.handleFlagReviewRow}
          onGenerateApproved={handleGenerateApproved}
          statusMessage={lib.reviewStatus}
          errorMessage={lib.reviewError}
        />
      )}

      {activeTab === 'reports' && (
        <div
          className={`app-layout ${hasSaved ? 'with-saved-panel' : ''}`}
          data-mobile-view={reportsSubTab}
        >
          <div className="reports-mobile-subnav" role="tablist" aria-label="Chế độ xem tạo phiếu">
            <button
              type="button"
              role="tab"
              aria-selected={reportsSubTab === 'form'}
              className={`subnav-pill ${reportsSubTab === 'form' ? 'active' : ''}`}
              onClick={() => setReportsSubTab('form')}
            >
              Soạn
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reportsSubTab === 'preview'}
              className={`subnav-pill ${reportsSubTab === 'preview' ? 'active' : ''}`}
              onClick={() => setReportsSubTab('preview')}
            >
              Xem phiếu
            </button>
            {hasSaved && (
              <button
                type="button"
                role="tab"
                aria-selected={reportsSubTab === 'saved'}
                className={`subnav-pill tabular-nums ${reportsSubTab === 'saved' ? 'active' : ''}`}
                onClick={() => setReportsSubTab('saved')}
              >
                Đã lưu ({reports.visibleSavedReports.length})
              </button>
            )}
          </div>

          <ControlPanel
            form={reports.form}
            photos={reports.photos}
            saveStatus={reports.saveStatus}
            onChangeField={reports.handleChangeField}
            onSaveShared={reports.handleSaveShared}
            onSelectPhoto={reports.handleSelectPhoto}
            onRemovePhoto={reports.handleRemovePhoto}
          />
          <ReportPreview
            form={reports.form}
            photos={reports.photos}
            isExporting={sharing.isExporting}
            shareMessage={shareMessage}
            editingName={reports.editingItem?.studentName ?? null}
            onCancelEdit={reports.handleCancelEdit}
            onSelectPhoto={reports.handleSelectPhoto}
            onShare={sharing.handleShare}
            onSaveToList={reports.handleSaveToList}
          />
          {hasSaved && (
            <aside className="saved-panel">
              <SavedListPanel
                items={reports.visibleSavedReports}
                availableDateKeys={reports.availableDateKeys}
                selectedDateKey={reports.selectedDateKey}
                todayKey={reports.todayKey}
                dateCounts={reports.dateCounts}
                editingId={reports.editingSavedId}
                senderZaloPhone={reports.form.zaloPhone}
                isExporting={sharing.isExporting}
                onChangeDate={reports.setSelectedDateKey}
                onToggleDone={reports.handleToggleDone}
                onLoadItem={(item) => {
                  reports.handleLoadSavedItem(item);
                  setReportsSubTab('preview');
                }}
                onDeleteItem={reports.handleDeleteSavedItem}
                onShareItem={sharing.handleShareSavedItem}
                onBulkShare={sharing.handleBulkShare}
                onClearAll={reports.handleClearAllSaved}
                onNotice={showShareNotice}
              />
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
