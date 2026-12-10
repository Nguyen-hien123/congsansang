"""Chép bản mới nhất của các trò chơi (tải từ Claude) vào Cổng sẵn sàng.

Cách dùng:  python3 tro-choi/dong-bo.py <thư mục chứa các tệp <mã-trò-chơi>.html>
Mỗi tệp được chép thành tro-choi/<mã>/index.html, có thêm thẻ nạp câu hỏi từ thẻ "Trò chơi"
và thẻ nối Sổ điểm Google (so-diem-web.js), thẻ điểm danh (diem-danh.js, khoá lưu <mã>-v1); Leo đỉnh tri thức có thêm thẻ quét đáp án (quet-the/) và cách chơi Cả lớp, qua app (ca-lop-app.js).
Ảnh nền (bg.jpg / nen.jpg) nằm sẵn trong từng thư mục, không cần chép lại.
"""
import pathlib
import sys

GOC = pathlib.Path(__file__).resolve().parent

# mã: (khoá localStorage, trường câu hỏi, trường "đang dùng mẫu", trường tiến độ cần xoá khi nạp câu mới)
NAP = {
    "lat-manh-ghep": ("lat-manh-ghep-v1", "qText", "sampleQ", "open,scores,pool,cur,solved"),
    "leo-dinh-tri-thuc": ("leo-dinh-tri-thuc-v1", "qText", "sampleQ", "phase,qs,i,sel,hide,used,res,cursor,rank,cls,player,gf"),
    "ghep-noi": ("ghep-noi-v1", "pText", "sampleP", "round,scores,cur,pool"),
    "giai-mat-thu": ("giai-mat-thu-v1", "qText", "sampleQ", "order,tm,cur,t0,revealed"),
    "cuoc-dua-ki-thu": ("cuoc-dua-ki-thu-v1", "qText", "sampleQ", "teams,turn,ord,qi,winner,ev"),
    "o-cua-bi-mat": ("o-cua-bi-mat-v1", "qText", "sampleQ", "doors,res,scores,turn,dbl"),
    "bo-gio-dap-an": ("bo-gio-dap-an-v1", "qText", "sampleQ", ""),
    "vuot-chuong-ngai-vat": None,   # cô tự soạn từ khoá + hàng ngang
    "duoi-hinh-bat-chu": None,      # trò chơi bằng hình ảnh
}
DAU = "<!-- NAP-CAU-HOI -->"
QUET_THE = {"leo-dinh-tri-thuc"}  # trò chơi có thẻ quét đáp án (tro-choi/quet-the/)
CA_LOP_APP = {"leo-dinh-tri-thuc"}  # trò chơi có cách chơi "Cả lớp, qua app" (tro-choi/ca-lop-app.js)


def chen(html: str, ma: str) -> str:
    cfg = NAP[ma]
    if DAU in html:
        raise SystemExit(f"{ma}: tệp đã có thẻ nạp câu hỏi, cô dùng bản tải trực tiếp từ Claude.")
    # Sổ điểm Google qua "Cổng nối Sổ điểm" (Apps Script), thay cho kết nối Google Sheets của Claude
    the = f'{DAU}<script src="../so-diem-web.js" data-gia-lap></script>\n'
    the += '<script src="../ve-cong.js"></script>\n'   # nút ‹ Trò chơi quay về Cổng sẵn sàng
    # điểm danh buổi học (thẻ 🏫 Lớp): bỏ em vắng P / cúp khỏi danh sách lớp, quay chọn, chia đội, cộng điểm trong ngày
    the += f'<script src="../diem-danh.js" data-tro-choi data-key="{ma}-v1"></script>\n'
    if ma in QUET_THE:  # nhận đáp án từ điện thoại quét thẻ (chế độ Cả lớp, cô chấm)
        the += '<script src="../quet-the/kenh.js"></script><script src="../quet-the/may-chieu.js"></script>\n'
    if ma in CA_LOP_APP:  # cách chơi "Cả lớp, qua app": học sinh chơi trên app của mình, cô xem bảng xếp hạng
        the += '<script src="../ca-lop-app.js"></script>\n'
    if cfg is not None:
        key, truong, mau, xoa = cfg
        the += (f'<script src="../nap-cau-hoi.js" data-game="{ma}" data-key="{key}" '
                f'data-truong="{truong}" data-mau="{mau}" data-xoa="{xoa}"></script>\n')
        # học sinh chơi trò chơi cô giao (thẻ Giao việc): chỉ ghi điểm của em theo mã HS
        the += '<script src="../hoc-sinh.js"></script>\n'
    i = html.find('<meta charset="utf-8">')
    if i < 0:
        raise SystemExit(f"{ma}: không tìm thấy <meta charset>")
    i += len('<meta charset="utf-8">\n')
    return html[:i] + the + html[i:]


def main():
    nguon = pathlib.Path(sys.argv[1])
    for ma in NAP:
        f = nguon / f"{ma}.html"
        if not f.exists():
            print("bỏ qua (không có tệp):", ma)
            continue
        dich = GOC / ma / "index.html"
        dich.parent.mkdir(exist_ok=True)
        dich.write_text(chen(f.read_text(encoding="utf-8"), ma), encoding="utf-8")
        print("đã chép:", ma)


if __name__ == "__main__":
    main()
