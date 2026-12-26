# SƠ ĐỒ DỰ ÁN (PROJECT MAP)

> Chỉ ghi trạng thái cấu trúc hiện tại. Cập nhật khi thêm, xóa, đổi tên file hoặc đổi kiến trúc.
> Lịch sử thay đổi xem tại `CHANGELOG.md` và `git log`.
> Repo giữ nguyên khung Vite React chuẩn (`components/`, `hooks/`, `utils/`, `styles/`, `lib/`, `types/`) thay vì đổi sang `ui/` / `features/` / `services/`.

| Đường dẫn File | Phân loại | Chức năng chính | Ghi chú / Liên kết |
| :--- | :--- | :--- | :--- |
| `src/main.tsx` | Entry | Điểm khởi chạy React và nạp `src/index.css` | Gọi `src/App.tsx` |
| `src/App.tsx` | UI | Ghép nối 3 tab chính: Hồ sơ, Nhận xét, Gửi Zalo | Dùng `useLibraryAndReviews`, `useSavedReports`, `useReportSharing` |
| `src/types/report.ts` | Shared | Kiểu dữ liệu và hằng bố cục `TEMPLATE_LAYOUT` | Dùng chung toàn ứng dụng |
| `src/lib/firebase.ts` | Service | Đọc biến `VITE_FIREBASE_*` và khởi tạo Firestore/Analytics | Test: `src/lib/firebase.test.ts` |
| `src/components/TabNav.tsx` | UI | Thanh điều hướng 3 tab và trạng thái đồng bộ Firebase | Hiển thị số bé, số dòng cần sửa, số phiếu hôm nay |
| `src/components/WelcomeModal.tsx` | UI | Hộp thoại thông báo và hướng dẫn dùng nhanh | Đọc `virtual:app-updated-at` từ `vite.config.ts` |
| `src/components/StudentPhotoLibrary.tsx` | UI | Màn hình tab Hồ sơ (danh sách bé, nhập ảnh Word) | Dùng `StudentPhotoRow.tsx` |
| `src/components/StudentPhotoRow.tsx` | UI | Một dòng học sinh trong tab Hồ sơ | Đổi tên, đổi/xóa ảnh, xóa bé |
| `src/components/WeeklyReviewPanel.tsx` | UI | Màn hình tab Nhận xét (lọc, tìm kiếm, điều phối gõ/khóa) | Dùng `ReviewToolbar`, `ReviewRowItem`, `GenerateApprovedModal`, `useReviewLocks`, `useLiveCommentSync` |
| `src/components/ReviewToolbar.tsx` | UI | Thanh chọn tuần, bộ lọc, tìm kiếm và nhập Word nhận xét | Con của `WeeklyReviewPanel.tsx` |
| `src/components/ReviewRowItem.tsx` | UI | Một dòng bảng nhận xét (bọc `React.memo`) | Dùng `AutoResizeTextarea`, `formatEditedBadge` |
| `src/components/AutoResizeTextarea.tsx` | UI | Ô nhập nhận xét tự giãn chiều cao | Dùng trong `ReviewRowItem.tsx` |
| `src/components/GenerateApprovedModal.tsx` | UI | Hộp thoại chọn các bé đã duyệt để tạo phiếu gửi Zalo | Con của `WeeklyReviewPanel.tsx` |
| `src/components/ControlPanel.tsx` | UI | Form thông tin dùng chung và thông tin bé ở tab Gửi Zalo | Dùng `PhotoSlotGrid.tsx` |
| `src/components/PhotoSlotGrid.tsx` | UI | Ô tải/xóa ảnh đại diện bé ở tab Gửi Zalo | Con của `ControlPanel.tsx` |
| `src/components/ReportPreview.tsx` | UI | Khung xem trước phiếu (`useMemo` + chờ `document.fonts.ready`) | Dùng `reportContent.ts`, `textWrap.ts` |
| `src/components/SavedListPanel.tsx` | UI | Danh sách phiếu đã lưu 30 ngày, tải PNG và gửi Zalo | Gọi `downloadReportPng`, `buildZaloUrl` |
| `src/hooks/useLibraryAndReviews.ts` | Feature | Ghép nối Hồ sơ, Nhận xét và tự tạo tuần mới | Gọi `useStudentPhotos`, `useWeeklyReviews`, `useAutoSeedNewWeek` |
| `src/hooks/useStudentPhotos.ts` | Feature | CRUD hồ sơ học sinh và nhập gộp ảnh từ Word | Gọi `firestoreLibrarySync.ts`, `studentLibrary.ts`, `wordParser.ts` |
| `src/hooks/useWeeklyReviews.ts` | Feature | Quản lý nhận xét theo tuần (lọc 8 tuần gần nhất) | Gọi `firestoreLibrarySync.ts`, `weeklyReviews.ts` |
| `src/hooks/useAutoSeedNewWeek.ts` | Feature | Tự lấy danh sách từ Hồ sơ khi sang tuần mới | Gọi `syncSeedWeekRowsIfEmpty` (transaction `week_seed_meta`) |
| `src/hooks/useReviewLocks.ts` | Feature | Khóa mềm một dòng đang sửa kèm BroadcastChannel và heartbeat | Gọi `reviewLockSync.ts` |
| `src/hooks/useLiveCommentSync.ts` | Feature | Đồng bộ chữ đang gõ (BroadcastChannel + throttle Firestore 150ms) | Giữ `latestLockRef` khi flush/unmount |
| `src/hooks/useSavedReports.ts` | Feature | Quản lý phiếu đã lưu, lọc/dọn 30 ngày và cảnh báo lỗi sync/quota | Gọi `firebaseSync.ts`, `storage.ts`, `savedDateFilter.ts` |
| `src/hooks/useSharedReportForm.ts` | Feature | Trạng thái form dùng chung và ảnh tạm ở tab Gửi Zalo | Gọi `firebaseSync.ts`, `storage.ts`, `imageLoader.ts` |
| `src/hooks/useReportSharing.ts` | Feature | Luồng chia sẻ Web Share API, clipboard và mở Zalo | Gọi `canvasExport.ts`, `zalo.ts` |
| `src/hooks/useMidnightDayKey.ts` | Shared | Theo dõi ngày hiện tại và báo khi qua nửa đêm giờ Việt Nam | Gọi `getLocalDateKey` |
| `src/utils/firebaseSync.ts` | Service | Đồng bộ `saved_reports` và `app_state/shared_info` (`merge: true`) | Dùng `src/lib/firebase.ts` |
| `src/utils/firestoreLibrarySync.ts` | Service | Đồng bộ `student_photos`, `weekly_reviews`, `week_seed_meta` | Test: `firestoreLibrarySync.test.ts` |
| `src/utils/reviewLockSync.ts` | Service | Transaction khóa/gia hạn/nhả khóa `editingLock` | Test: `reviewLockSync.test.ts`, `claimReviewLock.test.ts` |
| `src/utils/storage.ts` | Service | Đọc/ghi `localStorage` kèm fallback bỏ ảnh base64 khi đầy | Test: `storage.test.ts` |
| `src/utils/wordZipUtils.ts` | Shared | Stream giải nén `.docx` giới hạn dung lượng, kiểm tra XML | Test: `wordZipUtils.test.ts` |
| `src/utils/wordXmlUtils.ts` | Feature | Helper đọc bảng XML, `rels`, ảnh từ `.docx` | Dùng `wordZipUtils.ts`, `stripVietnameseDiacritics` |
| `src/utils/wordParser.ts` | Feature | Đọc bảng nhận xét học sinh từ `.docx` | Test: `wordParser.test.ts` |
| `src/utils/wordPhotoParser.ts` | Feature | Đọc bảng ảnh học sinh từ `.docx` | Dùng `wordXmlUtils.ts`, `wordZipUtils.ts` |
| `src/utils/canvasExport.ts` | Feature | Xuất PNG qua `toBlob`/Object URL, copy clipboard, chia sẻ | Dùng `reportCanvasDraw.ts`, `textWrap.ts` |
| `src/utils/reportCanvasDraw.ts` | Feature | Vẽ mẫu phiếu lên Canvas 2x, cache ảnh nền, bỏ qua ảnh lỗi | Dùng `reportContent.ts`, `textWrap.ts` |
| `src/utils/imageLoader.ts` | Shared | Đọc và resize ảnh (chặn ảnh `0x0`, giải phóng canvas tạm) | Test: `imageLoader.test.ts` |
| `src/utils/textWrap.ts` | Shared | Xếp dòng động, tính chiều cao thẻ, `stripVietnameseDiacritics` | Test: `textWrap.test.ts` |
| `src/utils/reportContent.ts` | Shared | Định dạng chữ năm học, khoảng ngày, danh sách giáo viên | Test: `reportContent.test.ts` |
| `src/utils/weekDates.ts` | Shared | Helper múi giờ `Asia/Ho_Chi_Minh`, `getLocalDateKey`, `parseDateKeyLocal` | Test: `weekDates.test.ts` |
| `src/utils/savedDateFilter.ts` | Shared | Lọc/dọn hạn lưu 30 ngày cho danh sách phiếu đã lưu | Test: `savedDateFilter.test.ts` |
| `src/utils/weeklyReviews.ts` | Feature | Helper tạo/sắp xếp/gộp nhận xét tuần và tạo phiếu đã duyệt | Test: `weeklyReviews.test.ts` |
| `src/utils/studentLibrary.ts` | Feature | Sắp xếp, định dạng nhãn giờ sửa và gộp ảnh vào Hồ sơ | Test: `studentLibrary.test.ts` |
| `src/utils/zalo.ts` | Shared | Chuẩn hóa SĐT và tạo link `https://zalo.me/<số>` | Test: `zalo.test.ts` |
| `src/styles/*.css` | UI | 11 file CSS chia theo từng vùng (đã dọn selector cũ không dùng) | Nạp qua `src/index.css` |
| `firebase.json`, `firestore.rules`, `firestore.indexes.json` | Config | Cấu hình và rule Firestore khóa 5 collection (không đăng nhập) | Deploy bằng `firebase deploy --only firestore` |
| `vite.config.ts` | Config | Cấu hình Vite và plugin `virtual:app-updated-at` (timeout `git log`) | Chạy khi dev/build |
| `docs/PROJECT_MAP.md`, `docs/TEST_LOG.md` | Docs | Sơ đồ cấu trúc và nhật ký các đợt kiểm thử trọng yếu | Quy ước skill `start` |

## Ghi chú quy mô & file cần để ý khi mở rộng
- 6 file đang sát trần 300 dòng (nên tách theo nhiệm vụ khi thêm tính năng mới): `useSavedReports.ts` (300), `WeeklyReviewPanel.tsx` (298), `SavedListPanel.tsx` (298), `ReportPreview.tsx` (293), `useReviewLocks.ts` (287), `useWeeklyReviews.ts` (287).
- Các file test (`*.test.ts`) đang đặt cạnh file nguồn theo quy ước Vitest; chưa cần dời sang `tests/` trừ khi dự án phình lớn hơn.
