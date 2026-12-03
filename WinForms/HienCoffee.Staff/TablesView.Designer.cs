using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class TablesView
    {
        private TableLayoutPanel layout;
        private TableLayoutPanel toolbar;
        private Label searchLabel;
        private Label filterLabel;
        private TextBox searchInput;
        private ComboBox filterInput;
        private Button addButton;
        private Label resultLabel;
        private Panel tableHost;
        private Label emptyState;
        private DataGridView tableGrid;
        private DataGridViewTextBoxColumn codeColumn;
        private DataGridViewTextBoxColumn statusColumn;
        private DataGridViewTextBoxColumn sessionColumn;
        private DataGridViewTextBoxColumn expiryColumn;
        private DataGridViewTextBoxColumn ordersColumn;
        private TableLayoutPanel details;
        private Label selectedTitle;
        private Label selectedDetails;
        private FlowLayoutPanel actionButtons;
        private Button closeSessionButton;
        private Button sessionButton;
        private Button viewQrButton;
        private Button editButton;

        private void InitializeComponent()
        {
            this.layout = new TableLayoutPanel();
            this.toolbar = new TableLayoutPanel();
            this.searchLabel = new Label();
            this.filterLabel = new Label();
            this.searchInput = new TextBox();
            this.filterInput = new ComboBox();
            this.addButton = new Button();
            this.resultLabel = new Label();
            this.tableHost = new Panel();
            this.emptyState = new Label();
            this.tableGrid = new DataGridView();
            this.codeColumn = new DataGridViewTextBoxColumn();
            this.statusColumn = new DataGridViewTextBoxColumn();
            this.sessionColumn = new DataGridViewTextBoxColumn();
            this.expiryColumn = new DataGridViewTextBoxColumn();
            this.ordersColumn = new DataGridViewTextBoxColumn();
            this.details = new TableLayoutPanel();
            this.selectedTitle = new Label();
            this.selectedDetails = new Label();
            this.actionButtons = new FlowLayoutPanel();
            this.closeSessionButton = new Button();
            this.sessionButton = new Button();
            this.viewQrButton = new Button();
            this.editButton = new Button();
            this.SuspendLayout();
            this.layout.SuspendLayout();
            this.toolbar.SuspendLayout();
            this.tableHost.SuspendLayout();
            this.details.SuspendLayout();
            this.actionButtons.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)this.tableGrid).BeginInit();

            this.layout.ColumnCount = 1;
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.layout.Controls.Add(this.toolbar, 0, 0);
            this.layout.Controls.Add(this.tableHost, 0, 1);
            this.layout.Controls.Add(this.details, 0, 2);
            this.layout.Dock = DockStyle.Fill;
            this.layout.Name = "layout";
            this.layout.RowCount = 3;
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 76F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 87F));

            this.toolbar.BackColor = Color.White;
            this.toolbar.ColumnCount = 3;
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 62F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 38F));
            this.toolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 119F));
            this.toolbar.Controls.Add(this.searchLabel, 0, 0);
            this.toolbar.Controls.Add(this.filterLabel, 1, 0);
            this.toolbar.Controls.Add(this.resultLabel, 2, 0);
            this.toolbar.Controls.Add(this.searchInput, 0, 1);
            this.toolbar.Controls.Add(this.filterInput, 1, 1);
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
            this.searchLabel.Text = "Tìm mã bàn";

            this.searchInput.AccessibleName = "Tìm mã bàn";
            this.searchInput.Dock = DockStyle.Top;
            this.searchInput.MaxLength = 20;
            this.searchInput.Name = "searchInput";
            this.searchInput.Margin = new Padding(3, 3, 9, 0);

            this.filterLabel.Dock = DockStyle.Fill;
            this.filterLabel.Name = "filterLabel";
            this.filterLabel.Text = "Lọc bàn";

            this.filterInput.AccessibleName = "Lọc bàn";
            this.filterInput.Dock = DockStyle.Top;
            this.filterInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.filterInput.Items.AddRange(new object[]
            {
                "Tất cả bàn", "Hoạt động", "Đã ngừng",
                "Phiên đang mở", "Phiên hết hạn", "Phiên đã đóng"
            });
            this.filterInput.Margin = new Padding(3, 3, 10, 0);
            this.filterInput.Name = "filterInput";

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
            this.addButton.Text = "+ Thêm bàn";
            this.addButton.UseVisualStyleBackColor = false;
            this.addButton.Click += new System.EventHandler(this.addButton_Click);

            this.tableHost.BackColor = Color.White;
            this.tableHost.Controls.Add(this.tableGrid);
            this.tableHost.Controls.Add(this.emptyState);
            this.tableHost.Dock = DockStyle.Fill;
            this.tableHost.Margin = new Padding(0);
            this.tableHost.Name = "tableHost";

            this.tableGrid.AccessibleName = "Danh sách bàn";
            this.tableGrid.AllowUserToAddRows = false;
            this.tableGrid.AllowUserToDeleteRows = false;
            this.tableGrid.AllowUserToResizeRows = false;
            this.tableGrid.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(251, 248, 243);
            this.tableGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            this.tableGrid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
            this.tableGrid.BackgroundColor = Color.White;
            this.tableGrid.BorderStyle = BorderStyle.None;
            this.tableGrid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(245, 240, 232);
            this.tableGrid.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(62, 39, 35);
            this.tableGrid.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.AutoSize;
            this.tableGrid.Columns.AddRange(new DataGridViewColumn[]
            {
                this.codeColumn, this.statusColumn, this.sessionColumn, this.expiryColumn, this.ordersColumn
            });
            this.tableGrid.DefaultCellStyle.Padding = new Padding(5, 5, 5, 5);
            this.tableGrid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(244, 232, 220);
            this.tableGrid.DefaultCellStyle.SelectionForeColor = Color.FromArgb(62, 39, 35);
            this.tableGrid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            this.tableGrid.Dock = DockStyle.Fill;
            this.tableGrid.EnableHeadersVisualStyles = false;
            this.tableGrid.GridColor = Color.FromArgb(228, 217, 203);
            this.tableGrid.MultiSelect = false;
            this.tableGrid.Name = "tableGrid";
            this.tableGrid.ReadOnly = true;
            this.tableGrid.RowHeadersVisible = false;
            this.tableGrid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            this.tableGrid.CurrentCellChanged += new System.EventHandler(this.tableGrid_CurrentCellChanged);

            this.codeColumn.FillWeight = 12F;
            this.codeColumn.HeaderText = "Mã bàn";
            this.codeColumn.Name = "codeColumn";
            this.codeColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.statusColumn.FillWeight = 15F;
            this.statusColumn.HeaderText = "Trạng thái";
            this.statusColumn.Name = "statusColumn";
            this.statusColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.sessionColumn.FillWeight = 17F;
            this.sessionColumn.HeaderText = "Phiên hiện tại";
            this.sessionColumn.Name = "sessionColumn";
            this.sessionColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.expiryColumn.FillWeight = 23F;
            this.expiryColumn.HeaderText = "Hạn phiên";
            this.expiryColumn.Name = "expiryColumn";
            this.expiryColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.ordersColumn.FillWeight = 33F;
            this.ordersColumn.HeaderText = "Đơn hàng";
            this.ordersColumn.Name = "ordersColumn";
            this.ordersColumn.SortMode = DataGridViewColumnSortMode.NotSortable;

            this.emptyState.Dock = DockStyle.Fill;
            this.emptyState.ForeColor = Color.FromArgb(109, 96, 88);
            this.emptyState.Name = "emptyState";
            this.emptyState.Text = "Không tìm thấy bàn";
            this.emptyState.TextAlign = ContentAlignment.MiddleCenter;
            this.emptyState.Visible = false;

            this.details.BackColor = Color.White;
            this.details.ColumnCount = 2;
            this.details.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.details.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            this.details.Controls.Add(this.selectedTitle, 0, 0);
            this.details.Controls.Add(this.selectedDetails, 0, 1);
            this.details.Controls.Add(this.actionButtons, 1, 0);
            this.details.SetRowSpan(this.actionButtons, 2);
            this.details.Dock = DockStyle.Fill;
            this.details.Margin = new Padding(0, 8, 0, 0);
            this.details.Name = "details";
            this.details.Padding = new Padding(13, 7, 12, 6);
            this.details.RowCount = 2;
            this.details.RowStyles.Add(new RowStyle(SizeType.Absolute, 26F));
            this.details.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.selectedTitle.Dock = DockStyle.Fill;
            this.selectedTitle.Font = new Font("Segoe UI", 11F, FontStyle.Bold);
            this.selectedTitle.Margin = new Padding(0);
            this.selectedTitle.Name = "selectedTitle";
            this.selectedTitle.Text = "Chi tiết bàn";

            this.selectedDetails.Dock = DockStyle.Fill;
            this.selectedDetails.ForeColor = Color.FromArgb(109, 96, 88);
            this.selectedDetails.Margin = new Padding(0);
            this.selectedDetails.Name = "selectedDetails";

            this.actionButtons.Anchor = AnchorStyles.Right;
            this.actionButtons.AutoSize = true;
            this.actionButtons.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            this.actionButtons.Controls.Add(this.closeSessionButton);
            this.actionButtons.Controls.Add(this.sessionButton);
            this.actionButtons.Controls.Add(this.viewQrButton);
            this.actionButtons.Controls.Add(this.editButton);
            this.actionButtons.FlowDirection = FlowDirection.RightToLeft;
            this.actionButtons.Margin = new Padding(0);
            this.actionButtons.Name = "actionButtons";
            this.actionButtons.WrapContents = false;

            this.closeSessionButton.BackColor = Color.FromArgb(251, 248, 243);
            this.closeSessionButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.closeSessionButton.FlatStyle = FlatStyle.Flat;
            this.closeSessionButton.ForeColor = Color.FromArgb(62, 39, 35);
            this.closeSessionButton.Name = "closeSessionButton";
            this.closeSessionButton.Size = new Size(96, 32);
            this.closeSessionButton.Text = "Đóng phiên";
            this.closeSessionButton.UseVisualStyleBackColor = false;
            this.closeSessionButton.Visible = false;
            this.closeSessionButton.Click += new System.EventHandler(this.closeSessionButton_Click);

            this.sessionButton.BackColor = Color.FromArgb(62, 39, 35);
            this.sessionButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.sessionButton.FlatStyle = FlatStyle.Flat;
            this.sessionButton.ForeColor = Color.White;
            this.sessionButton.Name = "sessionButton";
            this.sessionButton.Size = new Size(102, 32);
            this.sessionButton.Text = "Mở phiên";
            this.sessionButton.UseVisualStyleBackColor = false;
            this.sessionButton.Visible = false;
            this.sessionButton.Click += new System.EventHandler(this.sessionButton_Click);

            this.viewQrButton.BackColor = Color.FromArgb(251, 248, 243);
            this.viewQrButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.viewQrButton.FlatStyle = FlatStyle.Flat;
            this.viewQrButton.ForeColor = Color.FromArgb(62, 39, 35);
            this.viewQrButton.Name = "viewQrButton";
            this.viewQrButton.Size = new Size(99, 32);
            this.viewQrButton.Text = "Xem thẻ QR";
            this.viewQrButton.UseVisualStyleBackColor = false;
            this.viewQrButton.Visible = false;
            this.viewQrButton.Click += new System.EventHandler(this.viewQrButton_Click);

            this.editButton.Size = new Size(110, 32);
            this.editButton.BackColor = Color.FromArgb(251, 248, 243);
            this.editButton.Enabled = false;
            this.editButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.editButton.FlatStyle = FlatStyle.Flat;
            this.editButton.Height = 32;
            this.editButton.Name = "editButton";
            this.editButton.Text = "Sửa bàn";
            this.editButton.UseVisualStyleBackColor = false;
            this.editButton.Click += new System.EventHandler(this.editButton_Click);

            this.AutoScaleMode = AutoScaleMode.Inherit;
            this.Controls.Add(this.layout);
            this.Name = "TablesView";
            this.Size = new Size(846, 527);
            this.searchInput.TextChanged += new System.EventHandler(this.filters_Changed);
            this.filterInput.SelectedIndexChanged += new System.EventHandler(this.filters_Changed);
            ((System.ComponentModel.ISupportInitialize)this.tableGrid).EndInit();
            this.actionButtons.ResumeLayout(false);
            this.details.ResumeLayout(false);
            this.tableHost.ResumeLayout(false);
            this.toolbar.ResumeLayout(false);
            this.toolbar.PerformLayout();
            this.layout.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
