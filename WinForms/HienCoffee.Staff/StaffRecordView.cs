
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class StaffRecord
    {
        public StaffRecord(string[] values, string[] source = null, object data = null)
        {
            Values = values;
            Source = source ?? values;
            Data = data;
        }

        public string[] Values { get; }
        public string[] Source { get; }
        public object Data { get; }
        public bool HasWarning { get; set; }
    }

    internal sealed class StaffTableAction
    {
        public StaffTableAction(string title, Action<StaffRecord> invoke, Func<StaffRecord, bool> visible = null,
            Func<StaffRecord, string> caption = null)
        {
            Title = title;
            Invoke = invoke;
            Visible = visible ?? (row => true);
            Caption = caption ?? (row => title);
        }

        public string Title { get; }
        public Action<StaffRecord> Invoke { get; }
        public Func<StaffRecord, bool> Visible { get; }
        public Func<StaffRecord, string> Caption { get; }
    }

    internal sealed class StaffRecordView : UserControl
    {
        private readonly DataGridView grid = new DataGridView
        {
            Dock = DockStyle.Fill, ReadOnly = true, AllowUserToAddRows = false, AllowUserToDeleteRows = false,
            RowHeadersVisible = false, MultiSelect = false, SelectionMode = DataGridViewSelectionMode.FullRowSelect,
            AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill, AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells,
            Margin = new Padding(0), ShowCellToolTips = true
        };
        private readonly FlowLayoutPanel filters = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill, WrapContents = false, Margin = new Padding(0), Padding = new Padding(2, 4, 2, 1)
        };
        private readonly TableLayoutPanel layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Margin = new Padding(0)
        };
        private readonly Button previous = StaffStyle.ActionButton("Trang trước");
        private readonly Button next = StaffStyle.ActionButton("Trang sau");
        private readonly Label pageLabel = StaffStyle.Caption("", 9F, false, StaffStyle.Muted);
        private readonly Label empty;
        private readonly Label scrollHint = StaffStyle.Caption("Cuộn ngang để xem thêm cột", 9F, false, StaffStyle.Muted);
        private readonly ContextMenuStrip actionMenu = new ContextMenuStrip();
        private DataGridViewButtonColumn compactActions;
        private bool layingOutColumns;
        private bool layoutQueued;
        private readonly StaffCard card;
        private readonly FlowLayoutPanel footer;
        private readonly int pageSize;
        private readonly StaffTableAction[] actions;
        private string linkHeader;
        private StaffTableAction[] cellLinks;
        private readonly List<Predicate<StaffRecord>> predicates = new List<Predicate<StaffRecord>>();
        private readonly Dictionary<ComboBox, Func<StaffRecord, string>> options = new Dictionary<ComboBox, Func<StaffRecord, string>>();
        private StaffRecord[] records = new StaffRecord[0];
        private string[] columns = new string[0];
        private int page = 1;
        private bool binding;
        private bool compact;
        private bool stockLayout;
        private int bodyHeight = 112;
        private TextBox search;
        private Panel searchContainer;

        public StaffRecordView(int pageSize, string emptyText, params StaffTableAction[] actions)
        {
            this.pageSize = pageSize;
            this.actions = actions;
            Dock = DockStyle.Fill;
            Margin = new Padding(0);
            BackColor = StaffStyle.Paper;
            empty = StaffStyle.Caption(emptyText, 10F, false, StaffStyle.Muted);
            empty.TextAlign = ContentAlignment.MiddleCenter;
            empty.Visible = false;
            var table = new Panel { Dock = DockStyle.Fill, Margin = new Padding(0), BackColor = Color.White };
            table.Controls.Add(grid);
            table.Controls.Add(empty);
            footer = new FlowLayoutPanel
            {
                Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft, Margin = new Padding(0), Padding = new Padding(0, 5, 0, 0)
            };
            pageLabel.Dock = DockStyle.None;
            pageLabel.AutoSize = true;
            pageLabel.Margin = new Padding(8, 8, 10, 0);
            footer.Controls.Add(next);
            footer.Controls.Add(pageLabel);
            footer.Controls.Add(previous);
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 0F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 0F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, pageSize > 0 ? 39F : 0F));
            layout.Controls.Add(filters, 0, 0);
            layout.Controls.Add(table, 0, 1);
            layout.Controls.Add(scrollHint, 0, 2);
            layout.Controls.Add(footer, 0, 3);
            card = new StaffCard { Dock = DockStyle.Fill, Padding = new Padding(10, 8, 10, 7), Margin = new Padding(0) };
            card.Controls.Add(layout);
            Controls.Add(card);

            StaffStyle.StyleGrid(grid);
            grid.ColumnHeadersHeight = 39;
            grid.ColumnHeadersDefaultCellStyle.WrapMode = DataGridViewTriState.True;
            grid.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.AutoSize;
            grid.ClientSizeChanged += QueueGridLayout;
            grid.VisibleChanged += QueueGridLayout;
            Disposed += (sender, args) => actionMenu.Dispose();
            grid.ColumnHeadersDefaultCellStyle.BackColor = Color.White;
            grid.ColumnHeadersDefaultCellStyle.ForeColor = StaffStyle.Espresso;
            grid.AlternatingRowsDefaultCellStyle.BackColor = Color.White;
            grid.RowTemplate.MinimumHeight = 46;
            grid.CellContentClick += OpenAction;
            grid.CellPainting += PaintStatus;
            grid.CellPainting += PaintAction;
            previous.Click += (sender, args) => { page--; Render(); };
            next.Click += (sender, args) => { page++; Render(); };
            filters.SizeChanged += (sender, args) => FitSearch();
        }

        public void FitContent()
        {
            compact = true;
            FitCard();
        }

        public void UseCellLinks(string header, params StaffTableAction[] links)
        {
            linkHeader = header;
            cellLinks = links;
        }

        public void UseStockLayout()
        {
            stockLayout = true;
        }

        public void AddSearch(string title, Func<StaffRecord, string> value)
        {
            search = new TextBox { Width = 240, AccessibleName = title };
            predicates.Add(row => MenuPreviewCatalog.SearchKey(value(row) ?? "").Contains(MenuPreviewCatalog.SearchKey(search.Text)));
            search.TextChanged += (sender, args) => FilterChanged();
            AddFilter(title, search);
        }

        public ComboBox AddChoice(string title, string all, Func<StaffRecord, string> value, params string[] choices)
        {
            var filter = new ComboBox { AccessibleName = title, DropDownStyle = ComboBoxStyle.DropDownList, Width = 151 };
            filter.Items.Add(all);
            filter.Items.AddRange(choices);
            filter.SelectedIndex = 0;
            if (choices.Length == 0) options.Add(filter, value);
            predicates.Add(row => filter.SelectedIndex <= 0 || value(row) == (string)filter.SelectedItem);
            filter.SelectedIndexChanged += (sender, args) => FilterChanged();
            AddFilter(title, filter);
            return filter;
        }

        public void AddPredicate(Predicate<StaffRecord> predicate)
        {
            predicates.Add(predicate);
        }

        public void FilterChanged()
        {
            if (binding) return;
            page = 1;
            Render();
        }

        public void Bind(string[] headers, IEnumerable<StaffRecord> source)
        {
            if (!headers.SequenceEqual(columns))
            {
                columns = headers;
                SetColumns();
            }
            records = source.ToArray();
            if (stockLayout) SizeStockColumns();
            else SizeTextColumns();
            binding = true;
            try
            {
                foreach (var filter in options)
                {
                    var original = filter.Key.SelectedItem;
                    object first = filter.Key.Items[0];
                    filter.Key.Items.Clear();
                    filter.Key.Items.Add(first);
                    filter.Key.Items.AddRange(records.Select(filter.Value).Where(label => !string.IsNullOrWhiteSpace(label))
                        .Distinct().OrderBy(label => label, StringComparer.CurrentCulture).ToArray());
                    filter.Key.SelectedItem = original;
                    if (filter.Key.SelectedIndex < 0) filter.Key.SelectedIndex = 0;
                }
            }
            finally { binding = false; }

            Render();
        }

        public StaffRecord[] Matching => records.Where(record => predicates.All(filter => filter(record))).ToArray();

        private void AddFilter(string title, Control input)
        {
            var container = new Panel { Width = input.Width, Height = 54, Margin = new Padding(0, 0, 8, 0) };
            var label = StaffStyle.Caption(title, 9F, false, StaffStyle.Muted);
            label.Dock = DockStyle.Top;
            label.Height = 18;
            var frame = StaffStyle.InputFrame(input);
            frame.Dock = DockStyle.Bottom;
            container.Controls.Add(frame);
            container.Controls.Add(label);
            filters.Controls.Add(container);
            if (input == search) searchContainer = container;
            layout.RowStyles[0].Height = 64;
            FitSearch();
            FitCard();
        }

        private void FitSearch()
        {
            if (searchContainer == null) return;
            int rest = filters.Controls.Cast<Control>().Where(control => control != searchContainer)
                .Sum(control => control.Width + control.Margin.Horizontal);
            searchContainer.Width = Math.Max(110, filters.ClientSize.Width - rest - filters.Padding.Horizontal - 10);
        }

        private void SetColumns()
        {
            compactActions = null;
            grid.Columns.Clear();
            foreach (string header in columns)
            {
                var measure = TextRenderer.MeasureText(header, grid.Font);
                grid.Columns.Add(new DataGridViewTextBoxColumn
                {
                    HeaderText = header, SortMode = DataGridViewColumnSortMode.NotSortable, MinimumWidth = Math.Max(86, measure.Width + 16)
                });
            }
            for (int index = 0; index < actions.Length; index++)
                grid.Columns.Add(new DataGridViewButtonColumn
                {
                    HeaderText = index == actions.Length - 1 ? "Thao tác" : "", FlatStyle = FlatStyle.Flat, AutoSizeMode = DataGridViewAutoSizeColumnMode.None,
                    Width = Math.Max(92, TextRenderer.MeasureText(actions[index].Title, grid.Font).Width + 22)
                });
            if (actions.Length > 0)
            {
                compactActions = new DataGridViewButtonColumn
                {
                    HeaderText = "Thao tác", FlatStyle = FlatStyle.Flat, Width = 104,
                    AutoSizeMode = DataGridViewAutoSizeColumnMode.None, Visible = false
                };
                grid.Columns.Add(compactActions);
                compactActions.DisplayIndex = 0;
                compactActions.Frozen = true;
            }
        }

        private void QueueGridLayout(object sender, EventArgs e)
        {
            // Changing columns during a parent resize can re-enter the grid's scrollbar layout.
            if (layoutQueued || !IsHandleCreated || IsDisposed || !grid.Visible) return;
            layoutQueued = true;
            BeginInvoke((Action)(() =>
            {
                layoutQueued = false;
                if (IsDisposed || !grid.Visible || grid.Height <= 1 || grid.Width <= 1) return;
                LayoutColumns();
                grid.Invalidate();
            }));
        }

        private void LayoutColumns()
        {
            if (layingOutColumns || columns.Length == 0 || grid.Columns.Count < columns.Length + actions.Length || (actions.Length > 0 && compactActions == null)) return;
            layingOutColumns = true;
            try
            {
                int available = grid.ClientSize.Width - SystemInformation.VerticalScrollBarWidth;
                var rows = grid.Rows.Cast<DataGridViewRow>().Select(row => (StaffRecord)row.Tag).ToArray();
                var actionWidths = Enumerable.Range(0, actions.Length).Select(index =>
                    rows.Any(row => row != null && actions[index].Visible(row)) ? grid.Columns[columns.Length + index].Width : 0).ToArray();
                int dataWidth = grid.Columns.Cast<DataGridViewColumn>().Take(columns.Length).Sum(column => column.MinimumWidth);
                bool useMenu = actionWidths.Any(actionWidth => actionWidth > 0) && dataWidth + actionWidths.Sum() > available;
                if (compactActions != null && compactActions.Visible != useMenu)
                {
                    grid.CurrentCell = null;
                    compactActions.Visible = useMenu;
                }
                for (int index = 0; index < actionWidths.Length; index++)
                    grid.Columns[columns.Length + index].Visible = !useMenu && actionWidths[index] > 0;

                int width = dataWidth + (useMenu ? compactActions.Width : actionWidths.Sum());
                bool overflow = rows.Length > 0 && width > available;
                layout.RowStyles[2].Height = overflow ? 23F : 0F;
                scrollHint.Visible = overflow;
                FitCard();
            }
            finally { layingOutColumns = false; }
        }

        private void SizeTextColumns()
        {
            for (int index = 0; index < columns.Length; index++)
            {
                var column = grid.Columns[index];
                string header = columns[index];
                if (header != linkHeader && header != "Nguyên liệu" && header != "Chứng từ" && header != "Liên kết nghiệp vụ") continue;
                var words = records.SelectMany(row => (row.Values[index] ?? "").Split(
                    new[] { ' ', '\r', '\n', '\t' }, StringSplitOptions.RemoveEmptyEntries));
                int textWidth = words.Append(header).Distinct().Max(word => TextRenderer.MeasureText(word, grid.Font).Width);
                column.MinimumWidth = Math.Max(105, Math.Min(340, textWidth + grid.DefaultCellStyle.Padding.Horizontal + 14));
                column.FillWeight = header == "Liên kết nghiệp vụ" ? 145 : 195;
            }
        }

        private void SizeStockColumns()
        {
            var nameColumn = grid.Columns[0];
            if (nameColumn.AutoSizeMode != DataGridViewAutoSizeColumnMode.None)
            {
                nameColumn.AutoSizeMode = DataGridViewAutoSizeColumnMode.None;
                nameColumn.Frozen = true;
            }

            using (var graphics = grid.CreateGraphics())
            {
                int padding = grid.DefaultCellStyle.Padding.Horizontal + 16;
                for (int index = 0; index < columns.Length; index++)
                {
                    var column = grid.Columns[index];
                    Font font = column.InheritedStyle.Font ?? grid.Font;
                    Font headingFont = grid.ColumnHeadersDefaultCellStyle.Font ?? grid.Font;
                    int headingWidth = TextRenderer.MeasureText(graphics, columns[index], headingFont).Width;
                    var values = records.Select(row => row.Values[index] ?? "");
                    if (index == 0) values = values.SelectMany(value => value.Split((char[])null, StringSplitOptions.RemoveEmptyEntries));
                    int textWidth = values.Distinct().Select(value => TextRenderer.MeasureText(graphics, value, font).Width)
                        .DefaultIfEmpty(0).Max();

                    int minimum = index == 0 ? 208 : 62;
                    if (index == columns.Length - 1) textWidth += 12;
                    column.MinimumWidth = Math.Max(minimum, Math.Max(headingWidth, textWidth) + padding);
                    if (index == 0) column.Width = column.MinimumWidth;
                    else column.FillWeight = column.MinimumWidth;

                    if (index > 0 && index < columns.Length - 1)
                        column.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight;
                }
            }
        }

        private void Render()
        {
            if (columns.Length == 0) return;
            var results = Matching;
            int last = pageSize > 0 ? Math.Max(1, (results.Length + pageSize - 1) / pageSize) : 1;
            page = Math.Min(Math.Max(page, 1), last);
            var visible = pageSize <= 0 ? results : results.Skip((page - 1) * pageSize).Take(pageSize).ToArray();
            int linkIndex = linkHeader == null ? -1 : Array.IndexOf(columns, linkHeader);
            var rows = new DataGridViewRow[visible.Length];
            for (int rowIndex = 0; rowIndex < rows.Length; rowIndex++)
            {
                var item = visible[rowIndex];
                var row = (DataGridViewRow)grid.RowTemplate.Clone();
                row.CreateCells(grid, item.Values);
                row.Tag = item;
                if (item.HasWarning)
                {
                    var style = row.DefaultCellStyle;
                    style.BackColor = Color.FromArgb(255, 232, 232);
                    style.ForeColor = Color.FromArgb(161, 25, 32);
                    style.SelectionBackColor = Color.FromArgb(255, 203, 203);
                    style.SelectionForeColor = Color.FromArgb(128, 16, 24);
                }
                for (int column = 0; column < columns.Length; column++)
                    row.Cells[column].ToolTipText = item.Values[column];
                if (linkIndex >= 0)
                {
                    var link = cellLinks.FirstOrDefault(action => action.Visible(item));
                    if (link != null)
                    {
                        row.Cells[linkIndex] = new DataGridViewLinkCell
                        {
                            Value = item.Values[linkIndex], Tag = link,
                            ToolTipText = link.Caption(item) + Environment.NewLine + item.Values[linkIndex],
                            LinkColor = StaffStyle.Accent, ActiveLinkColor = StaffStyle.Espresso,
                            TrackVisitedState = false
                        };
                    }
                }
                for (int index = 0; index < actions.Length; index++)
                {
                    if (actions[index].Visible(item))
                    {
                        row.Cells[columns.Length + index].Value = actions[index].Caption(item);
                        row.Cells[compactActions.Index].Value = "Thao tác";
                    }
                    else row.Cells[columns.Length + index] = new DataGridViewTextBoxCell();
                }
                rows[rowIndex] = row;
            }
            var autoSizeRows = grid.AutoSizeRowsMode;
            grid.SuspendLayout();
            try
            {
                grid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.None;
                grid.Rows.Clear();
                if (rows.Length > 0) grid.Rows.AddRange(rows);
                grid.ClearSelection();
            }
            finally
            {
                grid.AutoSizeRowsMode = autoSizeRows;
                grid.ResumeLayout();
            }

            empty.Visible = visible.Length == 0;
            grid.Visible = visible.Length > 0;
            previous.Enabled = page > 1;
            next.Enabled = page < last;
            pageLabel.Text = "Trang " + page + " / " + last;
            layout.RowStyles[3].Height = last > 1 ? 39F : 0F;
            footer.Visible = last > 1;
            if (compact)
                bodyHeight = visible.Length == 0 ? 112 : grid.ColumnHeadersHeight + grid.Rows.Cast<DataGridViewRow>().Sum(row => row.Height)
                    + SystemInformation.HorizontalScrollBarHeight + 4;
            LayoutColumns();
        }

        private void FitCard()
        {
            if (!compact || card == null) return;
            int footerHeight = (int)(layout.RowStyles[2].Height + layout.RowStyles[3].Height);
            int contentHeight = bodyHeight + (int)layout.RowStyles[0].Height + footerHeight + card.Padding.Vertical;
            // Let DockStyle.Fill resize the whole control tree in one layout pass.
            // Setting Height during a grid resize can leave its children at the minimized size.
            card.MaximumSize = new Size(0, contentHeight);
        }

        private void OpenAction(object sender, DataGridViewCellEventArgs args)
        {
            if (args.RowIndex < 0 || args.ColumnIndex < 0 || !(grid.Rows[args.RowIndex].Tag is StaffRecord row)) return;
            int index = args.ColumnIndex - columns.Length;
            if (index < 0)
            {
                if (grid.Rows[args.RowIndex].Cells[args.ColumnIndex].Tag is StaffTableAction link && link.Visible(row))
                    link.Invoke(row);
                return;
            }
            if (compactActions != null && args.ColumnIndex == compactActions.Index)
            {
                var available = actions.Where(action => action.Visible(row)).ToArray();
                if (available.Length == 1)
                {
                    available[0].Invoke(row);
                    return;
                }
                if (available.Length == 0) return;
                foreach (var item in actionMenu.Items.Cast<ToolStripItem>().ToArray()) item.Dispose();
                actionMenu.Items.Clear();
                foreach (var action in available)
                    actionMenu.Items.Add(action.Caption(row), null, (menuItem, e) => action.Invoke(row));
                var cell = grid.GetCellDisplayRectangle(args.ColumnIndex, args.RowIndex, true);
                actionMenu.Show(grid, new Point(cell.Left, cell.Bottom));
            }
            else if (index < actions.Length && actions[index].Visible(row))
                actions[index].Invoke(row);
        }

        private void PaintAction(object sender, DataGridViewCellPaintingEventArgs args)
        {
            if (args.RowIndex < 0 || args.ColumnIndex < columns.Length || !(args.Value is string label)) return;
            args.Paint(args.ClipBounds, DataGridViewPaintParts.Background | DataGridViewPaintParts.Border | DataGridViewPaintParts.SelectionBackground);
            var cell = args.CellBounds;
            var font = args.CellStyle.Font ?? grid.Font;
            int height = Math.Min(cell.Height - 8, TextRenderer.MeasureText(label, font).Height + 12);
            int width = cell.Width - 14;
            if (height <= 0 || width <= 0) return;

            var bounds = new Rectangle(cell.X + 7, cell.Y + (cell.Height - height) / 2, width, height);
            bool focused = grid.Focused && grid.CurrentCellAddress == new Point(args.ColumnIndex, args.RowIndex);
            var drawing = args.Graphics.Save();
            args.Graphics.SetClip(args.ClipBounds, System.Drawing.Drawing2D.CombineMode.Intersect);
            StaffStyle.PaintFrame(args.Graphics, bounds, 7, focused ? StaffStyle.Cream : Color.White,
                focused ? StaffStyle.Accent : StaffStyle.ControlBorder);
            TextRenderer.DrawText(args.Graphics, label, font, bounds, StaffStyle.Espresso,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine |
                TextFormatFlags.EndEllipsis | TextFormatFlags.PreserveGraphicsClipping);
            args.Graphics.Restore(drawing);
            args.Handled = true;
        }

        private void PaintStatus(object sender, DataGridViewCellPaintingEventArgs args)
        {
            if (args.RowIndex < 0 || args.ColumnIndex < 0 || args.ColumnIndex >= columns.Length ||
                !(args.Value is string status) || status.Contains("\n")) return;
            string header = columns[args.ColumnIndex];
            if (header != "Trạng thái" && header != "Phiên hiện tại" && header != "Đối chiếu" && header != "Loại") return;
            var size = TextRenderer.MeasureText(status, grid.Font);
            if (size.Width + 18 > args.CellBounds.Width) return;

            bool positive = status == "Hoạt động" || status == "Đang mở" || status == "Đã ghi sổ" || status == "Khớp";
            Color background = positive ? Color.FromArgb(229, 241, 231) : StaffStyle.Cream;
            Color ink = positive ? Color.FromArgb(37, 84, 61) : StaffStyle.Espresso;
            var bounds = new Rectangle(args.CellBounds.X + 8, args.CellBounds.Y + (args.CellBounds.Height - 24) / 2, size.Width + 12, 24);
            args.Paint(args.ClipBounds, DataGridViewPaintParts.Background | DataGridViewPaintParts.Border | DataGridViewPaintParts.SelectionBackground);
            using (var path = StaffStyle.RoundedRectangle(bounds, 9))
            using (var brush = new SolidBrush(background))
                args.Graphics.FillPath(brush, path);
            TextRenderer.DrawText(args.Graphics, status, grid.Font, bounds, ink,
                TextFormatFlags.VerticalCenter | TextFormatFlags.HorizontalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPadding);
            args.Handled = true;
        }

    }
}
