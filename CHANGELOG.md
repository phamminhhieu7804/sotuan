# Changelog

## 1.2.0 - 2026-12-26
- Big Update giao diện chuẩn Apple (Apple Blue `#0071e3`, macOS Sequoia + iOS 26 Liquid Glass) cho toàn bộ 3 mục Hồ sơ, Nhận xét, Gửi Zalo.
- Thêm thanh điều hướng nổi Liquid Glass ở đáy màn hình điện thoại và tách 3 tab nhỏ `Soạn · Xem phiếu · Đã lưu` trong mục Tạo phiếu & Gửi Zalo.
- Chuyển danh sách Hồ sơ học sinh trên điện thoại sang bố cục gọn 2 dòng hiển thị đủ nút `Xóa ảnh` và `Xóa` cùng icon `ImageOff`/`Trash2` giống trên máy tính.
- Giữ 3 dòng riêng cho `Giáo viên 1, 2, 3`, sửa lỗi cắt placeholder ô nhận xét, bỏ hộp chọn ngày bị lặp ở danh sách đã lưu và gom cụm nút tải/sửa/xóa về bên phải.
- Tách rõ badge khóa xanh và thiếu ảnh trên bảng nhận xét, nâng cấp modal sang hộp thoại bo 28px / bottom sheet có thanh kéo, `pb-safe` và phím `Esc`.
- Cập nhật nội dung `WelcomeModal` cho đợt Big Update giao diện mới.

## 1.1.0 - 2026-12-26
- Chuyển toàn bộ sang quy trình Sổ Tuần 3 mục: Hồ sơ, Nhận xét, Gửi Zalo với đồng bộ Firestore realtime không đăng nhập.
- Gia cố đọc file `.docx`: chặn zip-bomb, giới hạn dung lượng XML/ảnh sau giải nén, kiểm tra `<parsererror>` và loại bỏ fallback regex.
- Sửa race condition khóa dòng (`claimReviewLockFast`) và tự seed đầu tuần mới (`syncSeedWeekRowsIfEmpty`) bằng `runTransaction`.
- Ngừng nuốt lỗi đồng bộ Firestore, thêm fallback `localStorage` khi đầy, giữ `fromDate`/`toDate`, `merge: true` cho `shared_info`, dọn phiếu quá 30 ngày và chuẩn hóa múi giờ `Asia/Ho_Chi_Minh`.
- Mở thẳng `https://zalo.me/<số>` khi bấm nút SĐT Zalo trong danh sách đã lưu.
- Cache ảnh nền Canvas, xuất qua `toBlob`/Object URL, giải phóng bộ nhớ canvas, bắt lỗi ảnh `0x0`/CORS, tối ưu `ReportPreview` (`useMemo` + chờ font), `ReviewRowItem` (`React.memo`) và lọc query `weekly_reviews` theo 8 tuần gần nhất.
- Dọn asset/export/CSS cũ không dùng, gắn favicon và bổ sung unit test cho các luồng rủi ro.

## 1.0.0 - 2026-12-09
- Khởi tạo ứng dụng web Phiếu Nhận Xét Cuối Tuần (React + TypeScript + Vite).
- Xuất phiếu dạng PNG độ phân giải 2x qua HTML5 Canvas.
