# Nhịp Chi Tiêu

Ứng dụng tài chính cá nhân giúp trả lời câu hỏi:

```text
Hôm nay mình được tiêu bao nhiêu để đủ tiền đến hết kỳ chi tiêu?
```

App không dùng mục tiêu tiết kiệm. Bạn nhập số tiền hiện có, ngày bắt đầu, ngày kết thúc và các khoản đã chi. Mỗi ngày app tự tính lại số tiền được tiêu.

## Tính năng

- Nhập số tiền hiện có để chia cho cả kỳ.
- Chọn ngày bắt đầu và ngày kết thúc theo dạng `dd-mm-yy` hoặc `dd-mm-yyyy`.
- Ghi nhận chi tiêu theo ngày, danh mục, mô tả và số tiền.
- Sửa hoặc xóa chi tiêu nếu nhập nhầm.
- Nhận thêm tiền và cộng vào số dư.
- Dự trù chi tiêu theo tuần hoặc theo cả chu kỳ.
- Dashboard, lịch tháng, cảnh báo và biểu đồ phân tích.
- Popup 9:00 sáng báo số tiền được tiêu hôm nay.
- Popup 22:30 tối để nhập chi tiêu trong ngày.
- Có script tự mở app khi đăng nhập Windows.

## Công thức

```text
Tiền dùng để chia hôm nay =
Tổng tiền hiện có - Chi tiêu trước hôm nay

Ngày còn lại =
Ngày kết thúc - Hôm nay + 1

Mức chi gốc =
Tiền dùng để chia hôm nay / Ngày còn lại
```

Với dự trù chi tiêu:

```text
Mức giảm dự trù =
Khoản dự trù / Số ngày phân bổ

Số tiền được tiêu hôm nay =
Mức chi gốc - Mức giảm dự trù - Số tiền đã chi hôm nay
```

Chi tiêu trong hôm nay chỉ trừ vào hạn mức còn lại của hôm nay. Từ ngày mai, khoản đã chi hôm nay mới được tính vào phần chi tiêu trước hôm nay để chia lại cho các ngày còn lại.

Kiểu phân bổ dự trù:

- `Giảm trong tuần đó`: chỉ giảm mức chi trong tuần chứa ngày cần tiền.
- `Giảm trong cả chu kỳ`: chia khoản dự trù cho toàn bộ ngày còn lại của kỳ.

## Công nghệ

- Frontend: React, TypeScript, TailwindCSS, Zustand, Day.js, Recharts
- Backend: FastAPI
- Database: SQLite

## Yêu cầu cài đặt

Bạn bè muốn chạy app cần cài:

- Python 3.11 hoặc mới hơn
- Node.js 20 hoặc mới hơn
- Git

Kiểm tra bằng:

```powershell
python --version
node --version
npm --version
git --version
```

## Clone từ GitHub

Sau khi bạn đẩy repo lên GitHub, người khác chạy:

```powershell
git clone https://github.com/<ten-user>/<ten-repo>.git
cd <ten-repo>
```

Thay `<ten-user>` và `<ten-repo>` bằng link repo thật của bạn.

## Chạy backend

Mở terminal ở thư mục gốc repo:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend chạy tại:

```text
http://127.0.0.1:8000
```

Kiểm tra:

```powershell
curl http://127.0.0.1:8000/healthz
```

## Chạy frontend

Mở terminal thứ hai ở thư mục gốc repo:

```powershell
cd frontend
npm install
npm run dev
```

Frontend chạy tại:

```text
http://127.0.0.1:3000
```

Frontend gọi API qua Vite proxy:

```text
/api -> http://127.0.0.1:8000
```

## Chạy nhanh từ thư mục gốc

Repo có `package.json` ở thư mục gốc, nên sau khi đã `npm install` trong `frontend`, có thể chạy:

```powershell
npm run dev
```

Lệnh này tương đương:

```powershell
npm --prefix frontend run dev
```

## Tự mở app khi đăng nhập Windows

Chạy từ thư mục gốc repo:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-startup-shortcut.ps1
```

Sau đó mỗi lần đăng nhập Windows, app sẽ tự bật backend, frontend và reminder.

Nếu muốn gỡ tự khởi động:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\remove-startup-shortcut.ps1
```

## Mở app thủ công

Chạy:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-finance-app.ps1
```

Script này sẽ:

- Bật backend ở port `8000`
- Bật frontend ở port `3000`
- Bật reminder nền
- Mở dashboard trong trình duyệt

## Reset dữ liệu

Dữ liệu nằm trong SQLite tại:

```text
backend/finance.db
```

Để xóa sạch dữ liệu cá nhân và đưa app về trạng thái ban đầu:

```powershell
python .\scripts\reset-data.py
```

## Trước khi đẩy lên GitHub

Không nên commit dữ liệu cá nhân, log hoặc thư mục dependency.

Nên có `.gitignore` với các mục:

```gitignore
frontend/node_modules/
frontend/dist/
backend/.venv/
backend/finance.db
backend/*.log
frontend/*.log
.runtime/
*.lnk
```

Nếu chưa có git repo:

```powershell
git init
git add .
git commit -m "Initial finance app"
```

Tạo repo mới trên GitHub, rồi chạy:

```powershell
git remote add origin https://github.com/<ten-user>/<ten-repo>.git
git branch -M main
git push -u origin main
```

## Lưu ý cho người nhận code

- Không cần file `backend/finance.db`; app sẽ tự tạo database khi backend chạy lần đầu.
- Nếu port `3000` hoặc `8000` đang bị app khác dùng, hãy tắt app đó hoặc đổi port trong script.
- Khi thấy `Failed to fetch`, kiểm tra backend có chạy chưa bằng `http://127.0.0.1:8000/healthz`.
