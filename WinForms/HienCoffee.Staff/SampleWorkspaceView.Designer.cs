using System;
using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class SampleWorkspaceView
    {
        private TableLayoutPanel layout;
        private TableLayoutPanel toolbar;
        private TableLayoutPanel dateFilters;
        private Label searchLabel;
        private TextBox searchInput;
        private Label statusLabel;
        private ComboBox statusInput;
        private Label fromLabel;
        private DateTimePicker fromInput;
        private Label toLabel;
        private DateTimePicker toInput;
        private Label modeLabel;
        private ComboBox modeInput;
        private Label countLabel;
        private Button createButton;
        private Button exportButton;
        private Label summaryLabel;
        private Panel listPanel;
        private DataGridView workspaceGrid;
        private Label emptyLabel;
        private FlowLayoutPanel actionPanel;

        private void InitializeComponent()
        {
            this.layout = new TableLayoutPanel();
            this.toolbar = new TableLayoutPanel();
            this.dateFilters = new TableLayoutPanel();
            this.searchLabel = new Label();
            this.searchInput = new TextBox();
            this.statusLabel = new Label();
            this.statusInput = new ComboBox();
            this.fromLabel = new Label();
            this.fromInput = new DateTimePicker();
            this.toLabel = new Label();
            this.toInput = new DateTimePicker();
            this.modeLabel = new Label();
            this.modeInput = new ComboBox();
            this.countLabel = new Label();
            this.createButton = new Button();
            this.exportButton = new Button();
            this.summaryLabel = new Label();
            this.listPanel = new Panel();
            this.workspaceGrid = new DataGridView();
            this.emptyLabel = new Label();
            this.actionPanel = new FlowLayoutPanel();
            this.SuspendLayout();
            this.layout.SuspendLayout();
            this.toolbar.SuspendLayout();
            this.dateFilters.SuspendLayout();
            this.listPanel.SuspendLayout();

            this.layout.ColumnCount = 1;
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.layout.Controls.Add(this.toolbar, 0, 0);
            this.layout.Controls.Add(this.dateFilters, 0, 1);
            this.layout.Controls.Add(this.summaryLabel, 0, 2);
            this.layout.Controls.Add(this.listPanel, 0, 3);
            this.layout.Controls.Add(this.actionPanel, 0, 4);
            this.layout.Dock = DockStyle.Fill;
            this.layout.Name = "layout";
            this.layout.RowCount = 5;
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 70F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 59F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 0F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 0F));

            this.toolbar.BackColor = Color.White;
            this.toolbar.ColumnCount = 4;
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 66F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 34F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 164F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 103F));
            this.toolbar.Dock = DockStyle.Fill;
            this.toolbar.Margin = new Padding(0, 0, 0, 7);
            this.toolbar.Name = "toolbar";
            this.toolbar.Padding = new Padding(8, 3, 8, 6);
            this.toolbar.RowCount = 2;
            this.toolbar.RowStyles.Add(new RowStyle(SizeType.Absolute, 23F));
            this.toolbar.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.dateFilters.BackColor = Color.White;
            this.dateFilters.ColumnCount = 3;
            this.dateFilters.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 34F));
            this.dateFilters.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33F));
            this.dateFilters.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33F));
            this.dateFilters.Dock = DockStyle.Fill;
            this.dateFilters.Margin = new Padding(0, 0, 0, 7);
            this.dateFilters.Name = "dateFilters";
            this.dateFilters.Padding = new Padding(8, 3, 8, 6);
            this.dateFilters.RowCount = 2;
            this.dateFilters.RowStyles.Add(new RowStyle(SizeType.Absolute, 23F));
            this.dateFilters.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.toolbar.Controls.Add(this.searchLabel, 0, 0);
            this.toolbar.Controls.Add(this.searchInput, 0, 1);
            this.searchLabel.Dock = DockStyle.Fill;
            this.searchLabel.Name = "searchLabel";
            this.searchLabel.Text = "Tìm kiếm";
            this.searchInput.AccessibleName = "Tìm kiếm";
            this.searchInput.Dock = DockStyle.Top;
            this.searchInput.Margin = new Padding(3, 2, 7, 0);
            this.searchInput.Name = "searchInput";
            this.searchInput.MaxLength = 100;
            this.searchInput.TextChanged += new EventHandler(this.filter_Changed);

            this.toolbar.Controls.Add(this.statusLabel, 1, 0);
            this.toolbar.Controls.Add(this.statusInput, 1, 1);
            this.statusLabel.Dock = DockStyle.Fill;
            this.statusLabel.Name = "statusLabel";
            this.statusLabel.Text = "Trạng thái";
            this.statusInput.AccessibleName = "Trạng thái";
            this.statusInput.Dock = DockStyle.Top;
            this.statusInput.Margin = new Padding(3, 2, 7, 0);
            this.statusInput.Name = "statusInput";
            this.statusInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.statusInput.SelectedIndexChanged += new EventHandler(this.filter_Changed);

            this.dateFilters.Controls.Add(this.fromLabel, 0, 0);
            this.dateFilters.Controls.Add(this.fromInput, 0, 1);
            this.fromLabel.Dock = DockStyle.Fill;
            this.fromLabel.Name = "fromLabel";
            this.fromLabel.Text = "Từ ngày";
            this.fromInput.AccessibleName = "Từ ngày";
            this.fromInput.Dock = DockStyle.Top;
            this.fromInput.Margin = new Padding(3, 2, 7, 0);
            this.fromInput.Name = "fromInput";
            this.fromInput.Format = DateTimePickerFormat.Custom;
            this.fromInput.CustomFormat = "dd/MM/yyyy";
            this.fromInput.ShowCheckBox = true;
            this.fromInput.ValueChanged += new EventHandler(this.filter_Changed);

            this.dateFilters.Controls.Add(this.toLabel, 1, 0);
            this.dateFilters.Controls.Add(this.toInput, 1, 1);
            this.toLabel.Dock = DockStyle.Fill;
            this.toLabel.Name = "toLabel";
            this.toLabel.Text = "Đến ngày";
            this.toInput.AccessibleName = "Đến ngày";
            this.toInput.Dock = DockStyle.Top;
            this.toInput.Margin = new Padding(3, 2, 7, 0);
            this.toInput.Name = "toInput";
            this.toInput.Format = DateTimePickerFormat.Custom;
            this.toInput.CustomFormat = "dd/MM/yyyy";
            this.toInput.ShowCheckBox = true;
            this.toInput.ValueChanged += new EventHandler(this.filter_Changed);

            this.dateFilters.Controls.Add(this.modeLabel, 2, 0);
            this.dateFilters.Controls.Add(this.modeInput, 2, 1);
            this.modeLabel.Dock = DockStyle.Fill;
            this.modeLabel.Name = "modeLabel";
            this.modeLabel.Text = "Phạm vi";
            this.modeInput.AccessibleName = "Phạm vi";
            this.modeInput.Dock = DockStyle.Top;
            this.modeInput.Margin = new Padding(3, 2, 7, 0);
            this.modeInput.Name = "modeInput";
            this.modeInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.modeInput.Items.AddRange(new object[] { "Thực tế · mẫu", "Mô phỏng" });
            this.modeInput.SelectedIndexChanged += new EventHandler(this.filter_Changed);

            this.toolbar.Controls.Add(this.countLabel, 2, 0);
            this.toolbar.SetColumnSpan(this.countLabel, 2);
            this.toolbar.Controls.Add(this.createButton, 2, 1);
            this.toolbar.Controls.Add(this.exportButton, 3, 1);
            this.countLabel.Dock = DockStyle.Fill;
            this.countLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.countLabel.Name = "countLabel";
            this.countLabel.TextAlign = ContentAlignment.MiddleRight;

            this.createButton.BackColor = Color.FromArgb(62, 39, 35);
            this.createButton.Dock = DockStyle.Fill;
            this.createButton.FlatStyle = FlatStyle.Flat;
            this.createButton.ForeColor = Color.White;
            this.createButton.Margin = new Padding(1, 0, 4, 0);
            this.createButton.Name = "createButton";
            this.createButton.Text = "Thêm";
            this.createButton.UseVisualStyleBackColor = false;
            this.createButton.Click += new EventHandler(this.createButton_Click);

            this.exportButton.BackColor = Color.White;
            this.exportButton.Dock = DockStyle.Fill;
            this.exportButton.FlatStyle = FlatStyle.Flat;
            this.exportButton.ForeColor = Color.FromArgb(62, 39, 35);
            this.exportButton.Margin = new Padding(1, 0, 4, 0);
            this.exportButton.Name = "exportButton";
            this.exportButton.Text = "Xuất CSV";
            this.exportButton.UseVisualStyleBackColor = false;
            this.exportButton.Click += new EventHandler(this.exportButton_Click);

            this.summaryLabel.BackColor = Color.FromArgb(245, 240, 232);
            this.summaryLabel.Dock = DockStyle.Fill;
            this.summaryLabel.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            this.summaryLabel.Margin = new Padding(0, 0, 0, 7);
            this.summaryLabel.Name = "summaryLabel";
            this.summaryLabel.Padding = new Padding(10, 4, 8, 4);
            this.summaryLabel.TextAlign = ContentAlignment.MiddleLeft;

            this.listPanel.BackColor = Color.White;
            this.listPanel.Controls.Add(this.workspaceGrid);
            this.listPanel.Controls.Add(this.emptyLabel);
            this.listPanel.Dock = DockStyle.Fill;
            this.listPanel.Margin = new Padding(0);
            this.listPanel.Name = "listPanel";

            this.workspaceGrid.AllowUserToAddRows = false;
            this.workspaceGrid.AllowUserToDeleteRows = false;
            this.workspaceGrid.AllowUserToResizeRows = false;
            this.workspaceGrid.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(251, 248, 243);
            this.workspaceGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            this.workspaceGrid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
            this.workspaceGrid.BackgroundColor = Color.White;
            this.workspaceGrid.BorderStyle = BorderStyle.None;
            this.workspaceGrid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(245, 240, 232);
            this.workspaceGrid.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(62, 39, 35);
            this.workspaceGrid.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.AutoSize;
            this.workspaceGrid.DefaultCellStyle.Padding = new Padding(5, 5, 5, 5);
            this.workspaceGrid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(244, 232, 220);
            this.workspaceGrid.DefaultCellStyle.SelectionForeColor = Color.FromArgb(62, 39, 35);
            this.workspaceGrid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            this.workspaceGrid.Dock = DockStyle.Fill;
            this.workspaceGrid.EnableHeadersVisualStyles = false;
            this.workspaceGrid.GridColor = Color.FromArgb(228, 217, 203);
            this.workspaceGrid.MultiSelect = false;
            this.workspaceGrid.Name = "workspaceGrid";
            this.workspaceGrid.ReadOnly = true;
            this.workspaceGrid.RowHeadersVisible = false;
            this.workspaceGrid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            this.workspaceGrid.CurrentCellChanged += new EventHandler(this.selection_Changed);

            this.emptyLabel.Dock = DockStyle.Fill;
            this.emptyLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.emptyLabel.Name = "emptyLabel";
            this.emptyLabel.TextAlign = ContentAlignment.MiddleCenter;
            this.emptyLabel.Visible = false;

            this.actionPanel.AutoScroll = true;
            this.actionPanel.Dock = DockStyle.Fill;
            this.actionPanel.Margin = new Padding(0);
            this.actionPanel.Name = "actionPanel";
            this.actionPanel.WrapContents = false;

            this.AutoScaleMode = AutoScaleMode.Inherit;
            this.Controls.Add(this.layout);
            this.Name = "SampleWorkspaceView";
            this.Size = new Size(848, 540);
            this.listPanel.ResumeLayout(false);
            this.dateFilters.ResumeLayout(false);
            this.dateFilters.PerformLayout();
            this.toolbar.ResumeLayout(false);
            this.toolbar.PerformLayout();
            this.layout.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
