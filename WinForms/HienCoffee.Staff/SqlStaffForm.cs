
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
        private readonly SampleOperations preview;
        private readonly TreeView navigation = new TreeView();
        private readonly Panel workspace = new Panel { Dock = DockStyle.Fill, Margin = new Padding(0) };
        private readonly Label heading = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        private readonly Label notice = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        private readonly Dictionary<Panel, string> readPages = new Dictionary<Panel, string>();
        private readonly Dictionary<Panel, DataGridView> grids = new Dictionary<Panel, DataGridView>();
        private readonly Timer refreshTimer = new Timer { Interval = 6000 };
        private readonly Panel tablePage;
        private readonly Panel orderPage;
        private readonly DataGridView tables;
        private readonly DataGridView orders;
        private Panel activePage;
        private bool busy;
        private bool pageLoadPending;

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
            if (client == null) preview = new SampleOperations(new MenuPreviewCatalog());

            Name = "SqlStaffForm";
            Text = "Hiên Cà Phê — Quản lý SQL Server";
            BackColor = Cream;
            ForeColor = Espresso;
            Font = new Font("Segoe UI", 10F);
            ClientSize = new Size(1130, 680);
            MinimumSize = new Size(860, 510);
            StartPosition = FormStartPosition.CenterScreen;
            BuildLayout();

            var overviewGroup = AddGroup("Tổng quan");
            var dashboard = AddReadPage(overviewGroup, "Bảng điều khiển", "dashboard");

            var salesGroup = AddGroup("Bán hàng");
            tablePage = AddPage(salesGroup, "Bàn và QR", "Bàn", "Hoạt động", "Phiên QR", "Hạn phiên", "Đơn chờ", "Đang xử lý");
            tables = grids[tablePage];
            AddAction(tablePage, "Mở hoặc đổi QR", () => EditSession(false));
            AddAction(tablePage, "Đóng phiên", () => EditSession(true));
            AddAction(tablePage, "Thêm bàn", () => Manage(tablePage, "tables", false));
            AddAction(tablePage, "Sửa bàn", () => Manage(tablePage, "tables", true));

            orderPage = AddPage(salesGroup, "Đơn hàng", "Mã đơn", "Bàn", "Trạng thái", "Thanh toán", "Tổng tiền", "Thời gian");
            orders = grids[orderPage];
            AddAction(orderPage, "Chi tiết", ShowOrder);
            AddAction(orderPage, "Chuyển trạng thái", MoveOrder);
            AddAction(orderPage, "Xác nhận thu tiền mặt", CollectCash);
            AddAction(orderPage, "Hoàn tiền", () => Refund(false));
            AddAction(orderPage, "Hoàn tiền và hủy", () => Refund(true));
            AddAction(orderPage, "Hủy đơn chưa thu", CancelUnpaid);

            var menuGroup = AddGroup("Thực đơn");
            AddEditablePage(menuGroup, "Danh mục", "categories");
            AddEditablePage(menuGroup, "Đồ uống", "menu");
            AddEditablePage(menuGroup, "Kích cỡ và topping", "options");
            var recipes = AddReadPage(menuGroup, "Công thức", "recipes");
            AddAction(recipes, "Lưu công thức", () => Manage(recipes, "recipes", true));
            AddAction(recipes, "Định lượng món mới hoặc topping", () => Manage(recipes, "recipes", false));
            var inventoryGroup = AddGroup("Kho");
            var inventory = AddEditablePage(inventoryGroup, "Nguyên liệu", "inventory");
            AddAction(inventory, "Kiểm kê", () => Manage(inventory, "stock-count", true));
            AddEditablePage(inventoryGroup, "Nhà cung cấp", "suppliers");
            var purchases = AddReadPage(inventoryGroup, "Phiếu nhập", "purchases");
            AddAction(purchases, "Lập phiếu nháp", () => Manage(purchases, "purchase-draft", false));
            AddAction(purchases, "Ghi sổ phiếu", () => Manage(purchases, "purchase-post", true));
            AddAction(purchases, "Hủy phiếu nháp", () => Manage(purchases, "purchase-cancel", true));
            AddReadPage(inventoryGroup, "Biến động kho", "movements");

            var accountingGroup = AddGroup("Kế toán");
            AddReadPage(accountingGroup, "Hóa đơn", "invoices");
            var vouchers = AddReadPage(accountingGroup, "Phiếu thu chi", "vouchers");
            AddAction(vouchers, "Ghi phiếu chi", () => Manage(vouchers, "disbursement", false));
            var expenses = AddReadPage(accountingGroup, "Chi phí", "expenses");
            AddAction(expenses, "Ghi chi phí", () => Manage(expenses, "expense", false));
            AddAction(expenses, "Chi cho khoản này", () => Manage(expenses, "disbursement", true));
            var reportsGroup = AddGroup("Báo cáo");
            var report = AddReadPage(reportsGroup, "Báo cáo tài chính", "accounting");
            AddAction(report, "Xuất CSV", () => { ExportReport(grids[report]); return Task.CompletedTask; });
            AddReadPage(reportsGroup, "Đối chiếu tồn", "reconciliation");

            AddReadPage(AddGroup("Hệ thống"), "Danh sách nhân viên", "employees");

            navigation.ExpandAll();
            ShowPage(dashboard, "Bảng điều khiển");
            navigation.SelectedNode = overviewGroup.FirstNode;
            navigation.AfterSelect += NavigationAfterSelect;
            Shown += async (sender, args) =>
            {
                await Run(LoadSelectedPage);
                if (!IsDisposed) refreshTimer.Start();
            };
            refreshTimer.Tick += async (sender, args) =>
            {
                if (activePage == tablePage || activePage == orderPage || activePage == dashboard)
                    await Run(LoadSelectedPage);
            };
            FormClosed += (sender, args) => refreshTimer.Dispose();
        }

        private void BuildLayout()
        {
            var shell = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1 };
            shell.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 220F));
            shell.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            shell.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            var sidebar = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, BackColor = Color.White,
                Margin = new Padding(0), Padding = new Padding(12, 10, 8, 9)
            };
            sidebar.RowStyles.Add(new RowStyle(SizeType.Absolute, 55F));
            sidebar.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            sidebar.Controls.Add(new Label
            {
                Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, Font = new Font("Georgia", 19F, FontStyle.Bold),
                Text = "Hiên Cà Phê"
            }, 0, 0);

            navigation.Name = "navigation";
            navigation.AccessibleName = "Các phân hệ quản lý";
            navigation.BorderStyle = BorderStyle.None;
            navigation.Dock = DockStyle.Fill;
            navigation.DrawMode = TreeViewDrawMode.OwnerDrawAll;
            navigation.FullRowSelect = true;
            navigation.HideSelection = false;
            navigation.Indent = 15;
            navigation.ItemHeight = 30;
            navigation.Margin = new Padding(0);
            navigation.ShowLines = false;
            navigation.ShowPlusMinus = false;
            navigation.ShowRootLines = false;
            navigation.BeforeCollapse += (sender, args) => args.Cancel = true;
            navigation.DrawNode += DrawNavigationNode;
            sidebar.Controls.Add(navigation, 0, 1);

            var content = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Margin = new Padding(0), Padding = new Padding(18, 12, 18, 10)
            };
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 44F));
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 29F));
            content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 34F));
            heading.Font = new Font("Georgia", 19F, FontStyle.Bold);
            content.Controls.Add(heading, 0, 0);
            content.Controls.Add(new Label
            {
                Dock = DockStyle.Fill, Text = preview == null ? api.Staff.Name : "Dữ liệu mẫu", ForeColor = Color.FromArgb(109, 96, 88)
            }, 0, 1);
            content.Controls.Add(workspace, 0, 2);
            content.Controls.Add(notice, 0, 3);

            shell.Controls.Add(sidebar, 0, 0);
            shell.Controls.Add(content, 1, 0);
            Controls.Add(shell);
        }

        private TreeNode AddGroup(string caption) => navigation.Nodes.Add(caption);

        private void DrawNavigationNode(object sender, DrawTreeNodeEventArgs e)
        {
            var row = new Rectangle(0, e.Bounds.Top, navigation.ClientSize.Width, e.Bounds.Height);
            bool active = e.Node.Tag is Panel page && page == activePage;
            var background = active ? Color.FromArgb(244, 232, 220) : navigation.BackColor;
            using (var brush = new SolidBrush(background)) e.Graphics.FillRectangle(brush, row);

            bool group = e.Node.Parent == null;
            var label = new Rectangle(group ? 3 : 18, row.Top, Math.Max(0, row.Width - (group ? 7 : 22)), row.Height);
            var color = group ? Color.FromArgb(109, 96, 88) : Espresso;
            TextRenderer.DrawText(e.Graphics, e.Node.Text, navigation.Font, label, color,
                TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis);
            if (e.Node == navigation.SelectedNode && navigation.Focused)
                ControlPaint.DrawFocusRectangle(e.Graphics, row, color, background);
        }

        private void ShowPage(Panel page, string title)
        {
            if (activePage != null) activePage.Visible = false;
            activePage = page;
            activePage.Visible = true;
            heading.Text = title;
            notice.Text = "";
            navigation.Invalidate();
        }

        private async void NavigationAfterSelect(object sender, TreeViewEventArgs e)
        {
            if (!(e.Node.Tag is Panel page) || page == activePage) return;

            ShowPage(page, e.Node.Text);
            if (busy) pageLoadPending = true;
            else await Run(LoadSelectedPage);
        }

        private Panel AddPage(TreeNode group, string title, params string[] headers)
        {
            var page = new Panel { Dock = DockStyle.Fill, BackColor = Cream, Visible = false };
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var buttons = new FlowLayoutPanel
            {
                Dock = DockStyle.Top, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Name = "tools",
                Margin = new Padding(0, 0, 0, 8)
            };
            var grid = new DataGridView
            {
                Dock = DockStyle.Fill, ReadOnly = true, Margin = new Padding(0), AllowUserToAddRows = false, AllowUserToDeleteRows = false,
                SelectionMode = DataGridViewSelectionMode.FullRowSelect, AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells, BackgroundColor = Color.White, RowHeadersVisible = false,
                MultiSelect = false, EnableHeadersVisualStyles = false, BorderStyle = BorderStyle.None
            };
            grid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(244, 232, 220);
            grid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            grid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(244, 232, 220);
            grid.DefaultCellStyle.SelectionForeColor = Espresso;
            grid.CellFormatting += FormatGridCell;
            AddColumns(grid, headers);
            layout.Controls.Add(buttons, 0, 0);
            layout.Controls.Add(grid, 0, 1);
            page.Controls.Add(layout);
            grids.Add(page, grid);
            workspace.Controls.Add(page);
            group.Nodes.Add(new TreeNode(title) { Tag = page });
            AddAction(page, "Tải lại", LoadSelectedPage);
            return page;
        }

        private Panel AddReadPage(TreeNode group, string title, string key)
        {
            var page = AddPage(group, title);
            readPages.Add(page, key);
            return page;
        }

        private Panel AddEditablePage(TreeNode group, string title, string key)
        {
            var page = AddReadPage(group, title, key);
            AddAction(page, "Thêm", () => Manage(page, key, false));
            AddAction(page, "Sửa", () => Manage(page, key, true));
            return page;
        }

        private async Task Manage(Panel page, string key, bool fromRow)
        {
            var selected = grids[page].CurrentRow;
            if (fromRow && selected == null) throw new InvalidOperationException("Chọn dòng trước khi tiếp tục.");
            var values = fromRow ? selected.Cells.Cast<DataGridViewCell>().Select(cell => Convert.ToString(cell.Value)).ToArray() : null;
            if (preview != null)
            {
                preview.OpenStaffEditor(this, key, fromRow ? selected.Tag : null, values);
                await LoadSelectedPage();
                return;
            }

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

        private void AddAction(Panel page, string text, Func<Task> action)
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
                await ExecuteAction(action);
                while (pageLoadPending && !IsDisposed)
                {
                    pageLoadPending = false;
                    await ExecuteAction(LoadSelectedPage);
                }
            }
            finally { busy = false; }
        }

        private async Task ExecuteAction(Func<Task> action)
        {
            var page = activePage;
            try
            {
                await action();
                if (!IsDisposed && page == activePage)
                    notice.Text = (preview == null ? "SQL Server" : "Dữ liệu mẫu") + " · Đã cập nhật lúc " + DateTime.Now.ToString("HH:mm:ss");
            }
            catch (InvalidOperationException issue) { if (!IsDisposed && page == activePage) notice.Text = issue.Message; }
            catch (HttpRequestException) { if (!IsDisposed && page == activePage) notice.Text = "Chưa kết nối được API. Hãy kiểm tra web bản sao đang chạy."; }
            catch (TaskCanceledException) { if (!IsDisposed && page == activePage) notice.Text = "API chưa phản hồi. Bấm Tải lại để kiểm tra."; }
        }

        private async Task LoadSelectedPage()
        {
            var page = activePage;
            if (page == tablePage)
            {
                var source = preview != null ? preview.StaffTables() : await api.Get<SqlTable[]>("tables");
                if (!IsDisposed) Fill(tables, source, table => table.Id, table => new object[]
                {
                    table.Code, table.Active ? "Có" : "Ngừng", table.SessionStatus == "open" ? "Đang mở" :
                    table.SessionStatus == "expired" ? "Hết hạn" : "Đã đóng", SqlDisplay.Date(table.ExpiresAt),
                    table.PendingOrders, table.ActiveOrders
                });
            }
            else if (page == orderPage)
            {
                var source = preview != null ? preview.StaffOrderRows() : await api.Get<SqlOrderRow[]>("orders");
                if (!IsDisposed) Fill(orders, source, order => order.Id, order => new object[]
                {
                    order.Code, order.Table, OrderLabels[order.Status], PaymentLabels[order.PaymentStatus],
                    SqlDisplay.Amount(order.Total), SqlDisplay.Date(order.CreatedAt)
                });
            }
            else if (page != null && readPages.TryGetValue(page, out string key))
            {
                var value = preview != null ? preview.StaffRecords(key) : await api.Get<SqlDisplayPage>("records/" + key);
                if (IsDisposed) return;
                var grid = grids[page];
                grid.Columns.Clear();
                AddColumns(grid, value.Columns);
                for (int index = 0; index < value.Values.Length; index++)
                {
                    int rowIndex = grid.Rows.Add(value.Values[index].Cast<object>().ToArray());
                    grid.Rows[rowIndex].Tag = value.SampleRows?[index];
                }
            }
        }

        private static void AddColumns(DataGridView grid, IEnumerable<string> headers)
        {
            foreach (string header in headers)
            {
                int width = Math.Max(78, TextRenderer.MeasureText(header, grid.Font).Width + 18);
                if (header == "Mã hóa đơn") width = Math.Max(width, 200);
                if (header == "Mã đơn") width = Math.Max(width, 160);
                grid.Columns.Add(new DataGridViewTextBoxColumn { Name = header, HeaderText = header, MinimumWidth = width });
            }
        }

        private static void FormatGridCell(object sender, DataGridViewCellFormattingEventArgs e)
        {
            if (e.RowIndex < 0 || !(e.Value is string value) || value.Length == 0) return;
            string header = ((DataGridView)sender).Columns[e.ColumnIndex].HeaderText;
            if (header.StartsWith("Thời điểm", StringComparison.Ordinal) || header == "Ngày ghi nhận")
            {
                e.Value = SqlDisplay.Date(value);
                e.FormattingApplied = true;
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
            var qr = preview != null ? preview.EditStaffSession(selected, close)
                : await api.Post<SqlQr>("tables/" + selected.Id + "/session", new { intent, expected = selected.SessionId });
            await LoadSelectedPage();
            if (!IsDisposed && !string.IsNullOrEmpty(qr?.Url))
            {
                using (var card = new QrCardForm(qr.Code, qr.Url, SqlDisplay.VietnamDate(qr.ExpiresAt), preview == null))
                    card.ShowDialog(this);
            }
        }

        private SqlOrderRow SelectedOrder()
        {
            return orders.CurrentRow?.Tag as SqlOrderRow ?? throw new InvalidOperationException("Chọn một đơn hàng trước khi tiếp tục.");
        }

        private async Task ShowOrder()
        {
            var order = SelectedOrder();
            var item = preview != null ? preview.StaffOrderDetails(order.Id) : await api.Get<SqlOrderRow>("orders/" + order.Id);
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
            if (await UseSampleOrderAction(order, "Tiếp nhận đơn", "Bắt đầu pha chế", "Đã pha chế xong",
                "Xác nhận đã phục vụ", "Hoàn thành đơn")) return;

            if (!Confirm(order.Code + " → " + OrderLabels[target] + "?")) return;
            await api.Post<SqlOrderRow>("orders/" + order.Id + "/transition", new { expected = order.Status, target, reason = "" });
            await LoadSelectedPage();
        }

        private async Task CollectCash()
        {
            var order = SelectedOrder();
            if (await UseSampleOrderAction(order, "Ghi nhận thu tiền mặt")) return;

            if (!Confirm("Đã nhận " + SqlDisplay.Amount(order.Total) + " từ khách cho đơn " + order.Code + "?")) return;
            await api.Post<object>("orders/" + order.Id + "/cash", new { key = Guid.NewGuid().ToString(), confirmed = true });
            await LoadSelectedPage();
        }

        private async Task Refund(bool cancel)
        {
            var order = SelectedOrder();
            if (await UseSampleOrderAction(order, cancel ? new[] { "Hoàn tiền và hủy đơn" } :
                new[] { "Hoàn tiền", "Hoàn một phần" })) return;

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
            if (await UseSampleOrderAction(order, "Hủy đơn")) return;

            var details = PromptPayment("Hủy đơn chưa thu", order.Code, false);
            if (details == null) return;
            await api.Post<object>("orders/" + order.Id + "/transition",
                new { expected = order.Status, target = "CANCELLED", reason = details[0] });
            await LoadSelectedPage();
        }

        private async Task<bool> UseSampleOrderAction(SqlOrderRow order, params string[] labels)
        {
            if (preview == null) return false;

            preview.OpenStaffOrderAction(this, order.Id, labels);
            await LoadSelectedPage();
            return true;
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
