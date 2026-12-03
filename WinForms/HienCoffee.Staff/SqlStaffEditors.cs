
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal static class SqlStaffEditors
    {
        private static readonly string[] OnOff = { "Hoạt động", "Ngừng" };
        private static readonly string[] Units = { "g", "ml", "piece" };

        public static Dictionary<string, object> Show(IWin32Window owner, string key, string[] selected, string optionKind = null, string product = null)
        {
            var fields = new List<SampleField>();
            var names = new List<string>();
            var flags = new HashSet<string>();
            bool isEdit = selected != null;
            string At(int index) => isEdit && index < selected.Length && selected[index] != "—" ? selected[index] : "";
            var result = new Dictionary<string, object>();
            string title;
            string description = "Dữ liệu được ghi vào cơ sở dữ liệu SQL Server.";
            string[] headers = null;
            string[][] choices = null;
            string[] lineKeys = null;

            void Add(string name, string label, string value = "", string[] options = null, bool locked = false)
            {
                names.Add(name);
                fields.Add(new SampleField(label, value, 250) { Choices = options, Locked = locked });
            }

            void Status(string name, bool active)
            {
                flags.Add(name);
                Add(name, name == "available" ? "Tình trạng phục vụ" : "Trạng thái", active ? OnOff[0] : OnOff[1], OnOff);
            }

            switch (key)
            {
                case "tables":
                    title = isEdit ? "Sửa bàn" : "Thêm bàn";
                    result["previous"] = At(0);
                    Add("code", "Mã bàn", At(0));
                    Status("active", !isEdit || At(1) == "Có");
                    break;
                case "categories":
                    title = isEdit ? "Sửa danh mục" : "Thêm danh mục";
                    result["previous"] = At(0);
                    Add("name", "Tên danh mục", At(0));
                    Status("active", !isEdit || At(1) == OnOff[0]);
                    break;
                case "menu":
                    title = isEdit ? "Sửa đồ uống" : "Thêm đồ uống";
                    result["previousCategory"] = At(0);
                    result["previous"] = At(1);
                    Add("category", "Tên danh mục", At(0));
                    Add("name", "Tên món", At(1));
                    Add("price", "Giá bán (₫)", At(2));
                    Add("description", "Mô tả", At(4));
                    Status("active", !isEdit || At(3) != "Ngừng");
                    Status("available", !isEdit || At(3) == "Đang phục vụ");
                    break;
                case "options":
                    string kind = optionKind ?? (At(0) == "Topping" ? "topping" : "size");
                    title = (isEdit ? "Sửa " : "Thêm ") + (kind == "topping" ? "topping" : "kích cỡ");
                    result["previous"] = At(2);
                    result["kind"] = kind;
                    Add("product", "Tên đồ uống", product ?? At(1), null, kind == "size" && (isEdit || product != null));
                    Add("name", kind == "topping" ? "Tên topping" : "Tên kích cỡ", At(2));
                    Add("price", "Phụ thu (₫)", At(3));
                    Status("active", !isEdit || At(4) == OnOff[0]);
                    break;
                case "inventory":
                    title = isEdit ? "Sửa nguyên liệu" : "Thêm nguyên liệu";
                    result["editing"] = isEdit;
                    Add("code", "Mã nguyên liệu", At(0), null, isEdit);
                    Add("name", "Tên nguyên liệu", At(1));
                    Add("unit", "Đơn vị cơ sở", isEdit ? At(2) : "g", Units, isEdit);
                    Add("threshold", "Ngưỡng cảnh báo", isEdit ? At(7) : "0");
                    Status("active", !isEdit || At(8) == OnOff[0]);
                    break;
                case "stock-count":
                    title = "Kiểm kê nguyên liệu";
                    Add("code", "Mã nguyên liệu", At(0), null, isEdit);
                    Add("quantity", "Lượng kiểm đếm", At(3));
                    Add("reason", "Lý do");
                    break;
                case "suppliers":
                    title = isEdit ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp";
                    result["editing"] = isEdit;
                    Add("code", "Mã nhà cung cấp", At(0), null, isEdit);
                    Add("name", "Tên nhà cung cấp", At(1));
                    Add("phone", "Điện thoại", At(2));
                    Add("address", "Địa chỉ", At(3));
                    Status("active", !isEdit || At(4) == OnOff[0]);
                    break;
                case "recipes":
                    title = "Lưu định lượng";
                    description = "Nhập các dòng định lượng đầy đủ để tạo phiên bản món mới. Nếu là định lượng topping, nhập tên topping.";
                    Add("product", "Tên đồ uống", At(0));
                    Add("variant", "Kích cỡ", At(1) == "Mặc định" ? "" : At(1));
                    Add("topping", "Tên topping");
                    headers = new[] { "Mã nguyên liệu", "Định lượng" };
                    lineKeys = new[] { "ingredient", "quantity" };
                    choices = new string[][] { null, null };
                    break;
                case "purchase-draft":
                    title = "Lập phiếu nhập nháp";
                    Add("code", "Mã phiếu");
                    Add("supplier", "Mã nhà cung cấp");
                    headers = new[] { "Mã nguyên liệu", "Đơn vị", "Số lượng", "Đơn giá (₫)" };
                    lineKeys = new[] { "ingredient", "unit", "quantity", "cost" };
                    choices = new[] { null, new[] { "g", "kg", "ml", "lít", "piece" }, null, null };
                    break;
                case "purchase-post":
                case "purchase-cancel":
                    title = key == "purchase-post" ? "Ghi sổ phiếu nhập" : "Hủy phiếu nhập nháp";
                    Add("code", "Mã phiếu nháp", At(0), null, isEdit);
                    break;
                case "expense":
                    title = "Ghi nhận chi phí";
                    Add("category", "Nhóm chi phí");
                    Add("description", "Diễn giải");
                    Add("amount", "Số tiền (₫)");
                    break;
                case "disbursement":
                    title = "Ghi phiếu chi";
                    Add("type", "Nguồn", isEdit ? "expense" : "supplier", new[] { "supplier", "expense" });
                    Add("source", "Mã phiếu nhập hoặc mã chi phí", At(0));
                    Add("amount", "Số đã chi (₫)");
                    break;
                default:
                    throw new InvalidOperationException("Không tìm thấy thao tác.");
            }

            var form = new SampleForm(title, description)
            {
                Fields = fields.ToArray(),
                SaveLabel = "Ghi nhận",
                Save = data =>
                {
                    for (int index = 0; index < names.Count; index++)
                    {
                        var keyName = names[index];
                        var value = data.Fields[index];
                        result[keyName] = flags.Contains(keyName) ? (object)(value == OnOff[0]) : value;
                    }
                    if (lineKeys != null)
                    {
                        if (data.Lines.Length == 0) return "Nhập ít nhất một dòng nguyên liệu.";
                        result["lines"] = data.Lines.Select(line =>
                            lineKeys.Select((name, index) => new { name, value = line[index] })
                            .ToDictionary(entry => entry.name, entry => entry.value)).ToArray();
                    }
                    return null;
                }
            };
            if (headers != null)
            {
                form.Columns = headers;
                form.LineChoices = choices;
            }
            return SampleDialogs.Open(owner, form) ? result : null;
        }
    }
}
