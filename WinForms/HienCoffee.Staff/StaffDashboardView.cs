
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class StaffDashboardView : UserControl
    {
        private readonly TableLayoutPanel layout = new TableLayoutPanel { Dock = DockStyle.Top, ColumnCount = 1, RowCount = 2, Height = 574 };
        private readonly Label[] values = new Label[5];
        private readonly Label stock;
        private readonly Label tables;
        private readonly Label pending;
        private readonly DataGridView recent;
        private readonly RevenueChart chart;

        public StaffDashboardView(string role)
        {
            Dock = DockStyle.Fill;
            AutoScroll = true;
            BackColor = StaffStyle.Paper;
            bool showFinance = SqlOrderDetailForm.CanManageOrders(role) || role == "ACCOUNTANT";
            bool showOrders = SqlOrderDetailForm.CanReadOrders(role);
            bool showInventory = showFinance || role == "WAREHOUSE";
            var metricIndices = Enumerable.Range(0, values.Length).Where(index => index == 2 ? showOrders : showFinance).ToArray();
            var metrics = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = Math.Max(1, metricIndices.Length), RowCount = 1, Margin = new Padding(0, 0, 0, 14)
            };
            var names = new[] { "Doanh thu ghi nhận", "Tiền thực thu", "Số đơn hàng", "Giá vốn hàng bán", "Lợi nhuận gộp" };
            var icons = new[] { "TrendingUp", "Banknote", "Receipt", "Package", "Wallet" };
            var descriptions = new[] { "Theo đơn đã hoàn thành", "Theo giao dịch xác nhận", "Trong phạm vi được phép xem",
                "Theo đơn đã hoàn thành", "Doanh thu thuần trừ giá vốn" };
            for (int column = 0; column < metricIndices.Length; column++)
            {
                int i = metricIndices[column];
                bool first = column == 0;
                metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F / metricIndices.Length));
                var card = new StaffCard(first ? StaffStyle.Espresso : Color.White)
                {
                    Dock = DockStyle.Fill, Margin = new Padding(0, 0, column == metricIndices.Length - 1 ? 0 : 9, 0),
                    Padding = new Padding(10, 8, 8, 8)
                };
                Color ink = first ? Color.White : StaffStyle.Espresso;
                var stack = Stack(25, 22, 30);
                var icon = StaffStyle.Symbol(icons[i], first);
                icon.Margin = new Padding(0);
                stack.Controls.Add(icon, 0, 0);
                stack.Controls.Add(StaffStyle.Caption(names[i], 9F, false, first ? Color.FromArgb(248, 231, 218) : StaffStyle.Muted), 0, 1);
                values[i] = StaffStyle.Caption("—", 15F, true, ink);
                values[i].AutoEllipsis = true;
                stack.Controls.Add(values[i], 0, 2);
                stack.Controls.Add(StaffStyle.Caption(descriptions[i], 8F, false, first ? Color.FromArgb(248, 231, 218) : StaffStyle.Muted), 0, 3);
                card.Controls.Add(stack);
                metrics.Controls.Add(card, column, 0);
            }

            bool hasMain = showFinance || showOrders;
            var columns = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = hasMain ? 2 : 1, RowCount = 1, Margin = new Padding(0) };
            columns.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, hasMain ? 66F : 100F));
            if (hasMain) columns.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 34F));
            var aside = showInventory && showOrders ? Stack(134, 151) : showOrders ? Stack(151) : Stack();
            if (hasMain)
            {
                var main = showFinance && showOrders ? Stack(210) : Stack();
                main.Margin = new Padding(0, 0, 10, 0);
                if (showFinance)
                {
                    chart = new RevenueChart { Dock = DockStyle.Fill };
                    main.Controls.Add(Section("Doanh thu theo thời gian", chart, "7 ngày gần nhất · Sau giảm trừ"), 0, 0);
                }
                if (showOrders)
                {
                    recent = CreateRecentGrid(role);
                    main.Controls.Add(Section("Đơn gần đây", recent), 0, showFinance ? 1 : 0);
                }
                columns.Controls.Add(main, 0, 0);
            }

            if (showInventory)
            {
                stock = StaffStyle.Caption("Đang tải…", 9F, false, StaffStyle.Muted);
                aside.Controls.Add(Section("Cảnh báo tồn kho", stock), 0, 0);
            }
            if (showOrders)
            {
                tables = StaffStyle.Caption("Đang tải…", 9F, false, StaffStyle.Muted);
                pending = StaffStyle.Caption("Đang tải…", 9F, false, StaffStyle.Muted);
                int firstOrderRow = showInventory ? 1 : 0;
                aside.Controls.Add(Section("Đơn đang xử lý", pending), 0, firstOrderRow);
                aside.Controls.Add(Section("Trạng thái bàn", tables), 0, firstOrderRow + 1);
            }

            columns.Controls.Add(aside, hasMain ? 1 : 0, 0);
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, metricIndices.Length > 0 ? 137F : 0F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            layout.Controls.Add(metrics, 0, 0);
            layout.Controls.Add(columns, 0, 1);
            Controls.Add(layout);
        }

        private static DataGridView CreateRecentGrid(string role)
        {
            var grid = new DataGridView
            {
                Dock = DockStyle.Fill, ReadOnly = true, AllowUserToAddRows = false, AllowUserToDeleteRows = false,
                RowHeadersVisible = false, MultiSelect = false, AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells, SelectionMode = DataGridViewSelectionMode.FullRowSelect
            };
            grid.Columns.Add("code", "Mã đơn");
            grid.Columns["code"].MinimumWidth = 160;
            grid.Columns["code"].FillWeight = 150F;
            grid.Columns.Add("status", "Trạng thái");
            grid.Columns.Add("total", "Tổng tiền");
            grid.Columns["total"].Visible = SqlOrderDetailForm.CanReadOrderAmounts(role);
            StaffStyle.StyleGrid(grid);
            return grid;
        }

        private static TableLayoutPanel Stack(params int[] fixedRows)
        {
            var panel = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = fixedRows.Length + 1, Margin = new Padding(0) };
            foreach (int height in fixedRows) panel.RowStyles.Add(new RowStyle(SizeType.Absolute, height));
            panel.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            return panel;
        }

        private static StaffCard Section(string title, Control content, string subtitle = null)
        {
            var card = new StaffCard { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 10) };
            var stack = subtitle == null ? Stack(26) : Stack(25, 19);
            stack.Controls.Add(StaffStyle.Caption(title, 11F, true), 0, 0);
            if (subtitle != null) stack.Controls.Add(StaffStyle.Caption(subtitle, 9F, false, StaffStyle.Muted), 0, 1);
            stack.Controls.Add(content, 0, subtitle == null ? 1 : 2);
            card.Controls.Add(stack);
            return card;
        }

        public void Bind(SqlDashboard result)
        {
            var metrics = new[] { SqlDisplay.Amount(result.Finance?.Revenue), SqlDisplay.Amount(result.Finance?.Cash),
                result.Workload?.OrderCount ?? "—", SqlDisplay.Amount(result.Finance?.Cost), SqlDisplay.Amount(result.Finance?.GrossProfit) };
            for (int index = 0; index < values.Length; index++)
                if (values[index] != null) values[index].Text = metrics[index];
            if (chart != null)
            {
                chart.Trend = result.Trends;
                chart.Invalidate();
            }
            if (recent != null)
            {
                recent.Rows.Clear();
                foreach (var order in result.Recent)
                {
                    recent.Rows.Add(order.Code + Environment.NewLine + (order.Table ?? "POS"),
                        SqlStaffForm.OrderLabel(order.Status), recent.Columns["total"].Visible ? SqlDisplay.Amount(order.Total) : "");
                }
                if (result.Recent.Length == 0)
                    recent.Rows.Add(result.Workload == null ? "Không có quyền xem" : "Chưa có đơn");
                recent.ClearSelection();
            }

            if (stock != null) stock.Text = !result.InventoryAllowed ? "Không có quyền xem tồn kho." :
                result.LowStock.Length == 0 ? "Tồn kho đang trên ngưỡng cảnh báo." :
                string.Join(Environment.NewLine, result.LowStock.Select(item => item.Name + " · " +
                    decimal.Parse(item.Available, CultureInfo.InvariantCulture).ToString("0.######", PreviewOrder.Vietnamese) + " " + item.Unit));
            var work = result.Workload;
            if (tables != null) tables.Text = work == null ? "Không có quyền xem." :
                work.ActiveTables + " bàn hoạt động" + Environment.NewLine +
                work.OpenSessions + " phiên QR đang mở" + Environment.NewLine + work.BusyTables + " bàn có đơn đang xử lý";
            if (pending != null) pending.Text = work == null ? "Không có quyền xem." :
                string.Join(Environment.NewLine, new[]
                {
                    "Chờ tiếp nhận · " + work.Pending, "Đang pha chế · " + work.Preparing, "Đã phục vụ · " + work.Served
                });
        }

        private sealed class RevenueChart : Control
        {
            public SqlTrend[] Trend { get; set; } = new SqlTrend[0];

            public RevenueChart()
            {
                SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw | ControlStyles.UserPaint |
                    ControlStyles.SupportsTransparentBackColor, true);
                BackColor = Color.Transparent;
                AccessibleName = "Biểu đồ doanh thu 7 ngày";
            }

            protected override void OnPaint(PaintEventArgs e)
            {
                base.OnPaint(e);
                if (Trend.Length == 0 || Width < 100 || Height < 68)
                {
                    if (Trend.Length == 0)
                        TextRenderer.DrawText(e.Graphics, "Chưa có dữ liệu doanh thu để hiển thị.", Font, ClientRectangle, StaffStyle.Muted,
                            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
                    return;
                }

                var amounts = Trend.Select(point => long.Parse(point.Revenue, CultureInfo.InvariantCulture)).ToArray();
                double high = Math.Max(0, amounts.Max());
                double low = Math.Min(0, amounts.Min());
                if (high == low) high = 1;
                var plot = new Rectangle(76, 10, Width - 86, Height - 39);
                float Y(double value) => plot.Top + (float)((high - value) / (high - low) * plot.Height);
                float step = (float)plot.Width / Trend.Length;
                e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
                using (var rules = new Pen(StaffStyle.Border))
                using (var line = new Pen(StaffStyle.Accent, 2F))
                using (var dot = new SolidBrush(StaffStyle.Accent))
                {
                    for (int tick = 0; tick <= 2; tick++)
                    {
                        double amount = high - (high - low) * tick / 2;
                        float y = Y(amount);
                        e.Graphics.DrawLine(rules, plot.Left, y, plot.Right, y);
                        TextRenderer.DrawText(e.Graphics, amount.ToString("N0", PreviewOrder.Vietnamese) + " ₫", Font,
                            new Rectangle(0, (int)y - 9, 70, 18), StaffStyle.Muted, TextFormatFlags.Right | TextFormatFlags.VerticalCenter);
                    }
                    var points = new PointF[Trend.Length];
                    for (int index = 0; index < points.Length; index++)
                    {
                        float x = plot.Left + step * (index + 0.5F);
                        points[index] = new PointF(x, Y(amounts[index]));
                        string day = DateTime.ParseExact(Trend[index].Day, "yyyy-MM-dd", CultureInfo.InvariantCulture).ToString("dd/MM");
                        TextRenderer.DrawText(e.Graphics, day, Font,
                            new Rectangle((int)(x - step / 2F), plot.Bottom + 8, (int)step, 17), StaffStyle.Muted, TextFormatFlags.HorizontalCenter);
                    }
                    if (points.Length > 1) e.Graphics.DrawLines(line, points);
                    foreach (PointF point in points) e.Graphics.FillEllipse(dot, point.X - 3F, point.Y - 3F, 6F, 6F);
                }
            }
        }
    }

    internal sealed class SqlDashboard
    {
        public SqlFinancialTotals Finance { get; set; }
        public SqlTrend[] Trends { get; set; }
        public SqlWorkload Workload { get; set; }
        public SqlOrderRow[] Recent { get; set; }
        public SqlLowStock[] LowStock { get; set; }
        public bool InventoryAllowed { get; set; }
    }

    internal sealed class SqlFinancialTotals
    {
        public string Revenue { get; set; }
        public string Cash { get; set; }
        public string Cost { get; set; }
        public string GrossProfit { get; set; }
    }

    internal sealed class SqlTrend
    {
        public string Day { get; set; }
        public string Revenue { get; set; }
    }

    internal sealed class SqlWorkload
    {
        public string OrderCount { get; set; }
        public string Pending { get; set; }
        public string Preparing { get; set; }
        public string Served { get; set; }
        public string OpenSessions { get; set; }
        public string ActiveTables { get; set; }
        public string BusyTables { get; set; }
    }

    internal sealed class SqlLowStock
    {
        public string Name { get; set; }
        public string Available { get; set; }
        public string Unit { get; set; }
    }
}
