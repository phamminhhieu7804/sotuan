# Phiếu Nhận Xét Cuối Tuần

Ứng dụng web tạo phiếu **Nhận xét cuối tuần** cho bé theo đúng mẫu form (hỗ trợ cả mẫu **Bé trai - Xanh mint** và **Bé gái - Hồng pastel**).

## Tính năng chính
- Chuyển đổi giữa mẫu Bé trai và Bé gái.
- Nhập đầy đủ thông tin theo đúng vị trí trên phiếu: Họ và tên bé, Lớp, Tuần, Từ ngày, đến ngày, Nhận xét của cô (tối đa 9 dòng), Giáo viên, Phụ huynh.
- Hỗ trợ tải lên **6 hình ảnh**: 1 ảnh đại diện của bé + 5 ảnh hoạt động của bé (có nút chọn nhanh 5 ảnh cùng lúc hoặc bấm trực tiếp vào từng khung trên phiếu).
- **Lưu thông tin dùng chung**: lưu Lớp, Tuần, Từ ngày, đến ngày, Nhận xét, Giáo viên, Phụ huynh (và tùy chọn lưu kèm 5 ảnh hoạt động của lớp) vào trình duyệt; riêng **Họ và tên bé** luôn tự nhập cho từng bé, kèm nút **Bé tiếp theo** để làm nhanh cho cả lớp.
- **Tải phiếu về (PNG)**: xuất ảnh độ phân giải cao (`2048 x 1448`) đúng chuẩn bố cục.

## Chạy cục bộ
1. Sao chép `.env.example` thành `.env` và điền thông số Firebase (`VITE_FIREBASE_*`) nếu cần đồng bộ Firestore + Analytics không cần đăng nhập (nếu bỏ trống app vẫn hoạt động qua `localStorage`).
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
