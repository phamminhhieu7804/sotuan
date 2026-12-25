import type { StudentPhotoItem } from '../types/report';
import { useAutoSeedNewWeek } from './useAutoSeedNewWeek';
import { useStudentPhotos } from './useStudentPhotos';
import { useWeeklyReviews } from './useWeeklyReviews';

export function useLibraryAndReviews(firebaseEnabled: boolean) {
  const photos = useStudentPhotos(firebaseEnabled);
  const reviews = useWeeklyReviews({
    firebaseEnabled,
    studentPhotos: photos.studentPhotos,
    applyLocalPhotoUpsert: photos.applyLocalPhotoUpsert,
    applyLocalPhotoPatch: photos.applyLocalPhotoPatch,
  });

  useAutoSeedNewWeek({
    firebaseEnabled,
    photosLoaded: photos.photosLoaded,
    reviewsLoaded: reviews.reviewsLoaded,
    currentWeekKey: reviews.currentWeekKey,
    studentPhotos: photos.studentPhotos,
    weeklyReviews: reviews.weeklyReviews,
    applyLocalReviewUpsert: reviews.applyLocalReviewUpsert,
    setReviewStatus: reviews.setReviewStatus,
    setReviewError: reviews.setReviewError,
  });

  const handleDeleteStudentPhoto = async (item: StudentPhotoItem) => {
    const removedReviewIds = reviews.removeCurrentWeekReviewsForStudent(item);
    await photos.deleteStudentPhoto(item, removedReviewIds);
  };

  return {
    studentPhotos: photos.studentPhotos,
    weekRows: reviews.weekRows,
    currentWeekKey: reviews.currentWeekKey,
    selectedWeekKey: reviews.selectedWeekKey,
    setSelectedWeekKey: reviews.setSelectedWeekKey,
    availableWeekKeys: reviews.availableWeekKeys,
    photoStatus: photos.photoStatus,
    photoError: photos.photoError,
    reviewStatus: reviews.reviewStatus,
    reviewError: reviews.reviewError,
    handleAddStudentPhoto: photos.handleAddStudentPhoto,
    handleUpdateStudentName: photos.handleUpdateStudentName,
    handleUpdateStudentAvatar: photos.handleUpdateStudentAvatar,
    handleRemoveStudentAvatar: photos.handleRemoveStudentAvatar,
    handleDeleteStudentPhoto,
    handleImportWordPhotosToLibrary: photos.handleImportWordPhotosToLibrary,
    handleAddReviewStudent: reviews.handleAddReviewStudent,
    handleAttachPhotoFromReview: reviews.handleAttachPhotoFromReview,
    handleImportWordCommentsToWeek: reviews.handleImportWordCommentsToWeek,
    handleSaveReviewComment: reviews.handleSaveReviewComment,
    handleApproveReviewRow: reviews.handleApproveReviewRow,
    handleResetWeekComments: reviews.handleResetWeekComments,
    handleFlagReviewRow: reviews.handleFlagReviewRow,
  };
}
