using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class SampleWorkspaceView : UserControl
    {
        private SamplePage page;
        private SampleRow[] visibleRows = new SampleRow[0];
        private string pageKey;
        private bool binding;

        public SampleWorkspaceView()
        {
            InitializeComponent();
            fromInput.Value = toInput.Value = SampleOperations.Day;
        }

        internal void BindPage(string key, SamplePage page)
        {
            binding = true;
            bool samePage = pageKey == key;
            pageKey = key;
            this.page = page;
            workspaceGrid.Columns.Clear();
            foreach (string title in page.Columns)
            {
                workspaceGrid.Columns.Add(new DataGridViewTextBoxColumn
                {
                    HeaderText = title, SortMode = DataGridViewColumnSortMode.NotSortable,
                    MinimumWidth = Math.Min(145, Math.Max(76, title.Length * 6 + 16))
                });
            }

            if (!samePage)
            {
                searchInput.Clear();
                fromInput.Checked = false;
                toInput.Checked = false;
                modeInput.SelectedIndex = 0;
            }
            SetStatusChoices(samePage);
            dateFilters.Visible = page.FilterDates || page.FilterMode;
            fromInput.Visible = fromLabel.Visible = page.FilterDates;
            toInput.Visible = toLabel.Visible = page.FilterDates;
            modeInput.Visible = modeLabel.Visible = page.FilterMode;
            createButton.Text = page.Create?.Label ?? "";
            exportButton.Visible = page.Export;
            layout.RowStyles[1].Height = page.FilterDates || page.FilterMode ? 59 : 0;
            layout.RowStyles[2].Height = page.Summary != null ? 55 : 0;
            binding = false;
            RefreshRows();
        }

        private void SetStatusChoices(bool preserveSelection)
        {
            string previous = preserveSelection ? statusInput.Text : "";
            var statuses = page.Rows().Select(row => row.Status).Where(status => !string.IsNullOrEmpty(status))
                .Distinct().OrderBy(status => status, MenuPreviewCatalog.NameComparer);
            statusInput.Items.Clear();
            statusInput.Items.Add("Tất cả");
            statusInput.Items.AddRange(statuses.ToArray());
            statusInput.SelectedIndex = Math.Max(0, statusInput.Items.IndexOf(previous));
            statusLabel.Text = page.FilterLabel;
            statusInput.AccessibleName = page.FilterLabel;
            statusLabel.Visible = statusInput.Visible = statusInput.Items.Count > 1;
        }

        private void filter_Changed(object sender, EventArgs e)
        {
            if (!binding && page != null)
            {
                RefreshRows();
            }
        }

        private void RefreshRows()
        {
            if (page == null)
            {
                return;
            }

            object selected = (workspaceGrid.CurrentRow?.Tag as SampleRow)?.Record;
            string query = MenuPreviewCatalog.SearchKey(searchInput.Text);
            string status = statusInput.SelectedIndex <= 0 ? null : statusInput.Text;
            createButton.Visible = page.Create != null && (!page.FilterMode || modeInput.SelectedIndex == 0);
            bool invalidDates = page.FilterDates && fromInput.Checked && toInput.Checked && fromInput.Value.Date > toInput.Value.Date;
            var filtered = invalidDates ? Enumerable.Empty<SampleRow>() : page.Rows().Where(row =>
                (status == null || row.Status == status) &&
                (query.Length == 0 || row.Cells.Any(cell => MenuPreviewCatalog.SearchKey(cell ?? "").Contains(query))) &&
                (!page.FilterDates || !fromInput.Checked || row.Date?.Date >= fromInput.Value.Date) &&
                (!page.FilterDates || !toInput.Checked || row.Date?.Date <= toInput.Value.Date) &&
                (!page.FilterMode || row.Simulated == (modeInput.SelectedIndex == 1)));
            visibleRows = filtered.ToArray();

            binding = true;
            workspaceGrid.Rows.Clear();
            DataGridViewRow active = null;
            foreach (SampleRow row in visibleRows)
            {
                int index = workspaceGrid.Rows.Add(row.Cells.Cast<object>().ToArray());
                workspaceGrid.Rows[index].Tag = row;
                if (selected != null && row.Record == selected)
                {
                    active = workspaceGrid.Rows[index];
                }
            }

            if (active != null)
            {
                workspaceGrid.CurrentCell = active.Cells[0];
            }
            binding = false;

            workspaceGrid.Visible = visibleRows.Length != 0;
            emptyLabel.Visible = visibleRows.Length == 0;
            emptyLabel.Text = invalidDates ? "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc." : "Không có bản ghi phù hợp";
            countLabel.Text = visibleRows.Length + " bản ghi mẫu";
            exportButton.Enabled = visibleRows.Length > 0;
            summaryLabel.Text = page.Summary == null || invalidDates
                ? "" : string.Join("     •     ", page.Summary(visibleRows));
            UpdateActions();
        }

        private void selection_Changed(object sender, EventArgs e)
        {
            if (!binding)
            {
                UpdateActions();
            }
        }

        private void UpdateActions()
        {
            actionPanel.SuspendLayout();
            while (actionPanel.Controls.Count != 0)
            {
                actionPanel.Controls[0].Dispose();
            }

            var selected = workspaceGrid.CurrentRow?.Tag as SampleRow;
            if (selected != null && page?.Actions != null)
            {
                foreach (SampleAction action in page.Actions(selected))
                {
                    var button = new Button
                    {
                        AutoSize = true, Height = 32, Text = action.Label, FlatStyle = FlatStyle.Flat,
                        Margin = new Padding(0, 5, 7, 0), Padding = new Padding(8, 0, 8, 0),
                        BackColor = action.Primary ? Color.FromArgb(62, 39, 35) : Color.White,
                        ForeColor = action.Primary ? Color.White : Color.FromArgb(62, 39, 35)
                    };
                    button.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
                    button.Click += (sender, args) => Execute(action);
                    actionPanel.Controls.Add(button);
                }
            }

            layout.RowStyles[4].Height = actionPanel.Controls.Count == 0 ? 0 : 48;
            actionPanel.ResumeLayout();
        }

        private void createButton_Click(object sender, EventArgs e)
        {
            Execute(page.Create);
        }

        private void Execute(SampleAction action)
        {
            if (action?.Execute(FindForm()) != true)
            {
                return;
            }

            binding = true;
            SetStatusChoices(true);
            binding = false;
            RefreshRows();
        }

        internal void WriteCsv(string path)
        {
            using (var writer = new StreamWriter(path, false, new UTF8Encoding(true)))
            {
                writer.WriteLine(string.Join(",", page.Columns.Select(CsvCell)));
                foreach (SampleRow row in visibleRows)
                {
                    writer.WriteLine(string.Join(",", (row.CsvCells ?? row.Cells).Select(CsvCell)));
                }
            }
        }

        private static string CsvCell(string raw)
        {
            string value = raw ?? "";
            if (value.Length > 0 && "=+-@\t\r".IndexOf(value[0]) >= 0 &&
                !long.TryParse(value, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out _))
            {
                value = "'" + value;
            }
            return "\"" + value.Replace("\"", "\"\"") + "\"";
        }

        private void exportButton_Click(object sender, EventArgs e)
        {
            using (var dialog = new SaveFileDialog { Filter = "Tệp CSV (*.csv)|*.csv", FileName = pageKey + "-mau.csv" })
            {
                if (dialog.ShowDialog(FindForm()) != DialogResult.OK)
                {
                    return;
                }

                try
                {
                    WriteCsv(dialog.FileName);
                    countLabel.Text = "Đã xuất " + visibleRows.Length + " bản ghi mẫu";
                }
                catch (IOException) { countLabel.Text = "Chưa lưu được tệp CSV."; }
                catch (UnauthorizedAccessException) { countLabel.Text = "Thư mục đã chọn không cho phép lưu."; }
            }
        }
    }
}
