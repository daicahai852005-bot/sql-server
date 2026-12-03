
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed partial class SqlStaffForm
    {
        private readonly Dictionary<Panel, StaffFinanceView> financeViews = new Dictionary<Panel, StaffFinanceView>();

        private void AddAccountingWorkspaces()
        {
            var accounts = AddGroup("Kế toán");
            bool financeViewer = api.Staff.Role == "ADMIN" || api.Staff.Role == "MANAGER" ||
                api.Staff.Role == "CASHIER" || api.Staff.Role == "ACCOUNTANT";
            bool accountingOperator = api.Staff.Role == "ADMIN" || api.Staff.Role == "ACCOUNTANT";

            if (financeViewer) AddFinanceWorkspace(accounts, "Hóa đơn", "Hóa đơn nội bộ", "invoices");
            if (accountingOperator)
            {
                AddFinanceWorkspace(accounts, "Phiếu thu", "Phiếu thu", "cash-receipts");
                AddFinanceWorkspace(accounts, "Phiếu chi", "Phiếu chi", "cash-payments", "Ghi phiếu chi", () => ManageRecord("disbursement"));
                AddFinanceWorkspace(accounts, "Chi phí", "Chi phí vận hành", "expenses", "Ghi chi phí", AddExpense);
            }

            var reports = AddGroup("Báo cáo");
            if (accountingOperator || api.Staff.Role == "MANAGER")
            {
                AddFinanceWorkspace(reports, "Doanh thu", "Báo cáo doanh thu", "revenue");
                AddFinanceWorkspace(reports, "Giá vốn", "Giá vốn và hao tổn", "cost-of-goods");
                AddFinanceWorkspace(reports, "Lợi nhuận", "Kết quả kinh doanh và dòng tiền", "profit");
            }
            if (CanReadStock || api.Staff.Role == "ACCOUNTANT") AddStockReport(reports);
        }

        private void AddFinanceWorkspace(TreeNode group, string label, string title, string section,
            string formLabel = null, Func<Task> form = null)
        {
            var page = AddWorkspacePage(group, label, section == "profit"
                ? "Đối chiếu kết quả kinh doanh và các chứng từ thu chi theo ngày ghi nhận." : null);
            pageTitles[page] = title;
            var action = RowAction("Xem hóa đơn", row => ShowInvoice(((SqlFinanceRow)row.Data).InvoiceCode),
                row => !string.IsNullOrEmpty(((SqlFinanceRow)row.Data).InvoiceCode));
            var view = new StaffFinanceView(section, () => Run(LoadSelectedPage),
                formLabel, form == null ? (Action)null : async () => await Run(form), action);
            financeViews.Add(page, view);
            page.Controls.Add(view);
            if (view.IsReport) SetHeaderAction(page, "Xuất CSV", () => { SaveFinancialCsv(view); return Task.CompletedTask; }, false);
        }

        private async Task LoadFinancePage(StaffFinanceView view)
        {
            var result = await api.Get<SqlFinancePage>(view.ApiPath);
            if (!IsDisposed) view.Bind(result);
        }

        private async Task AddExpense()
        {
            var today = DateTime.UtcNow.AddHours(7).Date;
            string[] result = null;
            SampleDialogs.Open(this, new SampleForm("Ghi chi phí", "Ngày ghi nhận theo giờ Việt Nam.")
            {
                Fields = new[]
                {
                    new SampleField("Nhóm chi phí", "", 100), new SampleField("Số tiền (₫)", "", 16),
                    new SampleField("Ngày ghi nhận") { Date = today },
                    new SampleField("Diễn giải", "", 250)
                },
                SaveLabel = "Ghi chi phí",
                Save = input =>
                {
                    if (string.IsNullOrWhiteSpace(input.Fields[0]) || !long.TryParse(input.Fields[1], out long amount) || amount <= 0)
                        return "Nhập nhóm chi phí và số tiền VND dương.";
                    result = input.Fields;
                    return null;
                }
            });
            if (result == null) return;
            await WriteRecord("expense", new Dictionary<string, object>
            {
                ["category"] = result[0], ["amount"] = result[1], ["date"] = result[2], ["description"] = result[3]
            });
        }

        private async Task ShowInvoice(string code)
        {
            var detail = await api.Get<SqlWorkspaceInvoice>("workspace/invoice/" + Uri.EscapeDataString(code));
            if (IsDisposed) return;
            var rows = detail.Order.Lines.Select(line => new[] { line.Quantity + " × " + line.Name +
                (string.IsNullOrWhiteSpace(line.Variant) ? "" : " (" + line.Variant + ")"),
                line.Note ?? "—", SqlDisplay.Amount(line.LineTotal) }).ToList();
            rows.AddRange(detail.Adjustments.Select(entry => new[] { "Điều chỉnh " + entry.Code,
                entry.Reason + " · " + SqlDisplay.Date(entry.At) + (entry.Voucher == null ? "" : " · " + entry.Voucher),
                SqlDisplay.Amount("-" + entry.Amount) }));
            using (var dialog = new StaffDocumentView("Đơn " + detail.Order.Code, "Hóa đơn nội bộ " + detail.Order.Invoice.Code,
                "Tổng tiền " + SqlDisplay.Amount(detail.Order.Invoice.Total) + " · " + SqlDisplay.Date(detail.Order.Invoice.IssuedAt),
                new[] { "Món hoặc chứng từ", "Ghi chú và liên kết", "Số tiền" }, rows, new string[0]))
                dialog.ShowDialog(this);
        }

        private void SaveFinancialCsv(StaffFinanceView view)
        {
            if (view.ExportRows.Length == 0) throw new InvalidOperationException("Báo cáo hiện chưa có dòng để xuất.");
            using (var dialog = new SaveFileDialog { Filter = "CSV (*.csv)|*.csv", FileName = "hien-coffee-" + view.Section + ".csv" })
            {
                if (dialog.ShowDialog(this) != DialogResult.OK) return;
                try
                {
                    using (var stream = new StreamWriter(dialog.FileName, false, new UTF8Encoding(true)))
                    {
                        stream.WriteLine(string.Join(",", new[] { "Chứng từ", "Ngày ghi", "Liên kết nghiệp vụ", "Số tiền (₫)" }.Select(Csv)));
                        foreach (var entry in view.ExportRows)
                        {
                            string source = StaffFinanceView.SourceText(entry);
                            stream.WriteLine(string.Join(",", new[] { entry.Code, SqlDisplay.Date(entry.At), source, entry.Amount }.Select(Csv)));
                        }
                    }
                }
                catch (IOException) { throw new InvalidOperationException("Chưa lưu được tệp CSV."); }
                catch (UnauthorizedAccessException) { throw new InvalidOperationException("Thư mục chưa cho phép lưu tệp CSV."); }
            }
        }
    }

    internal sealed class StaffFinanceView : UserControl
    {
        private static readonly string[] Headers = { "Chứng từ", "Ngày ghi", "Liên kết nghiệp vụ", "Số tiền" };
        private static readonly string[][] SalesLabels =
        {
            new[] { "revenue", "Doanh thu ghi nhận" }, new[] { "adjustments", "Giảm trừ doanh thu" }, new[] { "netRevenue", "Doanh thu thuần" },
            new[] { "cogs", "Giá vốn bán hàng" }, new[] { "grossProfit", "Lãi gộp" }, new[] { "expenses", "Chi phí vận hành" },
            new[] { "waste", "Hao tổn" }, new[] { "profit", "Lãi sau chi phí và hao tổn" }
        };
        private static readonly string[][] CashLabels =
        {
            new[] { "collected", "Thu từ khách" }, new[] { "refunded", "Hoàn tiền khách" }, new[] { "netCollections", "Thu ròng từ khách" },
            new[] { "supplierPayments", "Trả nhà cung cấp" }, new[] { "operatingPayments", "Chi trả vận hành" },
            new[] { "otherIn", "Thu khác" }, new[] { "otherOut", "Chi khác" }, new[] { "netCash", "Dòng tiền ròng" }
        };

        private readonly DateTimePicker from = DateInput();
        private readonly DateTimePicker to = DateInput();
        private readonly ComboBox mode = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Width = 116 };
        private readonly StaffRecordView table;
        private readonly Dictionary<string, Label> metrics = new Dictionary<string, Label>();
        private readonly TableLayoutPanel content = new TableLayoutPanel { Dock = DockStyle.Top, ColumnCount = 1, Margin = new Padding(0) };
        private readonly Label cashHeading = StaffStyle.Caption("Dòng tiền thực tế", 10F, true);
        private readonly Button extra;
        private readonly int fixedHeight;

        public string Section { get; }
        public bool IsReport => Section == "revenue" || Section == "cost-of-goods" || Section == "profit";
        public SqlFinanceRow[] ExportRows { get; private set; } = new SqlFinanceRow[0];
        public string ApiPath { get; private set; }

        public StaffFinanceView(string section, Func<Task> apply, string formLabel, Action form, StaffTableAction action)
        {
            Section = section;
            Dock = DockStyle.Fill;
            AutoScroll = true;
            BackColor = StaffStyle.Paper;
            var today = DateTime.UtcNow.AddHours(7).Date;
            from.Value = today.AddDays(-29);
            to.Value = today;
            mode.Items.AddRange(new object[] { "Thực tế", "Mô phỏng" });
            mode.SelectedIndex = 0;
            mode.Enabled = section != "expenses";
            SetQuery();

            var filterCard = new StaffCard { Dock = DockStyle.Fill, Padding = new Padding(10, 5, 10, 1), Margin = new Padding(0, 0, 0, 9) };
            var filterWrap = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
            filterWrap.RowStyles.Add(new RowStyle(SizeType.Absolute, 56F));
            filterWrap.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var filters = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false, Margin = new Padding(0) };
            AddFilter(filters, "Từ ngày", from);
            AddFilter(filters, "Đến ngày", to);
            AddFilter(filters, "Phạm vi", mode);
            var applyButton = StaffStyle.ActionButton("Lọc");
            applyButton.Margin = new Padding(0, 18, 0, 0);
            applyButton.Click += async (sender, args) => { SetQuery(); await apply(); };
            filters.Controls.Add(applyButton);
            filterWrap.Controls.Add(filters, 0, 0);
            filterWrap.Controls.Add(StaffStyle.Caption("Ngày theo giờ Việt Nam (UTC+07:00).", 8.5F, false, StaffStyle.Muted), 0, 1);
            filterCard.Controls.Add(filterWrap);
            fixedHeight += AddRow(filterCard, 94F);

            if (form != null)
            {
                var formCard = new StaffCard { Dock = DockStyle.Fill, Padding = new Padding(10, 6, 10, 4), Margin = new Padding(0, 0, 0, 9) };
                extra = StaffStyle.ActionButton(formLabel, true);
                extra.Margin = new Padding(0);
                extra.Click += (sender, args) => form();
                var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, Margin = new Padding(0) };
                actions.Controls.Add(extra);
                formCard.Controls.Add(actions);
                fixedHeight += AddRow(formCard, 58F);
            }

            if (IsReport)
            {
                var wanted = section == "revenue" ? SalesLabels.Take(3).ToArray() :
                    section == "cost-of-goods" ? new[] { SalesLabels[3], SalesLabels[6] } : SalesLabels;
                fixedHeight += AddMetricGroup(StaffStyle.Caption("Kết quả kinh doanh", 10F, true), wanted);
                if (section == "profit") fixedHeight += AddMetricGroup(cashHeading, CashLabels);
            }
            fixedHeight += AddRow(StaffStyle.Caption("Chứng từ nguồn", 10F, true), 28F);
            table = new StaffRecordView(30, "Chưa có chứng từ", action);
            content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            content.Controls.Add(table, 0, content.RowCount++);
            Controls.Add(content);
            SizeChanged += (sender, args) => FitContent();
            FitContent();
        }

        public void Bind(SqlFinancePage data)
        {
            ExportRows = data.Rows;
            table.Bind(Headers, data.Rows.Select(entry => new StaffRecord(new[]
            {
                (entry.Category ?? entry.Label) + "\n" + entry.Code + (string.IsNullOrWhiteSpace(entry.Description) ? "" : "\n" + entry.Description),
                SqlDisplay.Date(entry.At), SourceText(entry), SqlDisplay.Amount(entry.Amount)
            }, data: entry)));
            foreach (var metric in metrics)
                metric.Value.Text = data.Summary != null && data.Summary.TryGetValue(metric.Key, out string amount) ? SqlDisplay.Amount(amount) : "—";
            bool demo = ApiPath.EndsWith("mode=demo", StringComparison.Ordinal);
            if (Section == "cash-payments" && extra != null) extra.Visible = !demo;
            cashHeading.Text = demo ? "Thu chi mô phỏng" : "Dòng tiền thực tế";
        }

        internal static string SourceText(SqlFinanceRow entry)
        {
            return string.Join("\n", new[]
            {
                string.IsNullOrEmpty(entry.OrderCode) ? null : "Đơn " + entry.OrderCode,
                entry.Related
            }.Where(value => !string.IsNullOrEmpty(value)));
        }

        private void SetQuery()
        {
            string start = from.Value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            string end = to.Value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            ApiPath = "finance/" + Section + "?from=" + start + "&to=" + end + "&mode=" + (mode.SelectedIndex == 1 ? "demo" : "actual");
        }

        private int AddRow(Control element, float height)
        {
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, height));
            content.Controls.Add(element, 0, content.RowCount++);
            return (int)height;
        }

        private int AddMetricGroup(Label heading, string[][] labels)
        {
            int cols = Math.Min(4, labels.Length);
            int rows = (labels.Length + cols - 1) / cols;
            var cards = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = cols, RowCount = rows, Margin = new Padding(0, 0, 0, 4) };
            for (int index = 0; index < cols; index++) cards.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F / cols));
            for (int index = 0; index < rows; index++) cards.RowStyles.Add(new RowStyle(SizeType.Percent, 100F / rows));
            for (int index = 0; index < labels.Length; index++)
            {
                var card = new StaffCard { Dock = DockStyle.Fill, Padding = new Padding(9, 5, 6, 3), Margin = new Padding(0, 0, 8, 6) };
                var caption = StaffStyle.Caption(labels[index][1], 8.5F, false, StaffStyle.Muted);
                var measure = new TableLayoutPanel { Dock = DockStyle.Fill, Margin = new Padding(0), ColumnCount = 1, RowCount = 2 };
                measure.RowStyles.Add(new RowStyle(SizeType.Percent, 55F));
                measure.RowStyles.Add(new RowStyle(SizeType.Percent, 45F));
                var amount = StaffStyle.Caption("—", 12F, true);
                metrics.Add(labels[index][0], amount);
                measure.Controls.Add(caption, 0, 0);
                measure.Controls.Add(amount, 0, 1);
                card.Controls.Add(measure);
                cards.Controls.Add(card, index % cols, index / cols);
            }
            return AddRow(heading, 27F) + AddRow(cards, rows * 76F);
        }

        private void FitContent() => content.Height = Math.Max(fixedHeight + 218, ClientSize.Height);

        private static DateTimePicker DateInput() => new DateTimePicker
        {
            Format = DateTimePickerFormat.Custom, CustomFormat = "dd/MM/yyyy", Width = 119
        };

        private static void AddFilter(FlowLayoutPanel layout, string title, Control input)
        {
            var panel = new Panel { Width = input.Width, Height = 54, Margin = new Padding(0, 0, 8, 0) };
            var label = StaffStyle.Caption(title, 9F, false, StaffStyle.Muted);
            label.Dock = DockStyle.Top;
            label.Height = 18;
            input.AccessibleName = title;
            var frame = StaffStyle.InputFrame(input);
            frame.Dock = DockStyle.Bottom;
            panel.Controls.Add(frame);
            panel.Controls.Add(label);
            layout.Controls.Add(panel);
        }
    }

    internal sealed class SqlWorkspaceInvoice
    {
        public SqlOrderRow Order { get; set; }
        public SqlWorkspaceAdjustment[] Adjustments { get; set; }
    }

    internal sealed class SqlWorkspaceAdjustment
    {
        public string Code { get; set; }
        public string At { get; set; }
        public string Amount { get; set; }
        public string Reason { get; set; }
        public string Voucher { get; set; }
    }

    internal sealed class SqlFinancePage
    {
        public SqlFinanceRow[] Rows { get; set; }
        public Dictionary<string, string> Summary { get; set; }
    }

    internal sealed class SqlFinanceRow
    {
        public string Label { get; set; }
        public string Code { get; set; }
        public string At { get; set; }
        public string Amount { get; set; }
        public string Category { get; set; }
        public string OrderCode { get; set; }
        public string Description { get; set; }
        public string Related { get; set; }
        public string InvoiceCode { get; set; }
    }
}
