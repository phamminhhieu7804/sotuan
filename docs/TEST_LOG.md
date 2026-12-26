# NHẬT KÝ KIỂM THỬ (TEST LOG)

> Chỉ ghi các đợt test quan trọng (tính năng mới, lỗi nghiêm trọng, test nháp đã xóa). Mới nhất ở trên cùng.

---

### [2026-12-26 14:13] - Kiểm thử sau 4 đợt sửa lỗi từ ponytail-audit (Đợt 1 đến Đợt 3)
- File test: 15 file `src/**/*.test.ts` (mới thêm: `wordZipUtils.test.ts`, `imageLoader.test.ts`, `firestoreLibrarySync.test.ts`, `claimReviewLock.test.ts`)
- Trạng thái: `ĐANG LƯU TẠI src/` (không tạo file `_tmp_tests/`)
- Mã nguồn kiểm thử: `wordZipUtils.ts`, `wordParser.ts`, `wordXmlUtils.ts`, `reviewLockSync.ts`, `firestoreLibrarySync.ts`, `imageLoader.ts`, `weekDates.ts`, `savedDateFilter.ts`, `weeklyReviews.ts`, `textWrap.ts`, `storage.ts`, `zalo.ts`, `studentLibrary.ts`, `reportContent.ts`, `firebase.ts`
- Kết quả: `PASS` (15/15 file, 49/49 test, `oxlint` 0 cảnh báo/0 lỗi, `npm run build` pass trong 543ms)
- Tóm tắt case & lỗi xử lý:
  - Đã kiểm tra chặn XML hỏng (`<parsererror>`), stream zip-bomb vượt giới hạn dung lượng, chặn đường dẫn `..` trong `parseRelsMap`.
  - Đã kiểm tra `claimReviewLockFast` trả `denied` khi tab khác đang giữ khóa và `syncSeedWeekRowsIfEmpty` không ghi đè khi marker `week_seed_meta` đã tồn tại.
  - Đã kiểm tra ảnh `0x0` bị từ chối ở `downscaleDataUrl` và ranh giới nửa đêm UTC sang thứ Hai giờ `Asia/Ho_Chi_Minh`.
  - Đã bắt và sửa lỗi TypeScript `tsc -b` khi build (`StreamableZipEntry` cho `JSZipObject.internalStream` và 2 import thừa ở `wordPhotoParser.ts`).
