# Sổ Tuần (Phiếu Nhận Xét Cuối Tuần)

Ứng dụng web cho nhóm giáo viên mầm non quản lý hồ sơ học sinh, soạn và duyệt nhận xét tuần, sau đó tạo và gửi phiếu PNG qua Zalo.

## Tính năng chính
- **Hồ sơ:** Lưu danh sách học sinh và ảnh đại diện dùng chung; thêm/sửa/xóa bé và nhập gộp ảnh từ file Word (`.docx`).
- **Nhận xét:** Bảng nhận xét theo tuần (tự tạo danh sách đầu tuần mới từ Hồ sơ), nhập nhanh từ file Word, gõ tới đâu đồng bộ tới đó, khóa dòng đang sửa để tránh ghi đè, trạng thái `Chờ duyệt` / `Đã duyệt` / `Cần sửa` và giữ tối đa 8 tuần gần nhất.
- **Gửi Zalo:** Chuyển các bé đã duyệt thành phiếu PNG (độ phân giải 2x qua HTML5 Canvas), lưu lịch sử 30 ngày gần nhất, mở thẳng Zalo theo SĐT người gửi và hỗ trợ gửi hoặc tải từng phiếu/hàng loạt.

## Chạy cục bộ
1. Sao chép `.env.example` thành `.env` và điền thông số Firebase (`VITE_FIREBASE_*`) nếu cần đồng bộ Firestore realtime không cần đăng nhập (bỏ trống app vẫn chạy cục bộ qua `localStorage`).
2. Cài đặt và khởi chạy:
```bash
npm install
npm run dev
```

## Kiểm tra & build
```bash
npm test
npm run lint
npm run build
```
