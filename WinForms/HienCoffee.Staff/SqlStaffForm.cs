
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.IO;
using System.Text;
using System.Net.Http;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class SqlStaffForm : Form
    {
        private readonly SqlStaffClient api;
        private readonly TabControl tabs = new TabControl { Dock = DockStyle.Fill, Multiline = true };
        private readonly Label notice = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        private readonly Dictionary<TabPage, string> readPages = new Dictionary<TabPage, string>();
        private readonly Dictionary<TabPage, DataGridView> grids = new Dictionary<TabPage, DataGridView>();
        private readonly Timer refreshTimer = new Timer { Interval = 6000 };
        private readonly TabPage tablePage;
        private readonly TabPage orderPage;
        private readonly DataGridView tables;
        private readonly DataGridView orders;
        private bool busy;

        private static readonly Color Espresso = Color.FromArgb(62, 39, 35);
        private static readonly Color Cream = Color.FromArgb(251, 248, 243);
        private static readonly Dictionary<string, string> OrderLabels = new Dictionary<string, string>
        {
            ["PENDING"] = "Chờ tiếp nhận", ["ACCEPTED"] = "Đã tiếp nhận", ["PREPARING"] = "Đang pha chế",
            ["READY"] = "Chờ phục vụ", ["SERVED"] = "Đã phục vụ", ["COMPLETED"] = "Hoàn thành", ["CANCELLED"] = "Đã hủy"
        };
        private static readonly Dictionary<string, string> PaymentLabels = new Dictionary<string, string>
        {
            ["UNPAID"] = "Chưa thu", ["PENDING"] = "Chờ xác nhận", ["FAILED"] = "Thanh toán thất bại",
            ["PAID"] = "Đã thu", ["REFUND"] = "Có hoàn tiền", ["PARTIALLY_REFUNDED"] = "Hoàn một phần", ["REFUNDED"] = "Đã hoàn tiền"
        };

        public SqlStaffForm(SqlStaffClient client)
        {
            api = client;
            Name = "SqlStaffForm";
            Text = "Hiên Cà Phê — Quản lý SQL Server";
            BackColor = Cream;
            ForeColor = Espresso;
            Font = new Font("Segoe UI", 10F);
            ClientSize = new Size(1130, 680);
            MinimumSize = new Size(860, 510);
            StartPosition = FormStartPosition.CenterScreen;
            var shell = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3, Padding = new Padding(16) };
            shell.RowStyles.Add(new RowStyle(SizeType.Absolute, 46F));
            shell.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            shell.RowStyles.Add(new RowStyle(SizeType.Absolute, 34F));
            shell.Controls.Add(new Label
            {
                Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, Font = new Font("Georgia", 19F, FontStyle.Bold),
                Text = "Hiên Cà Phê  ·  " + api.Staff.Name
            }, 0, 0);
            shell.Controls.Add(tabs, 0, 1);
            shell.Controls.Add(notice, 0, 2);
            Controls.Add(shell);

            AddReadPage("Tổng quan", "dashboard");
            tablePage = AddPage("Bàn và QR", "Bàn", "Hoạt động", "Phiên QR", "Hạn phiên", "Đơn chờ", "Đang xử lý");
            tables = grids[tablePage];
            AddAction(tablePage, "Mở hoặc đổi QR", () => EditSession(false));
            AddAction(tablePage, "Đóng phiên", () => EditSession(true));
            AddAction(tablePage, "Thêm bàn", () => Manage(tablePage, "tables", false));
            AddAction(tablePage, "Sửa bàn", () => Manage(tablePage, "tables", true));

            orderPage = AddPage("Đơn hàng", "Mã đơn", "Bàn", "Trạng thái", "Thanh toán", "Tổng tiền", "Thời gian");
            orders = grids[orderPage];
            AddAction(orderPage, "Chi tiết", ShowOrder);
            AddAction(orderPage, "Chuyển trạng thái", MoveOrder);
            AddAction(orderPage, "Xác nhận thu tiền mặt", CollectCash);
            AddAction(orderPage, "Hoàn tiền", () => Refund(false));
            AddAction(orderPage, "Hoàn tiền và hủy", () => Refund(true));
            AddAction(orderPage, "Hủy đơn chưa thu", CancelUnpaid);

            AddEditablePage("Danh mục", "categories");
            AddEditablePage("Thực đơn", "menu");
            AddEditablePage("Kích cỡ và topping", "options");
            var recipes = AddReadPage("Công thức", "recipes");
            AddAction(recipes, "Lưu công thức", () => Manage(recipes, "recipes", true));
            AddAction(recipes, "Định lượng món mới hoặc topping", () => Manage(recipes, "recipes", false));
            var inventory = AddEditablePage("Kho", "inventory");
            AddAction(inventory, "Kiểm kê", () => Manage(inventory, "stock-count", true));
            AddReadPage("Đối chiếu tồn", "reconciliation");
            AddEditablePage("Nhà cung cấp", "suppliers");
            var purchases = AddReadPage("Phiếu nhập", "purchases");
            AddAction(purchases, "Lập phiếu nháp", () => Manage(purchases, "purchase-draft", false));
            AddAction(purchases, "Ghi sổ phiếu", () => Manage(purchases, "purchase-post", true));
            AddAction(purchases, "Hủy phiếu nháp", () => Manage(purchases, "purchase-cancel", true));
            AddReadPage("Biến động kho", "movements");
            AddReadPage("Hóa đơn", "invoices");
            var vouchers = AddReadPage("Phiếu thu chi", "vouchers");
            AddAction(vouchers, "Ghi phiếu chi", () => Manage(vouchers, "disbursement", false));
            var expenses = AddReadPage("Chi phí", "expenses");
            AddAction(expenses, "Ghi chi phí", () => Manage(expenses, "expense", false));
            AddAction(expenses, "Chi cho khoản này", () => Manage(expenses, "disbursement", true));
            var report = AddReadPage("Báo cáo", "accounting");
            AddAction(report, "Xuất CSV", () => { ExportReport(grids[report]); return Task.CompletedTask; });
            AddReadPage("Nhân viên", "employees");

            tabs.SelectedIndexChanged += async (sender, args) => await Run(LoadSelectedPage);
            Shown += async (sender, args) =>
            {
                await Run(LoadSelectedPage);
                refreshTimer.Start();
            };
            refreshTimer.Tick += async (sender, args) =>
            {
                if (tabs.SelectedTab == tablePage || tabs.SelectedTab == orderPage ||
                    (tabs.SelectedTab != null && readPages.TryGetValue(tabs.SelectedTab, out string key) && key == "dashboard"))
                    await Run(LoadSelectedPage);
            };
            FormClosed += (sender, args) => refreshTimer.Dispose();
        }

        private TabPage AddPage(string title, params string[] headers)
        {
            var page = new TabPage(title) { BackColor = Cream, Padding = new Padding(8) };
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 70F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var buttons = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoScroll = true, Name = "tools" };
            var grid = new DataGridView
            {
                Dock = DockStyle.Fill, ReadOnly = true, Margin = new Padding(0), AllowUserToAddRows = false, AllowUserToDeleteRows = false,
                SelectionMode = DataGridViewSelectionMode.FullRowSelect, AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells, BackgroundColor = Color.White, RowHeadersVisible = false,
                MultiSelect = false, EnableHeadersVisualStyles = false
            };
            grid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(244, 232, 220);
            grid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            foreach (string label in headers) grid.Columns.Add(label, label);
            layout.Controls.Add(buttons, 0, 0);
            layout.Controls.Add(grid, 0, 1);
            page.Controls.Add(layout);
            grids.Add(page, grid);
            tabs.TabPages.Add(page);
            AddAction(page, "Tải lại", LoadSelectedPage);
            return page;
        }

        private TabPage AddReadPage(string title, string key)
        {
            var page = AddPage(title);
            readPages.Add(page, key);
            return page;
        }

        private TabPage AddEditablePage(string title, string key)
        {
            var page = AddReadPage(title, key);
            AddAction(page, "Thêm", () => Manage(page, key, false));
            AddAction(page, "Sửa", () => Manage(page, key, true));
            return page;
        }

        private async Task Manage(TabPage page, string key, bool fromRow)
        {
            var selected = grids[page].CurrentRow;
            if (fromRow && selected == null) throw new InvalidOperationException("Chọn dòng trước khi tiếp tục.");
            var values = fromRow ? selected.Cells.Cast<DataGridViewCell>().Select(cell => Convert.ToString(cell.Value)).ToArray() : null;
            var input = SqlStaffEditors.Show(this, key, values);
            if (input == null) return;
            input["requestKey"] = Guid.NewGuid().ToString();
            await api.Post<object>("manage/" + key, input);
            await LoadSelectedPage();
        }

        private static string Csv(string value)
        {
            if (!string.IsNullOrEmpty(value) && "=+-@\t\r".IndexOf(value[0]) >= 0 && !long.TryParse(value, out _)) value = "'" + value;
            return "\"" + (value ?? "").Replace("\"", "\"\"") + "\"";
        }

        private void ExportReport(DataGridView grid)
        {
            if (grid.Rows.Count == 0) throw new InvalidOperationException("Báo cáo hiện chưa có dòng để xuất.");
            using (var dialog = new SaveFileDialog { Filter = "CSV (*.csv)|*.csv", FileName = "hien-coffee-sqlserver.csv" })
            {
                if (dialog.ShowDialog(this) != DialogResult.OK) return;
                try
                {
                    using (var stream = new StreamWriter(dialog.FileName, false, new UTF8Encoding(true)))
                    {
                        stream.WriteLine(string.Join(",", grid.Columns.Cast<DataGridViewColumn>().Select(column => Csv(column.HeaderText))));
                        foreach (DataGridViewRow row in grid.Rows)
                            stream.WriteLine(string.Join(",", row.Cells.Cast<DataGridViewCell>().Select(cell => Csv(Convert.ToString(cell.Value)))));
                    }
                }
                catch (IOException) { throw new InvalidOperationException("Chưa lưu được tệp CSV."); }
                catch (UnauthorizedAccessException) { throw new InvalidOperationException("Thư mục chưa cho phép lưu tệp CSV."); }
            }
        }

        private void AddAction(TabPage page, string text, Func<Task> action)
        {
            var bar = (FlowLayoutPanel)page.Controls.Find("tools", true)[0];
            var button = new Button { Text = text, AutoSize = true, BackColor = Color.White, FlatStyle = FlatStyle.Flat };
            button.Click += async (sender, args) => await Run(action);
            bar.Controls.Add(button);
        }

        private async Task Run(Func<Task> action)
        {
            if (busy || IsDisposed) return;
            busy = true;
            try
            {
                await action();
                if (!IsDisposed) notice.Text = "SQL Server · Đã cập nhật lúc " + DateTime.Now.ToString("HH:mm:ss");
            }
            catch (InvalidOperationException issue) { if (!IsDisposed) notice.Text = issue.Message; }
            catch (HttpRequestException) { if (!IsDisposed) notice.Text = "Chưa kết nối được API. Hãy kiểm tra web bản sao đang chạy."; }
            catch (TaskCanceledException) { if (!IsDisposed) notice.Text = "API chưa phản hồi. Bấm Tải lại để kiểm tra."; }
            finally { busy = false; }
        }

        private async Task LoadSelectedPage()
        {
            var page = tabs.SelectedTab;
            if (page == tablePage)
            {
                var source = await api.Get<SqlTable[]>("tables");
                if (!IsDisposed) Fill(tables, source, table => table.Id, table => new object[]
                {
                    table.Code, table.Active ? "Có" : "Ngừng", table.SessionStatus == "open" ? "Đang mở" :
                    table.SessionStatus == "expired" ? "Hết hạn" : "Đã đóng", SqlDisplay.Date(table.ExpiresAt),
                    table.PendingOrders, table.ActiveOrders
                });
            }
            else if (page == orderPage)
            {
                var source = await api.Get<SqlOrderRow[]>("orders");
                if (!IsDisposed) Fill(orders, source, order => order.Id, order => new object[]
                {
                    order.Code, order.Table, OrderLabels[order.Status], PaymentLabels[order.PaymentStatus],
                    SqlDisplay.Amount(order.Total), SqlDisplay.Date(order.CreatedAt)
                });
            }
            else if (page != null && readPages.TryGetValue(page, out string key))
            {
                var value = await api.Get<SqlDisplayPage>("records/" + key);
                if (IsDisposed) return;
                var grid = grids[page];
                grid.Columns.Clear();
                foreach (string header in value.Columns) grid.Columns.Add(header, header);
                foreach (string[] row in value.Values) grid.Rows.Add(row.Cast<object>().ToArray());
            }
        }

        private static void Fill<T>(DataGridView grid, IEnumerable<T> objects, Func<T, string> id, Func<T, object[]> cells) where T : class
        {
            var previous = grid.CurrentRow?.Tag as T;
            string selection = previous != null ? id(previous) : null;
            grid.Rows.Clear();
            foreach (var record in objects)
            {
                var row = grid.Rows[grid.Rows.Add(cells(record))];
                row.Tag = record;
                if (selection != null && id(record) == selection) grid.CurrentCell = row.Cells[0];
            }
        }

        private async Task EditSession(bool close)
        {
            var selected = tables.CurrentRow?.Tag as SqlTable;
            if (selected == null) throw new InvalidOperationException("Chọn bàn trước khi đổi phiên.");
            string intent = close ? "close" : selected.SessionStatus == "open" ? "rotate" : "open";
            if (close && !Confirm("Đóng phiên của bàn " + selected.Code + "?")) return;
            if (intent == "rotate" && !Confirm("Đổi QR của bàn " + selected.Code + "?")) return;
            var qr = await api.Post<SqlQr>("tables/" + selected.Id + "/session", new { intent, expected = selected.SessionId });
            await LoadSelectedPage();
            if (!IsDisposed && !string.IsNullOrEmpty(qr.Url))
            {
                using (var card = new QrCardForm(qr.Code, qr.Url, SqlDisplay.VietnamDate(qr.ExpiresAt), true)) card.ShowDialog(this);
            }
        }

        private SqlOrderRow SelectedOrder()
        {
            return orders.CurrentRow?.Tag as SqlOrderRow ?? throw new InvalidOperationException("Chọn một đơn hàng trước khi tiếp tục.");
        }

        private async Task ShowOrder()
        {
            var item = await api.Get<SqlOrderRow>("orders/" + SelectedOrder().Id);
            if (IsDisposed) return;
            string title = item.Code + " · Bàn " + item.Table;
            string note = OrderLabels[item.Status] + " · " + PaymentLabels[item.PaymentStatus] + " · " + SqlDisplay.Amount(item.Total);
            if (item.Invoice != null) note += Environment.NewLine + "Hóa đơn " + item.Invoice.Code + " · " + SqlDisplay.Date(item.Invoice.IssuedAt);
            SampleDialogs.Open(this, new SampleForm(title, note)
            {
                Columns = new[] { "Món", "Kích cỡ", "Số lượng", "Topping và ghi chú", "Thành tiền" },
                Rows = item.Lines.Select(line => new[]
                {
                    line.Name, line.Variant ?? "—", line.Quantity.ToString(),
                    string.Join(", ", (line.Toppings ?? new SqlTopping[0]).Select(topping => topping.Name + " × " + topping.Quantity)) +
                    (string.IsNullOrWhiteSpace(line.Note) ? "" : " · " + line.Note), SqlDisplay.Amount(line.LineTotal)
                }).ToArray()
            });
        }

        private async Task MoveOrder()
        {
            var order = SelectedOrder();
            string target;
            switch (order.Status)
            {
                case "PENDING": target = "ACCEPTED"; break;
                case "ACCEPTED": target = "PREPARING"; break;
                case "PREPARING": target = "READY"; break;
                case "READY": target = "SERVED"; break;
                case "SERVED": target = "COMPLETED"; break;
                default: throw new InvalidOperationException("Đơn đã kết thúc.");
            }
            if (!Confirm(order.Code + " → " + OrderLabels[target] + "?")) return;
            await api.Post<SqlOrderRow>("orders/" + order.Id + "/transition", new { expected = order.Status, target, reason = "" });
            await LoadSelectedPage();
        }

        private async Task CollectCash()
        {
            var order = SelectedOrder();
            if (!Confirm("Đã nhận " + SqlDisplay.Amount(order.Total) + " từ khách cho đơn " + order.Code + "?")) return;
            await api.Post<object>("orders/" + order.Id + "/cash", new { key = Guid.NewGuid().ToString(), confirmed = true });
            await LoadSelectedPage();
        }

        private async Task Refund(bool cancel)
        {
            var order = SelectedOrder();
            string[] details = PromptPayment(cancel ? "Hoàn tiền và hủy" : "Hoàn tiền", order.Code, !cancel);
            if (details == null) return;
            await api.Post<object>("orders/" + order.Id + "/refund", new
            {
                key = Guid.NewGuid().ToString(), confirmed = true, reason = details[0], amount = cancel ? "0" : details[1], cancel
            });
            await LoadSelectedPage();
        }

        private async Task CancelUnpaid()
        {
            var order = SelectedOrder();
            var details = PromptPayment("Hủy đơn chưa thu", order.Code, false);
            if (details == null) return;
            await api.Post<object>("orders/" + order.Id + "/transition",
                new { expected = order.Status, target = "CANCELLED", reason = details[0] });
            await LoadSelectedPage();
        }

        private string[] PromptPayment(string title, string code, bool amount)
        {
            string[] result = null;
            var reason = new SampleField("Lý do", "", 250);
            SampleDialogs.Open(this, new SampleForm(title, "Đơn " + code)
            {
                Fields = amount ? new[] { reason, new SampleField("Số tiền hoàn (₫)", "", 16) } : new[] { reason },
                SaveLabel = "Xác nhận",
                Save = input =>
                {
                    if (string.IsNullOrWhiteSpace(input.Fields[0])) return "Nhập lý do trước khi tiếp tục.";
                    if (amount && (!long.TryParse(input.Fields[1], out long value) || value <= 0))
                        return "Nhập số nguyên VND dương.";
                    result = input.Fields;
                    return null;
                }
            });
            return result;
        }

        private bool Confirm(string text) => MessageBox.Show(this, text, Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes;
    }
}
