
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed partial class SqlStaffForm
    {
        private readonly Dictionary<Panel, StaffRecordView> recordViews = new Dictionary<Panel, StaffRecordView>();
        private readonly Dictionary<Panel, Func<SqlDisplayPage, IEnumerable<StaffRecord>>> recordProjections =
            new Dictionary<Panel, Func<SqlDisplayPage, IEnumerable<StaffRecord>>>();
        private readonly Dictionary<Panel, string[]> recordHeaders = new Dictionary<Panel, string[]>();
        private readonly Dictionary<Panel, Action<SqlDisplayPage>> recordMetrics = new Dictionary<Panel, Action<SqlDisplayPage>>();
        private readonly Dictionary<Panel, string> pageTitles = new Dictionary<Panel, string>();
        private readonly Dictionary<Panel, Button> headerButtons = new Dictionary<Panel, Button>();
        private readonly FlowLayoutPanel pageActions = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft, WrapContents = false,
            Margin = new Padding(0), Padding = new Padding(0, 3, 0, 0)
        };

        private Panel AddRecordWorkspace(TreeNode group, string label, string route, string description, string emptyText,
            int size, string[] headers, Func<SqlDisplayPage, IEnumerable<StaffRecord>> projection, params StaffTableAction[] actions)
        {
            var page = AddWorkspacePage(group, label, description);
            var view = new StaffRecordView(size, emptyText, actions);
            view.FitContent();
            recordViews.Add(page, view);
            recordHeaders.Add(page, headers);
            recordProjections.Add(page, projection);
            if (route != null) readPages.Add(page, route);
            page.Controls.Add(view);
            return page;
        }

        private void SetHeaderAction(Panel page, string label, Func<Task> action, bool primary = true)
        {
            var button = StaffStyle.ActionButton(label, primary);
            button.Margin = new Padding(0);
            button.Visible = false;
            button.Click += async (sender, args) => await Run(action);
            pageActions.Controls.Add(button);
            headerButtons.Add(page, button);
        }

        private StaffTableAction RowAction(string title, Func<StaffRecord, Task> callback, Func<StaffRecord, bool> visible = null,
            Func<StaffRecord, string> caption = null) =>
            new StaffTableAction(title, async row => await Run(() => callback(row)), visible, caption);

        private static Func<SqlDisplayPage, IEnumerable<StaffRecord>> ProjectRows(Func<string[], string[]> display) =>
            page => page.Values.Select(row => new StaffRecord(display(row), row));

        private static string StockState(string raw) => raw == "Hoạt động" ? "Hoạt động" : "Ngừng dùng";
        private static string SessionState(string raw)
        {
            if (raw == "open") return "Đang mở";
            return raw == "expired" ? "Hết hạn" : "Đã đóng";
        }

        private static string PurchaseState(string raw)
        {
            if (raw == "POSTED") return "Đã ghi sổ";
            return raw == "CANCELLED" ? "Đã hủy" : "Nháp";
        }

        private static string MovementType(string raw)
        {
            if (raw == "IN") return "Nhập kho";
            if (raw == "OUT") return "Xuất pha chế";
            if (raw == "RETURN") return "Hoàn kho";
            return raw == "ADJUSTMENT" ? "Điều chỉnh" : raw;
        }

        private static string MovementRecorder(string type, string recorder)
        {
            if (!string.IsNullOrWhiteSpace(recorder) && recorder.Trim() != "—") return recorder;
            return type == "IN" || type == "OUT" || type == "RETURN" ? "Hệ thống" : "Chưa rõ";
        }

        private static string ShowUnit(string unit) => unit == "piece" ? "cái" : unit;

        private static decimal DecimalValue(string value) => decimal.TryParse(value, NumberStyles.Number, CultureInfo.InvariantCulture, out decimal result)
            ? result : 0;

        private static string Quantity(string value, string unit = null) =>
            DecimalValue(value).ToString("0.######", PreviewOrder.Vietnamese) + (string.IsNullOrEmpty(unit) ? "" : " " + ShowUnit(unit));

        private static string StockCost(string value, string unit) =>
            DecimalValue(value).ToString("0.########", PreviewOrder.Vietnamese) + " ₫" + (unit == null ? "" : "/" + ShowUnit(unit));

        private bool CanEditCatalog => api.Staff.Role == "ADMIN" || api.Staff.Role == "MANAGER";
        private bool CanReadStock => CanEditCatalog || api.Staff.Role == "WAREHOUSE";
        private bool CanEditStock => api.Staff.Role == "ADMIN" || api.Staff.Role == "WAREHOUSE";

        private StaffTableAction CatalogEdit(string key, string kind = null) =>
            RowAction("Sửa", row => ManageRecord(key, row, kind), row => CanEditCatalog);

        private async Task ManageRecord(string key, StaffRecord row = null, string kind = null)
        {
            if (key == "tables") { await EditTableRecord(row?.Data as SqlTable); return; }
            if (key == "categories") { await EditCategoryRecord(row); return; }
            if (key == "options" && kind == "topping") { await EditToppingRecord(row); return; }
            if (key == "stock-count") { await CountIngredient(row.Source); return; }
            if (await SaveEditor(this, key, row?.Source, kind)) await LoadSelectedPage();
        }

        private Panel AddTablesWorkspace(TreeNode group, bool qrOnly)
        {
            var actions = new List<StaffTableAction>();
            if (!qrOnly) actions.Add(RowAction("Sửa", row => ManageRecord("tables", row), row => CanEditCatalog));
            actions.Add(RowAction("Đổi mã QR", row => EditSession((SqlTable)row.Data, false),
                row => CanEditCatalog && ((SqlTable)row.Data).Active,
                row => ((SqlTable)row.Data).SessionStatus == "open" ? "Đổi mã QR" : "Mở phiên"));
            actions.Add(RowAction("Đóng phiên", row => EditSession((SqlTable)row.Data, true),
                row => CanEditCatalog && ((SqlTable)row.Data).Active && ((SqlTable)row.Data).SessionStatus == "open"));
            var headers = new List<string> { "Mã bàn", "Trạng thái", "Phiên hiện tại", "Hạn phiên" };
            if (!qrOnly) headers.Add("Đơn hàng");
            var page = AddRecordWorkspace(group, qrOnly ? "Mã QR" : "Quản lý bàn", null,
                "Theo dõi phiên của từng bàn và tạo thẻ QR cho khách.", "Không tìm thấy bàn", 12, headers.ToArray(), null, actions.ToArray());
            var view = recordViews[page];
            view.AddSearch("Tìm mã bàn", row => ((SqlTable)row.Data).Code);
            var status = view.AddChoice("Lọc bàn", "Tất cả bàn", row => ((SqlTable)row.Data).Active ? "Hoạt động" : "Đã ngừng", "Hoạt động", "Đã ngừng");
            var session = view.AddChoice("Lọc phiên", "Tất cả phiên", row => SessionState(((SqlTable)row.Data).SessionStatus), "Đang mở", "Hết hạn", "Đã đóng");
            status.AccessibleName = "Trạng thái bàn";
            session.AccessibleName = "Trạng thái phiên";
            if (!qrOnly && CanEditCatalog) SetHeaderAction(page, "Thêm bàn", () => ManageRecord("tables"));
            return page;
        }

        private void BindTables(Panel page, IEnumerable<SqlTable> source)
        {
            recordViews[page].Bind(recordHeaders[page], source.Select(table =>
            {
                var displayed = new List<string>
                {
                    table.Code, table.Active ? "Hoạt động" : "Đã ngừng",
                    SessionState(table.SessionStatus) + "\n" + (table.SessionStatus == "open" ? "Mã đã phát hành" : "Chưa có QR hợp lệ"),
                    SqlDisplay.Date(table.ExpiresAt)
                };
                if (page == tablePage)
                    displayed.Add(table.PendingOrders + " chờ tiếp nhận\n" + table.ActiveOrders + " đang xử lý\n" + table.CompletedOrders + " hoàn thành");
                var input = new[] { table.Code, table.Active ? "Có" : "Ngừng" };
                return new StaffRecord(displayed.ToArray(), input, table);
            }));
        }

        private void AddCatalogWorkspaces(TreeNode group)
        {
            const string caption = "Tìm kiếm, chỉnh sửa và quản lý trạng thái.";
            var products = AddRecordWorkspace(group, "Đồ uống", "menu", "Giá bán, ảnh, kích cỡ và topping của từng món.",
                "Không tìm thấy bản ghi", 12, new[] { "Tên", "Danh mục", "Giá", "Trạng thái" },
                ProjectRows(row => new[] { row[1], row[0], SqlDisplay.Amount(row[2]), row[3] == "Ngừng" ? "Đã ngừng" :
                    (row[3] == "Tạm hết" ? "Hoạt động\nTạm hết" : "Hoạt động") }),
                RowAction("Kích cỡ", row => ManageSizes(row.Source[1], row.Source[5]), row => CanEditCatalog),
                RowAction("Sửa", row => EditDrink(row), row => CanEditCatalog));
            var categories = AddRecordWorkspace(group, "Danh mục", "categories", caption, "Không tìm thấy bản ghi", 12,
                new[] { "Tên", "Trạng thái" }, ProjectRows(row => new[] { row[0], row[1] == "Hoạt động" ? "Hoạt động" : "Đã ngừng" }), CatalogEdit("categories"));
            var toppings = AddRecordWorkspace(group, "Topping", "options", caption, "Không tìm thấy bản ghi", 12,
                new[] { "Tên", "Giá", "Trạng thái" },
                data => data.Values.Where(row => row[0] == "Topping").GroupBy(row => row[2]).Select(grouping =>
                {
                    var row = grouping.First();
                    return new StaffRecord(new[] { row[2], SqlDisplay.Amount(row[3]), row[4] == "Hoạt động" ? "Hoạt động" : "Đã ngừng" },
                        new[] { row[0], "—", row[2], row[3], row[4] });
                }), CatalogEdit("options", "topping"));
            foreach (var page in new[] { products, categories, toppings })
            {
                var view = recordViews[page];
                view.AddSearch("Tìm theo tên", row => row.Values[0]);
                view.AddChoice("Lọc trạng thái", "Mọi trạng thái", row => row.Values.Last().Split('\n')[0], "Hoạt động", "Đã ngừng");
            }
            recordViews[products].AddChoice("Lọc danh mục", "Mọi danh mục", row => row.Values[1]);
            if (CanEditCatalog)
            {
                SetHeaderAction(products, "Thêm đồ uống", () => EditDrink(null));
                SetHeaderAction(categories, "Thêm danh mục", () => ManageRecord("categories"));
                SetHeaderAction(toppings, "Thêm topping", () => ManageRecord("options", null, "topping"));
            }
        }

        private static bool IsLowStock(string[] row) =>
            row[8] == "Hoạt động" && DecimalValue(row[5]) <= DecimalValue(row[7]);

        private static StaffRecord IngredientRecord(string[] row)
        {
            bool lowStock = IsLowStock(row);
            return new StaffRecord(new[]
            {
                row[1] + (row[8] == "Ngừng" ? " · Ngừng dùng" : ""),
                Quantity(row[3], row[2]), Quantity(row[4], row[2]),
                Quantity(row[5], row[2]) + (lowStock ? "\nTồn thấp" : ""),
                Quantity(row[7], row[2]), StockCost(row[6], row[2])
            }, row) { HasWarning = lowStock };
        }

        private void AddInventoryWorkspaces(TreeNode group)
        {
            var ingredients = AddRecordWorkspace(group, "Nguyên liệu", "inventory", "Tồn khả dụng là tồn thực tế trừ phần đang giữ cho đơn.",
                "Chưa có nguyên liệu", 0, new[] { "Nguyên liệu", "Tồn thực tế", "Đang giữ", "Khả dụng", "Ngưỡng", "Giá bình quân" },
                data => data.Values.Select(IngredientRecord),
                RowAction("Sửa", row => ManageRecord("inventory", row), row => CanEditStock),
                RowAction("Kiểm kê", row => ManageRecord("stock-count", row), row => CanEditStock),
                RowAction("Lịch sử", row => ShowIngredientMovements(row.Source[1] + " · " + row.Source[0])));
            if (CanEditStock) SetHeaderAction(ingredients, "Thêm nguyên liệu", () => ManageRecord("inventory"));
            AddMetricStrip(ingredients, data => new[]
            {
                data.Values.Count(row => row[8] == "Hoạt động") + " đang dùng",
                data.Values.Count(IsLowStock) + " chạm ngưỡng cảnh báo"
            });

            var suppliers = AddRecordWorkspace(group, "Nhà cung cấp", "suppliers", "Danh bạ dùng khi lập phiếu nhập.",
                "Chưa có nhà cung cấp", 0, new[] { "Nhà cung cấp", "Liên hệ", "Trạng thái" },
                ProjectRows(row => new[] { row[1] + "\n" + row[0], row[2] + (row[3] == "—" ? "" : "\n" + row[3]), StockState(row[4]) }),
                RowAction("Sửa", row => ManageRecord("suppliers", row), row => CanEditStock));
            if (CanEditStock) SetHeaderAction(suppliers, "Thêm nhà cung cấp", () => ManageRecord("suppliers"));

            var drafts = AddRecordWorkspace(group, "Phiếu nhập", "purchases", "Lập phiếu nháp, kiểm tra các dòng và ghi sổ nhập kho.",
                "Chưa có phiếu nhập trên trang này", 30,
                new[] { "Mã phiếu", "Nhà cung cấp", "Tổng tiền", "Trạng thái", "Ghi sổ" },
                ProjectRows(row => new[] { row[0], row[1], SqlDisplay.Amount(row[3]), PurchaseState(row[2]), SqlDisplay.Date(row[4]) }),
                RowAction("Chi tiết", row => ShowPurchase(row.Source[0])));
            if (CanEditStock) SetHeaderAction(drafts, "Lập phiếu nháp", () => ManagePurchase(null));

            movementsPage = AddRecordWorkspace(group, "Biến động kho", "movements", "Tra cứu nhập, xuất pha chế, hoàn kho và điều chỉnh đã ghi sổ.",
                "Chưa có biến động trên trang này", 30,
                new[] { "Thời điểm", "Nguyên liệu", "Loại", "Số lượng", "Đơn giá chốt", "Giá trị", "Chứng từ và lý do", "Người ghi" },
                ProjectRows(row => new[] { SqlDisplay.Date(row[6]), row[1], MovementType(row[2]), Quantity(row[3], row[7]),
                    StockCost(row[4], null), SqlDisplay.Amount(row[5]), row[0] + (row[8] == "—" ? "" : "\n" + row[8]), MovementRecorder(row[2], row[9]) }));
            recordViews[movementsPage].UseCellLinks("Chứng từ và lý do",
                RowAction("Chi tiết phiếu", row => ShowPurchase(row.Source[10]), row => row.Source[2] == "IN" && !string.IsNullOrWhiteSpace(row.Source[10]) && row.Source[10] != "—"),
                RowAction("Điều chỉnh liên kết", row => CorrectMovement(row), row => CanEditStock && row.Source[2] == "ADJUSTMENT"));
            movementFilter = recordViews[movementsPage].AddChoice("Lọc nguyên liệu", "Tất cả", row => row.Source[1] + " · " + row.Source[12]);
        }

        private Panel movementsPage;
        private ComboBox movementFilter;

        private async Task ShowIngredientMovements(string ingredientName)
        {
            var node = navigation.Nodes.Cast<TreeNode>().SelectMany(group => group.Nodes.Cast<TreeNode>())
                .SingleOrDefault(item => ReferenceEquals(item.Tag, movementsPage));
            if (node == null) return;
            ShowPage(movementsPage, node);
            navigation.SelectedNode = node;
            await LoadSelectedPage();
            movementFilter.SelectedItem = ingredientName;
        }

        private void AddRecipeWorkspace(TreeNode group)
        {
            AddRecordWorkspace(group, "Công thức", "recipes-ui", "Định lượng trên một ly hoặc một phần topping, theo đơn vị cơ sở.",
                "Chưa có món hoặc topping", 0, new[] { "Món hoặc topping", "Định lượng đang dùng" },
                ProjectRows(row => new[] { row[0] + "\n" + row[1], row[2] }),
                RowAction("Định lượng", row => EditRecipe(row.Source), row => CanEditCatalog));
        }

        private void AddStockReport(TreeNode group)
        {
            var report = AddRecordWorkspace(group, "Tồn kho", "inventory-report-ui",
                "Xuất ròng là lượng xuất pha chế trừ lượng hoàn kho khi hủy đơn.", "Chưa có số liệu tồn kho", 0,
                new[] { "Nguyên liệu", "Nhập", "Xuất ròng", "Điều chỉnh", "Tồn theo sổ", "Tồn thực tế", "Đang giữ", "Theo đơn",
                    "Khả dụng", "Giá trị tồn", "Đối chiếu" },
                ProjectRows(row => new[] { row[1] }
                    .Concat(row.Skip(3).Take(8).Select(value => Quantity(value, row[2])))
                    .Concat(new[] { SqlDisplay.Amount(row[11]), row[12] }).ToArray()));
            recordViews[report].UseStockLayout();
            AddMetricStrip(report, data =>
            {
                int differences = data.Values.Count(row => row[12] != "Khớp");
                return new[] { differences == 0 ? "Không có chênh lệch" : differences + " nguyên liệu có chênh lệch",
                    "Giá trị tồn  " + SqlDisplay.Amount(data.Values.Sum(row => DecimalValue(row[11])).ToString("0", CultureInfo.InvariantCulture)) };
            });
        }

        private void AddMetricStrip(Panel page, Func<SqlDisplayPage, string[]> values)
        {
            var view = recordViews[page];
            page.Controls.Remove(view);
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
            int labelHeight = TextRenderer.MeasureText("Giá trị tồn", Font).Height;
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, Math.Max(62, labelHeight * 2 + 24)));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var metrics = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(0, 0, 0, 9) };
            metrics.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var labels = new Label[2];
            for (int index = 0; index < labels.Length; index++)
            {
                metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
                var card = new StaffCard { Dock = DockStyle.Fill, Margin = new Padding(0, 0, index == 0 ? 9 : 0, 0), Padding = new Padding(12, 5, 8, 5) };
                labels[index] = StaffStyle.Caption("—", 10F, true);
                card.Controls.Add(labels[index]);
                metrics.Controls.Add(card, index, 0);
            }
            layout.Controls.Add(metrics, 0, 0);
            layout.Controls.Add(view, 0, 1);
            page.Controls.Add(layout);
            recordMetrics[page] = data =>
            {
                var result = values(data);
                for (int index = 0; index < labels.Length; index++) labels[index].Text = result[index];
            };
        }
    }
}
