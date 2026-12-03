
using System;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class StaffReportView
    {
        private readonly int[] fields;
        private readonly Label[] totals;
        private readonly DateTimePicker from = CreateDatePicker();
        private readonly DateTimePicker through = CreateDatePicker();
        private readonly ComboBox mode = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Width = 104 };
        private SqlDisplayPage data;

        public StaffReportView(TableLayoutPanel layout, int[] columns, Action<SqlDisplayPage> apply)
        {
            fields = columns;
            totals = new Label[fields.Length];
            var grid = layout.GetControlFromPosition(0, 1);
            layout.Controls.Remove(grid);
            layout.RowCount = 4;
            var toolbar = layout.RowStyles[0];
            layout.RowStyles.Clear();
            layout.RowStyles.Add(toolbar);
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, fields.Length > 3 ? 145F : 79F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            var filterCard = new StaffCard
            {
                Dock = DockStyle.Top, Margin = new Padding(0, 0, 0, 9), Padding = new Padding(9, 5, 9, 5), AutoSize = true
            };
            var filters = new FlowLayoutPanel { Dock = DockStyle.Top, Margin = new Padding(0), AutoSize = true };
            mode.Items.AddRange(new object[] { "Thực tế", "Mô phỏng" });
            mode.SelectedIndex = 0;
            AddFilter(filters, "Từ ngày", from);
            AddFilter(filters, "Đến ngày", through);
            AddFilter(filters, "Phạm vi", mode);
            filterCard.Controls.Add(filters);
            layout.Controls.Add(filterCard, 0, 1);

            var metrics = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = fields.Length > 3 ? 3 : fields.Length,
                RowCount = fields.Length > 3 ? 2 : 1, Margin = new Padding(0)
            };
            for (int i = 0; i < metrics.ColumnCount; i++)
                metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F / metrics.ColumnCount));
            for (int i = 0; i < metrics.RowCount; i++)
                metrics.RowStyles.Add(new RowStyle(SizeType.Percent, 100F / metrics.RowCount));

            string[] labels = { "Doanh thu ghi nhận", "Giảm trừ doanh thu", "Giá vốn hàng bán", "Hao tổn kho", "Chi phí", "Lãi sau chi phí" };
            for (int i = 0; i < fields.Length; i++)
            {
                bool highlight = fields[i] == 2 || fields[i] == 7;
                var card = new StaffCard(highlight ? StaffStyle.Espresso : Color.White)
                {
                    Dock = DockStyle.Fill, Margin = new Padding(0, 0, i % metrics.ColumnCount == metrics.ColumnCount - 1 ? 0 : 8, 8),
                    Padding = new Padding(10, 6, 8, 6)
                };
                var label = StaffStyle.Caption(labels[fields[i] - 2], 9F, false, highlight ? Color.White : StaffStyle.Muted);
                label.Dock = DockStyle.Top;
                label.Height = 20;
                totals[i] = StaffStyle.Caption("—", 14F, true, highlight ? Color.White : StaffStyle.Espresso);
                card.Controls.Add(totals[i]);
                card.Controls.Add(label);
                metrics.Controls.Add(card, i % metrics.ColumnCount, i / metrics.ColumnCount);
            }
            layout.Controls.Add(metrics, 0, 2);
            layout.Controls.Add(grid, 0, 3);

            void Update(object sender, EventArgs args)
            {
                if (data != null) apply(Filter());
            }
            from.ValueChanged += Update;
            through.ValueChanged += Update;
            mode.SelectedIndexChanged += Update;
        }

        public SqlDisplayPage Bind(SqlDisplayPage result)
        {
            data = result;
            return Filter();
        }

        private SqlDisplayPage Filter()
        {
            var matching = data.Values.Where(row =>
            {
                DateTime day = DateTime.ParseExact(row[0], "yyyy-MM-dd", CultureInfo.InvariantCulture);
                return row[1] == (string)mode.SelectedItem && (!from.Checked || day >= from.Value.Date) &&
                    (!through.Checked || day <= through.Value.Date);
            }).ToArray();
            for (int i = 0; i < fields.Length; i++)
            {
                int field = fields[i];
                totals[i].Text = SqlDisplay.Amount(matching.Sum(row => long.Parse(row[field], CultureInfo.InvariantCulture)).ToString(CultureInfo.InvariantCulture));
            }
            var indices = new[] { 0, 1 }.Concat(fields).ToArray();
            return new SqlDisplayPage
            {
                Columns = indices.Select(index => data.Columns[index]).ToArray(),
                Values = matching.Select(row => indices.Select(index => row[index]).ToArray()).ToArray()
            };
        }

        private static DateTimePicker CreateDatePicker() => new DateTimePicker
        {
            Format = DateTimePickerFormat.Custom, CustomFormat = "dd/MM/yyyy", ShowCheckBox = true, Checked = false, Width = 134
        };

        private static void AddFilter(FlowLayoutPanel layout, string text, Control input)
        {
            var label = StaffStyle.Caption(text, 9F, true, StaffStyle.Muted);
            label.Dock = DockStyle.Top;
            label.Height = 18;
            input.Location = new Point(0, 19);
            input.AccessibleName = text;
            var field = new Panel { Width = input.Width, Height = 46, Margin = new Padding(0, 0, 10, 0) };
            field.Controls.Add(input);
            field.Controls.Add(label);
            layout.Controls.Add(field);
        }
    }
}
