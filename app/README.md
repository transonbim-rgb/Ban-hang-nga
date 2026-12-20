# Bán hàng Nga

App quản lý bán hàng: hộp thư khách Zalo/Facebook, kho hàng, chiến dịch quảng cáo (ảnh, video, thuyết minh, ngân sách).
Chạy trên GitHub Pages + Supabase, dùng trên điện thoại và máy tính, không cần tài khoản Claude.

## Cài đặt (làm một lần, khoảng 15 phút)

### 1. Supabase
1. Vào supabase.com → dùng dự án đang có (của app gia phả) hoặc tạo dự án mới.
2. **Authentication → Users → Add user → Create new user**: nhập email + mật khẩu của anh, tích "Auto Confirm User".
3. Mở `setup.sql`, thay `email_cua_anh@gmail.com` bằng email vừa tạo.
4. **SQL Editor → New query** → dán toàn bộ `setup.sql` → **Run**.
5. Nếu là dự án riêng cho bán hàng: **Authentication → Sign In / Providers** → tắt "Allow new users to sign up" để người lạ không tạo được tài khoản.
6. **Project Settings → API**: chép **Project URL** và khóa **anon public** (dùng ở bước 3).

### 2. GitHub Pages
1. Tải 6 tệp này lên một repo (hoặc thư mục `banhang/` trong repo đang dùng): `index.html`, `app.js`, `config.js`, `manifest.json`, `icon.png`, `setup.sql`.
2. **Settings → Pages** → Source: nhánh `main`, thư mục `/ (root)` → Save.
3. Link app có dạng `https://<tên-github>.github.io/<repo>/` (hoặc `.../<repo>/banhang/`).

### 3. Mở app
- Lần đầu trên mỗi máy: dán Project URL và khóa anon, rồi đăng nhập email/mật khẩu. Sau đó app tự nhớ.
- Muốn khỏi dán ở mỗi máy: điền 2 giá trị đó vào `config.js` (khóa anon được phép để công khai; dữ liệu vẫn chỉ email của anh đọc được).
- iPhone: mở link bằng Safari → nút Chia sẻ → **Thêm vào Màn hình chính**.
- Máy tính: Chrome/Edge → biểu tượng cài đặt trên thanh địa chỉ → **Cài đặt** (có cửa sổ riêng).

## Ghi chú
- Giọng thuyết minh dùng giọng đọc có sẵn của máy. iPhone chưa có giọng tiếng Việt: Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Việt → tải về.
- Muốn có video kèm giọng: chép lời thuyết minh vào CapCut (Văn bản → Chuyển văn bản thành giọng nói).
- Ảnh/video mỗi tệp tối đa 50 MB (gói Supabase miễn phí có 1 GB lưu trữ).
- Phần AI (tự viết quảng cáo, xem video, gợi ý trả lời) sẽ thêm sau.
