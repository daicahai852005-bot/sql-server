using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class ProductsView
    {
        private TableLayoutPanel layout;
        private TableLayoutPanel toolbar;
        private Label searchLabel;
        private TextBox searchInput;
        private Label statusLabel;
        private ComboBox statusFilter;
        private Label categoryLabel;
        private ComboBox categoryFilter;
        private Label resultLabel;
        private Button addButton;
        private Panel listPanel;
        private DataGridView productGrid;
        private DataGridViewTextBoxColumn nameColumn;
        private DataGridViewTextBoxColumn categoryColumn;
        private DataGridViewTextBoxColumn priceColumn;
        private DataGridViewTextBoxColumn activeColumn;
        private DataGridViewButtonColumn sizeColumn;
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
            this.categoryLabel = new Label();
            this.categoryFilter = new ComboBox();
            this.resultLabel = new Label();
            this.addButton = new Button();
            this.listPanel = new Panel();
            this.productGrid = new DataGridView();
            this.nameColumn = new DataGridViewTextBoxColumn();
            this.categoryColumn = new DataGridViewTextBoxColumn();
            this.priceColumn = new DataGridViewTextBoxColumn();
            this.activeColumn = new DataGridViewTextBoxColumn();
            this.sizeColumn = new DataGridViewButtonColumn();
            this.editColumn = new DataGridViewButtonColumn();
            this.emptyState = new Label();
            this.SuspendLayout();
            this.layout.SuspendLayout();
            this.toolbar.SuspendLayout();
            this.listPanel.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)this.productGrid).BeginInit();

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
            this.toolbar.ColumnCount = 4;
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 47F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 24F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 29F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 142F));
            this.toolbar.Controls.Add(this.searchLabel, 0, 0);
            this.toolbar.Controls.Add(this.statusLabel, 1, 0);
            this.toolbar.Controls.Add(this.categoryLabel, 2, 0);
            this.toolbar.Controls.Add(this.resultLabel, 3, 0);
            this.toolbar.Controls.Add(this.searchInput, 0, 1);
            this.toolbar.Controls.Add(this.statusFilter, 1, 1);
            this.toolbar.Controls.Add(this.categoryFilter, 2, 1);
            this.toolbar.Controls.Add(this.addButton, 3, 1);
            this.toolbar.Dock = DockStyle.Fill;
            this.toolbar.Margin = new Padding(0, 0, 0, 9);
            this.toolbar.Name = "toolbar";
            this.toolbar.Padding = new Padding(11, 5, 10, 7);
            this.toolbar.RowCount = 2;
            this.toolbar.RowStyles.Add(new RowStyle(SizeType.Absolute, 23F));
            this.toolbar.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.searchLabel.Dock = DockStyle.Fill;
            this.searchLabel.Name = "searchLabel";
            this.searchLabel.Text = "Tìm đồ uống";

            this.searchInput.AccessibleName = "Tìm đồ uống";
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

            this.categoryLabel.Dock = DockStyle.Fill;
            this.categoryLabel.Name = "categoryLabel";
            this.categoryLabel.Text = "Lọc danh mục";

            this.categoryFilter.AccessibleName = "Lọc danh mục";
            this.categoryFilter.Dock = DockStyle.Top;
            this.categoryFilter.DropDownStyle = ComboBoxStyle.DropDownList;
            this.categoryFilter.Margin = new Padding(3, 3, 10, 0);
            this.categoryFilter.Name = "categoryFilter";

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
            this.addButton.Text = "+ Thêm đồ uống";
            this.addButton.UseVisualStyleBackColor = false;
            this.addButton.Click += new System.EventHandler(this.addButton_Click);

            this.listPanel.BackColor = Color.White;
            this.listPanel.Controls.Add(this.productGrid);
            this.listPanel.Controls.Add(this.emptyState);
            this.listPanel.Dock = DockStyle.Fill;
            this.listPanel.Margin = new Padding(0);
            this.listPanel.Name = "listPanel";

            this.productGrid.AccessibleName = "Danh sách đồ uống";
            this.productGrid.AllowUserToAddRows = false;
            this.productGrid.AllowUserToDeleteRows = false;
            this.productGrid.AllowUserToResizeRows = false;
            this.productGrid.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(251, 248, 243);
            this.productGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            this.productGrid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
            this.productGrid.BackgroundColor = Color.White;
            this.productGrid.BorderStyle = BorderStyle.None;
            this.productGrid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(245, 240, 232);
            this.productGrid.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(62, 39, 35);
            this.productGrid.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.AutoSize;
            this.productGrid.Columns.AddRange(new DataGridViewColumn[] { this.nameColumn, this.categoryColumn, this.priceColumn, this.activeColumn, this.sizeColumn, this.editColumn });
            this.productGrid.DefaultCellStyle.Padding = new Padding(6, 7, 6, 7);
            this.productGrid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(244, 232, 220);
            this.productGrid.DefaultCellStyle.SelectionForeColor = Color.FromArgb(62, 39, 35);
            this.productGrid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            this.productGrid.Dock = DockStyle.Fill;
            this.productGrid.EnableHeadersVisualStyles = false;
            this.productGrid.GridColor = Color.FromArgb(228, 217, 203);
            this.productGrid.MultiSelect = false;
            this.productGrid.Name = "productGrid";
            this.productGrid.ReadOnly = true;
            this.productGrid.RowHeadersVisible = false;
            this.productGrid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            this.productGrid.CellContentClick += new DataGridViewCellEventHandler(this.productGrid_CellContentClick);

            this.nameColumn.FillWeight = 29F;
            this.nameColumn.HeaderText = "Tên đồ uống";
            this.nameColumn.Name = "nameColumn";
            this.nameColumn.SortMode = DataGridViewColumnSortMode.NotSortable;

            this.categoryColumn.FillWeight = 18F;
            this.categoryColumn.HeaderText = "Danh mục";
            this.categoryColumn.Name = "categoryColumn";
            this.categoryColumn.SortMode = DataGridViewColumnSortMode.NotSortable;

            this.priceColumn.FillWeight = 15F;
            this.priceColumn.HeaderText = "Giá bán";
            this.priceColumn.Name = "priceColumn";
            this.priceColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.priceColumn.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight;

            this.activeColumn.FillWeight = 17F;
            this.activeColumn.HeaderText = "Trạng thái";
            this.activeColumn.Name = "activeColumn";
            this.activeColumn.SortMode = DataGridViewColumnSortMode.NotSortable;

            this.sizeColumn.FillWeight = 12F;
            this.sizeColumn.HeaderText = "Kích cỡ";
            this.sizeColumn.Name = "sizeColumn";
            this.sizeColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.sizeColumn.FlatStyle = FlatStyle.Flat;
            this.sizeColumn.Text = "Kích cỡ";
            this.sizeColumn.UseColumnTextForButtonValue = true;

            this.editColumn.FillWeight = 9F;
            this.editColumn.HeaderText = "Thao tác";
            this.editColumn.Name = "editColumn";
            this.editColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.editColumn.FlatStyle = FlatStyle.Flat;
            this.editColumn.Text = "Sửa";
            this.editColumn.UseColumnTextForButtonValue = true;

            this.emptyState.Dock = DockStyle.Fill;
            this.emptyState.ForeColor = Color.FromArgb(109, 96, 88);
            this.emptyState.Name = "emptyState";
            this.emptyState.Text = "Không tìm thấy đồ uống";
            this.emptyState.TextAlign = ContentAlignment.MiddleCenter;
            this.emptyState.Visible = false;

            this.AutoScaleMode = AutoScaleMode.Inherit;
            this.Controls.Add(this.layout);
            this.Name = "ProductsView";
            this.Size = new Size(846, 527);
            this.searchInput.TextChanged += new System.EventHandler(this.filters_Changed);
            this.statusFilter.SelectedIndexChanged += new System.EventHandler(this.filters_Changed);
            this.categoryFilter.SelectedIndexChanged += new System.EventHandler(this.filters_Changed);
            ((System.ComponentModel.ISupportInitialize)this.productGrid).EndInit();
            this.listPanel.ResumeLayout(false);
            this.toolbar.ResumeLayout(false);
            this.toolbar.PerformLayout();
            this.layout.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
