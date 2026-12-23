# VibeTalk AI — App Luyện Nói Tiếng Anh Có Cảm Xúc cho iPhone (iOS)

Ứng dụng di động React Native (Expo) giúp bạn trò chuyện song ngữ **Anh – Việt** với AI có tính cách sống động như người thật: vui vẻ, cà khịa, tự hào, và **biết cáu / quát mắng hài hước** khi bạn lười hoặc lặp lại lỗi cơ bản nhiều lần.

## Tính năng chính
- **4 tính cách AI tùy chọn:**
  - **Cô Linh (Tsundere khó tính):** Khen cực ngọt khi nói đúng, nhưng sai lặp lại là ăn mắng ngay.
  - **Minh "Lầy" (Bạn thân Gen Z):** Nói chuyện cực đời, dạy tiếng lóng (slang), khịa khi nói kiểu Google Dịch.
  - **Alex (Mentor hài hước):** Kiên nhẫn, tâm lý — nhưng troll quá vẫn biết gắt.
  - **Sếp Dave (Phỏng vấn thực chiến):** Áp lực công sở, bắt bẻ từng câu để luyện phản xạ.
- **Thanh Độ kiên nhẫn (0–100%) & Cảm xúc động:** Đổi màu giao diện, biểu cảm, tốc độ giọng nói và độ rung iPhone theo tâm trạng AI.
- **Sửa lỗi thông minh ngay dưới tin nhắn:** Chỉ rõ câu gốc → câu tự nhiên như người bản xứ → giải thích ngắn bằng tiếng Việt.
- **Nghe & Nói trực tiếp trên iPhone:** Bấm nút micro để thu âm gửi thẳng cho Gemini nghe & chấm phát âm/ngữ pháp, AI tự đọc lại bằng giọng nói.
- **Sổ tay từ vựng & thống kê XP:** Lưu cụm từ hay 1 chạm, đếm số lỗi đã sửa và số lần làm AI nổi đóa.

---

## Cách chạy trên iPhone từ máy tính Windows (không cần máy Mac)

### Cách 1: Chạy ngay trong 2 phút bằng Expo Go (Miễn phí 100%)
1. Trên **iPhone**, mở App Store và tải app **Expo Go** (miễn phí).
2. Trên **Windows**, cài [Node.js LTS](https://nodejs.org/) (nếu chưa có).
3. Mở **PowerShell** hoặc **Terminal** trong thư mục `vibetalk-ios` và chạy:
   ```powershell
   npm install
   npx expo start --tunnel
   ```
   *(Nếu Windows và iPhone dùng chung WiFi thì chỉ cần `npx expo start`; dùng `--tunnel` nếu khác mạng hoặc dùng 4G).*
4. Mở **Camera của iPhone**, quét mã QR hiện trên màn hình Windows → App sẽ mở trực tiếp trên iPhone!

### Cách 2: Đóng gói thành file cài đặt iOS `.ipa` độc lập (EAS Build trên đám mây, không cần Mac)
> Lưu ý: Apple yêu cầu tài khoản **Apple Developer** ($99/năm) để ký file `.ipa` cài lên iPhone qua TestFlight hoặc App Store.

```powershell
npm install -g eas-cli
eas login
eas build -p ios --profile preview
```
EAS sẽ tự build bản iOS trên máy chủ Mac của Expo và gửi link tải/cài trực tiếp về iPhone của bạn.

---

## Kích hoạt AI thông minh không giới hạn (Gemini API miễn phí)
App có sẵn **Chế độ Demo** để bạn test ngay lập tức. Để nói chuyện tự do mọi chủ đề và chấm phát âm giọng nói thật:
1. Vào https://aistudio.google.com/apikey và tạo một API key miễn phí.
2. Mở app trên iPhone → tab **Cài đặt** → dán API key vào ô **Gemini API Key**.
3. Chỉnh **Độ "gắt" của AI** (`Hiền` / `Tự nhiên` / `Cực gắt 🔥`) và bắt đầu trò chuyện!
