using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class CategoriesView
    {
        private TableLayoutPanel layout;
        private TableLayoutPanel toolbar;
        private Label searchLabel;
        private TextBox searchInput;
        private Label statusLabel;
        private ComboBox statusFilter;
        private Label resultLabel;
        private Button addButton;
        private Panel listPanel;
        private DataGridView categoryGrid;
        private DataGridViewTextBoxColumn nameColumn;
        private DataGridViewTextBoxColumn activeColumn;
        private DataGridViewButtonColumn editColumn;
        private Label emptyState;

        private void InitializeComponent()
        {
            this.layout = new TableLayoutPanel();
            this.toolbar = new TableLayoutPanel();
            this.searchLabel = new Label();
            this.searchInput = new TextBox();
            this.statusLabel = new Label();
            this.statusFilter = new ComboBox();
            this.resultLabel = new Label();
            this.addButton = new Button();
            this.listPanel = new Panel();
            this.categoryGrid = new DataGridView();
            this.nameColumn = new DataGridViewTextBoxColumn();
            this.activeColumn = new DataGridViewTextBoxColumn();
            this.editColumn = new DataGridViewButtonColumn();
            this.emptyState = new Label();
            this.SuspendLayout();
            this.layout.SuspendLayout();
            this.toolbar.SuspendLayout();
            this.listPanel.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)this.categoryGrid).BeginInit();

            this.layout.ColumnCount = 1;
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.layout.Controls.Add(this.toolbar, 0, 0);
            this.layout.Controls.Add(this.listPanel, 0, 1);
            this.layout.Dock = DockStyle.Fill;
            this.layout.Name = "layout";
            this.layout.RowCount = 2;
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 76F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.toolbar.BackColor = Color.White;
            this.toolbar.ColumnCount = 3;
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 68F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 32F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 147F));
            this.toolbar.Controls.Add(this.searchLabel, 0, 0);
            this.toolbar.Controls.Add(this.statusLabel, 1, 0);
            this.toolbar.Controls.Add(this.resultLabel, 2, 0);
            this.toolbar.Controls.Add(this.searchInput, 0, 1);
            this.toolbar.Controls.Add(this.statusFilter, 1, 1);
            this.toolbar.Controls.Add(this.addButton, 2, 1);
            this.toolbar.Dock = DockStyle.Fill;
            this.toolbar.Margin = new Padding(0, 0, 0, 9);
            this.toolbar.Name = "toolbar";
            this.toolbar.Padding = new Padding(11, 5, 10, 7);
            this.toolbar.RowCount = 2;
            this.toolbar.RowStyles.Add(new RowStyle(SizeType.Absolute, 23F));
            this.toolbar.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.searchLabel.Dock = DockStyle.Fill;
            this.searchLabel.Name = "searchLabel";
            this.searchLabel.Text = "Tìm danh mục";

            this.searchInput.AccessibleName = "Tìm danh mục";
            this.searchInput.Dock = DockStyle.Top;
            this.searchInput.Margin = new Padding(3, 3, 9, 0);
            this.searchInput.MaxLength = 100;
            this.searchInput.Name = "searchInput";

            this.statusLabel.Dock = DockStyle.Fill;
            this.statusLabel.Name = "statusLabel";
            this.statusLabel.Text = "Lọc trạng thái";

            this.statusFilter.AccessibleName = "Lọc trạng thái";
            this.statusFilter.Dock = DockStyle.Top;
            this.statusFilter.DropDownStyle = ComboBoxStyle.DropDownList;
            this.statusFilter.Items.AddRange(new object[] { "Mọi trạng thái", "Hoạt động", "Đã ngừng" });
            this.statusFilter.Margin = new Padding(3, 3, 10, 0);
            this.statusFilter.Name = "statusFilter";

            this.resultLabel.Dock = DockStyle.Fill;
            this.resultLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.resultLabel.Name = "resultLabel";
            this.resultLabel.TextAlign = ContentAlignment.MiddleRight;

            this.addButton.BackColor = Color.FromArgb(62, 39, 35);
            this.addButton.Dock = DockStyle.Fill;
            this.addButton.FlatAppearance.BorderSize = 0;
            this.addButton.FlatStyle = FlatStyle.Flat;
            this.addButton.ForeColor = Color.White;
            this.addButton.Margin = new Padding(0);
            this.addButton.Name = "addButton";
            this.addButton.Text = "+ Thêm danh mục";
            this.addButton.UseVisualStyleBackColor = false;
            this.addButton.Click += new System.EventHandler(this.addButton_Click);

            this.listPanel.BackColor = Color.White;
            this.listPanel.Controls.Add(this.categoryGrid);
            this.listPanel.Controls.Add(this.emptyState);
            this.listPanel.Dock = DockStyle.Fill;
            this.listPanel.Margin = new Padding(0);
            this.listPanel.Name = "listPanel";

            this.categoryGrid.AccessibleName = "Danh sách danh mục thực đơn";
            this.categoryGrid.AllowUserToAddRows = false;
            this.categoryGrid.AllowUserToDeleteRows = false;
            this.categoryGrid.AllowUserToResizeRows = false;
            this.categoryGrid.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(251, 248, 243);
            this.categoryGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            this.categoryGrid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
            this.categoryGrid.BackgroundColor = Color.White;
            this.categoryGrid.BorderStyle = BorderStyle.None;
            this.categoryGrid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(245, 240, 232);
            this.categoryGrid.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(62, 39, 35);
            this.categoryGrid.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.AutoSize;
            this.categoryGrid.Columns.AddRange(new DataGridViewColumn[] { this.nameColumn, this.activeColumn, this.editColumn });
            this.categoryGrid.DefaultCellStyle.Padding = new Padding(6, 7, 6, 7);
            this.categoryGrid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(244, 232, 220);
            this.categoryGrid.DefaultCellStyle.SelectionForeColor = Color.FromArgb(62, 39, 35);
            this.categoryGrid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            this.categoryGrid.Dock = DockStyle.Fill;
            this.categoryGrid.EnableHeadersVisualStyles = false;
            this.categoryGrid.GridColor = Color.FromArgb(228, 217, 203);
            this.categoryGrid.MultiSelect = false;
            this.categoryGrid.Name = "categoryGrid";
            this.categoryGrid.ReadOnly = true;
            this.categoryGrid.RowHeadersVisible = false;
            this.categoryGrid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            this.categoryGrid.CellContentClick += new DataGridViewCellEventHandler(this.categoryGrid_CellContentClick);

            this.nameColumn.FillWeight = 60F;
            this.nameColumn.HeaderText = "Tên danh mục";
            this.nameColumn.Name = "nameColumn";
            this.nameColumn.SortMode = DataGridViewColumnSortMode.NotSortable;

            this.activeColumn.FillWeight = 25F;
            this.activeColumn.HeaderText = "Trạng thái";
            this.activeColumn.Name = "activeColumn";
            this.activeColumn.SortMode = DataGridViewColumnSortMode.NotSortable;

            this.editColumn.FillWeight = 15F;
            this.editColumn.FlatStyle = FlatStyle.Flat;
            this.editColumn.HeaderText = "Thao tác";
            this.editColumn.Name = "editColumn";
            this.editColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.editColumn.Text = "Sửa";
            this.editColumn.UseColumnTextForButtonValue = true;

            this.emptyState.Dock = DockStyle.Fill;
            this.emptyState.ForeColor = Color.FromArgb(109, 96, 88);
            this.emptyState.Name = "emptyState";
            this.emptyState.Text = "Không tìm thấy danh mục";
            this.emptyState.TextAlign = ContentAlignment.MiddleCenter;
            this.emptyState.Visible = false;

            this.AutoScaleMode = AutoScaleMode.Inherit;
            this.Controls.Add(this.layout);
            this.Name = "CategoriesView";
            this.Size = new Size(846, 527);
            this.searchInput.TextChanged += new System.EventHandler(this.filters_Changed);
            this.statusFilter.SelectedIndexChanged += new System.EventHandler(this.filters_Changed);
            ((System.ComponentModel.ISupportInitialize)this.categoryGrid).EndInit();
            this.listPanel.ResumeLayout(false);
            this.toolbar.ResumeLayout(false);
            this.toolbar.PerformLayout();
            this.layout.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
